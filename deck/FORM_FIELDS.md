# 応募フォーム

## 作品概要

高松市の学校・PTAが、通学路点検前に地図と件数を共有する学区別事故カルテです。2023年度の小学校区50・中学校区22を対象に、2025年発生、祝日を除く平日の朝夕に歩行者・自転車・駆動補助機付自転車が関わった全年齢の事故176件を整理。学区境界と事故地点を表示し、既定条件のカルテをA4縦1頁で印刷できます。

（字数：156字、空白を除く）
<!-- facts: 2023=scope.boundary_sources.0.version 50=counts.area_count.es 22=counts.area_count.jh 2025=assumptions.conditions.years.from 176=counts.default_filter.takamatsu_count A4=headline_candidates.1.counted|paper 1=delivery.default_print_pages_a4 -->

## 実用度

学校・PTAが点検前の会合で、新番丁小学校区の確定15件（朝7件・夕8件）のように事故の分布と時間帯を確認できます。道路や学校の位置は非表示のため、現地の候補は道路地図や通学経路の資料と照合します。見通しや横断を待つ場所を議題にし、確認欄とメモを印刷して点検時に持参できます。

（字数：138字、空白を除く）
<!-- facts: 15=counts.example.count 7=counts.example.by_time_band.0.count 8=counts.example.by_time_band.1.count -->

## 完成度

既定条件のカルテ72ファイルと静的API76ファイルを配布。npm testは4ファイルの80試験が通過し、失敗0、型検査エラー0です。画面幅390pxで横はみ出し0、既定条件のA4印刷は1頁。原本の取得日時・ハッシュ・出典は台帳で確認できます。

（字数：122字、空白を除く）
<!-- facts: 72=delivery.card_files 76=delivery.api_files 4=tests.files 80=tests.passed 0=tests.failed 0=tests.tsc_errors 390=delivery.overflow_390_px|width-key 0=delivery.overflow_390_px A4=headline_candidates.1.counted|paper 1=delivery.default_print_pages_a4 -->

## 挑戦度

事故地点を小・中の学区境界と別々に照合し、単一学区の内部だけを確定。境界・複数学区・座標なし・未割当を分けます。静的APIで既定条件、ローカルMCPで任意条件をたどり、出典・データ版・事故根拠IDを確認できます。AI向け案内には回答時に示す条件と根拠を明記しています。

（字数：134字、空白を除く）
<!-- facts: -->
