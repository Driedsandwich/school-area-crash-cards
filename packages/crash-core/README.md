学区別 歩行者・自転車事故カルテ — 計算コア（初版）

高松市（37201）の学校区内で、歩行者・自転車・駆動補助機付自転車が当事者A/Bに含まれる事故を集計する TypeScript ライブラリです。年齢を問わず、事故の発生地点で数えます。児童生徒の事故数、通学中の事故数、居住者の事故数ではありません。画面・サーバー・公開処理はありません。

合格条件は実装前に [ACCEPTANCE.md](ACCEPTANCE.md) に固定しました。手製16事故・4学区に対する58試験と実データの9試験、合計67試験が成功し、`npx tsc --noEmit` はエラー0でした。実行環境は Node 26.13.0 / npm 11.20.0、対象は Node 20以上です。Node 20そのものでの実行は未確認です。

取得は指定された10ファイル・ページへのGETだけです。ページ内のリンクをたどる一括収集、外部API、地図API、公開・送信・書き込みは行っていません。npm依存の取得はこれとは別です。取得日時（UTC）、URL、元バイト数、SHA-256を [data/manifest.json](data/manifest.json) に記録しました。大型の元CSV/ZIPは同梱していません。高松市だけのCSVと学区GeoJSONは合計約1.86 MBです。

**実行方法。** このディレクトリで実行します。npmのキャッシュは `.npmrc` によりこのディレクトリの `.npm-cache/` に置きます。通常の試験と集計は同梱データだけで動き、通信しません。

```sh
npm ci
npm test
npx tsc --noEmit
npm run integration
```

`npm run integration` は高松市抽出データから集計を再計算して標準出力にJSONを出します。香川県全体を再計算する場合は、台帳とSHAが一致する原本 `honhyo_2025.csv` を成果物外のフォルダに置き、次を実行します。

```sh
npm run integration -- /absolute/path/to/raw
```

全抽出物を作り直す場合は、同じフォルダに台帳のCSV、2つのZIP、3つのXLSXを用意し、`npm run prepare-data -- /absolute/path/to/raw` を実行します。台帳とのハッシュ照合と確認済み条件表のゲートを通ったときだけ生成します。ダウンロードや条件変更への自動同意はしません。元データの改版時は、条件表・コード表・定義書を再確認し、台帳と根拠記録も更新する必要があります。

**使い方。** `loadCrashes` / `loadAreas` の戻り値は配列だけでなく、データ版・SHA・範囲を保持するオブジェクトです。これをそのまま次の関数へ渡します。

```ts
import { readFileSync } from 'node:fs';
import {
  loadCrashes, loadAreas, assignCrashes,
  summarizeArea, inspectionCard, DEFAULT_CONDITIONS
} from './src/index.js';

const manifest = JSON.parse(readFileSync('data/manifest.json', 'utf8'));
const original = (name: string, version: string) => {
  const s = manifest.sources.find((s: { name: string }) => s.name === name);
  return { id: name, version, url: s.url, sha256: s.sha256 };
};
const npa = original('honhyo_2025.csv', '2025');
const mlit = original('A27-23_37_GML.zip', '2023');
const crashes = loadCrashes(readFileSync('data/takamatsu-honhyo-2025.cp932.csv'), {
  file_year: 2025, prefecture_code: '81', municipality_code: '201',
  source: { id: 'takamatsu-honhyo-2025.cp932.csv', version: '2025 (高松市抽出)', url: npa.url },
  upstream_sources: [npa]
});
const areas = loadAreas(readFileSync('data/takamatsu-A27-2023.geojson', 'utf8'), 'es', {
  municipality_code: '37201',
  source: { id: 'takamatsu-A27-2023.geojson', version: '2023', url: mlit.url },
  upstream_sources: [mlit]
});
const assigned = assignCrashes(crashes, areas); // 境界しきい値は1m
const areaId = 'es:37201:B137220100014'; // 新番丁小学校
const summary = summarizeArea(assigned, areaId, DEFAULT_CONDITIONS);
const card = inspectionCard(assigned, areaId, DEFAULT_CONDITIONS);
console.log(summary.count); // 15
console.log(JSON.stringify(card));
```

上の例はこのディレクトリの `example.ts` に保存し、`npx tsx example.ts` で実行できます。配布物はTypeScriptソースで、Node 20で直接TSを実行する際には同梱の開発依存 `tsx` を使います。

