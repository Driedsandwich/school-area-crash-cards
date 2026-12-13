import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, firefox, webkit } from 'playwright';
import { createCalculator, DEFAULT_CONDITIONS } from '../site/assets/calculator.js';
import { serve } from './serve.mjs';

const root = new URL('../', import.meta.url);
const screens = new URL('submission/screens/', root);
const checks = new URL('.checks/', root);
const saveScreenshots = !process.argv.includes('--no-screenshots');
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
const measured = { base_path: new URL(url).pathname, screenshots_updated: saveScreenshots, viewports: {} };
let browser;

async function readJson(path) {
  const response = await fetch(new URL(`api/v1/${path}`, url));
  assert.ok(response.ok, path);
  return response.json();
}
async function measureWidth(page) {
  await page.evaluate(() => document.fonts.ready);
  const width = await page.evaluate(() => ({
    viewport_px: window.innerWidth,
    document_px: document.documentElement.scrollWidth,
    body_px: document.body.scrollWidth,
    local_font_faces_loaded: [...document.fonts].filter(font => font.status === 'loaded').length,
  }));
  width.overflow_px = Math.max(width.document_px, width.body_px, width.viewport_px) - width.viewport_px;
  return width;
}
async function widthCheck(page, label) {
  const width = await measureWidth(page);
  assert.ok(width.local_font_faces_loaded > 0, 'The local Japanese font loaded');
  assert.equal(width.overflow_px, 0, label);
  return width;
}
async function capture(page, name) {
  if (saveScreenshots) {
    await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, screens)), fullPage: true });
  }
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
async function printCheck(page, name, { printBackground = true, blocked = false, memo } = {}) {
  await page.emulateMedia({ media: 'print' });
  try {
    assert.equal(await page.locator('#paper').isVisible(), !blocked);
    assert.equal(await page.locator('#print').isVisible(), false);
    assert.equal(await page.locator('#evidence').isVisible(), false);
    assert.equal(await page.locator('#year-error').isVisible(), blocked);
    assert.equal(await page.locator('#paper-version').isVisible(), !blocked);
    const printedMemo = page.locator('#print-memo');
    assert.equal(await printedMemo.isVisible(), !blocked);
    const memoResult = memo === undefined ? {} : await checkPrintedMemo(printedMemo, memo);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground,
      path: fileURLToPath(new URL(`print-${name}.pdf`, checks)) });
    const syntax = pdf.toString('latin1');
    const pages = [...syntax.matchAll(/\/Type\s*\/Page\b/g)].length;
    const [, w, h] = syntax.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
    assert.equal(pages, 1, name);
    assert.ok(Math.abs(Number(w) - 595.28) < 1 && Math.abs(Number(h) - 841.89) < 1, 'A4 portrait points');
    return { pages, width_pt: Number(w), height_pt: Number(h), ...memoResult };
  } finally {
    await page.emulateMedia({ media: 'screen' });
  }
}

async function checkPrintedMemo(printedMemo, memo) {
  const lines = memo.split('\n');
  const marksExpected = lines.length > 7 ? lines.length - 1 : 0;
  const markKey = printedMemo.page().locator('#memo-break-key');
  assert.equal(await markKey.isVisible(), marksExpected > 0);
  const measuredMemo = await printedMemo.evaluate(node => ({
    whiteSpace: getComputedStyle(node).whiteSpace,
    recovered: [...node.childNodes].map(child => child.nodeType === Node.TEXT_NODE ? child.textContent : '\n').join(''),
    marks: [...node.querySelectorAll('svg')].map(svg => {
      const { width, height } = svg.getBoundingClientRect();
      const strokes = [...svg.querySelectorAll('rect, path')].map(shape => {
        const { width, height } = shape.getBBox();
        const { stroke, strokeWidth } = getComputedStyle(shape);
        return width > 0 && height > 0 && stroke !== 'none' && parseFloat(strokeWidth) > 0;
      });
      return width >= 12 && height >= 12 && strokes.length === 2 && strokes.every(Boolean);
    }),
  }));
  assert.equal(measuredMemo.whiteSpace, 'pre-wrap');
  assert.equal(measuredMemo.recovered, memo);
  assert.equal(measuredMemo.marks.length, marksExpected);
  assert.ok(measuredMemo.marks.every(Boolean), 'Each rendered mark has a visible frame and arrow');
  if (marksExpected) {
    assert.equal(await markKey.locator('svg rect').isVisible(), true);
    assert.equal(await markKey.locator('svg path').isVisible(), true);
  }
  return { memo_chars: memo.length, line_breaks: lines.length - 1, svg_break_marks: measuredMemo.marks.length };
}

