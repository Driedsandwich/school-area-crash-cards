import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifestFile = join(root, 'packages/crash-core/data/manifest.json');
const { sources, artifacts } = JSON.parse(await readFile(manifestFile, 'utf8'));
const names = new Set([
  'honhyo_2025.csv', 'A27-23_37_GML.zip', 'A32-23_37_GML.zip',
  'R5_Terms_of_use_municipality_data.xlsx', 'codebook_2025.xlsx', 'fileteigisyo_2025.xlsx',
]);
const [arg, directory] = process.argv.slice(2);
if (arg && (arg !== '--raw-dir' || !directory)) {
  throw new Error('Usage: npm run prepare:data -- [--raw-dir directory]');
}
const raw = directory ? resolve(directory) : join(root, '.raw-cache');
if (!directory) await mkdir(raw, { recursive: true });
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const verify = (bytes, item) => {
  const sha256 = digest(bytes);
  if (sha256 !== item.sha256 || bytes.length !== item.bytes) {
    throw new Error(`Integrity check failed for ${item.name ?? item.path} (${bytes.length} bytes, SHA-256 ${sha256})`);
  }
  return sha256;
};

const receipts = [];
for (const source of sources.filter(item => names.has(item.name))) {
  const path = join(raw, source.name);
  let bytes;
  let retrievedAt;
  if (directory) {
    bytes = await readFile(path);
    retrievedAt = (await stat(path)).mtime.toISOString();
  } else {
    const response = await fetch(source.url, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${source.url}`);
    bytes = Buffer.from(await response.arrayBuffer());
    retrievedAt = new Date().toISOString();
  }
  const sha256 = verify(bytes, source);
  if (!directory) await writeFile(path, bytes);
  receipts.push({ name: source.name, url: source.url, bytes: bytes.length, sha256,
    [directory ? 'local_file_mtime' : 'retrieved_at']: retrievedAt });
  console.log(`Verified ${source.name} ${sha256}`);
}

const core = join(root, 'packages/crash-core');
const tsx = createRequire(import.meta.url).resolve('tsx/cli');
const run = spawnSync(process.execPath, [tsx, join(core, 'scripts/prepare-data.ts'), raw], { stdio: 'inherit' });
if (run.error) throw run.error;
if (run.status !== 0) throw new Error(`prepare-data.ts exited with ${run.status}`);
for (const artifact of artifacts) {
  console.log(`Verified ${artifact.path} ${verify(await readFile(join(core, artifact.path)), artifact)}`);
}
const output = join(root, '.checks');
await mkdir(output, { recursive: true });
await writeFile(join(output, 'source-recheck.json'), JSON.stringify({ files: receipts }, null, 2) + '\n');