中学校区は `A32` のGeoJSONを `kind: 'jh'` で読み、小学校区とは別に割り当てます。`area_id` は `es|jh:行政区域コード:学校コード`、`crash_id` は `ファイル年:警察庁都道府県コード:警察署等コード:本票番号` です。先頭のゼロを維持します。同一学区の分割地物は同じIDの `polygons` にまとめ、複数所属とは数えません。重複事故IDは例外で停止し、黙って二重計上しません。

**入力と出力の型。** 完全な定義は [src/types.ts](src/types.ts)、オプションは [src/loaders.ts](src/loaders.ts) にあります。すべての公開結果は `JSON.stringify` → `JSON.parse` で情報を失わず往復できます。画面・読み取りAPI・MCPには同じ結果を渡せます。API/MCPサーバーそのものは未実装です。

```ts
type AreaKind = 'es' | 'jh';
type Mode = 'ped' | 'bicycle' | 'ebike';
type DataSource = { id: string; version: string; url: string | null; sha256: string };
type Conditions = {
  years: { from: number; to: number }; // 発生年、両端を含む
  weekdays_only: boolean;
  time_bands: { id: string; start: string; end: string }[];
  modes: Mode[];
};

// loadCrashes(csvBytes: Uint8Array, opts: CrashOptions): CrashDataset
// opts: file_year, prefecture_code (警察庁2桁), municipality_code? (3桁),
//       source? {id?, version?, url?}, upstream_sources?: DataSource[]
// CrashDataset: crashes[], sources[], file_years[], nominal_occurrence_years[],
//              observed_occurrence_years[], scope, stats
// crashes[]:
// {crash_id, file_year, occurred:{year,month,day,hour,minute}, weekday, holiday,
//  lat:number|null, lon:number|null, raw_lat, raw_lon, coordinate_status,
//  prefecture_code, municipality_code, party_a_type, party_b_type,
//  ped, bicycle, ebike, deaths, injuries, source_id}

// loadAreas(geojson: unknown | string, kind: AreaKind, opts?: AreaOptions): AreaDataset
// opts: municipality_code? (5桁), source?, upstream_sources?
// AreaDataset: areas[], kind, crs, input_features, sources[]
// areas[]: {area_id, school_code, name, municipality_code, kind,
//           polygons: [number,number][][][], source_id}
// polygons は polygon -> ring -> [経度,緯度]。先頭ringが外周、残りが穴。

// assignCrashes(crashes: CrashDataset, areas: AreaDataset,
//               opts?: {boundary_meters?: number}): AssignedDataset
// AssignedDataset: assignments[], areas[], kind, boundary_meters,
//                  coverage, scope, sources[]
// assignments[]: {crash, crash_id, area_id:string|null, status,
//                 candidate_area_ids[], inside_area_ids[], boundary_area_ids[]}
// status: 'assigned'|'unassigned'|'multiple'|'boundary'|'no_coordinate'

// summarizeArea(assigned: AssignedDataset, area_id: string,
//               conditions?: Conditions): Summary
// Summary: area_id, conditions, status, coverage, count:number|null,
//          by_mode, by_time_band[], fatal_crashes:number|null, crash_ids[],
//          gaps, ambiguous_candidate_crash_ids[], sources[]

// inspectionCard(assigned, area_id, conditions?): {
//   schema_version, area, conditions, summary, attribution[], data_versions[],
//   method, limitations[]
// }
```

CSVはCP932として読み、ヘッダの全角・半角空白を除去して照合します。必要列不足、CSV構文エラー、不正な日付・時刻・曜日・祝日、重複IDは例外にします。座標の不正だけは捨てず `lat = lon = null` とし、`coordinate_status: 'zero' | 'invalid'` と元の文字列を残します。GeoJSONは文字列またはオブジェクトを受け取り、Polygon / MultiPolygonだけを扱います。明示CRSはEPSG:6668 / EPSG:4326 / CRS84を受け付け、CRS省略はGeoJSONの経度・緯度順として扱います。未閉鎖ring、非有限座標、緯度経度の範囲外、空の形状、投影座標系は例外です。自己交差などの位相検査・修復は行いません。

SHA-256は入力バイト列（GeoJSON文字列はUTF-8）から算出します。GeoJSONオブジェクトを渡す場合だけは `JSON.stringify` した表現のSHAです。原本のバイト単位の追跡には文字列を渡してください。`source_id` と `sources` / `data_versions` を対応させ、`upstream_sources` には原本のZIP/CSVのSHAも渡せます。省略時でも入力SHAは残りますが、版が未指定の場合は `unspecified`、URLは `null` になります。

