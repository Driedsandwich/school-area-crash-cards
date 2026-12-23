import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const [factsText, html, form, ledger, sources] = await Promise.all([
  'submission/facts.json', 'deck/index.html', 'deck/FORM_FIELDS.md', 'deck/NUMBERS.md',
  'deck/SOURCES.md',
].map(read));
const facts = JSON.parse(factsText);
const exampleCardPath = `site/api/v1/cards/${facts.counts.example.area_id}.json`;
const exampleCard = JSON.parse(await read(exampleCardPath));
const imageDigests = {
  '../submission/screens/initial-1440.png': '91beaae9730178bfc4c0f5a4d39bd1f63be2664e16e65590dd94c3274c44980f',
  '../submission/screens/card-1440.png': 'ec30d43604414db87a30d84054e8f4ecc2df4e5246460cd8e958e75904fde511',
};
const sourceNumbers = new Map();
for (const [index, line] of sources.split('\n').entries()) {
  const match = line.match(/^(.*)<!-- number: ([\w-]+)=([^ ]+) -->$/);
  if (!match) continue;
  const [, evidence, id, value] = match;
  assert.ok(!sourceNumbers.has(id), `Duplicate source number: ${id}`);
  assert.ok(sources.includes(`<a id="${id}"></a>`), `Missing source anchor: ${id}`);
  assert.ok(evidence.normalize('NFKC').match(/\d[\d,.]*/g)?.includes(value),
    `SOURCES.md:${index + 1} does not contain ${value}`);
  sourceNumbers.set(id, { value, line: index + 1 });
}
const row = [];
const formChars = {};
const attr = (attributes, name) => attributes.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];

function checkValue(path, text, format) {
  const value = path.split('.').reduce((parent, key) => {
    assert.ok(parent != null && Object.hasOwn(parent, key), `Unknown facts path: ${path}`);
    return parent[key];
  }, facts);
  assert.ok(['number', 'string'].includes(typeof value), `Non-scalar facts path: ${path}`);
  if (format === 'paper') {
    assert.match(String(value), /\bA4\b/);
    assert.equal(text, 'A4', path);
  } else if (format === 'width-key') {
    assert.equal(text, path.match(/\boverflow_(\d+)_px$/)?.[1], path);
  } else if (format === 'datum') {
    assert.equal(text, String(value).match(/\bJGD\d+\b/)?.[0], path);
  } else if (format === 'date') {
    assert.equal(text, String(value).match(/^\d{4}-\d{2}-\d{2}(?=T)/)?.[0], path);
  } else {
    assert.equal(format, undefined, `Unknown number format: ${format}`);
    const allowed = [String(value)];
    if (typeof value === 'number') allowed.push(value.toLocaleString('en-US'));
    assert.ok(allowed.includes(text), `${path}: found '${text}', expected ${allowed.join(' or ')}`);
  }
  return value;
}

function record(location, text, path, format, display = text) {
  const value = checkValue(path, text, format);
  row.push([location, display, `submission/facts.json · \`${path}\``, value]);
}

function recordSource(location, text, id, display) {
  const source = sourceNumbers.get(id);
  assert.ok(source, `${location}: unknown external source ${id}`);
  assert.equal(text, source.value, `${location}: SOURCES.md:${source.line}`);
  row.push([location, display, `[SOURCES.md L${source.line}](SOURCES.md#${id})`, source.value]);
}

function recordApi(location, text, id, display) {
  assert.equal(id, 'example-nearest-meters', `${location}: unknown API reference`);
  const { points, summary } = exampleCard;
  assert.equal(exampleCard.data_version.id, facts.data_version.id);
  assert.equal(summary.area_id, facts.counts.example.area_id);
  assert.deepEqual(summary.conditions, facts.assumptions.conditions);
  assert.equal(points.length, facts.counts.example.count);
  const ids = points.map(point => point.crash_id);
  assert.equal(new Set(ids).size, points.length);
  assert.deepEqual(ids.sort(), [...summary.crash_ids].sort());
  assert.ok(points.length >= 2 && points.every(({ lat, lon }) =>
    Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lon) && Math.abs(lon) <= 180));

  const radians = degrees => degrees * Math.PI / 180;
  const earthRadiusMeters = 6_371_008.8;
  let nearest = Infinity;
  for (const [index, a] of points.entries()) {
    for (const b of points.slice(index + 1)) {
      const haversine = Math.sin(radians(b.lat - a.lat) / 2) ** 2
        + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lon - a.lon) / 2) ** 2;
      const distance = 2 * earthRadiusMeters * Math.asin(Math.min(1, Math.sqrt(haversine)));
      nearest = Math.min(nearest, distance);
    }
  }
  const roundedMeters = Math.round(nearest);
  assert.equal(text, String(roundedMeters), `${location}: nearest distance from ${exampleCardPath}`);
  row.push([location, display, `[配布カルテ](../${exampleCardPath}) · \`points\` の最短距離`, roundedMeters]);
}

