# 説明資料の出典

<a id="problem-sources"></a>

## 通学路点検の困りごと（高松市）

### 高松市「令和7年度定期点検結果」

市の掲載名は「令和7年度定期点検結果（新番丁、木太北部、三渓、大野、国分寺北部）」。市の案内と PDF を開き、冒頭の新番丁小学校区の表を読んだ。[市の掲載ページ](https://www.city.takamatsu.kagawa.jp/kurashi/kurashi/koutsu/anzen/koutsu/taisaku.html) ／ [定期点検結果 PDF](https://www.city.takamatsu.kagawa.jp/kurashi/kurashi/koutsu/anzen/koutsu/taisaku.files/tenken07.pdf#page=1)

<a id="takamatsu-inspection-year"></a>
- 実施年は 2025 年（令和7年）。「令和７年６月１６日（月）」 <!-- number: takamatsu-inspection-year=2025 -->
<a id="takamatsu-inspection-era"></a>
- 市の公表資料の年度表記は「令和7年度定期点検結果」。 <!-- number: takamatsu-inspection-era=7 -->
<a id="takamatsu-inspection-places"></a>
- 新番丁小学校区の表に載る箇所は 9 箇所。表題は「定期合同点検実施結果（新番丁小学校区)」。左端の「番号」欄の転記は 1、2、3、4、5、6、7、8、9。範囲には児童の生活道も含む。 <!-- number: takamatsu-inspection-places=9 -->
- 錦町の交差点についての原文は「周りが住宅に囲まれており、見通しも悪い。」。

市が現地で把握した課題と要望の掲載箇所数。資料の題にある会合前の困りごとは、この点検業務に即して本作が設定した課題。作品が警察庁の本票から集計した全年齢の人身事故件数とは母集団も単位も異なる。

### 高松市・高松市教育委員会「高松市通学路交通安全プログラム」

