const ref = name => ({ $ref: `#/components/schemas/${name}` });
const text = { type: 'string' };
const count = { type: 'integer', minimum: 0 };
const nullableCount = { ...count, type: ['integer', 'null'] };
const strings = { type: 'array', items: text };
const record = (properties, required = Object.keys(properties)) => ({ type: 'object', required, properties });
const array = items => ({ type: 'array', items });
const modes = ['ped', 'bicycle', 'ebike'];
const kind = { type: 'string', enum: ['es', 'jh'] };
const band = record({ id: text, start: text, end: text });
const point = { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 };
const gapNames = ['no_coordinate', 'unassigned', 'boundary', 'multiple'];
const group = entries => Object.fromEntries(entries);
const withEnvelope = (properties, filtered = false) => ({ allOf: [ref('Envelope'), record({
  ...properties, conditions: filtered ? ref('Conditions') : { type: 'null' },
})] });
const operation = (id, description, schemaName, parameters) => ({ get: {
  operationId: id, description, ...(parameters ? { parameters } : {}),
  responses: {
    200: { description: 'JSON response / JSON 応答', content: { 'application/json': { schema: ref(schemaName) } } },
    ...(parameters ? { 404: { description: 'Unknown area ID / 学区 ID に対応するファイルなし' } } : {}),
  },
} });
const areaFields = { area_id: text, school_code: text, name: text, municipality_code: text, kind, source_id: text };
const rankingRow = record({ area_id: text, name: text, school_code: text, count, crash_ids: strings });

export const openapi = {
  openapi: '3.1.0',
  info: {
    title: '学区別 歩行者・自転車事故カルテ | School-area crash cards', version: '1.0.0',
    description: '高松市の学校区と事故の発生地点による集計。静的な JSON。Takamatsu crash-location summaries, served as static JSON.',
  },
  servers: [{ url: 'https://driedsandwich.github.io/school-area-crash-cards/api/v1' }],
  paths: {
    '/index.json': operation('getIndex', 'ファイルの一覧と学区ID別カルテの相対パス。Start here for file paths.', 'Index'),
    '/areas.json': operation('getAreas', '2023年度の小・中学校区。School names, codes and GeoJSON MultiPolygon geometries.', 'Areas'),
    '/crashes.json': operation('getCrashes', '2025年本票の高松市抽出。Unfiltered Takamatsu rows, including earlier occurrence years present in the file.', 'Crashes'),
    '/cards/{area_id}.json': operation('getCard', '既定条件のカルテ。Use the path in index.json. Scope-wide gaps are reported for this school level.', 'Card', [
      { name: 'area_id', in: 'path', required: true, description: '学区ID / Area ID', schema: { type: 'string', pattern: '^(es|jh):37201:[A-Z0-9]+$' }, example: 'es:37201:B137220100014' },
    ]),
    '/ranking.json': operation('getRanking', '学区種別ごとに既定条件の確定件数順。同数は学区ID順。Crude counts by school level, sorted by count and then area ID.', 'Ranking'),
  },
  components: { schemas: {
    Source: record({
      id: text, version: text, title: text, url: { type: 'string', format: 'uri' },
      page_url: { type: 'string', format: 'uri' }, retrieved_at: { type: 'string', format: 'date-time' },
      sha256: { type: 'string', pattern: '^[a-f0-9]{64}$' }, sha256_prefix: { type: 'string', pattern: '^[a-f0-9]{12}$' },
      processing: text, terms_urls: strings,
    }),
    Envelope: record({
      api_version: { const: '1.0' },
      data_version: record({ id: text, files: array(record({ id: text, retrieved_at: { type: 'string', format: 'date-time' }, sha256_prefix: text })) }),
      sources: array(ref('Source')),
      conditions: { description: 'null は絞り込みなし / null means unfiltered', anyOf: [ref('Conditions'), { type: 'null' }] },
      evidence_ids: record({ area_ids: strings, crash_ids: strings, source_ids: strings }, []),
    }),
    Conditions: record({
      years: record({ from: count, to: count }), weekdays_only: { type: 'boolean', description: '月〜金かつ祝日当日以外 / Monday–Friday, excluding holidays' },
      time_bands: { ...array(band), description: '開始を含み終了を含まない / start inclusive, end exclusive (JST)' },
      modes: array({ type: 'string', enum: modes }),
    }),
    Area: record({ ...areaFields, geometry: record({ type: { const: 'MultiPolygon' }, coordinates: array(array(array(point))) }) }),
    Crash: record({
      crash_id: text, occurred: record(group(['year', 'month', 'day', 'hour', 'minute'].map(key => [key, count]))),
      weekday: { type: 'integer', minimum: 1, maximum: 7 }, holiday: { type: 'integer', minimum: 1, maximum: 3 },
      lat: { type: ['number', 'null'], minimum: -90, maximum: 90 }, lon: { type: ['number', 'null'], minimum: -180, maximum: 180 },
      ...group([...modes, 'fatal'].map(key => [key, { type: 'boolean' }])), source_id: text,
    }),
    Gaps: record({
      scope: { const: 'input_dataset', description: '高松市全体、当該学校種別 / city-wide, per school level' },
      ...group(gapNames.map(name => [name, count])), crash_ids: record(group(gapNames.map(name => [name, strings]))),
    }),
    Coverage: record({ file_years: array(count), nominal_occurrence_years: array(count), observed_occurrence_years: array(count) }),
    Summary: record({
      area_id: text, conditions: ref('Conditions'), status: { enum: ['available', 'partial', 'no_data'] },
      coverage: { allOf: [ref('Coverage'), record({ missing_years: array(count), observed_only_years: array(count) })] },
      count: nullableCount, by_mode: record(group(modes.map(mode => [mode, nullableCount]))),
      by_time_band: array(record({ ...band.properties, count: nullableCount })), fatal_crashes: nullableCount,
      crash_ids: strings, gaps: ref('Gaps'), ambiguous_candidate_crash_ids: strings, sources: array({ type: 'object' }),
    }),
    Index: withEnvelope({
      endpoints: record({ areas: text, crashes: text, ranking: text }), cards: { type: 'object', additionalProperties: text },
      documentation: record({ openapi: text, llms: text }), note: text,
    }, true),
    Areas: withEnvelope({ scope: { type: 'object' }, area_inputs: { type: 'object' }, areas: array(ref('Area')) }),
    Crashes: withEnvelope({
      scope: { type: 'object' }, input_sources: array({ type: 'object' }),
      input_stats: record({ input_rows: count, prefecture_rows: count, loaded_rows: count, no_coordinate: count }),
      coverage: ref('Coverage'), crashes: array(ref('Crash')),
    }),
    Card: withEnvelope({
      schema_version: text, area: record({ ...areaFields, polygons: array(array(array(point))) }),
      summary: ref('Summary'), attribution: strings, data_versions: array({ type: 'object' }),
      method: { type: 'object' }, limitations: strings, points: array(ref('Crash')),
    }, true),
    Ranking: withEnvelope({
      scope: { type: 'object' }, matched_city: count, groups: record({ es: array(rankingRow), jh: array(rankingRow) }),
      gaps_by_kind: record({ es: ref('Gaps'), jh: ref('Gaps') }), note: text,
    }, true),
  } },
};
