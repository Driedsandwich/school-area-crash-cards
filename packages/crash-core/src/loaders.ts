import { createHash } from 'node:crypto';
import iconv from 'iconv-lite';
import Papa from 'papaparse';
import type { AreaDataset, AreaKind, Area, Crash, CrashDataset, DataSource, Polygon } from './types.js';

export const sha256 = (bytes: Uint8Array | string): string => createHash('sha256').update(bytes).digest('hex');
const norm = (s: string): string => s.replace(/[\s\uFEFF]/gu, '');
const field = (r: Record<string, string>, k: string): string => r[norm(k)] ?? '';
function integer(value: string, label: string, min: number, max: number): number {
  if (!/^\d+$/.test(value)) throw new Error(`Invalid ${label}: ${value}`);
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`Invalid ${label}: ${value}`);
  return n;
}
/** NPA packed DMS: DDMMSSsss or DDDMMSSsss. Never pad malformed coordinates. */
export function parseDms(raw: string, axis: 'lat' | 'lon'): number | null {
  const length = axis === 'lat' ? 9 : 10;
  if (!new RegExp(`^\\d{${length}}$`).test(raw) || /^0+$/.test(raw)) return null;
  const degreeDigits = length - 7;
  const deg = Number(raw.slice(0, degreeDigits));
  const min = Number(raw.slice(degreeDigits, degreeDigits + 2));
  const sec = Number(raw.slice(degreeDigits + 2)) / 1000;
  const max = axis === 'lat' ? 90 : 180;
  if (min >= 60 || sec >= 60 || deg > max || (deg === max && (min > 0 || sec > 0))) return null;
  return deg + min / 60 + sec / 3600;
}
export interface CrashOptions {
  file_year: number; prefecture_code: string; municipality_code?: string;
  source?: { id?: string; version?: string; url?: string | null };
  upstream_sources?: DataSource[];
}
const required = ['都道府県コード','警察署等コード','本票番号','市区町村コード',
  '発生日時年','発生日時月','発生日時日','発生日時時','発生日時分','曜日(発生年月日)','祝日(発生年月日)',
  '地点緯度（北緯）','地点経度（東経）','当事者種別（当事者A）','当事者種別（当事者B）','死者数','負傷者数'];
export function loadCrashes(csvBytes: Uint8Array, opts: CrashOptions): CrashDataset {
  integer(String(opts.file_year), 'file_year', 1900, 9999);
  if (!/^\d{2}$/.test(opts.prefecture_code)) throw new Error('prefecture_code must be a 2-digit NPA code');
  if (opts.municipality_code !== undefined && !/^\d{3}$/.test(opts.municipality_code)) throw new Error('municipality_code must be 3 digits');
  const decoded = iconv.decode(Buffer.from(csvBytes), 'cp932');
  const parsed = Papa.parse<Record<string, string>>(decoded, { header: true, skipEmptyLines: 'greedy', transformHeader: norm });
  if (parsed.errors.length) throw new Error(`CSV parse error: ${JSON.stringify(parsed.errors.slice(0, 3))}`);
  for (const h of required) if (!parsed.meta.fields?.includes(h)) throw new Error(`Missing column: ${h}`);
  const source: DataSource = { id: opts.source?.id ?? `honhyo-${opts.file_year}`, version: opts.source?.version ?? String(opts.file_year), url: opts.source?.url ?? null, sha256: sha256(csvBytes) };
  const prefRows = parsed.data.filter(r => field(r, '都道府県コード') === opts.prefecture_code);
  const rows = prefRows.filter(r => !opts.municipality_code || field(r, '市区町村コード') === opts.municipality_code);
  const ids = new Set<string>();
  const crashes = rows.map((r): Crash => {
    const get = (k: string) => field(r, k);
    const pref = get('都道府県コード'), station = get('警察署等コード'), number = get('本票番号');
    if (!/^\d{3}$/.test(station) || !/^\d{4}$/.test(number)) throw new Error('Invalid station or crash number');
    const crash_id = `${opts.file_year}:${pref}:${station}:${number}`;
    if (ids.has(crash_id)) throw new Error(`Duplicate crash_id: ${crash_id}`);
    ids.add(crash_id);
    const year = integer(get('発生日時年'), 'year', 1900, 9999);
    const month = integer(get('発生日時月'), 'month', 1, 12), day = integer(get('発生日時日'), 'day', 1, 31);
    const hour = integer(get('発生日時時'), 'hour', 0, 23), minute = integer(get('発生日時分'), 'minute', 0, 59);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new Error(`Invalid date: ${crash_id}`);
    const raw_lat = get('地点緯度（北緯）'), raw_lon = get('地点経度（東経）');
    const lat = parseDms(raw_lat, 'lat'), lon = parseDms(raw_lon, 'lon');
    const valid = lat !== null && lon !== null;
    const party_a_type = get('当事者種別（当事者A）'), party_b_type = get('当事者種別（当事者B）');
    if (![party_a_type, party_b_type].every(x => /^\d{2}$/.test(x))) throw new Error(`Invalid party code: ${crash_id}`);
    const has = (code: string) => party_a_type === code || party_b_type === code;
    return { crash_id, source_id: source.id, file_year: opts.file_year, occurred: { year, month, day, hour, minute },
      weekday: integer(get('曜日(発生年月日)'), 'weekday', 1, 7), holiday: integer(get('祝日(発生年月日)'), 'holiday', 1, 3),
      lat: valid ? lat : null, lon: valid ? lon : null, raw_lat, raw_lon,
      coordinate_status: valid ? 'valid' : /^0+$/.test(raw_lat) || /^0+$/.test(raw_lon) ? 'zero' : 'invalid',
      prefecture_code: pref, municipality_code: get('市区町村コード'), party_a_type, party_b_type,
      ped: has('61'), bicycle: has('51'), ebike: has('52'),
      deaths: integer(get('死者数'), 'deaths', 0, 999), injuries: integer(get('負傷者数'), 'injuries', 0, 999) };
  });
  return { crashes, sources: [source, ...(opts.upstream_sources ?? [])], file_years: [opts.file_year], nominal_occurrence_years: [opts.file_year],
    observed_occurrence_years: [...new Set(crashes.map(c => c.occurred.year))].sort((a,b) => a-b),
    scope: { prefecture_code: opts.prefecture_code, municipality_code: opts.municipality_code ?? null },
    stats: { input_rows: parsed.data.length, prefecture_rows: prefRows.length, loaded_rows: crashes.length, no_coordinate: crashes.filter(c => c.lat === null).length } };
}

