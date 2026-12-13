# 学区別 歩行者・自転車事故カルテ

高松市の学校や PTA が、通学路の安全点検前に事故の発生地点と件数を見て、現地で確かめることを A4 一枚にまとめるための道具です。歩行者・自転車・駆動補助機付自転車が関わった事故を全年齢で集計します。対象は高松市の小学校区 50、中学校区 22 です。

## 使う人向け

[公開先](https://driedsandwich.github.io/school-area-crash-cards/)

### ブラウザーで使う

1. **小学校区** または **中学校区** に切り替え、**学校名を選択**の欄で学校名を選びます。
2. 地図の破線と点で学区と事故地点を見ます。「事故の日時と根拠ID」から個別の点を確認できます。
3. **集計条件を変更**で発生年、平日だけか、時間帯、形態を選べます。点検の確認欄とメモは、ページを開いている間、学区別に保持します。
4. **印刷する**でカルテを印刷します。印刷ダイアログでは A4 縦・倍率 100%・ブラウザーのヘッダーとフッターなしを選びます。

画面は同じ配信元の静的ファイルと JSON を読み、CDN・外部の地図タイル・解析・Cookie を使いません。メモはページを閉じると消えます。

### 静的 API

表のリンクは API の取得先です。リポジトリ内では同じファイルを `site/` の下に置いています。データ版、元ファイルの取得日時と SHA-256 の先頭12桁、出典、条件、根拠 ID を各応答に含めます。カルテと件数順には既定条件を適用します。一覧の `conditions: null` は絞り込み前のデータを示します。

| GET | 内容 |
| --- | --- |
| [`api/v1/index.json`](https://driedsandwich.github.io/school-area-crash-cards/api/v1/index.json) | エンドポイント一覧と `cards[area_id]` の相対パス |
| [`api/v1/areas.json`](https://driedsandwich.github.io/school-area-crash-cards/api/v1/areas.json) | 小・中の区分、学校名、学校コード、GeoJSON の MultiPolygon 等 |
| [`api/v1/crashes.json`](https://driedsandwich.github.io/school-area-crash-cards/api/v1/crashes.json) | 高松市の本票を座標変換して、発生日時・形態・根拠・集計に必要な項目を配信 |
| [`api/v1/cards/es:37201:B137220100014.json`](https://driedsandwich.github.io/school-area-crash-cards/api/v1/cards/es:37201:B137220100014.json) | 新番丁小学校の既定条件のカルテ。計72ファイル |
| [`api/v1/ranking.json`](https://driedsandwich.github.io/school-area-crash-cards/api/v1/ranking.json) | 小・中それぞれの確定件数の降順。同数は学区ID順。危険度の順位ではない |

学区 ID は `es|jh:行政区域コード:学校コード`、事故根拠 ID は `ファイル年:警察庁都道府県コード:警察署等コード:本票番号` です。カルテの `summary.crash_ids` は確定事故、`summary.gaps.crash_ids` は条件に合う市全体の割当保留等の根拠です。個別条件の集計はブラウザーまたはローカル MCP で行います。[OpenAPI 3.1](https://driedsandwich.github.io/school-area-crash-cards/openapi.json) · [日英のAI向けガイド](https://driedsandwich.github.io/school-area-crash-cards/llms.txt)

### 計算の条件と範囲

- 既定は **2025年発生、月〜金かつ祝日当日以外、07:00–09:00 と 14:00–18:00（日本時間）、3形態すべて**。開始時刻を含み、終了時刻を含みません。2025年本票には 2020年・2024年発生の行もあり、この2年の集計は同じ本票に含まれる分だけです。未収録年は「データなし」です。
- 当事者 A・B のいずれかの種別 61（歩行者）、51（自転車）、52（駆動補助機付自転車）を見ます。総数は事故 ID ごとに1件で、複数形態が関わると形態別の内訳は重複します。補充票のみの当事者は集計対象外です。
- 高松市は本票の警察庁コード `81`・市区町村 `201`、学区は国土数値情報の行政区域 `37201` で抽出しました。事故座標の度分秒を十進度に変え、小・中それぞれのポリゴンと照合しました。境界線から約1 m以内、複数の学区に入る、どの学区にも入らない、座標なしの事故は、市全体・学区種別ごとの別集計です。小・中の数は同じ事故を含むため合算しません。
- 学区は2023年度です。2025年および現在の通学区域との一致、元の学区境界が重なる行政上の理由、警察庁の世界測地系の具体的な実現系・観測時点は未確認です。JGD2011 との時点差、位置誤差は未補正です。地図は経緯度を局所投影した SVG で、背景の道路や学校の位置は載せていません。
- 本票の年齢は「0～24歳」などの区分です。正確な年齢や移動目的による分類、通学路と地点の照合、交通量や人口で正規化した危険率は扱っていません。事故件数は現地確認の手掛かりです。0件から安全性は判定できません。根拠欄の死亡事故は24時間以内の死亡を伴う事故です。[警察庁2025年コード表](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/2025/codebook_2025.xlsx)

### 出典と利用条件

DriedSandwich が高松市の事故データを学区境界と照合し、学区別に集計しました。

- 警察庁「交通事故統計情報のオープンデータ」2025年本票。警察庁の利用条件は「公共データ利用規約（第1.0版）」に準拠。高松市の事故を抽出し、座標を変換して編集・加工しました。[元データの配布ページ](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/2025/opendata_2025.html) · [警察庁の利用規約](https://www.npa.go.jp/rules/index.html)
- 国土交通省「国土数値情報」2023年度 小学校区（A27）。使用許諾条件は「CC_BY_4.0（一部制限）」。高松市を抽出し、分割地物を学校コードでまとめて編集・加工しました。[元データの配布ページ](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A27-2023.html)
- 国土交通省「国土数値情報」2023年度 中学校区（A32）。使用許諾条件は「CC_BY_4.0（一部制限）」。高松市を抽出し、分割地物を学校コードでまとめて編集・加工しました。[元データの配布ページ](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A32-2023.html)

国土数値情報の自治体別利用条件では、高松市は小・中とも「オープンデータ公開」、特記条件は「2.なし」です。[自治体別の利用条件表](https://nlftp.mlit.go.jp/ksj/gml/codelist/R5_Terms_of_use_municipality_data.xlsx) · [国土数値情報の利用規約](https://nlftp.mlit.go.jp/ksj/other/agreement.html)

コードは DriedSandwich の MIT ライセンスです。データと同梱フォントの条件、原文の引用は第三者の権利表示を参照してください。[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) · [LICENSE](LICENSE)

## 再現と開発

### 手元で起動

Node.js 20 以上で `npm run serve` を実行し、表示された localhost の URL を開きます。リポジトリに同梱した静的ファイルを、Node.js の標準ライブラリーのみで配信します。

### GitHub Pages の設定

GitHub の Settings → Pages で公開元に **GitHub Actions** を選びます。`main` への push または Actions の「GitHub Pages」の手動実行で、`site/` の中身を配信します。[GitHub Pages の公式手順](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

### 再現と検査

```sh
npm ci
npm run prepare:data
npm run build
npm test
npm run typecheck
```

`npm run build` は抽出データのハッシュを照合し、`data/processed/` と `site/api/v1/` の JSON とブラウザー計算モジュールを生成します。初回は `npm run prepare:data` で台帳と同じ事故本票の抽出ファイルを復元します。以後、ビルドと試験には復元済みのファイルを使います。`npm test` は UTF-8 の試験用 CSV を iconv-lite で CP932 に再符号化してから実行します。npm キャッシュは `.npm-cache/` に置きます。

原本から作り直すときは `npm run prepare:data` を実行します。配布元の CSV・ZIP・XLSX を `.raw-cache/` に取得し、バイト数と SHA-256 を照合して既存の `packages/crash-core/scripts/prepare-data.ts` を実行します。抽出物も元の台帳のハッシュと照合します。取得済み原本を使う場合は `npm run prepare:data -- --raw-dir .raw-cache` を使います。検証の記録は `.checks/source-recheck.json` に出力します。原本の大きなファイルは配布対象外です。[ソース台帳](data/manifests/source-manifest.json) · [計算コアと原資料の照合記録](packages/crash-core/README.md)

提出用の [画面写真](submission/screens/)、[説明資料用SVG](submission/figures/)、[件数・検査の実測値](submission/facts.json) を同梱しています。

画面写真と印刷検査には `npx playwright install chromium` を使います。`npx playwright install webkit firefox` で追加した描画エンジンでも、390px幅の横はみ出しを測ります。既存の Chromium を使う場合は `CHROMIUM_EXECUTABLE` に実行ファイルの絶対パスを指定できます。入力した改行は印刷でも保持し、行が多いときは枠で囲んだ矢印で改行位置を示します。

画面写真を撮り直して `submission/facts.json` のブラウザー版と横はみ出しを更新するには、`npm test && npm run check:browser && npm run submission` を実行します。

画面写真の撮り直しを省いて計測するには `npm run check:browser -- --no-screenshots` を使います。`npm run check:pages` は `site/` を `/school-area-crash-cards/` に配信し、トップ、資料、API、独自の404ページと戻り先をローカルHTTPで検査します。

### ローカル MCP

`npm ci` の後に `node mcp/server.mjs` を実行すると、標準入出力で接続できます。`list_areas` は学校区の一覧、`area_card` は学区と条件を指定したカルテ、`compare_areas` は指定した学区を共通条件で集計します。書き込みやネット接続を行う道具はありません。同梱の静的 API の入力とブラウザーの計算モジュールを使います。

Claude Desktop など、stdio 対応クライアントの MCP サーバー設定例です。「リポジトリの絶対パス」は手元に置いた `school-area-crash-cards` フォルダの絶対パスに差し替えます。GUI が Node.js を検索できない場合は `command` に Node.js の絶対パスを指定します。公開ページから静的データを取得する場合の入口は [API 目次](https://driedsandwich.github.io/school-area-crash-cards/api/v1/index.json) です。

```json
{
  "mcpServers": {
    "school-area-crash-cards": {
      "command": "node",
      "args": ["リポジトリの絶対パス/mcp/server.mjs"]
    }
  }
}
```

`list_areas` の `kind` は `es` または `jh` で、省略時は両方です。`area_card` には `area_id`、`compare_areas` には `area_ids` を渡します。`conditions` を省略すると既定値を使います。条件を指定する場合の `area_card` の引数例です。

```json
{
  "area_id": "es:37201:B137220100014",
  "conditions": {
    "years": {"from": 2025, "to": 2025},
    "weekdays_only": true,
    "time_bands": [{"id": "morning", "start": "07:00", "end": "09:00"}],
    "modes": ["ped", "bicycle", "ebike"]
  }
}
```
