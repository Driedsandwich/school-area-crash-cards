import { assignCrashes } from '../packages/crash-core/src/spatial.ts';
import {
  DEFAULT_CONDITIONS, matchesConditions, summarizeArea, inspectionCard, validateConditions,
} from '../packages/crash-core/src/summary.ts';

export { DEFAULT_CONDITIONS, validateConditions };
export const AREA_KINDS = ['es', 'jh'];
export const MODE_NAMES = { ped: '歩行者', bicycle: '自転車', ebike: '駆動補助機付自転車' };
export const AREA_NAMES = { es: '小学校区', jh: '中学校区' };

export function envelope({ data_version, sources }, conditions, evidence_ids) {
  return { api_version: '1.0', data_version, sources, conditions, evidence_ids };
}

export function createCalculator(areasPayload, crashesPayload) {
  if (areasPayload.data_version.id !== crashesPayload.data_version.id) {
    throw new Error('学区と事故のデータ版が一致しません。');
  }
  const { areas, area_inputs } = areasPayload;
  const { crashes, coverage, scope, input_sources, input_stats } = crashesPayload;
  const areasById = new Map(areas.map(area => [area.area_id, area]));
  const crashesById = new Map(crashes.map(crash => [crash.crash_id, crash]));
  const assignments = new Map();
  function assigned(kind) {
    if (!assignments.has(kind)) {
      if (!AREA_KINDS.includes(kind)) throw new Error(`Unknown area kind: ${kind}`);
      const inputs = areas.filter(area => area.kind === kind).map(({ geometry, ...area }) => ({
        ...area, polygons: geometry.coordinates,
      }));
      assignments.set(kind, assignCrashes({
        ...coverage, crashes: crashes.map(crash => ({ ...crash, deaths: Number(crash.fatal) })),
        sources: input_sources, scope, stats: input_stats,
      }, { ...area_inputs[kind], areas: inputs, kind }));
    }
    return assignments.get(kind);
  }
  function getArea(id) {
    const area = areasById.get(id);
    if (!area) throw new Error(`Unknown area_id: ${id}`);
    return area;
  }
  function card(id, conditions = DEFAULT_CONDITIONS) {
    const result = inspectionCard(assigned(getArea(id).kind), id, conditions);
    const { crash_ids, gaps } = result.summary;
    const evidence = [...new Set([...crash_ids, ...Object.values(gaps.crash_ids).flat()])].sort();
    return {
      ...envelope(areasPayload, conditions, { area_ids: [id], crash_ids: evidence }),
      ...result,
      points: crash_ids.map(crashId => crashesById.get(crashId)),
    };
  }
  function listAreas(kind) {
    if (kind !== undefined && !AREA_KINDS.includes(kind)) throw new Error(`Unknown area kind: ${kind}`);
    const rows = areas.filter(area => kind === undefined || area.kind === kind)
      .map(({ geometry, ...area }) => area);
    return {
      ...envelope(areasPayload, null, { area_ids: rows.map(area => area.area_id) }),
      scope: areasPayload.scope, kind: kind ?? null, areas: rows,
    };
  }
  function compare(ids, conditions = DEFAULT_CONDITIONS) {
    const groups = {};
    const evidence = new Set();
    const results = ids.map(id => {
      const { kind, name, school_code } = getArea(id);
      const { gaps, ...summary } = summarizeArea(assigned(kind), id, conditions);
      groups[kind] = gaps;
      for (const crashId of summary.crash_ids) evidence.add(crashId);
      for (const crashId of Object.values(gaps.crash_ids).flat()) evidence.add(crashId);
      return { kind, name, school_code, ...summary };
    });
    return {
      ...envelope(areasPayload, conditions, { area_ids: ids, crash_ids: [...evidence].sort() }),
      areas: results, gaps_by_kind: groups,
      note: '学区種別ごとに別々に割当。小学校区と中学校区の件数は合算しない。',
    };
  }
  function ranking() {
    const results = compare(areas.map(area => area.area_id));
    const groups = Object.fromEntries(AREA_KINDS.map(kind => [kind, results.areas
      .filter(area => area.kind === kind)
      .map(({ area_id, name, school_code, count, crash_ids }) => ({ area_id, name, school_code, count, crash_ids }))
      .sort((a, b) => b.count - a.count || a.area_id.localeCompare(b.area_id))]));
    const matching = crashes.filter(crash => matchesConditions(crash, DEFAULT_CONDITIONS));
    return {
      ...envelope(areasPayload, DEFAULT_CONDITIONS, {
        area_ids: results.evidence_ids.area_ids, crash_ids: matching.map(crash => crash.crash_id).sort(),
      }),
      scope, matched_city: matching.length, groups, gaps_by_kind: results.gaps_by_kind,
      note: '一意に割り当たった事故件数の降順。同数は学区ID順。件数は交通量等で調整していない。',
    };
  }
  return { card, listAreas, compare, ranking };
}
