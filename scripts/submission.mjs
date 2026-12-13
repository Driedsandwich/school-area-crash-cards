import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import iconv from 'iconv-lite';
import Papa from 'papaparse';
import { matchesConditions, sha256 } from '../packages/crash-core/src/index.ts';
import { AREA_NAMES, createCalculator, DEFAULT_CONDITIONS, MODE_NAMES } from '../site/assets/calculator.js';
import { makeMap, mapContent, xml } from '../site/assets/map.js';
import { readInputs, manifest } from './snapshot.mjs';

const repo = new URL('../', import.meta.url);
const figures = new URL('submission/figures/', repo);
await mkdir(figures, { recursive: true });
const read = path => readFile(new URL(path, repo), 'utf8');
const json = async path => JSON.parse(await read(path));
const [areas, crashes, ranking, inputs, testReport, browser, mapCss] = await Promise.all([
  json('site/api/v1/areas.json'), json('site/api/v1/crashes.json'), json('site/api/v1/ranking.json'),
  readInputs(), json('.checks/tests.json'), json('submission/screens/check.json'), read('site/assets/map.css'),
]);
if (!testReport.success || testReport.numTotalTests !== testReport.numPassedTests) {
  throw new Error('A complete passing npm test run is needed to record the test counts.');
}
const typecheck = spawnSync(process.execPath, [fileURLToPath(new URL('node_modules/typescript/bin/tsc', repo)), '--noEmit'], {
  cwd: repo, encoding: 'utf8',
});
if (typecheck.error) throw typecheck.error;
if (typecheck.status !== 0) throw new Error(typecheck.stdout || typecheck.stderr || 'Type checking failed.');
const fullReportPath = 'packages/crash-core/test/integration/full-report.json';
const fullReportBytes = await readFile(new URL(fullReportPath, repo));
if (sha256(fullReportBytes) !== manifest.artifacts.find(item => item.path === fullReportPath).sha256) {
  throw new Error('The saved full-province report does not match the verified preparation output.');
}
const fullReport = JSON.parse(fullReportBytes.toString('utf8'));
const inputFile = manifest.artifacts.find(item => item.path.endsWith('takamatsu-honhyo-2025.cp932.csv'));
const csvBytes = await readFile(new URL(inputFile.path, repo));
const sourceFields = Papa.parse(iconv.decode(csvBytes, 'cp932'), { preview: 1 }).data[0].length;
const calc = createCalculator(areas, crashes);
const example = calc.card(ranking.groups.es[0].area_id);
const matching = inputs.crashes.crashes.filter(crash => matchesConditions(crash, DEFAULT_CONDITIONS));
if (matching.length !== ranking.matched_city) throw new Error('Published city count and measured count differ.');
const modes = Object.fromEntries(DEFAULT_CONDITIONS.modes.map(mode => [mode, matching.filter(crash => crash[mode]).length]));
const bands = DEFAULT_CONDITIONS.time_bands.map(band => ({
  ...band, count: matching.filter(crash => matchesConditions(crash, { ...DEFAULT_CONDITIONS, time_bands: [band] })).length,
}));
const labels = { morning: '朝', afternoon: '夕' };
const timeLabel = band => `${labels[band.id]} ${band.start}–${band.end}`;
const selectedConditions = `${DEFAULT_CONDITIONS.years.from}年発生　平日（祝日を除く）　${bands.map(timeLabel).join(' ／ ')}`;
const topic = '歩行者・自転車・駆動補助機付自転車が関わった事故（年齢不問）';
const sources = '出典　警察庁 2025年交通事故本票・国土交通省 2023年度学校区を抽出・照合・集計';
const visual = `
  text { font-family: "Noto Sans JP", "Noto Sans CJK JP", "Hiragino Sans", "Yu Gothic", sans-serif; fill: #17323d; }
  .title { font-size: 34px; font-weight: 800; }
  .heading { font-size: 21px; font-weight: 750; }
  .small { font-size: 14px; fill: #465f69; }
  .body { font-size: 17px; }
  .bold { font-weight: 750; }
  .count { font-size: 29px; fill: #0c6173; font-weight: 800; }
`;
const node = (x, y, value, css = 'body', anchor = 'start') =>
  `<text x="${x}" y="${y}" class="${css}" text-anchor="${anchor}">${xml(value)}</text>`;
