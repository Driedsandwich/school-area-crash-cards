# データと第三者の部品

## 警察庁

警察庁「交通事故統計情報のオープンデータ」2025年本票を高松市に抽出し、座標変換・空間照合・集計して使用しています。警察庁の利用規約は公共データ利用規約（第1.0版）に準拠し、「コンテンツを利用する際は出典を記載してください。」「編集・加工等を行ったことを記載してください。」と記載しています。[利用規約](https://www.npa.go.jp/rules/index.html) · [本票](https://www.npa.go.jp/publications/statistics/koutsuu/opendata/2025/honhyo_2025.csv)

## 国土交通省

国土交通省「国土数値情報」の2023年度版小学校区（A27）・中学校区（A32）から高松市を抽出し、分割地物を学校コードでまとめて SVG 描画と空間照合に使用しています。総則は「コンテンツを利用する際は出典を記載してください。」とし、個別の許諾条件の適用を案内しています。個別ページは両方とも「オープンデータ（CC_BY_4.0（一部制限））」と記載しています。[利用規約](https://nlftp.mlit.go.jp/ksj/other/agreement.html) · [A27 小学校区](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A27-2023.html) · [A32 中学校区](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-A32-2023.html) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

自治体条件表「R5年度（小中学校区）_公開に関する利用条件」の1298行、高松市（行政CD `37201`）は小・中とも公開条件「01公開」、利用条件「オープンデータ公開」、特記条件「2.なし」、詳細「-」です。[自治体条件表](https://nlftp.mlit.go.jp/ksj/gml/codelist/R5_Terms_of_use_municipality_data.xlsx) · [出典・取得日時・ハッシュ・引用の台帳](data/manifests/source-manifest.json)

## npm パッケージ

| 部品 | ライセンス | 利用箇所 |
| --- | --- | --- |
| Noto Sans JP Variable (`@fontsource-variable/noto-sans-jp`) | SIL Open Font License 1.1 | `site/assets/fonts/` の自己ホスト用フォント。[同梱ライセンス](site/assets/fonts/LICENSE) |
| `@modelcontextprotocol/sdk`、`zod` | MIT | MCP のプロトコルと入力検証 |
| `iconv-lite`、`papaparse`、`fflate` | MIT | CP932、CSV、ZIP の処理 |
| `esbuild`、`tsx`、`vitest` | MIT | ビルド・試験 |
| `typescript`、`playwright` | Apache-2.0 | 型検査・ブラウザー検査 |
| `@types/node`、`@types/papaparse` | MIT | 型定義 |

npm の間接依存と各バージョンは `package-lock.json` で固定し、各パッケージのライセンスファイルは npm の配布物に含まれます。静的サイトには自作コードと同梱フォントが入ります。
