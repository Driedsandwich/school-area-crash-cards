# 数値と出典

p は資料内の頁順。応募欄の数値は欄名で示す。同じ数値でも出現する場所や意味が異なる場合はそれぞれ照合する。作品の値は事実台帳または配布データ、外部資料に由来する値は [SOURCES.md](SOURCES.md) の抜き書きまたは転記と照合する。照合は `node deck/check-numbers.mjs` で行う。

<!-- ledger:start -->
| 頁・応募欄 | 資料での書き方 | 照合元 | 照合値 |
| --- | --- | --- | --- |
| p1 | 15件 | submission/facts.json · `counts.example.count` | `15` |
| p1 | 2025年 | submission/facts.json · `assumptions.conditions.years.from` | `2025` |
| p1 | 11頁 | [index.html](index.html#sources) · スライドの順序 | `11` |
| p1 | A4 | submission/facts.json · `headline_candidates.1.counted` | `"高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区50と中学校区22の合計。"` |
| p1 | 1枚 | submission/facts.json · `delivery.default_print_pages_a4` | `1` |
| p2 | 10年 | [SOURCES.md L26](SOURCES.md#takamatsu-inspection-cycle) | `"10"` |
| p2 | 2025年度 | [SOURCES.md L12](SOURCES.md#takamatsu-inspection-year) | `"2025"` |
| p2 | 9箇所 | [SOURCES.md L16](SOURCES.md#takamatsu-inspection-places) | `"9"` |
| p2 | 7年度 | [SOURCES.md L14](SOURCES.md#takamatsu-inspection-era) | `"7"` |
| p4 | 15件 | submission/facts.json · `counts.example.count` | `15` |
| p4 | 7件 | submission/facts.json · `counts.example.by_time_band.0.count` | `7` |
| p4 | 8件 | submission/facts.json · `counts.example.by_time_band.1.count` | `8` |
| p4 | 8件 | submission/facts.json · `counts.example.by_mode.ped` | `8` |
| p4 | 10件 | submission/facts.json · `counts.example.by_mode.bicycle` | `10` |
| p4 | 2件 | submission/facts.json · `counts.example.by_mode.ebike` | `2` |
| p5 | 2025年版 | submission/facts.json · `scope.file_years.0` | `2025` |
| p5 | 2025年版 | submission/facts.json · `assumptions.conditions.years.from` | `2025` |
| p5 | 07:00 | submission/facts.json · `assumptions.conditions.time_bands.0.start` | `"07:00"` |
| p5 | 09:00 | submission/facts.json · `assumptions.conditions.time_bands.0.end` | `"09:00"` |
| p5 | 14:00 | submission/facts.json · `assumptions.conditions.time_bands.1.start` | `"14:00"` |
| p5 | 18:00 | submission/facts.json · `assumptions.conditions.time_bands.1.end` | `"18:00"` |
| p5 | 1m | submission/facts.json · `assumptions.method.boundary_meters` | `1` |
| p5 | 11頁 | [index.html](index.html#sources) · スライドの順序 | `11` |
| p5 | 176件 | submission/facts.json · `counts.default_filter.takamatsu_count` | `176` |
| p5 | 173件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.es.assigned` | `173` |
| p5 | 164件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.jh.assigned` | `164` |
| p5 | 3件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.es.boundary` | `3` |
| p5 | 2件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.jh.boundary` | `2` |
| p5 | 0件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.es.multiple` | `0` |
| p5 | 10件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.jh.multiple` | `10` |
| p5 | 0件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.es.unassigned` | `0` |
| p5 | 0件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.jh.unassigned` | `0` |
| p5 | 0件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.es.no_coordinate` | `0` |
| p5 | 0件 | submission/facts.json · `counts.default_filter.takamatsu_assignment_by_kind.jh.no_coordinate` | `0` |
| p5 | 11頁 | [index.html](index.html#sources) · スライドの順序 | `11` |
| p6 | 2018年 | [SOURCES.md L37](SOURCES.md#mie-case-year) | `"2018"` |
| p6 | 75小学校区 | [SOURCES.md L39](SOURCES.md#toyota-school-areas) | `"75"` |
| p7（画面引用） | 2025 | submission/facts.json · `assumptions.conditions.years.from` | `2025` |
| p7（画面引用） | 07:00 | submission/facts.json · `assumptions.conditions.time_bands.0.start` | `"07:00"` |
| p7（画面引用） | 09:00 | submission/facts.json · `assumptions.conditions.time_bands.0.end` | `"09:00"` |
| p7（画面引用） | 14:00 | submission/facts.json · `assumptions.conditions.time_bands.1.start` | `"14:00"` |
| p7（画面引用） | 18:00 | submission/facts.json · `assumptions.conditions.time_bands.1.end` | `"18:00"` |
| p7（画面引用） | 2023 | submission/facts.json · `scope.boundary_sources.0.version` | `"2023"` |
| p7 | 15件 | submission/facts.json · `counts.example.count` | `15` |
| p7 | 11頁 | [index.html](index.html#sources) · スライドの順序 | `11` |
| p8 | 50 | submission/facts.json · `counts.area_count.es` | `50` |
| p8 | 22 | submission/facts.json · `counts.area_count.jh` | `22` |
| p8 | 390px | submission/facts.json · `delivery.overflow_390_px` | `0` |
| p8 | 0 | submission/facts.json · `delivery.overflow_390_px` | `0` |
| p8 | A4 | submission/facts.json · `headline_candidates.1.counted` | `"高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区50と中学校区22の合計。"` |
| p8 | 1頁 | submission/facts.json · `delivery.default_print_pages_a4` | `1` |
| p8 | 11頁 | [index.html](index.html#sources) · スライドの順序 | `11` |
| p8 | takamatsu-aad9afb4e6f9-1ce5d823b5e7-142290698ccb | submission/facts.json · `data_version.id` | `"takamatsu-aad9afb4e6f9-1ce5d823b5e7-142290698ccb"` |
| p8 | 4ファイル | submission/facts.json · `tests.files` | `4` |
| p8 | 80件 | submission/facts.json · `tests.passed` | `80` |
| p8 | 72ファイル | submission/facts.json · `delivery.card_files` | `72` |
| p8 | 76ファイル | submission/facts.json · `delivery.api_files` | `76` |
| p8 | 15件 | submission/facts.json · `counts.example.count` | `15` |
| p9 | 11頁 | [index.html](index.html#sources) · スライドの順序 | `11` |
| p10 | 11頁 | [index.html](index.html#sources) · スライドの順序 | `11` |
| p11 | 2025年本票 | submission/facts.json · `scope.file_years.0` | `2025` |
| p11 | 1.0 | [SOURCES.md L51](SOURCES.md#npa-terms) | `"1.0"` |
| p11 | 2023年度 | submission/facts.json · `scope.boundary_sources.0.version` | `"2023"` |
| p11 | 2023年度 | submission/facts.json · `scope.boundary_sources.1.version` | `"2023"` |
| p11 | 4.0 | [SOURCES.md L53](SOURCES.md#mlit-terms) | `"4.0"` |
| 実用度 | 2025 | submission/facts.json · `assumptions.conditions.years.from` | `2025` |
| 実用度 | 15 | submission/facts.json · `counts.example.count` | `15` |
| 完成度 | 50 | submission/facts.json · `counts.area_count.es` | `50` |
| 完成度 | 22 | submission/facts.json · `counts.area_count.jh` | `22` |
| 完成度 | A4 | submission/facts.json · `headline_candidates.1.counted` | `"高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区50と中学校区22の合計。"` |
| 完成度 | 1 | submission/facts.json · `delivery.default_print_pages_a4` | `1` |
| 完成度 | 80 | submission/facts.json · `tests.passed` | `80` |
<!-- ledger:end -->

## 画面引用と参照記号

- ①②③は画面の操作と説明を対応させる参照記号。URL に含まれる数字はパスや識別子。応募欄の字数は本文の検査結果。
- 画面引用内では誌面に使った集計条件と境界の版を照合する。地図の縮尺は画面引用の中に出る。入力上限は表示範囲から外した。照合時は引用した画面のハッシュも確認する。

## 新番丁小学校区の点どうしの距離

新番丁小学校区の点どうしの距離は資料に載せていない。確かめる時は、配布カルテの `points` にある確定 15 件の緯度・経度から再計算する。全組み合わせについてハーバーサイン式（地球の平均半径 6,371,008.8 m）で直線距離を求め、最小値をメートル単位に四捨五入する。最も近い点の根拠 ID は `2025:81:107:0310` と `2025:81:107:0412`。道路に沿った距離や通学経路との重なりは、手元の地図で確認する。[新番丁小学校区の配布カルテ](../site/api/v1/cards/es:37201:B137220100014.json)