function svg(width, height, title, desc, body, css = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="title desc" xml:lang="ja">
  <title id="title">${xml(title)}</title>
  <desc id="desc">${xml(desc)}</desc>
  <style>${visual}${css}</style>
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  <rect width="${width}" height="7" fill="#0c6173"/>
  ${body}
</svg>
`;
}

function cardFigure(card) {
  const { area, points, summary } = card;
  const map = makeMap({ areas: areas.areas.filter(item => item.kind === area.kind), area, points });
  const title = `${area.name}の点検カルテ`;
  const { by_mode, gaps, by_time_band, count } = summary;
  return svg(880, 932, title, `${count}件の事故地点、内訳と点検欄。`, `
  ${node(34, 40, `香川県 高松市 ／ ${AREA_NAMES[area.kind]}`, 'small bold')}
  ${node(34, 83, title, 'title')}
  ${node(34, 115, selectedConditions)}
  ${node(34, 138, topic, 'small')}
  <rect x="34" y="159" width="812" height="365" rx="8" fill="#f2f7f9" stroke="#bfd2db"/>
  <svg x="35" y="160" width="810" height="363" viewBox="0 0 ${map.width} ${map.height}">${mapContent(map)}</svg>
  <rect x="35" y="542" width="22" height="12" rx="2" fill="#c4e6eb" stroke="#106779" stroke-width="2" stroke-dasharray="4 3"/>
  ${node(66, 554, '選んだ学区', 'small')}
  <rect x="164" y="542" width="22" height="12" rx="2" fill="#e3eef2" stroke="#627f8a"/>
  ${node(195, 554, '周辺の学区', 'small')}
  <circle cx="306" cy="548" r="6" fill="#064b5f"/>
  ${node(319, 554, '事故地点', 'small')}
  ${node(34, 576, '道路・学校は非表示。近い点は重なることがあります。件数は下の集計で確認できます。', 'small')}
  <rect x="34" y="588" width="812" height="107" rx="7" fill="#e4f0f3"/>
  ${node(53, 611, '学区内の確定件数', 'small bold')}
  ${node(53, 647, `${count} 件`, 'count')}
  ${node(53, 677, by_time_band.map(band => `${labels[band.id]} ${band.count}件`).join(' ／ '), 'small')}
  ${node(255, 612, '形態別内訳（重複あり）', 'small bold')}
  ${node(255, 642, Object.entries(MODE_NAMES).map(([key, name]) => `${name} ${by_mode[key]}件`).join(' ／ '))}
  ${node(255, 677, '総数は事故1件につき1回、内訳は関わった形態ごとに数えます。', 'small')}
  <rect x="34" y="707" width="812" height="121" rx="6" fill="none" stroke="#cfdce1"/>
  ${node(49, 734, '現地確認', 'heading')}
  <rect x="50" y="746" width="15" height="15" rx="2" fill="none" stroke="#456c7b"/>
  ${node(73, 760, '見通しを確保できているか')}
  <rect x="321" y="746" width="15" height="15" rx="2" fill="none" stroke="#456c7b"/>
  ${node(344, 760, '横断を待つ場所があるか')}
  ${node(49, 791, 'メモ', 'small bold')}
  <path d="M90 793h735m-735 21h735" stroke="#627f8a"/>
  ${node(34, 852, '学区を確定できなかった事故（同じ条件・高松市全体の小学校区。上の件数には含まない）', 'small bold')}
  ${node(34, 874, `境界から1 m以内 ${gaps.boundary}件 ／ 学区の外 ${gaps.unassigned}件 ／ 位置情報なし ${gaps.no_coordinate}件 ／ 複数の学区 ${gaps.multiple}件`, 'small')}
  ${node(34, 907, sources, 'small')}
  `, mapCss);
}

function rankingFigure() {
  const title = '学区別の事故件数順';
  const columns = [
    { title: '小学校区 1–25', rows: ranking.groups.es.slice(0, 25) },
    { title: '小学校区 26–50', rows: ranking.groups.es.slice(25) },
    { title: '中学校区 1–22', rows: ranking.groups.jh },
  ];
  const max = Math.max(...Object.values(ranking.groups).flatMap(rows => rows.map(row => row.count)));
  const lists = columns.map((column, col) => {
    const x = 35 + 413 * col;
    const color = col === 2 ? '#133b49' : '#176b80';
    return `<g transform="translate(${x} 0)">
      ${node(0, 184, column.title, 'heading')}
      ${column.rows.map((row, i) => {
        const y = 219 + i * 28;
        const length = 155 * row.count / max;
        return `<g>
          ${node(0, y, row.name, 'small')}
          <rect x="160" y="${y - 11}" width="155" height="12" rx="2" fill="#e4f0f3"/>
          <rect x="160" y="${y - 11}" width="${length}" height="12" rx="2" fill="${color}"/>
          ${node(326, y, row.count, 'small bold')}
        </g>`;
      }).join('')}
    </g>`;
  }).join('');
  return svg(1300, 984, title, '高松市の小学校区50・中学校区22を、種別内の確定件数順に表示。', `
    ${node(34, 64, `高松市 ${title}`, 'title')}
    ${node(34, 97, selectedConditions)}
    ${node(34, 125, topic, 'small')}
    ${node(34, 149, '棒は一意に割り当てられた件数。小・中は別集計。同数は学区ID順。全列で同じ尺度。', 'small')}
    ${lists}
    ${node(34, 947, sources, 'small')}
  `);
}

function timeFigure() {
  const title = '既定の時間帯別の事故件数';
  const max = Math.max(...bands.map(band => band.count));
  return svg(880, 378, title, '高松市全体。平日の朝と夕の事故件数を表示。', `
    ${node(34, 62, `高松市 ${title}`, 'title')}
    ${node(34, 96, `${DEFAULT_CONDITIONS.years.from}年発生　平日（祝日を除く）`)}
    ${node(34, 121, topic, 'small')}
    ${bands.map((band, i) => {
      const y = 172 + 75 * i;
      return `<g>
        ${node(34, y, timeLabel(band), 'heading')}
        <rect x="245" y="${y - 25}" width="460" height="35" rx="5" fill="#e4f0f3"/>
        <rect x="245" y="${y - 25}" width="${460 * band.count / max}" height="35" rx="5" fill="#176b80"/>
        ${node(827, y + 2, `${band.count} 件`, 'count', 'end')}
      </g>`;
    }).join('')}
    ${node(34, 300, `条件に該当する高松市全体の ${matching.length}件。学区に確定できなかった事故も含みます。`, 'small')}
    ${node(34, 324, '日本時間。開始時刻を含み、終了時刻を含まない。帯の長さは朝2時間・夕4時間。', 'small')}
    ${node(34, 351, '出典　警察庁「交通事故統計情報のオープンデータ」2025年本票を抽出・集計', 'small')}
  `);
}

await Promise.all([
  ['area-card.svg', cardFigure(example)],
  ['ranking.svg', rankingFigure()],
  ['time-bands.svg', timeFigure()],
].map(([name, content]) => writeFile(new URL(name, figures), content)));

async function inventory(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await inventory(path));
    else if (entry.isFile()) files.push({ path, bytes: (await stat(path)).size });
  }
  return files;
}
const folder = path => fileURLToPath(new URL(path, repo));
const [siteFiles, processed, apiFiles] = await Promise.all([
  inventory(folder('site/')), inventory(folder('data/processed/')), inventory(folder('site/api/v1/')),
]);
const totalBytes = files => files.reduce((sum, file) => sum + file.bytes, 0);
const cityStatuses = Object.fromEntries(Object.keys(AREA_NAMES).map(kind => {
  const { crash_ids, scope, ...statuses } = ranking.gaps_by_kind[kind];
  return [kind, { assigned: ranking.groups[kind].reduce((sum, row) => sum + row.count, 0), ...statuses }];
}));
const headlineScope = `警察庁の${crashes.coverage.file_years.join('・')}年本票を使用。歩行者・自転車・駆動補助機付自転車が関わった全年齢の事故が対象。既定条件は${selectedConditions.replaceAll('　', '、')}（日本時間、開始時刻を含み終了時刻を含まない）。`;
const facts = {
  data_version: areas.data_version,
  scope: { ...crashes.scope, ...crashes.coverage, boundary_sources: areas.sources.filter(source => source.id.startsWith('A')) },
  counts: {
    national_source_rows: fullReport.input_stats.input_rows,
    kagawa_rows: fullReport.input_stats.loaded_rows,
    kagawa_no_coordinate: fullReport.input_stats.no_coordinate,
    takamatsu_rows: inputs.crashes.stats.loaded_rows,
    takamatsu_no_coordinate: inputs.crashes.stats.no_coordinate,
    takamatsu_rows_by_occurrence_year: Object.fromEntries(crashes.coverage.observed_occurrence_years.map(year => [
      year, inputs.crashes.crashes.filter(crash => crash.occurred.year === year).length,
    ])),
    area_count: { es: inputs.es.areas.length, jh: inputs.jh.areas.length },
    area_source_features: { es: inputs.es.input_features, jh: inputs.jh.input_features },
    default_filter: {
      takamatsu_count: matching.length, takamatsu_by_mode: modes, takamatsu_by_time_band: bands,
      takamatsu_assignment_by_kind: cityStatuses, kagawa_count: fullReport.es.matching_crashes,
      kagawa_assignment_by_kind: { es: fullReport.es.statuses, jh: fullReport.jh.statuses },
    },
    example: { area_id: example.area.area_id, name: example.area.name, count: example.summary.count,
      by_mode: example.summary.by_mode, by_time_band: example.summary.by_time_band },
  },
  attributes: {
    original_csv_columns: sourceFields, packaged_crash_fields: Object.keys(crashes.crashes[0]).length,
    packaged_crash_occurrence_fields: Object.keys(crashes.crashes[0].occurred).length,
    packaged_area_fields: Object.keys(areas.areas[0]).length,
  },
  tests: {
    command: 'npm test', total: testReport.numTotalTests, passed: testReport.numPassedTests,
    failed: testReport.numFailedTests, files: testReport.testResults.length,
    tsc_errors: 0,
  },
  headline_candidates: [
    { value: matching.length, unit: '件', counted: `高松市全体で既定条件に該当した事故の件数。学区を確定できなかった事故も含む。${headlineScope}` },
    { value: areas.areas.length, unit: '学区', counted: `高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区${inputs.es.areas.length}と中学校区${inputs.jh.areas.length}の合計。` },
    { value: example.summary.count, unit: '件', counted: `${example.area.name}の学区に確定した事故のうち、既定条件に該当する件数。${headlineScope}` },
  ],
  delivery: {
    site_bytes: totalBytes(siteFiles), processed_bytes: totalBytes(processed),
    site_and_processed_bytes: totalBytes(siteFiles) + totalBytes(processed),
    api_files: apiFiles.filter(file => file.path.endsWith('.json')).length,
    card_files: browser.card_paths_checked, browser_version: browser.browser_version, overflow_390_px: browser.overflow_390_px,
    default_print_pages_a4: browser.viewports[390].print_default.pages,
  },
  assumptions: {
    conditions: DEFAULT_CONDITIONS, method: example.method,
    limitations: [
      ...example.limitations,
      '件数順は小学校区・中学校区それぞれの確定件数の降順。危険度の順位ではない。0件から安全性は判定できません。',
    ],
    modes_can_overlap: true, times_include_start_exclude_end: true,
    count_levels_separately: true, normalized_by_traffic: false,
  },
  evidence: {
    source_manifest: 'data/manifests/source-manifest.json',
    kagawa_preparation_report: fullReportPath, kagawa_preparation_report_sha256: sha256(fullReportBytes),
    takamatsu_preparation_report: 'packages/crash-core/test/integration/city-report.json',
    browser: 'submission/screens/check.json',
    tests_by_file: testReport.testResults.map(result => ({
      path: relative(folder(''), result.name).replaceAll('\\', '/'),
      total: result.assertionResults.length,
      passed: result.assertionResults.filter(assertion => assertion.status === 'passed').length,
    })),
  },
};
await writeFile(new URL('submission/facts.json', repo), JSON.stringify(facts, null, 2) + '\n');
console.log(JSON.stringify({ counts: facts.counts, tests: facts.tests, delivery: facts.delivery }, null, 2));