2015 年（平成27年4月）。PDF の 3 頁（本文 p.2）の「（３）合同点検の体制」に「教職員、保護者、自治会等が参加し、合同点検を実施します。」。「４ 箇所図、箇所一覧表の情報共有」の原文は「点検結果や対策内容・効果については、事務局が小学校ごとの「対策一覧表」及び「対策箇所図」を作成し、関係者間で情報共有します。」。[プログラム PDF](https://www.city.takamatsu.kagawa.jp/kurashi/kurashi/koutsu/anzen/koutsu/taisaku.files/program.pdf#page=3)

<a id="takamatsu-inspection-cycle"></a>
- 同じ頁の「（２）合同点検」の「①定期合同点検」に「１小学校区につき、１０年に１回程度」。別に「②臨時合同点検」「③緊急合同点検」の定めがある。 <!-- number: takamatsu-inspection-cycle=10 -->

<a id="comparison-sources"></a>

## 先行例

比較は各公開ページで読んだ範囲。各行の「この作品が加える所」は本作での使い方と実装を示す。

- **愛知県警一宮署「一宮市小学校区別交通安全マップ」**。頁の説明は「過去３年間（平成３０年～令和２年）の歩行者・自転車の交通事故の発生場所」と「学区の時間帯・年齢・当事者別の交通事故分析」。学区ごとの PDF を配る。読んだのは掲載頁の説明まで（2026-12-25閲覧）。[一宮署の掲載頁](https://www.pref.aichi.jp/police/syokai/sho/ichinomiya/gakku.html)
- **npa-traffic-accident-analytics**。README は「警察庁交通事故統計オープンデータ」を GeoParquet で公開し「Claude との対話で集計・可視化する」と説明する。利用例の文書は通学路の合同点検を挙げ、「学校から半径◯m以内」の事故を答えられる問いとする（2026-12-25閲覧）。[制作者の README](https://github.com/shiwaku/npa-traffic-accident-analytics) ／ [利用例](https://github.com/shiwaku/npa-traffic-accident-analytics/blob/main/docs/USE_CASES.md)
- **米国 TIMS「Safe Routes to School Crash Map Viewer」**。学校からの距離で歩行者・自転車の事故を絞り、地図・集計・事故一覧を印刷できる（原文「Generates a report with the map view, summary statistics, and crash list.」、2026-12-25閲覧）。比較表には学区で数える国内の例と警察庁データの例を採用した。[TIMS の説明](https://tims.berkeley.edu/help/tools/analysis/srts-viewer.php)
- **香川県警「犯罪・不審者・交通事故マップ」**。市の案内原文は「香川県内の過去の交通事故情報を検索・閲覧することができます。」。公開マップも開き、表題と交通事故情報の問合せ先を確認した。[高松市の案内](https://www.city.takamatsu.kagawa.jp/smph/kurashi/kurashi/koutsu/anzen/koutsu/shiryo.html) ／ [香川県警の公開マップ](https://map.police.kagawa.dsvc.jp/)
- **横浜市「こども・安全安心マップ」**。案内は「小学生・中学生が関係した人身交通事故」を扱う。地図には「小学校、中学校の通学区域」を表示できるとしている。[横浜市の案内](https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/kotsu/anzen/kodomo_tsugakuro.html)
<a id="mie-case-year"></a>
- **三重県警「交通事故状況公開システム」**。2018 年掲載の導入事例（原文「2018年2月21日」）の「課題解決手法」に「スマホ版は主要ターゲットを小学校児童の母親として作成されたもの」とある。スマホ版の地図、天気や曜日などでの検索、複数形式でのデータ出力も説明されている。[ESRIジャパンの導入事例](https://www.esrij.com/articles/case-studies/106738/) <!-- number: mie-case-year=2018 -->
<a id="toyota-school-areas"></a>
- **豊田都市交通研究所「平成２８年度豊田市交通事故データ調査委託」**（2016 年度）。「小学校区（75校区）別に事故地点マップを作成した。昨年度と比較して、寺部小学校区の範囲を更新した。」。同じ項に事故データベースを作成した記録もある。[研究・事業実績](https://www.ttri.or.jp/reserch/) <!-- number: toyota-school-areas=75 -->
- **GISAIRラボ「交通安全オープンデータを活用した総合オンラインマップの構築と事故対策支援への応用」**。主催の受賞結果と応募者の資料を開いた。応募者資料は愛知県対象のツールを「交通事故と交通規制を統合的に可視化するWebGISツール」と説明する。比較表には学校・学区・資料出力に接点のある例を採用した。[主催の審査結果](https://urbandata-challenge.jp/news/udc2025prize) ／ [応募者の説明資料](https://www.gisair-lab.com/docs/UDC2025.pdf)

先行例の指定 URL は全件を開いて該当部分を読んだ。閲覧できなかった URL はない。

<a id="data-sources"></a>

## 更新・他地域への展開に使うデータ

- **警察庁「交通事故統計情報のオープンデータ」**。統計の説明に「全国の都道府県警察から報告された資料により作成した公的統計」とある。概要 PDF の「５ ファイルの種類」では、本票は「交通事故１件につき、１レコード記録する。」。対象は「死亡又は負傷を伴う事故」。配布一覧は年別で、使用した年の配布ページには「本票_01-12月」とある。制作者の更新計画は新版の公開を起点とする。[交通事故発生状況・統計の概要](https://www.npa.go.jp/publications/statistics/koutsuu/index_jiko.html) ／ [オープンデータ配布一覧](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/index_opendata.html) ／ [使用した2025年の配布ページ](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/2025/opendata_2025.html) ／ [データの概要 PDF](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/koutsuujiko_opendata_overview.pdf)
- **国土交通省「国土数値情報」小学校区・中学校区**。両方の配布表に「全国」の行がある（データ基準年度 2023 年度）。両ページとも「一部の市区町村については、資料の収集不可等のため、通学区域の範囲データを作成していません。」とし、自治体別の公開条件を確認するよう記載している。[小学校区の配布ページ](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A27-2023.html) ／ [中学校区の配布ページ](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A32-2023.html)
<a id="npa-terms"></a>
- 警察庁の利用規約に「公共データ利用規約（第1.0版）」に準拠する旨の記載がある。[警察庁の利用規約](https://www.npa.go.jp/rules/index.html) <!-- number: npa-terms=1.0 -->
<a id="mlit-terms"></a>
- 小・中学校区の使用許諾条件は各配布ページに「オープンデータ（CC_BY_4.0（一部制限））」とある。[小学校区](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A27-2023.html) ／ [中学校区](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A32-2023.html) <!-- number: mlit-terms=4.0 -->
<a id="municipal-terms"></a>
- 高松市の自治体別利用条件では小・中とも利用条件は「オープンデータ公開」で特記条件は「2.なし」。シート「R5年度（小中学校区）_公開に関する利用条件」の E・F・I・J 列、1298 行。[国土交通省の自治体別条件表](https://nlftp.mlit.go.jp/ksj/gml/codelist/R5_Terms_of_use_municipality_data.xlsx) ／ [リポジトリに記録した確認セル](../packages/crash-core/data/source-checks.json) ／ [第三者の権利表示](../THIRD_PARTY_NOTICES.md) <!-- number: municipal-terms=2. -->

## 作品の記録

- 既定条件・件数・配布範囲は[集計と試験の記録](../submission/facts.json)。新番丁小学校の画面と静的 API の照合および印刷結果は[ブラウザー検査記録](../submission/screens/check.json)。画面引用は同梱の実行画面。
- 地図の範囲は README の「地図は経緯度を局所投影した SVG で、背景の道路や学校の位置は載せていません。」。学区の重なりは元の境界データにあり、作品は複数の学区に入る事故を別に集計する。[README の「計算の条件と範囲」](../README.md#計算の条件と範囲)
- AI 向け案内の「日本語」では「回答には `conditions`（発生年、平日だけか、時刻、形態）と `data_version`（取得日、SHA-256の先頭12桁）、出典、対応する `area_id`・`crash_id` を添える。」。公開版と同梱版の記載は一致する。[公開の llms.txt](https://driedsandwich.github.io/school-area-crash-cards/llms.txt) ／ [同梱の llms.txt](../site/llms.txt)
- 使用した原本の版・取得日時・ハッシュは[出典台帳](../data/manifests/source-manifest.json)。再現コマンドと条件は [README の「再現と検査」](../README.md#再現と検査)。原本の入手先・期待する版とハッシュは[計算用の原本台帳](../packages/crash-core/data/manifest.json)。現行コマンドは固定した版の再現用で、更新データを自動選択する処理はない。
