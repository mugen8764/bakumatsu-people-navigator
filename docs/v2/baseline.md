# v2 移行時の互換性基準（M0）

比較元・着手時の main ともに `6dcbb578912a38572e1b58ba4e9bc207d5340558`。コンテンツ1.0.141、正本スキーマ2。M0ではアプリ・正本・生成物・配信設定を変えない。CIは宛先を絞らずPRで起動し、配信にはmainへのpushのCI成功と先頭SHAの一致が必要。

## 収録範囲

[件数検査](../../tests/data/v2-baseline.test.cjs)で互換データを集計。計画値との差は0件。

| 人物 | 肖像 | 勢力 | 活動分野 | 時点 | 個別事件 | 人物関係 | 勢力関係 | 事件内関係 | 関与（現場・意思決定・背景） | 出典 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 112 | 52 | 16 | 4 | 16 | 40 | 127 | 18 | 81 | 182（75・61・46） | 451 |

[固定一覧](../../tests/fixtures/v2-baseline.json)は基準コミットの正本 `data/relations.json` と `data/events.json` から作った。期間関係はシーン順で両端を含め、個別事件は親時点に置く。各行はその時点に含まれる関係数。同じ期間関係が複数行で数えられる。

| 時点ID | 人物 | 勢力 | 事件内 |
| --- | ---: | ---: | ---: |
| 1853-blackships | 7 | 2 | 1 |
| 1854-treaty | 9 | 2 | 2 |
| 1858-ansei | 32 | 4 | 9 |
| 1860-sakurada | 31 | 3 | 5 |
| 1862-bunkyu | 25 | 2 | 7 |
| 1863-joi | 35 | 3 | 6 |
| 1863-aug18 | 31 | 4 | 5 |
| 1864-kinmon | 31 | 5 | 10 |
| 1865-choshu | 31 | 3 | 5 |
| 1866-satcho | 33 | 3 | 7 |
| 1866-expedition | 27 | 3 | 1 |
| 1867-taisei | 24 | 3 | 8 |
| 1868-toba | 16 | 7 | 2 |
| 1868-edo | 19 | 5 | 5 |
| 1868-tohoku | 10 | 6 | 4 |
| 1869-hakodate | 9 | 4 | 4 |

[照合処理](../../tests/support/v2-baseline.cjs)は互換データにない期間IDを正本で引き、IDの重複も含めた集合と各レコードの両端、種類、期間または事件と日付、ラベル、方向、出典ID、校正状態を比較する。期待値はテストから更新しない。1.xの変更を取り込むときは、該当IDの追加・削除・変更理由と正本との差をレビューしてから新しい基準を記録する。[差分候補の照合台帳](delta.md)は全件未審査で、検査の期待値や画面には使わない。

## 旧URL・受入確認表

[6画面の入力と期待状態](../../tests/e2e/v2-compat.spec.js)を参照。例えば `/#scene=1864-kinmon&view=events&event=ikedaya` は近藤勇・幕府を補い、`/#scene=1864-kinmon&view=map&person=katamori&preferred=abe&faction=会津藩&place=kyoto&guide=shinsengumi` は松平容保と範囲外の優先人物を区別する。保存なし、bm.* からの起動、保存と共有URLの競合を分ける。

| ID | v1で確認する内容 | 後続で確認する内容 |
| --- | --- | --- |
| A1 | 薩長の期間関係は政変・禁門で「敵対」、盟約時は「接近・提携」。個別事件の根拠を別に扱う | M1・M2で1864年上限と二時点比較、1863年への移動 |
| A2 | 1863・1866年各2時点、1868年3時点のURL・見出しと戻る操作 | M1・M2でも年内の順序を維持 |
| A3 | 検索から川路正之進（kawaji）、川路聖謨（kawaji-toshiakira）、桂小五郎（kido）へ移動。下記画像記録コマンドでIDと表示名を照合 | M1で上限内の呼称・読み・役職と校正状態を確認 |
| A4 | 池田屋事件の近藤勇は現場、松平容保は背景。期間関係「会津藩預かり」とは別 | M1・M2で役割ごとの根拠へ |
| A5 | [寺田屋二事件](../../tests/e2e/teradaya.spec.js)と[近江屋の留保](../../tests/e2e/omiya.spec.js) | 諸説や校正待ちを維持 |
| A6 | 地図→新選組ガイド→池田屋事件→出典から戻る・進む | 既存6画面の統合は後続 |
| A7 | v1に閲覧上限・しおり・書き出しはない | M1・M2は検索・表示・比較。しおり復元と出力IDの一致は後続 |
| A8 | [画像基準](../../tests/e2e/visual.spec.js)・キーボード・タッチ・WCAG A/AA | M2で320・390・768・1280px、両配色、拡大と一覧を確認 |

## 再現（Windows、PowerShell）

Node.js 24.24.0、npm 11.21.3、Playwright 1.62.1。Chromiumは全件、FirefoxとWebKitは主要操作。Windowsの既存画像基準を維持する。

```powershell
npm ci
npx playwright install chromium firefox webkit
npm run build:site
$env:STATIC_SITE_ROOT = 'dist'
$env:PLAYWRIGHT_ALL_BROWSERS = '1'
npm test
node tests/support/capture-v1.cjs "$env:TEMP\bakumatsu-v1-review"
git diff --check
```

最後の画像記録はローカル用。1280×900・390×844のライトで、1864年の薩摩藩、検索後の桂小五郎、相関図、池田屋事件を各4枚記録する。既存スナップショットは置き換えない。個別に調べる場合は `npm run test:data` と `npx playwright test tests/e2e/v2-compat.spec.js` を使う。
