/** Uses only already downloaded allowlisted files; never downloads or uploads. */
import { readFileSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync,strFromU8 } from 'fflate';
import Papa from 'papaparse';
import iconv from 'iconv-lite';
import { loadAreas,loadCrashes,sha256,assignCrashes,inspectionCard } from '../src/index.js';
import type { AreaDataset, DataSource } from '../src/index.js';
import { makeReport } from '../test/integration/report-lib.js';
const rawDir=process.argv[2];
if(!rawDir) throw new Error('Usage: npm run prepare-data -- /absolute/path/to/raw');
const root=fileURLToPath(new URL('..',import.meta.url));
const manifest=JSON.parse(readFileSync(resolve(root,'data/manifest.json'),'utf8'));
const checks=JSON.parse(readFileSync(resolve(root,'data/source-checks.json'),'utf8'));
const t=checks.terms.cells;
if(t.B1298!=='37201'||t.E1298!=='オープンデータ公開'||t.I1298!=='オープンデータ公開'||t.F1298!=='2.なし'||t.J1298!=='2.なし'||t.G1298!=='-'||t.K1298!=='-') throw new Error('Terms gate failed: use synthetic fixtures only');
const source=(name:string):DataSource=>{
  const s=manifest.sources.find((x:{name:string})=>x.name===name);
  if(!s?.sha256) throw new Error(`Missing manifest source: ${name}`);
  return {id:name,version:name.includes('2025')?'2025':'2023',url:s.url,sha256:s.sha256};
};
const read=(name:string)=>{
  const bytes=readFileSync(resolve(rawDir,name));
  if(sha256(bytes)!==source(name).sha256) throw new Error(`Source hash mismatch: ${name}`);
  return bytes;
};
// Tie the manually checked cells to the exact downloaded workbook.
read('R5_Terms_of_use_municipality_data.xlsx');read('codebook_2025.xlsx');read('fileteigisyo_2025.xlsx');
const artifacts:{path:string;bytes:number;sha256:string;derived_from:string[];operation:string}[]=[];
function writeArtifact(path:string,data:string|Uint8Array,derived_from:string[],operation:string){
  writeFileSync(resolve(root,path),data);artifacts.push({path,bytes:Buffer.byteLength(data),sha256:sha256(data),derived_from,operation});
}
function prepareArea(prefix:'A27'|'A32'):AreaDataset {
  const name=`${prefix}-23_37_GML.zip`,contents=unzipSync(read(name));
  const geo=JSON.parse(strFromU8(contents[`${prefix}-23_37.geojson`]));
  geo.features=geo.features.filter((f:{properties:Record<string,string>})=>f.properties[`${prefix}_001`]==='37201');
  const text=JSON.stringify(geo)+'\n',filename=`takamatsu-${prefix}-2023.geojson`;
  writeArtifact(`data/${filename}`,text,[name],`ZIP内GeoJSONを${prefix}_001=37201で抽出。座標簡略化なし。`);
  return loadAreas(text,prefix==='A27'?'es':'jh',{municipality_code:'37201',source:{id:filename,version:'2023',url:source(name).url},upstream_sources:[source(name)]});
}
const es=prepareArea('A27'),jh=prepareArea('A32');
const fullBytes=read('honhyo_2025.csv');
const csv=iconv.decode(fullBytes,'cp932');
// Preserve original row text, header, CP932 encoding and line endings.
const lines=csv.split(/\r?\n/),header=lines[0];
const headers=Papa.parse<string[]>(header).data[0];
const prefCol=headers.indexOf('都道府県コード'),cityCol=headers.indexOf('市区町村コード');
if(prefCol<0||cityCol<0) throw new Error('Missing scope columns');
const selected=lines.slice(1).filter(line=>{if(!line)return false;const r=Papa.parse<string[]>(line).data[0];return r[prefCol]==='81'&&r[cityCol]==='201';});
const cityBytes=iconv.encode([header,...selected,''].join('\r\n'),'cp932');
const cityName='takamatsu-honhyo-2025.cp932.csv';
writeArtifact(`data/${cityName}`,cityBytes,['honhyo_2025.csv'],'都道府県コード=81 かつ市区町村コード=201。全列・原文行を維持。');
const city=loadCrashes(cityBytes,{file_year:2025,prefecture_code:'81',municipality_code:'201',source:{id:cityName,version:'2025 (高松市抽出)',url:source('honhyo_2025.csv').url},upstream_sources:[source('honhyo_2025.csv')]});
const full=loadCrashes(fullBytes,{file_year:2025,prefecture_code:'81',source:{id:'honhyo_2025.csv',version:'2025',url:source('honhyo_2025.csv').url}});
const fullReport=makeReport(full,es,jh),cityReport=makeReport(city,es,jh);
for(const [name,report] of [['full-report',fullReport],['city-report',cityReport]] as const) writeArtifact(`test/integration/${name}.json`,JSON.stringify(report,null,2)+'\n',['honhyo_2025.csv','A27-23_37_GML.zip','A32-23_37_GML.zip'],'初期条件による計算結果。fullは香川県、cityは高松市の入力。');
const card=inspectionCard(assignCrashes(city,es),cityReport.es.top5[0].area_id);
// The example card includes the actual area geometry and complete provenance.
writeArtifact('data/example-card.json',JSON.stringify(card)+'\n',[cityName,'takamatsu-A27-2023.geojson'],'最多小学校区のJSONカルテ。');
manifest.artifacts=artifacts;
manifest.notes=['原本CSV/ZIP/XLSX/HTMLは成果物外。source-checks.jsonに確認セルを記録。','事故CSV県コード81 + 市区町村201 = 高松市37201。県コード81は警察庁独自。','学校区は学校コードと行政区域コードで同一学区の分割地物を統合。'];
writeFileSync(resolve(root,'data/manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({kagawa:fullReport.input_stats,city:cityReport.input_stats,es:fullReport.es.statuses,jh:fullReport.jh.statuses},null,2));
