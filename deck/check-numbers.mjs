import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const [factsText, html, form, ledger, readme, notices] = await Promise.all([
  'submission/facts.json', 'deck/index.html', 'deck/FORM_FIELDS.md', 'deck/NUMBERS.md',
  'README.md', 'THIRD_PARTY_NOTICES.md',
].map(read));
const facts = JSON.parse(factsText);
const imageDigests = {
  '../submission/screens/initial-1440.png': '91beaae9730178bfc4c0f5a4d39bd1f63be2664e16e65590dd94c3274c44980f',
  '../submission/screens/card-1440.png': 'ec30d43604414db87a30d84054e8f4ecc2df4e5246460cd8e958e75904fde511',
};
const citations = {
  npaTerms: { text: '1.0', quote: '公共データ利用規約（第1.0版）' },
  mlitTerms: { text: '4.0', quote: 'CC_BY_4.0（一部制限）' },
  municipalTerms: { text: '2.', quote: '2.なし' },
};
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
  row.push([location, display, path, value]);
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
  const remaining = body.replace(/<img\b([^>]+)>|<(\w+)\b([^>]*\bdata-(?:fact|citation)="[^"]+"[^>]*)>([^<]*)<\/\2>/g,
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
      if (path) {
        const suffix = body.slice(offset + match.length).match(/^(?:年(?:度|発生|本票)?|ファイル|枚|頁|件|行|校区|試験|px|m)/)?.[0] ?? '';
        record(location, text, path, attr(textAttributes, 'data-format'), text + suffix);
        const also = attr(textAttributes, 'data-also')?.split(/\s+/) ?? [];
        for (const other of also) record(location, text, other, attr(textAttributes, 'data-format'), text + suffix);
      } else {
        const citation = citations[attr(textAttributes, 'data-citation')];
        assert.ok(citation && text === citation.text, `${location}: unrecognized quoted identifier`);
        assert.ok([readme, notices].some(source => source.includes(citation.quote)), citation.quote);
        assert.ok(body.replace(/<[^>]+>/g, '').includes(citation.quote), `${location}: incomplete quoted identifier`);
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

const fields = [...form.matchAll(/^## (.+)\n\n([\s\S]+?)\n\n（字数：(\d+)字、空白を除く）\n<!-- facts:\s*([^\n]*?)\s*-->$/gm)];
assert.deepEqual(fields.map(([, label]) => label), ['作品概要', '実用度', '完成度', '挑戦度']);
for (const [, label, paragraph, claimed, references] of fields) {
  const length = [...paragraph.replace(/\s/gu, '')].length;
  assert.ok(length <= 200 && length === Number(claimed), `${label}: counted ${length} characters`);
  formChars[label] = length;
  const displayed = [...paragraph.matchAll(/A4|\d+(?::\d{2}|(?:,\d{3})+)?/g)].map(match => match[0]);
  const expected = references.trim() ? references.trim().split(/\s+/).map(parseReference) : [];
  assert.deepEqual(displayed, expected.map(item => item.text), `${label}: untracked number or out-of-order reference`);
  for (const { text, path, format } of expected) record(label, text, path, format);
}

const marker = /<!-- ledger:start -->[\s\S]*?<!-- ledger:end -->/;
assert.match(ledger, marker, 'Missing ledger markers');
const table = [
  '<!-- ledger:start -->',
  '| 頁・応募欄 | 資料での書き方 | submission/facts.json の欄の道 | 欄の値 |',
  '| --- | --- | --- | --- |',
  ...row.map(([location, text, path, value]) => `| ${location} | ${text} | \`${path}\` | \`${JSON.stringify(value)}\` |`),
  '<!-- ledger:end -->',
].join('\n');
const updated = ledger.replace(marker, () => table);
if (process.argv.includes('--write')) await writeFile(new URL('deck/NUMBERS.md', root), updated);
else assert.ok(updated === ledger, 'NUMBERS.md differs from the checked values. Run node deck/check-numbers.mjs --write.');
const fixed = ledger.split('## 改訂原稿との差分')[1]?.match(/^\| (?!原稿 |---).+/gm)?.length ?? 0;
console.log(JSON.stringify({
  numbers: { total: row.length, matched: row.length, fixed_from_draft: fixed },
  form_chars: formChars,
}, null, 2));
