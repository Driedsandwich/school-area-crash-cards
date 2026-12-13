import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const directory = new URL('./out/', import.meta.url);
const pngDirectory = new URL('png/', directory);
const documentUrl = new URL('index.html', import.meta.url);
const size = { width: 1920, height: 1080 };
const minimumFont = 24;

const check = {
  pages: 0,
  pdf_pages: 0,
  overflow: 0,
  min_font_px: null,
  images_ok: false,
  external_requests: 0,
  external_urls: [],
  details: {},
  errors: [],
};

function inspectSlides({ width, height }) {
  const outside = (box, slide) => box.left < slide.left - 0.1 || box.top < slide.top - 0.1
    || box.right > slide.right + 0.1 || box.bottom > slide.bottom + 0.1;
  return [...document.querySelectorAll('main > section.slide')].map(slide => {
    const bounds = slide.getBoundingClientRect();
    const body = slide.querySelector('.body');
    const bodyBounds = body.getBoundingClientRect();
    const overflow = [];
    const unreadable = [];
    const fonts = [];
    if (bounds.width !== width || bounds.height !== height
      || slide.scrollWidth > width || slide.scrollHeight > height) {
      overflow.push('section dimensions or scroll bounds');
    }
    for (const element of slide.querySelectorAll('*')) {
      if (!element.getClientRects().length) continue;
      // Cropped citations intentionally position a full source image behind a bounded window.
      const croppedImage = element instanceof HTMLImageElement && element.parentElement.classList.contains('crop');
      const exceedsBody = box => element !== body && body.contains(element) && box.bottom > bodyBounds.bottom + .1;
      const elementBox = element.getBoundingClientRect();
      if (!croppedImage && (outside(elementBox, bounds) || exceedsBody(elementBox))) {
        overflow.push(element.id || element.className || element.tagName);
      }
      if (element instanceof HTMLImageElement && (!element.complete || !element.naturalWidth)) {
        unreadable.push(element.getAttribute('src'));
      }
      for (const node of element.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        const boxes = [...range.getClientRects()].filter(box => box.width && box.height);
        if (!boxes.length) continue;
        fonts.push(parseFloat(getComputedStyle(element).fontSize));
        if (boxes.some(box => outside(box, bounds) || exceedsBody(box))) overflow.push(node.textContent.trim());
      }
    }
    return {
      id: slide.id,
      overflow: [...new Set(overflow)],
      min_font_px: fonts.length ? Math.min(...fonts) : null,
      images: slide.querySelectorAll('img').length,
      unreadable_images: unreadable,
    };
  });
}

await mkdir(pngDirectory, { recursive: true });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || undefined });
  check.chromium = browser.version();
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const external = new Set();
  // Record blocked attempts as failures as well as keeping the browser offline.
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.protocol === 'file:' || url.protocol === 'data:') return route.continue();
    external.add(url.href);
    return route.abort();
  });
  await context.setOffline(true);
  await context.addInitScript(() => {
    window.deckBlockedUrls = [];
    document.addEventListener('securitypolicyviolation', event => {
      if (/^(https?|wss?|ftp):/i.test(event.blockedURI)) window.deckBlockedUrls.push(event.blockedURI);
    });
  });
  const page = await context.newPage();
  page.on('request', request => {
    if (/^(https?|wss?|ftp):/i.test(request.url())) external.add(request.url());
  });
  page.on('pageerror', error => check.errors.push(error.message));
  await page.goto(documentUrl.href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const imageDecodes = await page.locator('img').evaluateAll(async images => {
    const results = await Promise.allSettled(images.map(image => image.decode()));
    return images.filter((_, index) => results[index].status === 'rejected')
      .map(image => image.getAttribute('src'));
  });
  if (imageDecodes.length) check.errors.push(`Image decode failures: ${[...new Set(imageDecodes)].join(', ')}`);
  const slides = page.locator('main > section.slide');
  check.pages = await slides.count();
  check.details.screen = await page.evaluate(inspectSlides, size);
  for (let index = 0; index < check.pages; index++) {
    const name = String(index + 1).padStart(2, '0');
    const png = await slides.nth(index).screenshot({ path: fileURLToPath(new URL(`${name}.png`, pngDirectory)) });
    if (png.readUInt32BE(16) !== size.width || png.readUInt32BE(20) !== size.height) {
      check.errors.push(`PNG dimensions: ${name}`);
    }
  }

  await page.emulateMedia({ media: 'print' });
  // 提出の PDF に手元の住所（file://）のリンクを残さない: http(s) でないリンクは地の文字にする
  check.local_links_unlinked = await page.evaluate(() => {
    let n = 0;
    for (const a of [...document.querySelectorAll('a[href]')]) {
      if (/^https?:/i.test(a.href)) continue;
      const span = document.createElement('span');
      span.className = a.className; span.innerHTML = a.innerHTML; a.replaceWith(span); n++;
    }
    return n;
  });
  check.details.print = await page.evaluate(inspectSlides, size);
  const pdf = await page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    path: fileURLToPath(new URL('deck.pdf', directory)),
  });
  const syntax = pdf.toString('latin1');
  check.pdf_local_links = [...syntax.matchAll(/\/URI\s*\(file:/g)].length;
  if (check.pdf_local_links) check.errors.push(`PDF has local file links: ${check.pdf_local_links}`);
  check.pdf_pages = [...syntax.matchAll(/\/Type\s*\/Page\b/g)].length;
  const mediaBoxes = [...syntax.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)];
  if (check.pdf_pages !== check.pages || mediaBoxes.length !== check.pages
    || mediaBoxes.some(([, w, h]) => Math.abs(Number(w) - size.width * .75) > .1
      || Math.abs(Number(h) - size.height * .75) > .1)) {
    check.errors.push('PDF page count or dimensions');
  }
  await page.evaluate(() => window.deckBlockedUrls).then(urls => urls.forEach(url => external.add(url)));
  check.external_urls = [...external].sort();
  check.external_requests = external.size;

  const inspections = Object.values(check.details).flat();
  check.overflow = new Set(inspections.filter(slide => slide.overflow.length).map(slide => slide.id)).size;
  const fonts = inspections.map(slide => slide.min_font_px).filter(Number.isFinite);
  check.min_font_px = fonts.length ? Math.min(...fonts) : null;
  check.images_ok = imageDecodes.length === 0 && inspections.some(slide => slide.images > 0)
    && inspections.every(slide => slide.unreadable_images.length === 0);
  if (!check.pages || check.overflow || fonts.length !== inspections.length || check.min_font_px < minimumFont
    || !check.images_ok || check.external_requests) check.errors.push('Slide acceptance checks failed');
} catch (error) {
  check.errors.push(error.message);
} finally {
  try {
    await browser?.close();
  } finally {
    await writeFile(new URL('check.json', directory), JSON.stringify(check, null, 2) + '\n');
  }
}

console.log(JSON.stringify({
  pages: check.pages, pdf_pages: check.pdf_pages, overflow: check.overflow,
  min_font_px: check.min_font_px, images_ok: check.images_ok, external_requests: check.external_requests,
  errors: check.errors,
}, null, 2));
if (check.errors.length) process.exitCode = 1;
