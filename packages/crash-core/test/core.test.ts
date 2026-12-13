import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import iconv from 'iconv-lite';
import { assignCrashes, DEFAULT_CONDITIONS, inspectionCard, isWeekday, loadAreas, loadCrashes, matchesConditions, parseDms, sha256, summarizeArea, validateConditions } from '../src/index.js';
import type { Conditions, CrashDataset, Mode } from '../src/index.js';
const bytes=readFileSync(new URL('./fixtures/crashes.cp932.csv',import.meta.url));
const geo=JSON.parse(readFileSync(new URL('./fixtures/areas.geojson',import.meta.url),'utf8'));
const crashes=loadCrashes(bytes,{file_year:2025,prefecture_code:'81',source:{id:'synthetic-crashes',version:'fixture-v1'}});
const areas=loadAreas(geo,'es',{municipality_code:'37201',source:{version:'fixture-v1'}});
const assigned=assignCrashes(crashes,areas);
const id=(n:number)=>`2025:81:001:${String(n).padStart(4,'0')}`;
const S='es:37201:S',H='es:37201:H',M='es:37201:M';
const cond=(patch:Partial<Conditions>={}):Conditions=>({...structuredClone(DEFAULT_CONDITIONS),...patch});
function point(lon:number,lat:number):CrashDataset {
  const d=structuredClone(crashes); d.crashes=[{...d.crashes[0],lat,lon}];return d;
}
function csvReplace(from:string,to:string):Uint8Array { return iconv.encode(iconv.decode(bytes,'cp932').replace(from,to),'cp932'); }

describe('hand calculated source parsing',()=>{
  test('latitude DMS example',()=>expect(parseDms('341833267','lat')).toBeCloseTo(34.3092408333333,10));
  test('longitude DMS example',()=>expect(parseDms('1340300646','lon')).toBeCloseTo(134.0501794444444,10));
  test('literal fixture DMS',()=>expect(parseDms('340018000','lat')).toBeCloseTo(34.005,10));
  test('invalid DMS lengths, minutes, seconds, limits and zero',()=>{
    for(const raw of ['0','000000000','34.300000','346000000','340060000','910000001','900000001','34183326','3418332670']) expect(parseDms(raw,'lat')).toBeNull();
    expect(parseDms('1810000000','lon')).toBeNull();
    expect(parseDms('1800000000','lon')).toBe(180);
  });
  test('CP932 and NPA prefecture 81',()=>{
    expect(crashes.crashes).toHaveLength(16);expect(crashes.stats).toEqual({input_rows:16,prefecture_rows:16,loaded_rows:16,no_coordinate:1});
    expect(loadCrashes(bytes,{file_year:2025,prefecture_code:'37'}).crashes).toEqual([]);
  });
  test('source hash and leading-zero identifiers',()=>{
    expect(crashes.sources[0].sha256).toBe(sha256(bytes));expect(crashes.crashes[0].crash_id).toBe('2025:81:001:0001');
  });
  test('A and B pedestrian remains one crash',()=>{
    const c=crashes.crashes[0];expect([c.ped,c.bicycle,c.ebike]).toEqual([true,false,false]);
    expect(summarizeArea(assigned,S,cond({modes:['ped']})).crash_ids).toEqual([id(1),id(2)]);
  });
  test('B-only bicycle recognized',()=>expect(crashes.crashes[9].bicycle).toBe(true));
  test('file year and occurred year kept separately',()=>{
    expect(crashes.crashes[8].file_year).toBe(2025);expect(crashes.crashes[8].occurred.year).toBe(2024);
    expect(summarizeArea(assigned,S).crash_ids).not.toContain(id(9));
  });
  test('zero coordinate retained as null pair',()=>{
    expect(crashes.crashes[10]).toMatchObject({crash_id:id(11),lat:null,lon:null,coordinate_status:'zero'});
  });
  test('malformed coordinate retained rather than dropped or padded',()=>{
    const d=loadCrashes(csvReplace('340018000','34001800'),{file_year:2025,prefecture_code:'81'});
    expect(d.crashes).toHaveLength(16);expect(d.crashes[0]).toMatchObject({lat:null,lon:null,coordinate_status:'invalid',raw_lat:'34001800'});
    expect(d.stats.no_coordinate).toBe(2);
  });
  test('duplicate crash ids rejected',()=>{
    expect(()=>loadCrashes(csvReplace('0002,201','0001,201'),{file_year:2025,prefecture_code:'81'})).toThrow('Duplicate');
  });
  test('missing required column rejected',()=>{
    expect(()=>loadCrashes(csvReplace('死者数','欠損列'),{file_year:2025,prefecture_code:'81'})).toThrow('Missing column');
  });
});

