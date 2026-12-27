# 応募フォーム

## 作品概要

高松市の学校・PTAが通学路点検の前に使う学区別事故カルテです。学校名を選ぶと、平日の朝夕に歩行者・自転車などが関わった人身事故を地図と件数で確認できます。警察庁の事故記録では年齢が大まかな区分のため、該当する事故を全年齢で集計します。地図と現地確認欄・メモを印刷して会合や点検に持ち寄れます。

（字数：147字、空白込み）
<!-- facts: -->

出典　[操作・集計条件](../README.md#ブラウザーで使う) ／ [印刷の記録](../submission/screens/check.json)

## 実用度

高松市の計画では、通学路の定期合同点検は小学校区ごとに十年に一回程度です。新番丁小学校区では、2025年の平日朝夕（祝日を除く）に歩行者・自転車などが関わった人身事故15件の地点を手元の通学路の地図と見比べ、経路上やその近くを点検候補にできます。見通しや横断を待つ場所を確かめる観点もメモに残せます。

（字数：150字、空白込み）
<!-- facts: 2025=assumptions.conditions.years.from 15=counts.example.count -->

出典　[高松市の点検資料の抜き書き](SOURCES.md#problem-sources) ／ [学区の集計記録](../submission/facts.json)

## 完成度

国土交通省のデータに載る高松市の小学校区50・中学校区22すべてのカルテを配布しています。新番丁小学校の既定条件では、画面・配布データ（静的JSON）・AIから集計を呼ぶ窓口（MCP）の応答で件数と事故根拠ID（事故記録を特定する番号）が一致しました。既定の印刷はA4縦1頁です。検査記録では座標変換・学区別集計・配布データとの照合などの80件の試験と型検査を通過しました。

（字数：187字、空白込み）
<!-- facts: 50=counts.area_count.es 22=counts.area_count.jh A4=headline_candidates.1.counted|paper 1=delivery.default_print_pages_a4 80=tests.passed -->

出典　[配布・試験の記録](../submission/facts.json) ／ [画面と印刷の検査](../submission/screens/check.json) ／ [MCPの一致試験](../test/mcp.test.mjs)

## 挑戦度

発生年・平日だけか・時間帯・形態（当事者の種類）を画面で変え、その条件の学区別集計を現地確認欄とともに印刷できます。既定条件の件数と事故根拠IDは画面・配布データ・MCPで照合できます。先行例には、学区別の事故分析を配る愛知県警一宮署のマップと、警察庁データをAIから集計するnpa-traffic-accident-analyticsがあります。今後は新版と他の町のデータに対応する計画です。

（字数：197字、空白込み）
<!-- facts:  -->

出典　[先行例と全国配布の出典](SOURCES.md) ／ [現行版の再現手順](../README.md#再現と検査) ／ [AI向け案内](https://driedsandwich.github.io/school-area-crash-cards/llms.txt)