**計算規則。** 初期条件は発生年2025、月〜金かつ祝日当日以外、07:00〜09:00と14:00〜18:00、3形態すべてです。発生日時は日本の現地時刻の数値として扱い、UTCへの変換やブラウザのタイムゾーンに依存した変換はしません。開始を含み終了を含まないため、07:00と14:00を含み、09:00と18:00を含みません。`24:00` は終了だけに使えます。日またぎ時間帯は `23:00–24:00` と `00:00–01:00` のように分割します。空の形態一覧または空の時間帯一覧は0件です。

AまたはBが形態コードに一致すれば対象です。A/Bが両方歩行者でも事故件数は1、異なる形態の事故も総数では1です。形態別内訳は選択中の形態への重複を許すため、内訳合計が事故総数を上回る場合があります。選択しなかった形態の内訳は0です。重なる時間帯でも総数は1回だけ数え、各時間帯の内訳にはそれぞれ載せます。死亡事故数は `deaths > 0` の事故件数であり、死者数の合計ではありません。

緯度9桁を `DDMMSSsss`、経度10桁を `DDDMMSSsss` として、`度 + 分/60 + (秒＋小数秒)/3600` に変換します。例 `341833267 → 34°18′33.267″ → 34.3092408333333`、`1340300646 → 134°03′00.646″ → 134.0501794444444`。分・秒が60以上、桁不足・超過、非数字、0座標は無効です。十進度の文字列として読んだり、欠けた桁を補ったりしません。

点が外周内かつ全ての穴の外なら内部です。MultiPolygonは各部分の和として判定します。各ringの線分までの距離が1m以内なら境界扱いにします。距離は点の緯度での局所正距円筒近似、地球平均半径6,371,008.8mです。穴の境界も対象で、線の内外両側に同じしきい値を適用します。これは厳密な測地計算・元データの精度保証ではありません。

状態の優先順位は「座標なし → いずれかの境界付近 → 複数学区の内部 → 1学区の内部 → 未割当」です。境界付近で別学区の内部にもある場合も境界状態とし、内部ID・境界ID・候補IDをすべて返します。確定件数に入るのは `assigned` のみです。

`gaps` は条件に該当する入力全体の座標なし・未割当・境界・複数所属の件数と事故IDです。学区への所属が分からない行を、その学区の欠損件数と断定しないため、`scope: 'input_dataset'` を付けています。`ambiguous_candidate_crash_ids` はその学区が候補となる境界・複数所属だけです。

`available` は要求年が入力ファイルの名目年に含まれる場合で、0件も有効な結果です。`no_data` は要求年に名目年も観測済み発生年も一つもなく、`count` / 形態別 / 時間帯別 / 死亡事故件数を `null` にします。欠けている年を含む範囲や、2025ファイル中の2024年・2020年だけを問う場合は `partial` とし、ある行だけの暫定件数を返します。`coverage.missing_years` と `observed_only_years` を必ず一緒に見てください。観測済み最小年から最大年までを全年度収録と推定しません。`available` も、暦年中の事故が漏れなく収録されていることや、人口・交通量に対する危険率を意味しません。