describe('hand calculated geometry',()=>{
  test('four areas, stable id and attributes',()=>{
    expect(areas.areas).toHaveLength(4);expect(areas.areas.find(a=>a.area_id===S)).toMatchObject({school_code:'S',name:'四角小学校',municipality_code:'37201',kind:'es'});
  });
  test('municipality filter',()=>expect(loadAreas(geo,'es',{municipality_code:'37202'}).areas).toEqual([]));
  test('A32 attributes',()=>{
    const jh=JSON.parse(JSON.stringify(geo).replaceAll('A27_','A32_'));
    expect(loadAreas(jh,'jh').areas[0].area_id).toBe('jh:37201:H');
  });
  test('square interior assigned',()=>expect(assigned.assignments[0]).toMatchObject({status:'assigned',area_id:S}));
  test('hole point excluded',()=>expect(assigned.assignments[13]).toMatchObject({status:'unassigned',area_id:null,candidate_area_ids:[]}));
  test('hole shell included',()=>expect(assignCrashes(point(134.035,34.015),areas).assignments[0]).toMatchObject({status:'assigned',area_id:H}));
  test('hole edge boundary',()=>expect(assignCrashes(point(134.04,34.015),areas).assignments[0]).toMatchObject({status:'boundary',boundary_area_ids:[H]}));
  test('second MultiPolygon part included',()=>expect(assigned.assignments[14]).toMatchObject({status:'assigned',area_id:M}));
  test('first MultiPolygon part included',()=>expect(assignCrashes(point(134.075,34.005),areas).assignments[0].area_id).toBe(M));
  test('outside all polygons',()=>expect(assigned.assignments[12]).toMatchObject({status:'unassigned',candidate_area_ids:[]}));
  test('exact boundary kept separately',()=>expect(assigned.assignments[11]).toMatchObject({status:'boundary',area_id:null,boundary_area_ids:[S]}));
  test('within approximately 1m on either side',()=>{
    for(const lon of [134-0.000005,134+0.000005]) expect(assignCrashes(point(lon,34.01),areas).assignments[0].status).toBe('boundary');
    expect(assignCrashes(point(134-0.00002,34.01),areas).assignments[0].status).toBe('unassigned');
    expect(assignCrashes(point(134+0.00002,34.01),areas).assignments[0].status).toBe('assigned');
  });
  test('multiple interiors retained without arbitrary assignment',()=>expect(assigned.assignments[15]).toMatchObject({status:'multiple',area_id:null,candidate_area_ids:['es:37201:O',S]}));
  test('no coordinate remains in assignment list',()=>{
    expect(assigned.assignments).toHaveLength(16);expect(assigned.assignments[10].status).toBe('no_coordinate');
  });
  test('same school split across features merged',()=>{
    const g=structuredClone(geo);g.features.push(structuredClone(g.features[0]));
    const a=loadAreas(g,'es');expect(a.areas).toHaveLength(4);
    expect(assignCrashes(point(134.005,34.005),a).assignments[0].status).toBe('assigned');
  });
  test('projected CRS and unclosed rings rejected',()=>{
    const g=structuredClone(geo);g.crs.properties.name='EPSG:3857';expect(()=>loadAreas(g,'es')).toThrow('CRS');
    const b=structuredClone(geo);b.features[0].geometry.coordinates[0].pop();expect(()=>loadAreas(b,'es')).toThrow('closed');
  });
});