function parseReference(reference) {
  const [, text, path, format] = reference.match(/^([^=]+)=([\w.]+)(?:\|([\w-]+))?$/) ?? [];
  assert.ok(text && path, `Malformed reference: ${reference}`);
  return { text, path, format };
}

const sections = [...html.matchAll(/<section class="slide" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
assert.ok(sections.length, 'No slide sections found');
const auditedImages = new Set();
for (const [index, [, id, body]] of sections.entries()) {
  const location = `p${index + 1}`;
  const remaining = body.replace(/<img\b([^>]+)>|<(\w+)\b([^>]*\bdata-(?:fact|source|api|page)="[^"]+"[^>]*)>([^<]*)<\/\2>/g,
    (match, imageAttributes, tag, textAttributes, text, offset) => {
      if (imageAttributes) {
        const image = attr(imageAttributes, 'src');
        assert.ok(Object.hasOwn(imageDigests, image), `${location}: unaudited screenshot ${image}`);
        auditedImages.add(image);
        const references = attr(imageAttributes, 'data-image-facts')?.split(/\s+/) ?? [];
        for (const reference of references) {
          const { text, path, format } = parseReference(reference);
          record(`${location}（画面引用）`, text, path, format);
        }
        assert.doesNotMatch(attr(imageAttributes, 'alt') ?? '', /\d/, `${location}: untracked image alt number`);
        return '';
      }
      const path = attr(textAttributes, 'data-fact');
      const source = attr(textAttributes, 'data-source');
      const api = attr(textAttributes, 'data-api');
      const page = attr(textAttributes, 'data-page');
      const suffix = body.slice(offset + match.length).match(/^(?:年(?:度|発生|本票|版)?|ファイル|枚|頁|件|行|校区|箇所|小学校区|試験|px|m)/)?.[0] ?? '';
      assert.equal([path, source, api, page].filter(Boolean).length, 1, `${location}: expected one numeric reference`);
      if (path) {
        record(location, text, path, attr(textAttributes, 'data-format'), text + suffix);
        const also = attr(textAttributes, 'data-also')?.split(/\s+/) ?? [];
        for (const other of also) record(location, text, other, attr(textAttributes, 'data-format'), text + suffix);
      } else if (source) {
        recordSource(location, text, source, text + suffix);
      } else if (page) {
        const target = sections.findIndex(([, slideId]) => slideId === page) + 1;
        assert.ok(target && String(target) === text && suffix === '頁', `${location}: invalid page reference #${page}`);
        row.push([location, text + suffix, `[index.html](index.html#${page}) · スライドの順序`, target]);
      } else {
        recordApi(location, text, api, text + suffix);
      }
      return '';
    });
  const plain = remaining.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(plain, /[0-9０-９]/, `${location} (${id}): untracked visible number`);
}

for (const src of auditedImages) {
  const bytes = await readFile(new URL(src, new URL('deck/index.html', root)));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), imageDigests[src], `Recheck numeric text in ${src}`);
}

const fields = [...form.matchAll(/^## (.+)\n\n([\s\S]+?)\n\n（字数：(\d+)字、空白込み）\n<!-- facts:\s*([^\n]*?)\s*-->$/gm)];
assert.deepEqual(fields.map(([, label]) => label), ['作品概要', '実用度', '完成度', '挑戦度']);
for (const [, label, paragraph, claimed, references] of fields) {
  const length = [...paragraph].length;
  assert.ok(length <= 200 && length === Number(claimed), `${label}: counted ${length} characters`);
  formChars[label] = length;
  const displayed = [...paragraph.matchAll(/A4|[0-9０-９]+(?::\d{2}|(?:,\d{3})+)?/g)].map(match => match[0]);
  const expected = references.trim() ? references.trim().split(/\s+/).map(parseReference) : [];
  assert.deepEqual(displayed, expected.map(item => item.text), `${label}: untracked number or out-of-order reference`);
  for (const { text, path, format } of expected) record(label, text, path, format);
}

const marker = /<!-- ledger:start -->[\s\S]*?<!-- ledger:end -->/;
assert.match(ledger, marker, 'Missing ledger markers');
const table = [
  '<!-- ledger:start -->',
  '| 頁・応募欄 | 資料での書き方 | 照合元 | 照合値 |',
  '| --- | --- | --- | --- |',
  ...row.map(([location, text, reference, value]) => `| ${location} | ${text} | ${reference} | \`${JSON.stringify(value)}\` |`),
  '<!-- ledger:end -->',
].join('\n');
const updated = ledger.replace(marker, () => table);
if (process.argv.includes('--write')) await writeFile(new URL('deck/NUMBERS.md', root), updated);
else assert.ok(updated === ledger, 'NUMBERS.md differs from the checked values. Run node deck/check-numbers.mjs --write.');
console.log(JSON.stringify({
  numbers: { total: row.length, matched: row.length },
  form_chars: formChars,
}, null, 2));
