import { AREA_NAMES, createCalculator, DEFAULT_CONDITIONS, MODE_NAMES } from './calculator.js';
import { drawMap, makeMap, xml } from './map.js';

const $ = id => document.getElementById(id);
const kindButtons = [...document.querySelectorAll('[data-kind]')];
const modeInputs = [...document.querySelectorAll('.modes input')];
const dayInputs = ['period', 'weekdays'].map($);
const appStatus = $('app-status');
const savedNotes = new Map();
const schoolByKind = { es: '', jh: '' };
const formatCount = new Intl.NumberFormat('ja-JP');
const schoolOrder = new Intl.Collator('ja');
const bandNames = { morning: '朝', afternoon: '夕', all_day: '終日' };
const gapNames = { boundary: '学区境界から1 m以内', unassigned: '学区の外', no_coordinate: '位置情報なし', multiple: '複数の学区に入る' };
const countText = value => value === null ? 'データなし' : `${formatCount.format(value)} 件`;
const pad = value => String(value).padStart(2, '0');
const incidentDate = ({ year, month, day, hour, minute }) => `${year}/${pad(month)}/${pad(day)} ${pad(hour)}:${pad(minute)}`;
const modesOf = crash => Object.keys(MODE_NAMES).filter(mode => crash[mode]).map(mode => MODE_NAMES[mode]);
let areasPayload;
let calculator;
let kind = 'es';
let activeCard;
let selectedId;

function resetConditions() {
  $('year').value = DEFAULT_CONDITIONS.years.from;
  $('period').value = 'both';
  $('weekdays').checked = DEFAULT_CONDITIONS.weekdays_only;
  for (const field of modeInputs) field.checked = DEFAULT_CONDITIONS.modes.includes(field.value);
}
function readConditions() {
  const year = $('year');
  if (!year.validity.valid) return null;
  const period = $('period').value;
  const time_bands = period === 'all' ? [{ id: 'all_day', start: '00:00', end: '24:00' }]
    : DEFAULT_CONDITIONS.time_bands.filter(band => period === 'both' || band.id === period);
  return {
    years: { from: year.valueAsNumber, to: year.valueAsNumber },
    weekdays_only: $('weekdays').checked,
    time_bands, modes: modeInputs.filter(field => field.checked).map(field => field.value),
  };
}
function chooseKind(nextKind) {
  kind = nextKind;
  for (const button of kindButtons) button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
  const options = areasPayload.areas.filter(area => area.kind === kind).sort((a, b) => schoolOrder.compare(a.name, b.name));
  $('school').replaceChildren(new Option('学校名を選択', ''), ...options.map(area => new Option(area.name, area.area_id)));
  $('school').value = schoolByKind[kind];
  showSelection();
}
function showSelection() {
  const id = $('school').value;
  schoolByKind[kind] = id;
  activeCard = undefined;
  selectedId = undefined;
  $('evidence').open = false;
  document.body.classList.toggle('has-card', Boolean(id));
  $('print').hidden = !id;
  $('conditions').hidden = !id;
  $('overview').hidden = Boolean(id);
  if (!id) {
    renderCard();
    const label = `高松市の${AREA_NAMES[kind]}`;
    const areas = areasPayload.areas.filter(area => area.kind === kind);
    $('overview-title').textContent = label;
    $('overview-caption').textContent = '市全体の境界図です。学校名を選ぶと、選んだ学区が地図に破線で出ます。';
    drawMap($('overview-map'), makeMap({ areas }), `${label}の境界図`);
    $('district-counts').textContent = Object.entries(AREA_NAMES).map(([key, name]) => (
      `${name} ${areasPayload.areas.filter(item => item.kind === key).length}校区`
    )).join(' ／ ');
    appStatus.textContent = `${AREA_NAMES[kind]}の学校名を選べます。`;
    document.title = '学区別 歩行者・自転車事故カルテ｜高松市';
    return;
  }
  const note = savedNotes.get(id) ?? { sightline: false, crossing: false, memo: '' };
  $('sightline').checked = note.sightline;
  $('crossing').checked = note.crossing;
  $('memo').value = note.memo;
  renderMemo(note.memo);
  renderCard();
}
function renderMap() {
  const { area, points, summary } = activeCard;
  const areas = areasPayload.areas.filter(item => item.kind === area.kind);
  const label = summary.status === 'no_data' ? `${area.name}：データなし、学区境界のみ`
    : `${area.name}の学区境界と事故地点 ${points.length}点`;
  drawMap($('card-map'), makeMap({ areas, area, points, selectedId }), label);
}
function renderCard() {
  const id = $('school').value;
  const conditions = id ? readConditions() : null;
  const invalidYear = Boolean(id && !conditions);
  $('year').setAttribute('aria-invalid', String(invalidYear));
  $('year-error').hidden = !invalidYear;
  $('print').disabled = conditions === null;
  $('paper').hidden = conditions === null;
  $('evidence').hidden = conditions === null;
  if (!conditions) {
    activeCard = undefined;
    if (invalidYear) {
      appStatus.textContent = '';
      document.title = '発生年を確認してください｜学区別 歩行者・自転車事故カルテ';
    }
    return;
  }
  activeCard = calculator.card(id, conditions);
  if (!activeCard.points.some(point => point.crash_id === selectedId)) selectedId = undefined;
  const { area, summary, data_version, method, points } = activeCard;
  const { count, status, coverage, gaps } = summary;
  const bands = conditions.time_bands.map(band => `${bandNames[band.id]} ${band.start}–${band.end}`);
  $('paper-place').textContent = `通学路点検カルテ ／ 高松市 ${AREA_NAMES[area.kind]}`;
  $('paper-title').textContent = area.name;
  document.title = `${area.name}｜学区別 歩行者・自転車事故カルテ`;
  $('conditions-line').textContent = `${conditions.years.from}年発生 ／ ${conditions.weekdays_only ? '平日（祝日を除く）' : '全曜日（祝日を含む）'}`;
  $('conditions-line').append(...bands.map(text => {
    const band = document.createElement('span');
    band.textContent = ` ${text}`;
    return band;
  }));
  $('modes-line').textContent = `${conditions.modes.map(mode => MODE_NAMES[mode]).join('・') || '対象の選択なし'} ／ 全年齢`;
  const coverageNote = status === 'no_data' ? `${conditions.years.from}年のデータなし。学区境界のみ表示しています。`
    : status === 'partial' ? `${coverage.observed_only_years.join('・')}年は2025年本票に含まれる行だけを集計しています。`
      : '';
  $('coverage-status').hidden = !coverageNote;
  $('coverage-status').textContent = coverageNote;
  $('map-caption').textContent = '学区境界 2023年度';
  $('total').textContent = count === null ? 'データなし' : formatCount.format(count);
  $('total').classList.toggle('no-data', count === null);
  $('total-unit').hidden = count === null;
  $('modes-count').innerHTML = Object.entries(MODE_NAMES).map(([mode, name]) => `
    <div><dt>${name}</dt><dd>${conditions.modes.includes(mode) ? countText(summary.by_mode[mode]) : '対象外'}</dd></div>`).join('');
  $('bands-count').replaceChildren(...summary.by_time_band.map(band => {
    const label = document.createElement('span');
    label.textContent = `${bandNames[band.id]} ${countText(band.count)}`;
    return label;
  }));
  $('gaps-scope').textContent = `同じ条件で、高松市全体の${AREA_NAMES[area.kind]}について集計。上の件数には含みません。`;
  $('gaps-count').innerHTML = Object.entries(gapNames).map(([key, name]) => `
    <div><dt>${key === 'boundary' ? `学区境界から${method.boundary_meters} m以内` : name}</dt><dd data-gap="${key}">${countText(count === null ? null : gaps[key])}</dd></div>`).join('');
  $('paper-version').textContent = `原本取得 ${data_version.files[0].retrieved_at.slice(0, 10)}（UTC） ／ SHA-256先頭 ${data_version.files.map(file => file.sha256_prefix).join('・')} ／ 学区 ID ${area.area_id}`;
  $('evidence-empty').hidden = points.length > 0;
  $('fatal-count').textContent = `確定件数のうち死亡事故 ${countText(summary.fatal_crashes)}（24時間以内の死亡を伴う事故）`;
  updateCrashList();
  renderMap();
  appStatus.textContent = `${area.name}のカルテを表示しました。${countText(count)}。`;
  appStatus.classList.add('sr-only');
}
function updateCrashList() {
  $('crash-list').innerHTML = activeCard.points.map(crash => `
    <button class="crash-row" type="button" data-id="${xml(crash.crash_id)}" aria-pressed="${crash.crash_id === selectedId}">
      <span><strong>${incidentDate(crash.occurred)}</strong><span>${xml(modesOf(crash).join('・'))}</span></span>
      <code>${xml(crash.crash_id)}</code>
    </button>`).join('');
}
function selectCrash(id) {
  selectedId = selectedId === id ? undefined : id;
  for (const button of $('crash-list').querySelectorAll('button[data-id]')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === selectedId));
  }
  renderMap();
}
const memoBreakMark = () => $('memo-break-mark').content.cloneNode(true);

