import { readFile, readdir, stat } from 'node:fs/promises';
import { beforeAll, expect, test } from 'vitest';
import { assignCrashes, matchesConditions, inspectionCard, sha256 } from '../packages/crash-core/src/index.ts';
import { makeReport } from '../packages/crash-core/test/integration/report-lib.ts';
import { createCalculator, DEFAULT_CONDITIONS } from '../site/assets/calculator.js';
import { serve } from '../scripts/serve.mjs';
import { makePayloads, readInputs, manifest } from '../scripts/snapshot.mjs';

const root = new URL('../', import.meta.url);
const api = new URL('site/api/v1/', root);
const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const apiJson = async path => JSON.parse(await readFile(new URL(path, api), 'utf8'));
let inputs, areas, crashes, index, ranking, calculator, assignment;

beforeAll(async () => {
  [inputs, areas, crashes, index, ranking] = await Promise.all([
    readInputs(), apiJson('areas.json'), apiJson('crashes.json'), apiJson('index.json'), apiJson('ranking.json'),
  ]);
  calculator = createCalculator(areas, crashes);
  assignment = { es: assignCrashes(inputs.crashes, inputs.es), jh: assignCrashes(inputs.crashes, inputs.jh) };
}, 60_000);

test('all 72 static cards equal the browser bundle and unmodified core on the raw extract', async () => {
  await Promise.all(areas.areas.map(async area => {
    const actual = await apiJson(index.cards[area.area_id]);
    const browserCard = calculator.card(area.area_id);
    expect(actual).toEqual(browserCard);
    const { api_version, data_version, sources, evidence_ids, points, ...coreCard } = browserCard;
    expect(coreCard).toEqual(inspectionCard(assignment[area.kind], area.area_id));
    expect(points.map(point => point.crash_id)).toEqual(coreCard.summary.crash_ids);
    expect(evidence_ids.area_ids).toEqual([area.area_id]);
    expect(actual.data_version).toEqual(index.data_version);
    expect(actual.sources).toEqual(index.sources);
  }));
}, 60_000);

test('changed browser conditions use the same calculation as the unmodified core', () => {
  const ids = [inputs.es.areas[0].area_id, inputs.jh.areas[0].area_id];
  const cases = [
    { ...DEFAULT_CONDITIONS, weekdays_only: false, modes: ['ped'], time_bands: [{ id: 'full', start: '00:00', end: '24:00' }] },
    { ...DEFAULT_CONDITIONS, years: { from: 2024, to: 2024 }, time_bands: DEFAULT_CONDITIONS.time_bands.slice(0, 1) },
    { ...DEFAULT_CONDITIONS, years: { from: 2026, to: 2026 } },
    { ...DEFAULT_CONDITIONS, modes: [] },
  ];
  for (const conditions of cases) {
    for (const id of ids) {
      const actual = calculator.card(id, conditions);
      const direct = inspectionCard(assignment[id.split(':')[0]], id, conditions);
      expect(actual.summary).toEqual(direct.summary);
      expect(actual.conditions).toEqual(conditions);
    }
  }
  expect(calculator.card(ids[0], cases[1]).summary.status).toBe('partial');
  expect(calculator.card(ids[0], cases[2]).summary.count).toBeNull();
  expect(calculator.card(ids[0], cases[3]).summary.count).toBe(0);
});

test('raw city counts and missing assignments match the preparation report and API', async () => {
  const historical = await json('packages/crash-core/test/integration/city-report.json');
  const measured = makeReport(inputs.crashes, inputs.es, inputs.jh);
  expect(measured).toEqual(historical);
  expect(measured.input_stats.loaded_rows).toBe(1432);
  expect(measured.input_stats.no_coordinate).toBe(0);
  expect(ranking.matched_city).toBe(176);
  expect(ranking.matched_city).toBe(inputs.crashes.crashes.filter(crash => matchesConditions(crash, DEFAULT_CONDITIONS)).length);
  for (const [kind, count, statuses] of [
    ['es', 50, { assigned: 173, boundary: 3, unassigned: 0, no_coordinate: 0, multiple: 0 }],
    ['jh', 22, { assigned: 164, boundary: 2, unassigned: 0, no_coordinate: 0, multiple: 10 }],
  ]) {
    expect(measured[kind].statuses).toEqual(statuses);
    expect(ranking.groups[kind]).toHaveLength(count);
    expect(ranking.groups[kind].reduce((sum, area) => sum + area.count, 0)).toBe(statuses.assigned);
    expect(ranking.groups[kind].slice(0, 5).map(area => [area.area_id, area.count])).toEqual(
      historical[kind].top5.map(area => [area.area_id, area.count]),
    );
    for (const key of ['boundary', 'unassigned', 'no_coordinate', 'multiple']) {
      expect(ranking.gaps_by_kind[kind][key]).toBe(statuses[key]);
    }
  }
  expect(ranking).toEqual(calculator.ranking());
}, 60_000);

