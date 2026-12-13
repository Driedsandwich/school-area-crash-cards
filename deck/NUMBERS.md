# 数値と出典

p は資料内の頁順。応募欄の数値は欄名で示す。同じ数値でも、出現する場所や意味が異なる場合はそれぞれ照合する。照合は `node deck/check-numbers.mjs` で行う。

<!-- ledger:start -->
| 頁・応募欄 | 資料での書き方 | submission/facts.json の欄の道 | 欄の値 |
| --- | --- | --- | --- |
| p1 | A4 | `headline_candidates.1.counted` | `"高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区50と中学校区22の合計。"` |
| p1 | 1枚 | `delivery.default_print_pages_a4` | `1` |
| p1 | 50 | `counts.area_count.es` | `50` |
| p1 | 22 | `counts.area_count.jh` | `22` |
| p1 | 176件 | `counts.default_filter.takamatsu_count` | `176` |
| p1 | 2025年発生 | `assumptions.conditions.years.from` | `2025` |
| p1 | 07:00 | `assumptions.conditions.time_bands.0.start` | `"07:00"` |
| p1 | 09:00 | `assumptions.conditions.time_bands.0.end` | `"09:00"` |
| p1 | 14:00 | `assumptions.conditions.time_bands.1.start` | `"14:00"` |
| p1 | 18:00 | `assumptions.conditions.time_bands.1.end` | `"18:00"` |
| p1 | 33件 | `counts.default_filter.takamatsu_by_mode.ped` | `33` |
| p1 | 142件 | `counts.default_filter.takamatsu_by_mode.bicycle` | `142` |
| p1 | 6件 | `counts.default_filter.takamatsu_by_mode.ebike` | `6` |
| p2 | 15件 | `counts.example.count` | `15` |
| p2 | 7件 | `counts.example.by_time_band.0.count` | `7` |
| p2 | 8件 | `counts.example.by_time_band.1.count` | `8` |
| p2 | 8件 | `counts.example.by_mode.ped` | `8` |
| p2 | 10件 | `counts.example.by_mode.bicycle` | `10` |
| p2 | 2件 | `counts.example.by_mode.ebike` | `2` |
| p3 | A4 | `headline_candidates.1.counted` | `"高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区50と中学校区22の合計。"` |
| p3 | 1頁 | `delivery.default_print_pages_a4` | `1` |
| p3（画面引用） | 2025 | `assumptions.conditions.years.from` | `2025` |
| p3（画面引用） | 07:00 | `assumptions.conditions.time_bands.0.start` | `"07:00"` |
| p3（画面引用） | 09:00 | `assumptions.conditions.time_bands.0.end` | `"09:00"` |
| p3（画面引用） | 14:00 | `assumptions.conditions.time_bands.1.start` | `"14:00"` |
| p3（画面引用） | 18:00 | `assumptions.conditions.time_bands.1.end` | `"18:00"` |
| p3（画面引用） | 2023 | `scope.boundary_sources.0.version` | `"2023"` |
| p3 | 15件 | `counts.example.count` | `15` |
| p4 | 176件 | `counts.default_filter.takamatsu_count` | `176` |
| p4 | 2,649 | `counts.kagawa_rows` | `2649` |
| p4 | 1,432 | `counts.takamatsu_rows` | `1432` |
| p4 | 176 | `counts.default_filter.takamatsu_count` | `176` |
| p4 | 92件 | `counts.default_filter.takamatsu_by_time_band.0.count` | `92` |
| p4 | 84件 | `counts.default_filter.takamatsu_by_time_band.1.count` | `84` |
| p4 | 2025年本票 | `scope.file_years.0` | `2025` |
| p4 | 2025年 | `assumptions.conditions.years.from` | `2025` |
| p4 | 1,389件 | `counts.takamatsu_rows_by_occurrence_year.2025` | `1389` |
| p4 | 07:00 | `assumptions.conditions.time_bands.0.start` | `"07:00"` |
| p4 | 09:00 | `assumptions.conditions.time_bands.0.end` | `"09:00"` |
| p4 | 14:00 | `assumptions.conditions.time_bands.1.start` | `"14:00"` |
| p4 | 18:00 | `assumptions.conditions.time_bands.1.end` | `"18:00"` |
| p5（画面引用） | 50 | `counts.area_count.es` | `50` |
| p5（画面引用） | 22 | `counts.area_count.jh` | `22` |
| p5（画面引用） | 2023 | `scope.boundary_sources.0.version` | `"2023"` |
| p5 | 76 | `delivery.api_files` | `76` |
| p5 | 72 | `delivery.card_files` | `72` |
| p5 | es:37201:B137220100014 | `counts.example.area_id` | `"es:37201:B137220100014"` |
| p5 | 15 | `counts.example.count` | `15` |
| p5 | 80試験 | `tests.passed` | `80` |
| p6 | 176件 | `counts.default_filter.takamatsu_count` | `176` |
| p6 | 173件 | `counts.default_filter.takamatsu_assignment_by_kind.es.assigned` | `173` |
| p6 | 164件 | `counts.default_filter.takamatsu_assignment_by_kind.jh.assigned` | `164` |
| p6 | 3件 | `counts.default_filter.takamatsu_assignment_by_kind.es.boundary` | `3` |
| p6 | 2件 | `counts.default_filter.takamatsu_assignment_by_kind.jh.boundary` | `2` |
| p6 | 0件 | `counts.default_filter.takamatsu_assignment_by_kind.es.multiple` | `0` |
| p6 | 10件 | `counts.default_filter.takamatsu_assignment_by_kind.jh.multiple` | `10` |
| p6 | 0件 | `counts.default_filter.takamatsu_assignment_by_kind.es.unassigned` | `0` |
| p6 | 0件 | `counts.default_filter.takamatsu_assignment_by_kind.jh.unassigned` | `0` |
| p6 | 0件 | `counts.default_filter.takamatsu_assignment_by_kind.es.no_coordinate` | `0` |
| p6 | 0件 | `counts.default_filter.takamatsu_assignment_by_kind.jh.no_coordinate` | `0` |
| p6 | 1m | `assumptions.method.boundary_meters` | `1` |
| p6 | JGD2011 | `assumptions.limitations.3` | `"警察庁の世界測地系と学区のJGD2011を経緯度で重ねています。測地基準・観測時点の差や位置誤差は未補正です。"` |
| p6 | 293件 | `counts.default_filter.kagawa_count` | `293` |
| p6 | 117件 | `counts.default_filter.kagawa_assignment_by_kind.es.unassigned` | `117` |
| p6 | 117件 | `counts.default_filter.kagawa_assignment_by_kind.jh.unassigned` | `117` |
| p6 | 2023年度 | `scope.boundary_sources.0.version` | `"2023"` |
| p6 | 2023年度 | `scope.boundary_sources.1.version` | `"2023"` |
| p7 | 15件 | `counts.example.count` | `15` |
| p7 | 7件 | `counts.example.by_time_band.0.count` | `7` |
| p7 | 8件 | `counts.example.by_time_band.1.count` | `8` |
| p8 | 50 | `counts.area_count.es` | `50` |
| p8 | 22 | `counts.area_count.jh` | `22` |
| p8 | 390px | `delivery.overflow_390_px` | `0` |
| p8 | 0 | `delivery.overflow_390_px` | `0` |
| p8 | A4 | `headline_candidates.1.counted` | `"高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区50と中学校区22の合計。"` |
| p8 | 1頁 | `delivery.default_print_pages_a4` | `1` |
| p8 | 15件 | `counts.example.count` | `15` |
| p8 | 4ファイル | `tests.files` | `4` |
| p8 | 80試験 | `tests.passed` | `80` |
| p8 | 58 | `evidence.tests_by_file.2.passed` | `58` |
| p8 | 9 | `evidence.tests_by_file.3.passed` | `9` |
| p8 | 8 | `evidence.tests_by_file.1.passed` | `8` |
| p8 | 5 | `evidence.tests_by_file.0.passed` | `5` |
| p8 | 0 | `tests.failed` | `0` |
| p8 | 0 | `tests.tsc_errors` | `0` |
| p8 | takamatsu-aad9afb4e6f9-1ce5d823b5e7-142290698ccb | `data_version.id` | `"takamatsu-aad9afb4e6f9-1ce5d823b5e7-142290698ccb"` |
| p10 | 2025年本票 | `scope.file_years.0` | `2025` |
| p10 | 2023年度 | `scope.boundary_sources.0.version` | `"2023"` |
| p10 | 2023年度 | `scope.boundary_sources.1.version` | `"2023"` |
| p10 | 2026-11-11 | `data_version.files.0.retrieved_at` | `"2026-11-11T14:47:33.179359+00:00"` |
| p10 | 2026-11-11 | `data_version.files.1.retrieved_at` | `"2026-11-11T14:47:37.265716+00:00"` |
| p10 | 2026-11-11 | `data_version.files.2.retrieved_at` | `"2026-11-11T14:47:38.655226+00:00"` |
| 作品概要 | 2023 | `scope.boundary_sources.0.version` | `"2023"` |
| 作品概要 | 50 | `counts.area_count.es` | `50` |
| 作品概要 | 22 | `counts.area_count.jh` | `22` |
| 作品概要 | 2025 | `assumptions.conditions.years.from` | `2025` |
| 作品概要 | 176 | `counts.default_filter.takamatsu_count` | `176` |
| 作品概要 | A4 | `headline_candidates.1.counted` | `"高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区50と中学校区22の合計。"` |
| 作品概要 | 1 | `delivery.default_print_pages_a4` | `1` |
| 実用度 | 15 | `counts.example.count` | `15` |
| 実用度 | 7 | `counts.example.by_time_band.0.count` | `7` |
| 実用度 | 8 | `counts.example.by_time_band.1.count` | `8` |
| 完成度 | 72 | `delivery.card_files` | `72` |
| 完成度 | 76 | `delivery.api_files` | `76` |
| 完成度 | 4 | `tests.files` | `4` |
| 完成度 | 80 | `tests.passed` | `80` |
| 完成度 | 0 | `tests.failed` | `0` |
| 完成度 | 0 | `tests.tsc_errors` | `0` |
| 完成度 | 390 | `delivery.overflow_390_px` | `0` |
| 完成度 | 0 | `delivery.overflow_390_px` | `0` |
| 完成度 | A4 | `headline_candidates.1.counted` | `"高松市で地図とA4の点検カルテを用意した2023年度の学区。小学校区50と中学校区22の合計。"` |
| 完成度 | 1 | `delivery.default_print_pages_a4` | `1` |
<!-- ledger:end -->