function renderMemo(memo) {
  const lines = memo.split('\n');
  const useBreakMarks = lines.length > 7;
  $('memo-break-key').hidden = !useBreakMarks;
  $('print-memo').replaceChildren(...(useBreakMarks
    ? lines.flatMap((line, i) => i === 0 ? [line] : [memoBreakMark(), line])
    : [memo]));
}
function saveNotes() {
  const memo = $('memo').value;
  savedNotes.set($('school').value, { sightline: $('sightline').checked, crossing: $('crossing').checked, memo });
  renderMemo(memo);
}
async function readJson(file) {
  const response = await fetch(new URL(`../api/v1/${file}`, import.meta.url));
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  return response.json();
}
async function start() {
  const [areas, crashes] = await Promise.all([readJson('areas.json'), readJson('crashes.json')]);
  areasPayload = areas;
  calculator = createCalculator(areas, crashes);
  resetConditions();
  for (const button of kindButtons) {
    button.disabled = false;
    button.addEventListener('click', () => chooseKind(button.dataset.kind));
  }
  $('school').disabled = false;
  $('school').addEventListener('change', showSelection);
  $('year').addEventListener('input', renderCard);
  for (const field of [...dayInputs, ...modeInputs]) field.addEventListener('change', renderCard);
  $('reset').addEventListener('click', () => { resetConditions(); renderCard(); });
  for (const id of ['sightline', 'crossing', 'memo']) $(id).addEventListener('input', saveNotes);
  $('print').addEventListener('click', () => window.print());
  $('crash-list').addEventListener('click', event => {
    const button = event.target.closest('[data-id]');
    if (button) selectCrash(button.dataset.id);
  });
  $('memo-break-key').prepend(memoBreakMark());
  chooseKind(kind);
  appStatus.classList.add('sr-only');
  appStatus.textContent = '学校名を選べます。';
}

start().catch(error => {
  appStatus.textContent = 'データを読み込めませんでした。ページを再読み込みしてください。';
  appStatus.classList.add('error');
  console.error(error);
});
