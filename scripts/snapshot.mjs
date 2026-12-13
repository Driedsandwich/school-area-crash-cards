import { readFile } from 'node:fs/promises';
import { loadAreas, loadCrashes, sha256 } from '../packages/crash-core/src/index.ts';
import { envelope } from '../src/calculator.mjs';

const root = new URL('../', import.meta.url);
export const manifest = JSON.parse(await readFile(new URL('data/manifests/source-manifest.json', root), 'utf8'));
const definitions = [
  ['honhyo_2025.csv', '2025', '警察庁「交通事故統計情報のオープンデータ」2025年本票',
    'https://www.npa.go.jp/publications/statistics/koutsuu/opendata/2025/opendata_2025.html', '高松市抽出、座標変換、集計'],
  ['A27-23_37_GML.zip', '2023', '国土交通省「国土数値情報（小学校区）」2023年度',
    manifest.terms.a27.url, '高松市抽出、空間照合、描画'],
  ['A32-23_37_GML.zip', '2023', '国土交通省「国土数値情報（中学校区）」2023年度',
    manifest.terms.a32.url, '高松市抽出、空間照合、描画'],
];
const sources = definitions.map(([id, version, title, page_url, processing]) => {
  const source = manifest.sources.find(item => item.name === id);
  return {
    id, version, title, page_url, processing, url: source.url, retrieved_at: source.retrieved_at,
    sha256: source.sha256, sha256_prefix: source.sha256.slice(0, 12),
    terms_urls: source.terms.map(rule => manifest.terms[rule].url),
  };
});
const coreSource = ({ id, version, url, sha256 }) => ({ id, version, url, sha256 });
const release = {
  sources,
  data_version: {
    id: `takamatsu-${sources.map(s => s.sha256_prefix).join('-')}`,
    files: sources.map(({ id, retrieved_at, sha256_prefix }) => ({ id, retrieved_at, sha256_prefix })),
  },
};

async function input(name) {
  const path = `packages/crash-core/data/${name}`;
  const bytes = await readFile(new URL(path, root));
  const expected = manifest.artifacts.find(item => item.path === path);
  if (!expected || bytes.length !== expected.bytes || sha256(bytes) !== expected.sha256) {
    throw new Error(`Input integrity check failed: ${path}`);
  }
  return bytes;
}

export async function readInputs() {
  const [npa, esSource, jhSource] = sources;
  const name = 'takamatsu-honhyo-2025.cp932.csv';
  const crashes = loadCrashes(await input(name), {
    file_year: 2025, prefecture_code: '81', municipality_code: '201',
    source: { id: name, version: '2025 (高松市抽出)', url: npa.url },
    upstream_sources: [coreSource(npa)],
  });
  async function boundaries(prefix, kind, original) {
    const id = `takamatsu-${prefix}-2023.geojson`;
    return loadAreas((await input(id)).toString('utf8'), kind, {
      municipality_code: '37201', source: { id, version: '2023', url: original.url },
      upstream_sources: [coreSource(original)],
    });
  }
  const [es, jh] = await Promise.all([boundaries('A27', 'es', esSource), boundaries('A32', 'jh', jhSource)]);
  return { crashes, es, jh };
}

export function makePayloads({ crashes, es, jh }) {
  const scope = { ...crashes.scope, municipality: '高松市', prefecture: '香川県', jis_municipality_code: '37201' };
  const area_inputs = {};
  const areas = [];
  for (const { areas: entries, kind, ...metadata } of [es, jh]) {
    area_inputs[kind] = metadata;
    for (const { polygons, ...entry } of entries) {
      areas.push({ ...entry, geometry: { type: 'MultiPolygon', coordinates: polygons } });
    }
  }
  // Only fields used for calculating cards or showing their evidence are shipped.
  const rows = crashes.crashes.map(({ crash_id, occurred, weekday, holiday, lat, lon, ped, bicycle, ebike, deaths, source_id }) => ({
    crash_id, occurred, weekday, holiday, lat, lon, ped, bicycle, ebike, fatal: deaths > 0, source_id,
  }));
  return {
    areasPayload: {
      ...envelope(release, null, { area_ids: areas.map(area => area.area_id) }),
      scope: { jis_municipality_code: scope.jis_municipality_code, municipality: scope.municipality }, area_inputs, areas,
    },
    crashesPayload: {
      ...envelope(release, null, { crash_ids: rows.map(row => row.crash_id).sort() }),
      scope, input_sources: crashes.sources, input_stats: crashes.stats,
      coverage: {
        file_years: crashes.file_years, nominal_occurrence_years: crashes.nominal_occurrence_years,
        observed_occurrence_years: crashes.observed_occurrence_years,
      },
      crashes: rows,
    },
  };
}