## 数値を含む名称・引用

- 「公共データ利用規約（第1.0版）」「CC_BY_4.0（一部制限）」「2.なし」は、資料の最終頁で引用した規約名・条件表の表記。[README](../README.md#出典と利用条件)・[THIRD_PARTY_NOTICES](../THIRD_PARTY_NOTICES.md)
- 冒頭の①②③は画面と説明を対応させる参照記号。リンク先の URL に含まれる数字はパスや識別子。応募欄の字数は本文の検査結果。
- 画像内の数値は引用範囲を目視確認して表に記載。照合時は既存画像のハッシュも確認する。地図の縮尺ラベルと、画面の入力上限など本文に使わない数値は引用範囲から除いた。

## 改訂原稿との差分

| 原稿 | 掲載時の処理 | 根拠 |
| --- | --- | --- |
| 全79試験通過 | 全80試験通過に更新 | `tests.passed` |
| プロジェクト7試験 | 8試験に更新 | `evidence.tests_by_file.1.passed` |
| A4の向きは未確認 | READMEの操作条件に従いA4縦。1頁は既定条件の検査結果として記載 | README「ブラウザーで使う」・`delivery.default_print_pages_a4` |
| 公開先はfactsに無い | 実行サイト、API目次、OpenAPI、llms.txt、ローカルMCPの入口を記載 | README「使う人向け」「静的 API」「ローカル MCP」 |
| 道具名・接続先を掲載しない | READMEと試験で確認した道具名とstdio接続を掲載。道具の総数はfactsに欄がないため記載を名前で示した | README「ローカル MCP」・`test/mcp.test.mjs` |
| 画面・API・MCPの一致結果は未確認 | 新番丁小学校の既定条件に絞って、画面の表示値・事故根拠IDと静的API、MCP応答と静的APIの照合記録を引用 | `submission/screens/check.json`・`scripts/check-browser.mjs`・`test/mcp.test.mjs` |
| 事故の配布・規約URLは掲載しない | 警察庁の配布・利用規約リンク、および小・中学校区の配布・利用規約・自治体別条件と加工内容を記載 | README「出典と利用条件」・THIRD_PARTY_NOTICES |
| 画面・実出力は入手後に掲載 | 同梱の実画面を使用。印刷頁は既存カルテ画面を引用して構成を示し、印刷頁数は検査記録を明示 | `submission/screens/`・`delivery.default_print_pages_a4` |
| 発表者ノートの配布容量は9,843,078バイト、合計11,814,552バイト | 容量は資料の掲載対象から外した。現行値はサイト9,845,089バイト、合計11,816,563バイト | `delivery.site_bytes`・`delivery.site_and_processed_bytes` |