**原文で確かめた利用条件。** 2026-11-11取得の [自治体別条件表](https://nlftp.mlit.go.jp/ksj/gml/codelist/R5_Terms_of_use_municipality_data.xlsx)、シート `R5年度（小中学校区）_公開に関する利用条件`、Excel行1298（A〜K列）は次のとおりです。以下のセル値は原文の引用です。

| 都道府県 | 行政CD | 自治体 | R5小学校区 公開条件 | 利用条件 | 特記条件 | 特記条件詳細 | R5中学校区 公開条件 | 利用条件 | 特記条件 | 特記条件詳細 |
|---|---|---|---|---|---|---|---|---|---|---|
| 37香川県 | 37201 | 高松市 | 01公開 | オープンデータ公開 | 2.なし | - | 01公開 | オープンデータ公開 | 2.なし | - |

事前調査と一致しました。小・中とも、この行に特記条件はありません。確認セルとシート名は [data/source-checks.json](data/source-checks.json) に保存しています。これは高松市の確認結果であり、他自治体への許諾の一般化はしません。

警察庁の [利用規約](https://www.npa.go.jp/rules/index.html) はPDL1.0準拠、出典表示と編集・加工の明示を求めています。国土数値情報の [利用規約](https://nlftp.mlit.go.jp/ksj/other/agreement.html) は2026年3月23日施行のPDL1.0適用表示でした。一方、[A27個別ページ](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A27-2023.html) と [A32個別ページ](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A32-2023.html) の使用許諾表示は、どちらも原文で「オープンデータ（CC_BY_4.0（一部制限））」でした。総則のPDL表示だけで個別表示を置き換えず、個別データの表示と自治体条件表を併記します。

**コード表・定義書の照合。** [2025コード表](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/2025/codebook_2025.xlsx) の次のセルを確認しました。歩行者・自転車・駆動補助機付自転車、曜日、祝日、年齢層に関する事前調査との相違はありません。

| シートとセル | 原文のコード・区分（引用） | 計算での使用 |
|---|---|---|
| 当事者種別 B56:C56 | 51 / 軽車両－自転車 | bicycle |
| 当事者種別 B59:C59 | 52 / 軽車両－駆動補助機付自転車 | ebike |
| 当事者種別 B63:C63 | 61 / 歩行者 | ped |
| 年齢 B7:C7 | 01 / 0～24歳 | 子供だけを識別できないため年齢で絞らない |
| 都道府県 B47:C47 | 81 / 香川 | CSVの県フィルタ。JISの37と異なる |

曜日シートB7:C13は1が日、2〜6が月〜金、7が土、祝日シートB8:C10は1が当日、2が前日、3がその他でした。前日は平日から除外しません。地点緯度シートC5の原文は「緯度は世界測地系（度分秒）とする。」、経度シートC5も世界測地系・度分秒の指定です。死者数シートC4は24時間以内死亡の人数を定義しており、30日以内死亡を意味しません。

[2025定義書](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/2025/fileteigisyo_2025.xlsx) の本票B67:E68には緯度が「固定長・文字列」「9」、経度が「固定長・文字列」「10」とあります。本票番号は4桁、警察署等コードは3桁です。発生日時は独立した年・月・日・時・分の列で、ファイル年を発生年として代用しません。

学区の個別ページでは行政区域コードがA27_001/A32_001、学校コードがA27_003/A32_003、名称がA27_004/A32_004と確認できました。ページの座標系はJGD2011（B, L）、ZIP内GeoJSONのCRS原文は `urn:ogc:def:crs:EPSG::6668` です。GeoJSON座標配列は経度・緯度の順です。警察庁の「世界測地系」の具体的な実現系・観測時点はこれらの原文からは未確認で、JGD2011への厳密な時点変換はしていません。

**出典・加工表示。** カルテにも出力する表示の内容は次のとおりです。

> 出典：警察庁「交通事故統計情報のオープンデータ」2025年本票を抽出・座標変換・集計して作成。出典：国土交通省「国土数値情報（小学校区・中学校区）2023年度」を抽出し、事故地点との空間照合・集計を行って作成。本カルテは作成者による加工物であり、警察庁・国土交通省による作成・認定を示すものではありません。

原本は [2025年本票](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/2025/honhyo_2025.csv)、[香川県A27 ZIP](https://nlftp.mlit.go.jp/ksj/gml/data/A27/A27-23/A27-23_37_GML.zip)、[香川県A32 ZIP](https://nlftp.mlit.go.jp/ksj/gml/data/A32/A32-23/A32-23_37_GML.zip) です。加工では学校区の座標を簡略化・丸めていません。CSVは高松市の原文行を全列維持しています。台帳は原本のSHAと抽出物のSHAを区別します。

**実データの実行結果。** 以下は実際に計算した値です。香川県全体の実行は [test/integration/full-report.json](test/integration/full-report.json)、同梱した高松市抽出物で再現できる結果は [test/integration/city-report.json](test/integration/city-report.json) にあります。全県結果の再計算には成果物外の原本CSVが必要です。通常の `npm test` は高松市を再計算し、全県については保存した結果とハッシュを検証します。

| 入力 | 行数 | 座標なし | 発生年の内訳 |
|---|---:|---:|---|
| 2025本票・全国 | 287,023 | 全国分は未集計 | 全国分は未集計 |
| 香川県 | 2,649 | 0 | 2020年: 1 / 2024年: 70 / 2025年: 2,578 |
| 高松市 | 1,432 | 0 | 2020年: 1 / 2024年: 42 / 2025年: 1,389 |

学区の入力は高松市に絞って小学校区50地物・50学区、中学校区22地物・22学区でした。初期条件に該当する事故は香川県293件、高松市176件です。未割当117件は県内の高松市外の行で、高松市の欠損117件を意味しません。

| 入力範囲・学校種別 | 条件該当 | 確定 | 未割当 | 境界（約1m） | 複数所属 | 座標なし |
|---|---:|---:|---:|---:|---:|---:|
| 香川県・小 | 293 | 173 | 117 | 3 | 0 | 0 |
| 香川県・中 | 293 | 164 | 117 | 2 | 10 | 0 |
| 高松市・小 | 176 | 173 | 0 | 3 | 0 | 0 |
| 高松市・中 | 176 | 164 | 0 | 2 | 10 | 0 |

上位5学区は確定件数の降順、同数は `area_id` 昇順です。県全体入力と高松市入力の上位・確定件数は一致しました。全形態を対象にした件数で、死亡事故は事故に1人以上の死者があった件数です。交通量・人口による正規化はしていません。

| 学校種別 | 学区名 | 件数 | 歩行者 | 自転車 | 駆動補助 | 死亡事故 | area_id |
|---|---|---:|---:|---:|---:|---:|---|
| 小 | 新番丁小学校 | 15 | 8 | 10 | 2 | 1 | `es:37201:B137220100014` |
| 小 | 高松第一小学校 | 15 | 2 | 11 | 2 | 0 | `es:37201:B137220100069` |
| 小 | 鶴尾小学校 | 10 | 5 | 5 | 0 | 0 | `es:37201:B137220100078` |
| 小 | 林小学校 | 10 | 2 | 8 | 0 | 0 | `es:37201:B137220100149` |
| 小 | 亀阜小学校 | 8 | 0 | 8 | 0 | 0 | `es:37201:B137220100023` |
| 中 | 紫雲中学校 | 23 | 8 | 18 | 2 | 1 | `jh:37201:C137220100030` |
| 中 | 勝賀中学校 | 17 | 1 | 15 | 1 | 0 | `jh:37201:C137220100110` |
| 中 | 玉藻中学校 | 15 | 1 | 14 | 0 | 0 | `jh:37201:C137220100058` |
| 中 | 高松第一中学校 | 15 | 2 | 11 | 2 | 0 | `jh:37201:C137220100067` |
| 中 | 協和中学校 | 14 | 3 | 11 | 0 | 0 | `jh:37201:C137220100094` |

中学校区の複数所属10件は、原本ポリゴン上で桜町中学校・一宮中学校・香東中学校・太田中学校の4校すべての内部でした。選択制区域などの行政上の理由は指定資料だけでは未確認です。恣意的な1校への割当や4重計上はせず、候補を `ambiguous` に残しました。原本境界の重なりを解消する処理もしていません。

**地図照合用の5事故。** 初期条件に該当し、小・中どちらも一意に割り当てられた事故を原本の順で5件選びました。十進度は表示のみ小数点以下10桁、内部計算・JSONは丸めていません。所属は本コアによる幾何判定で、地図上での目視照合は未確認です。

| crash_id | 元緯度DMS | 元経度DMS | 緯度（十進度） | 経度（十進度） | 小学校区 | 中学校区 |
|---|---|---|---:|---:|---|---|
| `2025:81:107:0009` | `341932813` | `1335937065` | 34.3257813889 | 133.9936291667 | 鬼無小学校 | 勝賀中学校 |
| `2025:81:107:0021` | `342047652` | `1340223808` | 34.3465700000 | 134.0399466667 | 新番丁小学校 | 紫雲中学校 |
| `2025:81:107:0024` | `341925384` | `1340443488` | 34.3237177778 | 134.0787466667 | 木太小学校 | 玉藻中学校 |
| `2025:81:107:0042` | `342032218` | `1340317672` | 34.3422827778 | 134.0549088889 | 高松第一小学校 | 高松第一中学校 |
| `2025:81:107:0045` | `342010457` | `1340211138` | 34.3362380556 | 134.0364272222 | 亀阜小学校 | 紫雲中学校 |

対応する完全な `area_id`、発生日時、元値・十進度は両レポートの `samples` にあります。全てファイル年・発生年とも2025です。

**未実装・未確認の範囲。** 地図画面、道路や通学路との一致判定、通学中かどうかの判定、年齢による絞り込み、歩行者・自転車の交通量に基づく危険率、補充票にしか現れない当事者、API/MCPのサーバー実装は含めません。指定外のデータは取得していません。2023年度学区と2025年・現在の学区の一致、重複区域の行政上の意味、事故点の目視照合は未確認です。約1mの境界判定は数値上の近接フラグで、世界測地系とJGD2011の具体的実現系・時点差や元データの位置精度を解消するものではありません。以前の発生年の行は残しますが、その年全体を収録した資料としては扱いません。