test('the source manifest pins original and recovered data and quotes the local terms', async () => {
  const core = await json('packages/crash-core/data/manifest.json');
  for (const source of core.sources) {
    const pinned = manifest.sources.find(item => item.name === source.name);
    expect(pinned).toMatchObject(source);
    expect(pinned.terms.every(key => manifest.terms[key]?.url.startsWith('https://'))).toBe(true);
  }
  const extracted = manifest.artifacts.find(item => item.path.endsWith('takamatsu-honhyo-2025.cp932.csv'));
  expect(sha256(await readFile(new URL(extracted.path, root)))).toBe(extracted.sha256);
  expect(manifest.terms.municipality.quoted_cells).toMatchObject({ B1298: '37201', E1298: 'オープンデータ公開', I1298: 'オープンデータ公開' });
  expect(manifest.terms.a27.quotes).toContain('オープンデータ（CC_BY_4.0（一部制限））');
});

test('both copies of the distributed data come from the pinned input and minimize crash attributes', async () => {
  const made = makePayloads(inputs);
  for (const [file, value] of [['areas.json', areas], ['crashes.json', crashes]]) {
    const copy = await readFile(new URL(`data/processed/${file}`, root));
    expect(copy.equals(await readFile(new URL(file, api)))).toBe(true);
    expect(value.conditions).toBeNull();
    expect(value.data_version).toEqual(index.data_version);
    expect(value.sources).toEqual(index.sources);
  }
  expect(areas).toEqual(made.areasPayload);
  expect(crashes).toEqual(made.crashesPayload);
  expect(Object.keys(crashes.crashes[0]).sort()).toEqual([
    'bicycle', 'crash_id', 'ebike', 'fatal', 'holiday', 'lat', 'lon', 'occurred', 'ped', 'source_id', 'weekday',
  ]);
});

test('API discovers all files under a repository URL and OpenAPI describes GET only', async () => {
  const files = await readdir(new URL('cards/', api));
  expect(files.sort()).toEqual(Object.keys(index.cards).map(id => `${id}.json`).sort());
  const openapi = await json('site/openapi.json');
  expect(openapi.openapi).toBe('3.1.0');
  expect(openapi.servers).toEqual([{ url: 'https://driedsandwich.github.io/school-area-crash-cards/api/v1' }]);
  for (const path of Object.values(openapi.paths)) expect(Object.keys(path)).toEqual(['get']);
  const origin = new URL('https://example.test/school-area-crash-cards/api/v1/index.json');
  for (const path of [...Object.values(index.endpoints), ...Object.values(index.cards), ...Object.values(index.documentation)]) {
    expect(new URL(path, origin).pathname.startsWith('/school-area-crash-cards/')).toBe(true);
    expect((await stat(new URL(path, api))).isFile()).toBe(true);
  }
  for (const [file, idType] of [['index.json', 'area_ids'], ['areas.json', 'area_ids'], ['crashes.json', 'crash_ids'], ['ranking.json', 'crash_ids']]) {
    const payload = await apiJson(file);
    expect(payload.evidence_ids[idType].length).toBeGreaterThan(0);
    expect(payload.data_version.files).toHaveLength(3);
    for (const source of payload.data_version.files) {
      expect(source.sha256_prefix).toMatch(/^[a-f0-9]{12}$/);
      expect(Number.isFinite(Date.parse(source.retrieved_at))).toBe(true);
    }
  }
});

test('the repository-prefixed server returns the custom 404 for both GET and HEAD', async () => {
  const { server, url } = await serve();
  try {
    const path = new URL('api/v1/cards/missing.json', url);
    const [get, head] = await Promise.all([fetch(path), fetch(path, { method: 'HEAD' })]);
    for (const response of [get, head]) {
      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    }
    expect(await get.text()).toBe(await readFile(new URL('site/404.html', root), 'utf8'));
    expect(await head.text()).toBe('');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('distributed static site and processed data are at most 20 MB', async () => {
  async function bytes(dir) {
    const files = await readdir(dir, { withFileTypes: true });
    const sizes = await Promise.all(files.map(entry => {
      if (entry.isDirectory()) return bytes(new URL(`${entry.name}/`, dir));
      return stat(new URL('./' + encodeURIComponent(entry.name), dir)).then(file => file.size);
    }));
    return sizes.reduce((sum, size) => sum + size, 0);
  }
  expect(await bytes(new URL('site/', root)) + await bytes(new URL('data/processed/', root))).toBeLessThanOrEqual(20_000_000);
});
