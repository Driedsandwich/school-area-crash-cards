import type { AssignedDataset, Conditions, Crash, Mode, Summary } from './types.js';
export const DEFAULT_CONDITIONS: Conditions = {
  years:{from:2025,to:2025},weekdays_only:true,
  time_bands:[{id:'morning',start:'07:00',end:'09:00'},{id:'afternoon',start:'14:00',end:'18:00'}],
  modes:['ped','bicycle','ebike']
};
export function isWeekday(c: Pick<Crash,'weekday'|'holiday'>): boolean { return c.weekday>=2 && c.weekday<=6 && c.holiday!==1; }
function clock(s:string, end=false):number {
  if(end && s==='24:00') return 1440;
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)) throw new Error(`Invalid time: ${s}`);
  const [h,m]=s.split(':').map(Number);return h*60+m;
}
export function validateConditions(c: Conditions):void {
  if(!Number.isInteger(c.years.from)||!Number.isInteger(c.years.to)||c.years.from<1900||c.years.to>9999||c.years.from>c.years.to) throw new Error('Invalid year range');
  if(typeof c.weekdays_only!=='boolean') throw new Error('Invalid weekdays_only');
  if(!Array.isArray(c.modes)||c.modes.some(m=>!['ped','bicycle','ebike'].includes(m))||new Set(c.modes).size!==c.modes.length) throw new Error('Invalid modes');
  if(!Array.isArray(c.time_bands)) throw new Error('Invalid time_bands');
  const ids=new Set<string>();
  for(const b of c.time_bands){
    if(!b.id||ids.has(b.id)||clock(b.start)>=clock(b.end,true)) throw new Error('Invalid/duplicate time band; split overnight bands at midnight');
    ids.add(b.id);
  }
}
const inBand=(c:Crash,b:Conditions['time_bands'][number]):boolean=>{
  const t=c.occurred.hour*60+c.occurred.minute;return t>=clock(b.start)&&t<clock(b.end,true);
};
export function matchesConditions(c:Crash,conditions:Conditions):boolean {
  return c.occurred.year>=conditions.years.from&&c.occurred.year<=conditions.years.to
    &&(!conditions.weekdays_only||isWeekday(c))
    &&conditions.modes.some(m=>c[m])&&conditions.time_bands.some(b=>inBand(c,b));
}
export function summarizeArea(assigned:AssignedDataset,area_id:string,conditions:Conditions=DEFAULT_CONDITIONS):Summary {
  validateConditions(conditions);
  if(!assigned.areas.some(a=>a.area_id===area_id)) throw new Error(`Unknown area_id: ${area_id}`);
  const requested=Array.from({length:conditions.years.to-conditions.years.from+1},(_,i)=>conditions.years.from+i);
  const nominal=new Set(assigned.coverage.nominal_occurrence_years),observed=new Set(assigned.coverage.observed_occurrence_years);
  const missing_years=requested.filter(y=>!nominal.has(y)&&!observed.has(y));
  const observed_only_years=requested.filter(y=>!nominal.has(y)&&observed.has(y));
  const status=requested.every(y=>!nominal.has(y)&&!observed.has(y))?'no_data':missing_years.length||observed_only_years.length?'partial':'available';
  const filtered=assigned.assignments.filter(a=>matchesConditions(a.crash,conditions));
  const used=filtered.filter(a=>a.status==='assigned'&&a.area_id===area_id);
  const gaps:Summary['gaps']={scope:'input_dataset',no_coordinate:0,unassigned:0,boundary:0,multiple:0,crash_ids:{no_coordinate:[],unassigned:[],boundary:[],multiple:[]}};
  for(const a of filtered) if(a.status!=='assigned') { gaps[a.status]++;gaps.crash_ids[a.status].push(a.crash_id); }
  for(const ids of Object.values(gaps.crash_ids)) ids.sort();
  const numberOrNull=(n:number)=>status==='no_data'?null:n;
  const by_mode:Summary['by_mode']={ped:0,bicycle:0,ebike:0};
  for(const mode of ['ped','bicycle','ebike'] as Mode[]) by_mode[mode]=numberOrNull(conditions.modes.includes(mode)?used.filter(a=>a.crash[mode]).length:0);
  return {area_id,conditions:structuredClone(conditions),status,
    coverage:{...structuredClone(assigned.coverage),missing_years,observed_only_years},
    count:numberOrNull(used.length),by_mode,
    by_time_band:conditions.time_bands.map(b=>({...b,count:numberOrNull(used.filter(a=>inBand(a.crash,b)).length)})),
    fatal_crashes:numberOrNull(used.filter(a=>a.crash.deaths>0).length),
    crash_ids:used.map(a=>a.crash_id).sort(),gaps,
    ambiguous_candidate_crash_ids:filtered.filter(a=>(a.status==='boundary'||a.status==='multiple')&&a.candidate_area_ids.includes(area_id)).map(a=>a.crash_id).sort(),
    sources:structuredClone(assigned.sources)};
}
export function inspectionCard(assigned:AssignedDataset,area_id:string,conditions:Conditions=DEFAULT_CONDITIONS) {
  const summary=summarizeArea(assigned,area_id,conditions);
  const area=assigned.areas.find(a=>a.area_id===area_id)!;
  const areaSource=assigned.sources.find(s=>s.id===area.source_id);
  const crashSourceIds=new Set(assigned.assignments.map(a=>a.crash.source_id));
  const crashSources=assigned.sources.filter(s=>crashSourceIds.has(s.id));
  return {schema_version:'1.0.0',area:structuredClone(area),conditions:summary.conditions,summary,
    attribution:[
      `出典：警察庁「交通事故統計情報のオープンデータ」本票（ファイル年：${assigned.coverage.file_years.join(', ')}、入力版：${crashSources.map(s=>s.version).join(', ') || 'データの版を参照'}、出典URL：${[...new Set(crashSources.map(s=>s.url).filter(Boolean))].join(', ') || '未指定'}）を抽出・座標変換・集計して作成。`,
      `出典：国土交通省「国土数値情報（${area.kind==='es'?'小学校区':'中学校区'}）${areaSource?.version ?? '版未指定'}」（https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-${area.kind==='es'?'A27':'A32'}-2023.html）を抽出し、事故地点との空間照合・集計を行って作成。`,
      '本カルテは作成者による加工物であり、警察庁・国土交通省による作成・認定を示すものではありません。'
    ],data_versions:structuredClone(assigned.sources),
    method:{boundary_meters:assigned.boundary_meters,boundary_distance:'local_equirectangular',assignment:'unique_interior_only',
      gaps_scope:'input_dataset',age_filter:false,crash_parties:'A_or_B',time_zone:'Asia/Tokyo'},
    limitations:[
      '事故の発生場所による集計であり、児童生徒・通学中の事故に限定していません。',
      '学区の基準年度と事故の発生年・現在の通学区域が一致するかは未確認です。',
      '境界・複数学区・座標なし・未割当は確定件数に含めません。欠けは入力全体の条件該当件数です。',
      '警察庁の世界測地系と学区のJGD2011を経緯度で重ねています。測地基準・観測時点の差や位置誤差は未補正です。'
    ]};
}