export interface AreaOptions { municipality_code?: string; source?: { id?: string; version?: string; url?: string | null }; upstream_sources?: DataSource[] }
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected object');
  return value as Record<string, unknown>;
}
function polygons(value: unknown): Polygon[] {
  if (!Array.isArray(value) || !value.length) throw new Error('Empty polygon geometry');
  for (const poly of value) {
    if (!Array.isArray(poly) || !poly.length) throw new Error('Empty polygon');
    for (const ring of poly) {
      if (!Array.isArray(ring) || ring.length < 4) throw new Error('Ring requires 4 positions');
      for (const p of ring) if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite) || Math.abs(p[0]) > 180 || Math.abs(p[1]) > 90) throw new Error('Invalid lon/lat position');
      if (ring[0][0] !== ring.at(-1)[0] || ring[0][1] !== ring.at(-1)[1]) throw new Error('Ring must be closed');
    }
  }
  return value as Polygon[];
}
export function loadAreas(geojson: unknown, kind: AreaKind, opts: AreaOptions = {}): AreaDataset {
  if (kind !== 'es' && kind !== 'jh') throw new Error('kind must be es or jh');
  const raw = typeof geojson === 'string' ? geojson : JSON.stringify(geojson);
  const root = object(typeof geojson === 'string' ? JSON.parse(geojson) : geojson);
  if (root.type !== 'FeatureCollection' || !Array.isArray(root.features)) throw new Error('Expected GeoJSON FeatureCollection');
  let crs = 'OGC:CRS84';
  if (root.crs) {
    const name = String(object(object(root.crs).properties).name);
    if (!/(?:EPSG(?:::|:)(?:6668|4326)$|CRS84$)/.test(name)) throw new Error(`Unsupported CRS: ${name}`);
    crs = name;
  }
  const source: DataSource = { id: opts.source?.id ?? `${kind}-areas`, version: opts.source?.version ?? 'unspecified', url: opts.source?.url ?? null, sha256: sha256(raw) };
  const prefix = kind === 'es' ? 'A27' : 'A32';
  const grouped = new Map<string, Area>();
  for (const value of root.features) {
    const feature = object(value), props = object(feature.properties);
    const municipality_code = String(props[`${prefix}_001`] ?? '');
    if (opts.municipality_code && municipality_code !== opts.municipality_code) continue;
    const school_code = String(props[`${prefix}_003`] ?? ''), name = String(props[`${prefix}_004`] ?? '');
    if (!/^\d{5}$/.test(municipality_code) || !school_code || !name) throw new Error('Missing/invalid area attributes');
    const g = object(feature.geometry);
    if (g.type !== 'Polygon' && g.type !== 'MultiPolygon') throw new Error('Only Polygon and MultiPolygon are supported');
    const ps = polygons(g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
    const area_id = `${kind}:${municipality_code}:${school_code}`;
    const existing = grouped.get(area_id);
    if (existing) {
      if (existing.name !== name) throw new Error(`Conflicting names for ${area_id}`);
      existing.polygons.push(...structuredClone(ps));
    } else grouped.set(area_id, { area_id, school_code, name, municipality_code, kind, polygons: structuredClone(ps), source_id: source.id });
  }
  return { areas: [...grouped.values()].sort((a,b) => a.area_id.localeCompare(b.area_id)), kind, crs, input_features: root.features.length, sources: [source, ...(opts.upstream_sources ?? [])] };
}