async function layout(page) {
  const selectors = ['#school', '#print', '#paper', '#card-map', '.numbers', '#inspection-title', '#memo'];
  return page.evaluate(selectors => Object.fromEntries(selectors.map(selector => [
    selector, Math.round(document.querySelector(selector).getBoundingClientRect().top + window.scrollY),
  ])), selectors);
}

async function contrastCheck(page) {
  const ratios = await page.evaluate(() => {
    const css = selector => getComputedStyle(document.querySelector(selector));
    const luminance = color => color.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(channel => {
      const s = Number(channel) / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    }).reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (color, other) => {
      const [dark, light] = [luminance(color), luminance(other)].sort((a, b) => a - b);
      return (light + 0.05) / (dark + 0.05);
    };
    const paper = css('#paper').backgroundColor;
    const boundary = css('#card-map .map-context');
    return {
      school_border: ratio(css('#school').borderTopColor, css('#school').backgroundColor),
      memo_border: ratio(css('#memo').borderTopColor, paper),
      context_boundary_on_fill: ratio(boundary.stroke, boundary.fill),
      context_boundary_on_map: ratio(boundary.stroke, css('#card-map .map-background').fill),
      selected_boundary: ratio(css('#card-map .map-outline').stroke, css('#card-map .map-outline').fill),
      accident_point: ratio(css('#card-map .map-point').fill, css('#card-map .map-outline').fill),
      print_button_text: ratio(css('#print').color, css('#print').backgroundColor),
      note_text: ratio(css('.map-note').color, paper),
      count_note_text: ratio(css('.count-note').color, css('.numbers').backgroundColor),
    };
  });
  for (const [name, ratio] of Object.entries(ratios)) {
    assert.ok(ratio >= (name.endsWith('_text') ? 4.5 : 3), name);
  }
  return Object.fromEntries(Object.entries(ratios).map(([name, ratio]) => [name, Number(ratio.toFixed(2))]));
}

async function mobileOverflow(engine) {
  let instance;
  try {
    instance = await engine.launch({ timeout: 20000 });
  } catch (error) {
    if (error.message.includes("Executable doesn't exist")) return { status: 'not_installed' };
    if (error.message.includes('error while loading shared libraries') ||
        error.message.includes('dependencies to run browsers')) return { status: 'missing_libraries' };
    if (error.name === 'TimeoutError') return { status: 'launch_timed_out' };
    return { status: 'launch_failed' };
  }
  const result = { status: 'measured', browser_version: instance.version() };
  let pageDeadline;
  let step = 'open_page';
  try {
    const page = await Promise.race([
      instance.newPage({ viewport: { width: 390, height: 844 } }),
      new Promise((_, reject) => {
        pageDeadline = setTimeout(() => reject(new DOMException('Page creation timed out', 'TimeoutError')), 10000);
      }),
    ]);
    clearTimeout(pageDeadline);
    page.setDefaultTimeout(10000);
    await page.goto(url);
    await page.locator('#overview').waitFor();
    const states = {
      initial: async () => {},
      selected: async () => {
        await page.locator('#school').selectOption(es);
        await displayed(page, await readJson(`cards/${es}.json`));
      },
      filters: async () => {
        await page.locator('#conditions summary').click();
        await page.locator('#period').selectOption('morning');
        await page.locator('#weekdays').uncheck();
      },
      evidence: () => page.locator('#evidence summary').click(),
      partial_year: () => page.locator('#year').fill('2024'),
      no_data: () => page.locator('#year').fill('2026'),
      invalid_year: () => page.locator('#year').fill(''),
    };
    for (const [name, enterState] of Object.entries(states)) {
      step = name;
      await enterState();
      result[name] = await measureWidth(page);
      assert.ok(result[name].local_font_faces_loaded > 0, 'The local Japanese font loaded');
    }
    result.overflow_px = Math.max(...Object.keys(states).map(name => result[name].overflow_px));
  } catch (error) {
    result.status = 'measurement_failed';
    result.step = step;
    result.reason = error.name === 'TimeoutError' ? 'timed_out' : error.code === 'ERR_ASSERTION' ? 'assertion_failed' : 'browser_error';
  } finally {
    clearTimeout(pageDeadline);
    await instance.close();
  }
  return result;
}

