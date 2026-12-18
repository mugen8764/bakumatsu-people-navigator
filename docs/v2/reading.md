# 時点と閲覧上限（M1）

[抽出](../../src/reading.js)は既存の互換データと[勢力ID対応表](../../schema/v2/id-mappings.json)を受け取る。表示名は参照キーとして保存しない。旧画面の検索や履歴に上限は適用しない。

```js
const { createReading } = require('./src/reading.js');
const { searchReading } = require('./src/search.js');
const reading = createReading(require('./data.json'), require('./schema/v2/id-mappings.json').factions);
const scope = { sceneId: '1864-kinmon', limitId: '1864-kinmon', mode: 'current' };
const ties = reading.extract({ ...scope, target: { kind: 'person', id: 'kondo' } });
const results = searchReading(reading, '桂小五郎', scope);
```

- `current` は指定時点を両端込みで照合。`history` は選択時点から独立した上限まで。人物・勢力の状態は時点別、期間関係は同一期間につき1件。終了点が上限より先なら `end: null` とする。収録のない時点は継続・解消の根拠にならない。
- 対象指定なしで範囲全体、`person` で本人の状態・期間関係・関与した個別事件、`faction` と `field` で該当状態と人物、`incident` で個別事件を選ぶ。期間関係の両端は互換形式のまま。勢力名は対応表を通して扱う。事件内の線は事件の一部として全件を保持する。事件の役割と陣営に親時点の役職や所属を補わない。
- `scenes` の人物・勢力は主要事件の索引。同時点の個別事件への関与を示さない。`yearOptions(year, limitId)` は同年の全時点を返す。該当がない年は直前の記録を別の `previous` に返す。
- 検索語が空なら現在の範囲、入力があれば上限まで検索する。別の時点に一致した場合はその時点の名前で返す。事件だけの名前は事件に案内する。

## 表示を保留する箇所

期間の有効性と説明を読める時点を分ける。制限時は未確認の自由文や編集メモを返さない。役職は確認済みの短い語句に絞り、事件概要は政変・池田屋・禁門・盟約の4件のみ。後の結果を含む関係名はラベルを保留し、関係自体と校正状態・出典IDを保持する。個別事件の日付が親時点を越える5件は、日付の原文を分割せず、記載範囲を含められる収録時点まで事件全体を保留する。例として天狗党の挙兵は翌年の処刑まで含むため1864年上限では保留する。

[固定比較](baseline.md)は上限を最終時点にして行う。[回帰検査](../../tests/data/v2-reading.test.cjs)では制限時の4件の概要に変更があれば再確認を求める。正本更新時は日付・関係名・役割・概要の後日談も読み直し、表示を許可できる範囲を確認する。上限は画面での読書範囲。配信データそのものや外部資料の閲覧を制限する仕組みではない。
