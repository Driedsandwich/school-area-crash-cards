import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createCalculator, DEFAULT_CONDITIONS } from '../site/assets/calculator.js';
import { serve } from './serve.mjs';

const root = new URL('../', import.meta.url);
const screens = new URL('submission/screens/', root);
const checks = new URL('.checks/', root);
await Promise.all([mkdir(screens, { recursive: true }), mkdir(checks, { recursive: true })]);

const { server, url } = await serve();
const es = 'es:37201:B137220100014';
const jh = 'jh:37201:C137220100030';
const requested = new Set();
const outbound = [];
const badResponses = [];
const errors = [];
const browsers = [];
const origin = new URL(url).origin;
const measured = { base_path: new URL(url).pathname, viewports: {} };
let browser;

async function readJson(path) {
  const response = await fetch(new URL(`api/v1/${path}`, url));
  assert.ok(response.ok, path);
  return response.json();
}
async function widthCheck(page, label) {
  await page.evaluate(() => document.fonts.ready);
  const width = await page.evaluate(() => ({
    viewport_px: window.innerWidth,
    document_px: document.documentElement.scrollWidth,
    body_px: document.body.scrollWidth,
    local_font_faces_loaded: [...document.fonts].filter(font => font.status === 'loaded').length,
  }));
  assert.ok(width.local_font_faces_loaded > 0, 'The local Japanese font loaded');
  width.overflow_px = Math.max(width.document_px, width.body_px, width.viewport_px) - width.viewport_px;
  assert.equal(width.overflow_px, 0, label);
  return width;
}
async function capture(page, name) {
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, screens)), fullPage: true });
}
async function displayed(page, card) {
  assert.equal(await page.locator('#paper-title').innerText(), card.area.name);
  assert.equal(await page.locator('#total').innerText(), card.summary.count === null ? 'データなし' : String(card.summary.count));
  assert.deepEqual(await page.locator('#card-map [data-crash-id]').evaluateAll(nodes => nodes.map(node => node.dataset.crashId)),
    card.summary.crash_ids);
  for (const code of ['boundary', 'unassigned', 'no_coordinate', 'multiple']) {
    const expected = card.summary.count === null ? 'データなし' : `${card.summary.gaps[code]} 件`;
    assert.equal(await page.locator(`[data-gap="${code}"]`).innerText(), expected);
  }
}
async function controls(page, selectors) {
  const heights = {};
  for (const selector of selectors) {
    const field = page.locator(selector).first();
    const size = await field.boundingBox();
    assert.ok(size && size.height >= 44 && size.width >= 44, `Control size: ${selector}`);
    heights[selector] = size.height;
  }
  return heights;
}
async function printCheck(page, name) {
  await page.emulateMedia({ media: 'print' });
  try {
    assert.equal(await page.locator('#paper').isVisible(), true);
    assert.equal(await page.locator('#print').isVisible(), false);
    assert.equal(await page.locator('#print-memo').isVisible(), true);
    assert.equal(await page.locator('#paper-version').isVisible(), true);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true,
      path: fileURLToPath(new URL(`print-${name}.pdf`, checks)) });
    const syntax = pdf.toString('latin1');
    const pages = [...syntax.matchAll(/\/Type\s*\/Page\b/g)].length;
    const [, w, h] = syntax.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
    assert.equal(pages, 1, name);
    assert.ok(Math.abs(Number(w) - 595.28) < 1 && Math.abs(Number(h) - 841.89) < 1, 'A4 portrait points');
    return { pages, width_pt: Number(w), height_pt: Number(h) };
  } finally {
    await page.emulateMedia({ media: 'screen' });
  }
}

