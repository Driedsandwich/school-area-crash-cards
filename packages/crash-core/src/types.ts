/** All public results consist only of JSON values. Coordinates are [longitude, latitude]. */
export type Mode = 'ped' | 'bicycle' | 'ebike';
export type AreaKind = 'es' | 'jh';
export type Position = [number, number];
export type Ring = Position[];
export type Polygon = Ring[];
export interface DataSource { id: string; version: string; url: string | null; sha256: string }
export interface Provenance { sources: DataSource[] }
export interface Crash {
  crash_id: string; file_year: number;
  occurred: { year: number; month: number; day: number; hour: number; minute: number };
  weekday: number; holiday: number; lat: number | null; lon: number | null;
  coordinate_status: 'valid' | 'zero' | 'invalid'; raw_lat: string; raw_lon: string;
  prefecture_code: string; municipality_code: string;
  party_a_type: string; party_b_type: string;
  ped: boolean; bicycle: boolean; ebike: boolean; deaths: number; injuries: number;
  source_id: string;
}
export interface CrashDataset extends Provenance {
  crashes: Crash[]; file_years: number[]; observed_occurrence_years: number[];
  /** Nominal years represented by complete input files; not a guarantee of event-year completeness. */
  nominal_occurrence_years: number[];
  scope: { prefecture_code: string; municipality_code: string | null };
  stats: { input_rows: number; prefecture_rows: number; loaded_rows: number; no_coordinate: number };
}
export interface Area {
  area_id: string; school_code: string; name: string; municipality_code: string;
  kind: AreaKind; polygons: Polygon[]; source_id: string;
}
export interface AreaDataset extends Provenance { areas: Area[]; kind: AreaKind; crs: string; input_features: number }
export type AssignmentStatus = 'assigned' | 'unassigned' | 'multiple' | 'boundary' | 'no_coordinate';
export interface Assignment {
  crash: Crash; crash_id: string; area_id: string | null; status: AssignmentStatus;
  candidate_area_ids: string[]; inside_area_ids: string[]; boundary_area_ids: string[];
}
export interface AssignedDataset extends Provenance {
  assignments: Assignment[]; areas: Area[]; kind: AreaKind; boundary_meters: number;
  coverage: { file_years: number[]; nominal_occurrence_years: number[]; observed_occurrence_years: number[] };
  scope: CrashDataset['scope'];
}
export interface TimeBand { id: string; start: string; end: string }
export interface Conditions { years: { from: number; to: number }; weekdays_only: boolean; time_bands: TimeBand[]; modes: Mode[] }
export interface Summary extends Provenance {
  area_id: string; conditions: Conditions; status: 'available' | 'partial' | 'no_data';
  coverage: AssignedDataset['coverage'] & { missing_years: number[]; observed_only_years: number[] };
  count: number | null; by_mode: Record<Mode, number | null>;
  by_time_band: { id: string; start: string; end: string; count: number | null }[];
  fatal_crashes: number | null; crash_ids: string[];
  /** These counts apply to the entire input scope, not to this area's residents. */
  gaps: { scope: 'input_dataset'; no_coordinate: number; unassigned: number; boundary: number; multiple: number;
    crash_ids: Record<'no_coordinate' | 'unassigned' | 'boundary' | 'multiple', string[]> };
  ambiguous_candidate_crash_ids: string[];
}
