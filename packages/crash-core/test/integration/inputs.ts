import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAreas,loadCrashes,sha256 } from '../../src/index.js';
import type { DataSource } from '../../src/index.js';
export const root=fileURLToPath(new URL('../..',import.meta.url));
export function readIntegrationInputs(rawDirectory?:string){
  const manifest=JSON.parse(readFileSync(resolve(root,'data/manifest.json'),'utf8'));
  const upstream=(name:string):DataSource=>{
    const s=manifest.sources.find((s:{name:string})=>s.name===name);
    return {id:name,version:name.includes('2025')?'2025':'2023',url:s.url,sha256:s.sha256};
  };
  const area=(prefix:'A27'|'A32')=>{
    const filename=`takamatsu-${prefix}-2023.geojson`;
    return loadAreas(readFileSync(resolve(root,'data',filename),'utf8'),prefix==='A27'?'es':'jh',{
      municipality_code:'37201',source:{id:filename,version:'2023',url:upstream(`${prefix}-23_37_GML.zip`).url},upstream_sources:[upstream(`${prefix}-23_37_GML.zip`)]});
  };
  const cityName='takamatsu-honhyo-2025.cp932.csv';
  const original=upstream('honhyo_2025.csv');
  const bytes=readFileSync(rawDirectory?resolve(rawDirectory,'honhyo_2025.csv'):resolve(root,'data',cityName));
  if(rawDirectory&&sha256(bytes)!==original.sha256) throw new Error('Original CSV hash mismatch');
  const crashes=loadCrashes(bytes,{file_year:2025,prefecture_code:'81',...(rawDirectory?{}:{municipality_code:'201'}),
    source:{id:rawDirectory?'honhyo_2025.csv':cityName,version:rawDirectory?'2025':'2025 (高松市抽出)',url:original.url},upstream_sources:rawDirectory?[]:[original]});
  return {crashes,es:area('A27'),jh:area('A32')};
}
