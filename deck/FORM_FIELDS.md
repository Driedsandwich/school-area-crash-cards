# 応募フォーム

## 作品概要

高松市の学校・PTAが、通学路点検前に地図と件数を共有する学区別事故カルテです。2023年度の小学校区50・中学校区22を収録。2025年の祝日を除く平日の朝夕に、歩行者・自転車・駆動補助機付自転車が関わった全年齢の事故176件を市全体で集計し、学区ごとの事故地点を地図で確認できます。既定条件のカルテはA4縦1頁で印刷できます。

（字数：165字、空白を除く）
<!-- facts: 2023=scope.boundary_sources.0.version 50=counts.area_count.es 22=counts.area_count.jh 2025=assumptions.conditions.years.from 176=counts.default_filter.takamatsu_count A4=headline_candidates.1.counted|paper 1=delivery.default_print_pages_a4 -->

出典　[集計・印刷の記録](../submission/facts.json)・[使用データと利用条件](../README.md#出典と利用条件)

## 実用度

点検前の会合では、新番丁小学校区の確定15件（朝7件・夕8件）のように、事故地点の分布と時間帯を確認できます。カルテの学区境界と事故地点を道路地図や通学経路の資料に照らし、見通しや横断を待つ場所を議題にします。「現地確認」とメモを印刷し、点検当日に持参できます。

（字数：131字、空白を除く）
<!-- facts: 15=counts.example.count 7=counts.example.by_time_band.0.count 8=counts.example.by_time_band.1.count -->

出典　[件数の記録](../submission/facts.json)・[「現地確認」の画面](../submission/screens/card-1440.png)

## 完成度

既定条件のカルテ72ファイルと静的API76ファイルを配布。npm testで4ファイルの80試験が通過し、型検査も通過しました。画面幅390pxで横はみ出し0、既定条件のA4印刷は1頁と確認しました。原本の出典・取得日時・ハッシュは台帳でたどれます。

（字数：125字、空白を除く）
<!-- facts: 72=delivery.card_files 76=delivery.api_files 4=tests.files 80=tests.passed 390=delivery.overflow_390_px|width-key 0=delivery.overflow_390_px A4=headline_candidates.1.counted|paper 1=delivery.default_print_pages_a4 -->

出典　[配布・試験の記録](../submission/facts.json)・[画面・印刷の検査](../submission/screens/check.json)・[出典台帳](../data/manifests/source-manifest.json)

## 挑戦度

事故地点を小・中の学区境界と別々に照合し、単一学区の内部にある事故を確定します。照合結果は判定別に記録します。静的APIで既定条件、ローカルMCPで指定した条件の集計を取得できます。AI向け案内では、回答に集計条件・データ版・出典・学区ID・事故根拠IDを添える手順を示しています。

（字数：141字、空白を除く）
<!-- facts: -->

出典　[照合の条件](../README.md#計算の条件と範囲)・[AI向け案内](../site/llms.txt)
