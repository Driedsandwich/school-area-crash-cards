import type { AreaDataset, AssignedDataset, Assignment, CrashDataset, Position, Ring } from './types.js';
const DEG = Math.PI / 180;
/** Equirectangular local metric at the crash latitude, adequate for the ~1m flag. */
export function distanceToSegmentMeters(p: Position, a: Position, b: Position): number {
  const xScale = 6371008.8 * DEG * Math.cos(p[1] * DEG), yScale = 6371008.8 * DEG;
  const ax = (a[0]-p[0])*xScale, ay = (a[1]-p[1])*yScale;
  const bx = (b[0]-p[0])*xScale, by = (b[1]-p[1])*yScale;
  const dx = bx-ax, dy = by-ay, len2 = dx*dx+dy*dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax*dx+ay*dy)/len2));
  return Math.hypot(ax+t*dx, ay+t*dy);
}
function insideRing(p: Position, ring: Ring): boolean {
  let inside = false;
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j];
    if ((a[1]>p[1]) !== (b[1]>p[1]) && p[0] < (b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
  }
  return inside;
}
export function assignCrashes(crashes: CrashDataset, areas: AreaDataset, opts: { boundary_meters?: number } = {}): AssignedDataset {
  const boundary_meters=opts.boundary_meters ?? 1;
  if (!Number.isFinite(boundary_meters) || boundary_meters < 0) throw new Error('Invalid boundary_meters');
  if (areas.areas.some(a => a.kind !== areas.kind)) throw new Error('Assign es and jh separately');
  const ids=areas.areas.map(a=>a.area_id);
  if (new Set(ids).size!==ids.length) throw new Error('Duplicate area_id');
  const crashIds=crashes.crashes.map(c=>c.crash_id);
  if (new Set(crashIds).size!==crashIds.length) throw new Error('Duplicate crash_id');
  const indexed=areas.areas.map(area=>({area, boxes:area.polygons.map(poly=>{
    const xs=poly[0].map(p=>p[0]),ys=poly[0].map(p=>p[1]);
    return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  })}));
  const assignments=crashes.crashes.map((crash): Assignment=>{
    const inside_area_ids:string[]=[],boundary_area_ids:string[]=[];
    const base={crash,crash_id:crash.crash_id,area_id:null,inside_area_ids,boundary_area_ids,candidate_area_ids:[]};
    if (crash.lat===null || crash.lon===null) return {...base,status:'no_coordinate'};
    if (!Number.isFinite(crash.lat) || !Number.isFinite(crash.lon)) throw new Error('Non-finite crash coordinates');
    const p:Position=[crash.lon,crash.lat];
    const dy=boundary_meters/(6371008.8*DEG), dx=dy/Math.max(1e-6,Math.cos(p[1]*DEG));
    for (const {area,boxes} of indexed) {
      let inside=false,boundary=false;
      area.polygons.forEach((poly,i)=>{
        const [minX,minY,maxX,maxY]=boxes[i];
        if (p[0]<minX-dx || p[0]>maxX+dx || p[1]<minY-dy || p[1]>maxY+dy) return;
        if (insideRing(p,poly[0]) && !poly.slice(1).some(r=>insideRing(p,r))) inside=true;
        for (const ring of poly) for(let j=1;j<ring.length;j++) {
          if(distanceToSegmentMeters(p,ring[j-1],ring[j])<=boundary_meters+1e-8) boundary=true;
        }
      });
      if(inside) inside_area_ids.push(area.area_id);
      if(boundary) boundary_area_ids.push(area.area_id);
    }
    const candidate_area_ids=[...new Set([...inside_area_ids,...boundary_area_ids])].sort();
    const status=boundary_area_ids.length ? 'boundary' : inside_area_ids.length>1 ? 'multiple' : inside_area_ids.length===1 ? 'assigned' : 'unassigned';
    return {...base,candidate_area_ids,status,area_id:status==='assigned'?inside_area_ids[0]:null};
  });
  return { assignments,areas:structuredClone(areas.areas),kind:areas.kind,boundary_meters,
    sources: [...crashes.sources,...areas.sources], scope:structuredClone(crashes.scope),
    coverage:{file_years:[...crashes.file_years],nominal_occurrence_years:[...crashes.nominal_occurrence_years],observed_occurrence_years:[...crashes.observed_occurrence_years]} };
}