describe('hand calculated conditions and counts',()=>{
  test('weekday Monday to Friday, holiday excluded, holiday eve included',()=>{
    expect([1,2,3,4,5,6,7].map(weekday=>isWeekday({weekday,holiday:3}))).toEqual([false,true,true,true,true,true,false]);
    expect(isWeekday({weekday:2,holiday:1})).toBe(false);expect(isWeekday({weekday:2,holiday:2})).toBe(true);
  });
  test.each([
    [6,59,false],[7,0,true],[8,59,true],[9,0,false],[13,59,false],[14,0,true],[17,59,true],[18,0,false]
  ] as const)('exact time %i:%i included=%s',(hour,minute,expected)=>{
    const c=structuredClone(crashes.crashes[0]);c.occurred.hour=hour;c.occurred.minute=minute;
    expect(matchesConditions(c,DEFAULT_CONDITIONS)).toBe(expected);
  });
  test('default count, mode totals, bands, fatal crash count, exact evidence ids',()=>{
    const s=summarizeArea(assigned,S);
    expect(s.status).toBe('available');expect(s.count).toBe(4);
    expect(s.by_mode).toEqual({ped:2,bicycle:2,ebike:1});
    expect(s.by_time_band.map(b=>b.count)).toEqual([2,2]);expect(s.fatal_crashes).toBe(1);
    expect(s.crash_ids).toEqual([id(1),id(2),id(4),id(10)]);
  });
  test.each([
    [[],0],[['ped'],2],[['bicycle'],2],[['ebike'],1],
    [['ped','bicycle'],3],[['ped','ebike'],3],[['bicycle','ebike'],3],[['ped','bicycle','ebike'],4]
  ] as [Mode[],number][])('mode selection %j -> %i',(modes,expected)=>expect(summarizeArea(assigned,S,cond({modes})).count).toBe(expected));
  test('disabled modes have zero displayed count',()=>expect(summarizeArea(assigned,S,cond({modes:['bicycle']})).by_mode).toEqual({ped:0,bicycle:2,ebike:0}));
  test('weekend and holiday switch',()=>expect(summarizeArea(assigned,S,cond({weekdays_only:false})).count).toBe(7));
  test('all-day half-open band',()=>expect(summarizeArea(assigned,S,cond({time_bands:[{id:'all',start:'00:00',end:'24:00'}]})).count).toBe(6));
  test('overlapping time bands do not double total',()=>{
    const s=summarizeArea(assigned,S,cond({time_bands:[{id:'a',start:'07:00',end:'09:00'},{id:'b',start:'08:00',end:'10:00'}]}));
    expect(s.count).toBe(3);expect(s.by_time_band.map(x=>x.count)).toEqual([2,2]);
  });
  test('explicit gaps include all condition-matching missing/ambiguous records',()=>{
    const s=summarizeArea(assigned,S);
    expect(s.gaps).toEqual({scope:'input_dataset',no_coordinate:1,unassigned:2,boundary:1,multiple:1,
      crash_ids:{no_coordinate:[id(11)],unassigned:[id(13),id(14)],boundary:[id(12)],multiple:[id(16)]}});
    expect(s.ambiguous_candidate_crash_ids).toEqual([id(12),id(16)]);
  });
  test('zero differs from no_data',()=>{
    expect(summarizeArea(assigned,H)).toMatchObject({status:'available',count:0,crash_ids:[]});
    expect(summarizeArea(assigned,H,cond({years:{from:2026,to:2026}}))).toMatchObject({status:'no_data',count:null,fatal_crashes:null,by_mode:{ped:null,bicycle:null,ebike:null},crash_ids:[]});
  });
  test('observed previous year is partial, never presented as complete',()=>{
    const s=summarizeArea(assigned,S,cond({years:{from:2024,to:2024}}));
    expect(s).toMatchObject({status:'partial',count:1,crash_ids:[id(9)]});expect(s.coverage.observed_only_years).toEqual([2024]);
  });
  test('partially unavailable year range',()=>{
    const s=summarizeArea(assigned,S,cond({years:{from:2025,to:2026}}));expect(s.status).toBe('partial');expect(s.count).toBe(4);expect(s.coverage.missing_years).toEqual([2026]);
  });
  test('empty file within nominal year is zero',()=>{
    const empty=loadCrashes(iconv.encode(iconv.decode(bytes,'cp932').split('\r\n')[0]+'\r\n','cp932'),{file_year:2025,prefecture_code:'81'});
    expect(summarizeArea(assignCrashes(empty,areas),S)).toMatchObject({status:'available',count:0});
  });
  test('invalid conditions and unknown area rejected',()=>{
    expect(()=>validateConditions(cond({years:{from:2026,to:2025}}))).toThrow();
    expect(()=>validateConditions(cond({time_bands:[{id:'bad',start:'18:00',end:'07:00'}]}))).toThrow();
    expect(()=>validateConditions(cond({time_bands:[{id:'bad',start:'7:00',end:'09:00'}]}))).toThrow();
    expect(()=>summarizeArea(assigned,'missing')).toThrow('Unknown');
  });
  test('card and every result roundtrip through JSON without loss',()=>{
    const card=inspectionCard(assigned,S);
    for(const result of [crashes,areas,assigned,summarizeArea(assigned,S),card]) expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    expect(card.summary.crash_ids).toEqual([id(1),id(2),id(4),id(10)]);
    expect(card.data_versions.every(s=>/^[a-f0-9]{64}$/.test(s.sha256))).toBe(true);
    expect(card.attribution.join(' ')).toContain('警察庁');expect(card.attribution.join(' ')).toContain('国土交通省');expect(card.attribution.join(' ')).toContain('加工');
  });
});