try {
  const [areas, crashes, index, staticCard, ranking] = await Promise.all([
    readJson('areas.json'), readJson('crashes.json'), readJson('index.json'), readJson(`cards/${es}.json`), readJson('ranking.json'),
  ]);
  const calc = createCalculator(areas, crashes);
  for (const path of Object.values(index.cards)) {
    const response = await fetch(new URL(path, new URL('api/v1/index.json', url)), { method: 'HEAD' });
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), /application\/json/);
  }
  measured.card_paths_checked = Object.keys(index.cards).length;
  const missingCard = await fetch(new URL('api/v1/cards/unknown.json', url));
  assert.equal(missingCard.status, 404);
  const notFoundPage = await fetch(new URL('404.html', url));
  assert.equal(notFoundPage.status, 200);
  const missingBody = await missingCard.text();
  assert.equal(missingBody, await notFoundPage.text());
  const returnLink = missingBody.match(/href="([^"]+)">作品のトップへ戻る/)[1];
  assert.equal(new URL(returnLink, missingCard.url).href, url);
  measured.page_404 = { missing_card_status: missingCard.status, return_path: returnLink };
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
    viewport.selected_layout_top_px = await layout(page);
    assert.equal(viewport.selected_layout_top_px['#school'], viewport.selected_layout_top_px['#print']);
    assert.ok(viewport.selected_layout_top_px['#inspection-title'] < (width === 390 ? 844 : 1000));
    viewport.card_controls_px = await controls(page, ['#print', '#conditions summary', '#evidence summary', '.inspection label.check-option', '#memo']);
    await capture(page, `card-${width}`);
    viewport.print_default = await printCheck(page, `default-${width}`);

    if (width === 390) {
      measured.contrast_ratios = await contrastCheck(page);
      await page.locator('#conditions summary').click();
      viewport.filter_controls_px = await controls(page, ['#year', '#period', '.weekday', '.modes label', '#reset']);
      await page.locator('#period').selectOption('morning');
      await page.locator('#weekdays').uncheck();
      const altered = { ...DEFAULT_CONDITIONS, weekdays_only: false, time_bands: DEFAULT_CONDITIONS.time_bands.slice(0, 1) };
      await displayed(page, calc.card(es, altered));
      viewport.filters = await widthCheck(page, '390 filters');
      viewport.filters_layout_top_px = await layout(page);
      assert.equal(viewport.filters_layout_top_px['#print'], viewport.selected_layout_top_px['#print']);
      await capture(page, 'conditions-390');
      await page.locator('#evidence summary').click();
      const firstRow = page.locator('#crash-list button').first();
      await firstRow.focus();
      await firstRow.press('Enter');
      assert.equal(await firstRow.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#card-map .map-selection').count(), 1);
      viewport.evidence = await widthCheck(page, '390 evidence');
      const memo = '横断箇所で車の見通しを確認。 次の横断箇所も確認する。\n'.repeat(6).slice(0, 160);
      await page.locator('#memo').fill(memo);
      await page.locator('#sightline').check();
      await page.locator('[data-kind="jh"]').click();
      await page.locator('#school').selectOption(jh);
      await displayed(page, calc.card(jh, altered));
      await page.locator('[data-kind="es"]').click();
      assert.equal(await page.locator('#memo').inputValue(), memo);
      assert.equal(await page.locator('#sightline').isChecked(), true);
      await page.locator('#evidence summary').click();
      for (const invalid of ['', '1899', '2025.5', '10000']) {
        await page.locator('#year').fill(invalid);
        assert.equal(await page.locator('#year').getAttribute('aria-invalid'), 'true');
        assert.equal(await page.locator('#print').isDisabled(), true);
        assert.equal(await page.locator('#paper').isVisible(), false);
        assert.equal(await page.locator('#evidence').isVisible(), false);
        assert.match(await page.locator('#year-error').innerText(), /カルテを表示できません/);
      }
      viewport.invalid_year = await widthCheck(page, '390 invalid year');
      await page.locator('#conditions summary').click();
      assert.equal(await page.locator('#year-error').isVisible(), true);
      viewport.print_invalid_year = await printCheck(page, 'invalid-year', { blocked: true });
      await page.locator('[data-kind="jh"]').click();
      assert.equal(await page.locator('#paper').isVisible(), false);
      assert.equal(await page.locator('#year').inputValue(), '10000');
      await page.locator('[data-kind="es"]').click();
      await page.locator('#conditions summary').click();
      await page.locator('#year').fill('2024');
      assert.equal(await page.locator('#year-error').isVisible(), false);
      assert.equal(await page.locator('#print').isEnabled(), true);
      assert.equal(await page.locator('#memo').inputValue(), memo);
      assert.match(await page.locator('#coverage-status').innerText(), /含まれる行だけ/);
      viewport.partial_year = await widthCheck(page, '390 partial year');
      await page.locator('#year').fill('2026');
      const missing = { ...altered, years: { from: 2026, to: 2026 } };
      await displayed(page, calc.card(es, missing));
      assert.match(await page.locator('#card-map').getAttribute('aria-label'), /データなし、学区境界のみ$/);
      viewport.no_data = await widthCheck(page, '390 no data');
      viewport.print_no_data_with_160_char_memo = await printCheck(page, 'no-data-with-memo', { memo });

      const mixedEnding = '\n短い行\n\n↵\n短い行\n最後';
      const sevenLines = '横断箇所で車の見通しを確認。'.repeat(12).slice(0, 160 - mixedEnding.length - 2) + '\n↵' + mixedEnding;
      const eightLines = sevenLines.replace('\n↵\n', '\n↵\n\n').slice(1);
      const memoCases = {
        seven_lines: sevenLines,
        eight_lines: eightLines,
        dense_breaks: '横\n'.repeat(80),
        only_breaks: '\n'.repeat(160),
      };
      viewport.print_memo_without_background = {};
      for (const [name, text] of Object.entries(memoCases)) {
        assert.equal(text.length, 160, name);
        await page.locator('#memo').fill(text);
        viewport.print_memo_without_background[name] = await printCheck(page, name, { printBackground: false, memo: text });
      }
      assert.equal(viewport.print_memo_without_background.seven_lines.line_breaks, 6);
      assert.equal(viewport.print_memo_without_background.eight_lines.line_breaks, 7);
      await page.locator('#reset').click();
      await displayed(page, staticCard);
      for (const count of [0, 1]) {
        const area = ranking.groups.es.find(area => area.count === count);
        await page.locator('#school').selectOption(area.area_id);
        await displayed(page, calc.card(area.area_id));
        assert.match(await page.locator('#card-map').getAttribute('aria-label'), new RegExp(`事故地点 ${count}点$`));
        assert.match(await page.locator('.map-note').innerText(), /重なることがあります/);
      }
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
  measured.other_engines_390 = Object.fromEntries(await Promise.all(
    Object.entries({ webkit, firefox }).map(async ([name, engine]) => [name, await mobileOverflow(engine)]),
  ));
  await writeFile(new URL('check.json', screens), JSON.stringify(measured, null, 2) + '\n');
  console.log(`Chromium ${measured.browser_version}: ${measured.card_paths_checked} card URLs, 390 px overflow ${measured.overflow_390_px}, A4 portrait × ${measured.viewports[390].print_default.pages}`);
  for (const [name, result] of Object.entries(measured.other_engines_390)) {
    console.log(name, result);
    if (result.status === 'measured') assert.equal(result.overflow_px, 0, `${name} 390 px overflow`);
  }
} finally {
  await Promise.all(browsers.map(context => context.close()));
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
