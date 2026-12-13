import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll,expect,test } from 'vitest';
import { sha256 } from '../../src/index.js';
import { root,readIntegrationInputs } from './inputs.js';
import { makeReport } from './report-lib.js';
let report:ReturnType<typeof makeReport>;
beforeAll(()=>{const {crashes,es,jh}=readIntegrationInputs();report=makeReport(crashes,es,jh);},30000);
test('real extracted Takamatsu row count and coordinate completeness',()=>{
  expect(report.input_stats).toEqual({input_rows:1432,prefecture_rows:1432,loaded_rows:1432,no_coordinate:0});
  expect(report.occurred_year_counts).toEqual({'2020':1,'2024':42,'2025':1389});
});
test('50 elementary and 22 junior high areas',()=>{
  expect(report.es.area_count).toBe(50);expect(report.jh.area_count).toBe(22);
});
test('real elementary top five regression',()=>{
  expect(report.es.top5.map(a=>[a.name,a.count])).toEqual([['新番丁小学校',15],['高松第一小学校',15],['鶴尾小学校',10],['林小学校',10],['亀阜小学校',8]]);
});
test('real junior high top five regression',()=>{
  expect(report.jh.top5.map(a=>[a.name,a.count])).toEqual([['紫雲中学校',23],['勝賀中学校',17],['玉藻中学校',15],['高松第一中学校',15],['協和中学校',14]]);
});
test('real ambiguity and unassigned counts are explicit, no record disappears',()=>{
  expect(report.es.statuses).toEqual({assigned:173,unassigned:0,boundary:3,multiple:0,no_coordinate:0});
  expect(report.jh.statuses).toEqual({assigned:164,unassigned:0,boundary:2,multiple:10,no_coordinate:0});
  expect(report.es.matching_crashes).toBe(176);expect(report.jh.matching_crashes).toBe(176);
});
test('first real sample preserves raw DMS and exact assignment evidence',()=>{
  expect(report.samples).toHaveLength(5);
  expect(report.samples[0]).toMatchObject({crash_id:'2025:81:107:0009',raw_lat:'341932813',raw_lon:'1335937065',es:{area_id:'es:37201:B137220100247'},jh:{area_id:'jh:37201:C137220100110'}});
  expect(report.samples[0].lat).toBeCloseTo(34.32578138888889,10);expect(report.samples[0].lon).toBeCloseTo(133.99362916666666,10);
});
test('city report fully reproducible offline',()=>expect(report).toEqual(JSON.parse(readFileSync(resolve(root,'test/integration/city-report.json'),'utf8'))));
test('every derived artifact matches its recorded byte count and SHA-256',()=>{
  const manifest=JSON.parse(readFileSync(resolve(root,'data/manifest.json'),'utf8'));
  for(const a of manifest.artifacts){const b=readFileSync(resolve(root,a.path));expect(b.length).toBe(a.bytes);expect(sha256(b)).toBe(a.sha256);}
});
test('stored full-province run records 2649 rows and scopes outside-city records explicitly',()=>{
  // This checks the saved full run; a new full recomputation requires the external original CSV.
  const full=JSON.parse(readFileSync(resolve(root,'test/integration/full-report.json'),'utf8'));
  expect(full.scope).toEqual({prefecture_code:'81',municipality_code:null});
  expect(full.input_stats).toEqual({input_rows:287023,prefecture_rows:2649,loaded_rows:2649,no_coordinate:0});
  expect(full.occurred_year_counts).toEqual({'2020':1,'2024':70,'2025':2578});
  expect(full.es.statuses).toEqual({assigned:173,unassigned:117,boundary:3,multiple:0,no_coordinate:0});
  expect(full.jh.statuses).toEqual({assigned:164,unassigned:117,boundary:2,multiple:10,no_coordinate:0});
  expect(full.es.top5).toEqual(report.es.top5);expect(full.jh.top5).toEqual(report.jh.top5);
});