try {
  const [areas, crashes, index, staticCard] = await Promise.all([
    readJson('areas.json'), readJson('crashes.json'), readJson('index.json'), readJson(`cards/${es}.json`),
  ]);
  const calc = createCalculator(areas, crashes);
  for (const path of Object.values(index.cards)) {
    const response = await fetch(new URL(path, new URL('api/v1/index.json', url)), { method: 'HEAD' });
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), /application\/json/);
  }
  measured.card_paths_checked = Object.keys(index.cards).length;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || undefined });
  measured.browser_version = browser.version();

  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 1000 },
      deviceScaleFactor: 1, isMobile: width === 390, hasTouch: width === 390 });
    browsers.push(context);
    await context.route('**/*', route => {
      const address = new URL(route.request().url());
      if (address.origin !== origin) {
        outbound.push(address.href);
        return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('request', request => {
      if (['fetch', 'xhr'].includes(request.resourceType())) requested.add(new URL(request.url()).pathname);
    });
    page.on('response', response => { if (response.status() >= 400) badResponses.push(response.url()); });
    await page.goto(url);
    await page.locator('#overview').waitFor();
    assert.equal(await page.locator('#school').inputValue(), '');
    const viewport = measured.viewports[width] = {};
    viewport.initial = await widthCheck(page, `${width} initial`);
    viewport.initial_controls_px = await controls(page, ['[data-kind="es"]', '[data-kind="jh"]', '#school']);
    await capture(page, `initial-${width}`);

    await page.locator('#school').selectOption(es);
    await page.locator('#card-map .map-point').first().waitFor();
    const browserCard = await page.evaluate(async id => {
      const { createCalculator } = await import('./assets/calculator.js');
      const [areas, crashes] = await Promise.all(['areas.json', 'crashes.json'].map(async file => (
        (await fetch(`./api/v1/${file}`)).json()
      )));
      return createCalculator(areas, crashes).card(id);
    }, es);
    assert.deepEqual(browserCard, staticCard);
    await displayed(page, staticCard);
    viewport.selected = await widthCheck(page, `${width} selected`);
    viewport.card_controls_px = await controls(page, ['#print', '#conditions summary', '#evidence summary', '.inspection label.check-option', '#memo']);
    await capture(page, `card-${width}`);
    viewport.print_default = await printCheck(page, `default-${width}`);

    if (width === 390) {
      await page.locator('#conditions summary').click();
      viewport.filter_controls_px = await controls(page, ['#year', '#period', '.weekday', '.modes label', '#reset']);
      await page.locator('#period').selectOption('morning');
      await page.locator('#weekdays').uncheck();
      const altered = { ...DEFAULT_CONDITIONS, weekdays_only: false, time_bands: DEFAULT_CONDITIONS.time_bands.slice(0, 1) };
      await displayed(page, calc.card(es, altered));
      viewport.filters = await widthCheck(page, '390 filters');
      await capture(page, 'conditions-390');
      await page.locator('#evidence summary').click();
      const firstRow = page.locator('#crash-list button').first();
      await firstRow.focus();
      await firstRow.press('Enter');
      assert.equal(await firstRow.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#card-map .map-selection').count(), 1);
      viewport.evidence = await widthCheck(page, '390 evidence');
      const memo = '横断箇所で車の見通しを確認。'.repeat(20).slice(0, 160);
      await page.locator('#memo').fill(memo);
      await page.locator('#sightline').check();
      await page.locator('[data-kind="jh"]').click();
      await page.locator('#school').selectOption(jh);
      await displayed(page, calc.card(jh, altered));
      await page.locator('[data-kind="es"]').click();
      assert.equal(await page.locator('#memo').inputValue(), memo);
      assert.equal(await page.locator('#sightline').isChecked(), true);
      await page.locator('#year').fill('2024');
      await page.locator('#year').press('Tab');
      assert.match(await page.locator('#coverage-status').innerText(), /含まれる行だけ/);
      viewport.partial_year = await widthCheck(page, '390 partial year');
      await page.locator('#year').fill('2026');
      await page.locator('#year').press('Tab');
      const missing = { ...altered, years: { from: 2026, to: 2026 } };
      await displayed(page, calc.card(es, missing));
      viewport.no_data = await widthCheck(page, '390 no data');
      assert.equal(await page.locator('#print-memo').textContent(), memo);
      viewport.print_no_data_with_160_char_memo = await printCheck(page, 'no-data-with-memo');
      await page.locator('#reset').click();
      await displayed(page, staticCard);
      await page.evaluate(() => { window.print = () => { document.body.dataset.printClicked = 'yes'; }; });
      await page.locator('#print').click();
      assert.equal(await page.locator('body').getAttribute('data-print-clicked'), 'yes');
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(outbound, []);
  assert.deepEqual(badResponses, []);
  assert.deepEqual([...requested].sort(), ['api/v1/areas.json', 'api/v1/crashes.json'].map(path => new URL(path, url).pathname));
  measured.overflow_390_px = Math.max(...Object.values(measured.viewports[390]).map(state => state.overflow_px ?? 0));
  measured.external_requests = outbound.length;
  measured.javascript_and_console_errors = errors.length;
  measured.json_requests = [...requested].sort();
  measured.default_card_matches_api_in_browser = true;
  measured.print_button_called_window_print = true;
  await writeFile(new URL('check.json', screens), JSON.stringify(measured, null, 2) + '\n');
  console.log(`Chromium ${measured.browser_version}: ${measured.card_paths_checked} card URLs, 390 px overflow ${measured.overflow_390_px}, A4 portrait × 1`);
} finally {
  await Promise.all(browsers.map(context => context.close()));
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
