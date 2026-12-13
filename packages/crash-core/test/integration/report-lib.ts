import { assignCrashes, DEFAULT_CONDITIONS, matchesConditions, summarizeArea } from '../../src/index.js';
import type { AreaDataset, CrashDataset } from '../../src/index.js';
export function makeReport(crashes:CrashDataset,es:AreaDataset,jh:AreaDataset) {
  const ea=assignCrashes(crashes,es),ja=assignCrashes(crashes,jh);
  const build=(assigned:typeof ea)=>{
    const summaries=assigned.areas.map(a=>({name:a.name,...summarizeArea(assigned,a.area_id)}));
    const eligible=assigned.assignments.filter(a=>matchesConditions(a.crash,DEFAULT_CONDITIONS));
    const statuses={assigned:0,unassigned:0,boundary:0,multiple:0,no_coordinate:0};
    for(const a of eligible) statuses[a.status]++;
    return {area_count:assigned.areas.length,feature_count:assigned.kind==='es'?es.input_features:jh.input_features,
      matching_crashes:eligible.length,statuses,
      top5:summaries.sort((a,b)=>(b.count??0)-(a.count??0)||a.area_id.localeCompare(b.area_id)).slice(0,5).map(s=>({area_id:s.area_id,name:s.name,count:s.count,by_mode:s.by_mode,fatal_crashes:s.fatal_crashes,crash_ids:s.crash_ids})),
      gap_crash_ids:summaries[0]?.gaps.crash_ids??{},
      ambiguous:eligible.filter(a=>a.status==='boundary'||a.status==='multiple').map(a=>({crash_id:a.crash_id,status:a.status,candidate_areas:a.candidate_area_ids.map(id=>({area_id:id,name:assigned.areas.find(x=>x.area_id===id)!.name}))})),
      all_assignment_statuses:assigned.assignments.reduce((acc,a)=>{acc[a.status]++;return acc;},{assigned:0,unassigned:0,boundary:0,multiple:0,no_coordinate:0})};
  };
  const jMap=new Map(ja.assignments.map(a=>[a.crash_id,a]));
  const samples=ea.assignments.filter(a=>a.status==='assigned'&&jMap.get(a.crash_id)?.status==='assigned'&&matchesConditions(a.crash,DEFAULT_CONDITIONS)).slice(0,5).map(a=>{
    const j=jMap.get(a.crash_id)!;
    return {crash_id:a.crash_id,file_year:a.crash.file_year,occurred:a.crash.occurred,raw_lat:a.crash.raw_lat,raw_lon:a.crash.raw_lon,lat:a.crash.lat,lon:a.crash.lon,
      es:{area_id:a.area_id,name:es.areas.find(x=>x.area_id===a.area_id)!.name},jh:{area_id:j.area_id,name:jh.areas.find(x=>x.area_id===j.area_id)!.name}};
  });
  const occurred_year_counts:Record<string,number>={};
  for(const c of crashes.crashes) occurred_year_counts[c.occurred.year]=(occurred_year_counts[c.occurred.year]??0)+1;
  return {scope:crashes.scope,input_stats:crashes.stats,occurred_year_counts,conditions:DEFAULT_CONDITIONS,es:build(ea),jh:build(ja),samples,
    sources:[...crashes.sources,...es.sources,...jh.sources]};
}
