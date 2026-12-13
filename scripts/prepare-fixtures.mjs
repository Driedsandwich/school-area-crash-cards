import { readFile, writeFile } from 'node:fs/promises';
import iconv from 'iconv-lite';

const fixtures = new URL('../packages/crash-core/test/fixtures/', import.meta.url);
const text = await readFile(new URL('crashes.utf8.csv', fixtures), 'utf8');
const bytes = iconv.encode(text, 'cp932');
if (iconv.decode(bytes, 'cp932') !== text) throw new Error('CP932 fixture round-trip failed');
await writeFile(new URL('crashes.cp932.csv', fixtures), bytes);
