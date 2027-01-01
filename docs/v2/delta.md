# M3 差分81件の照合台帳

この表の閲覧上限に関する記述は当時の仕様。現在の試作は[時点と全期間検索の規則](reading.md)を適用する。

[元の照合表](https://github.com/mugen8764/bakumatsu-people-navigator/blob/0ec1606627ccc220b3b60aca7f91dc3b4cb7022b/docs/v2/delta.md)（基準 1.0.141）と [#112 の一次案](https://github.com/mugen8764/bakumatsu-people-navigator/issues/112) を2026年12月19日に照合。採否の変更はない。「線」の両端は元の語順を保ち、矢印の向きや直接の接触を意味しない。

| 分類 | 採用 | 統合 | 保留 | 不採用 | 計 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 人物 | 1 | 0 | 0 | 0 | 1 |
| 追加名称 | 0 | 6 | 3 | 0 | 9 |
| 独自項目 | 3 | 2 | 0 | 0 | 5 |
| 線 | 3 | 58 | 2 | 3 | 66 |
| 計 | 7 | 66 | 5 | 3 | 81 |

- 採用は主張の反映。線のうち事件内の矢印は23だけ。56は提案者の役割、76は協力の背景として記録した。統合は既存項目との照合を含む。保留・不採用から線を生成しない。
- [人物](../../data/people.json)・[状態](../../data/person-statuses.json)・[勢力](../../data/factions.json)・[関係](../../data/relations.json)・[事件と参加者](../../data/events.json)・[地点](../../data/places.json)のIDを記す。出典IDは下の[該当箇所](#出典の該当箇所)で引ける。保留・不採用の出典は確認できる範囲を示す。
- 17は開始時点を訂正し、旧 `person-relation-perry-sho-in-1853-blackships-conflict` を下表のIDに変更。期間IDは開始時点を含む。19・22は1858年の時点に収録した先行経緯。21の交渉、23の謁見、29の条約交渉を分けた。謁見の『続通信全覧』原本は未読。
- 54は出航した一行が対象。上申日は特定しない。一次案の単独名簿PDFは404のため、同市広報3頁の名簿に切り替えた。76の嘆願先は千代田区の展示案内と国際子ども図書館の双方の人物解説を照合した。

## 最終判定

| 番号 | 分類 | 元の候補 | 判定 | 理由・留保と再検討条件 | 反映先・照合先ID | 出典ID |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | 追加名称 | 米国 | 保留 | 国別の外交主体をどこまで分けるか決めるまで保留。外国勢力全体の別名にはしない。 | `foreign-powers` `blackships` | `yokosuka_perry_blackships` |
| 02 | 追加名称 | 薩摩藩尊攘派 | 統合 | 有馬らの行動を事件内で説明。薩摩全体や恒常的な組織に広げない。 | `teradaya-1862` | `kagoshima_teradaya` |
| 03 | 追加名称 | 英国 | 保留 | 英国の商人・艦隊・渡航先を区別する。国別の表示範囲が決まるまで各事件で示す。 | `foreign-powers` `namamugi-1862` `satsuma-britain-1863` | `yokohama_namamugi_exhibition` `kagoshima_satsuei` |
| 04 | 追加名称 | 土佐勤王党 | 統合 | 既存の土佐藩内の動向・弾圧から案内。土佐藩全体の別名にしない。 | `tosa-repression-1865` | `kochi_takechi_imprisonment` `kochi_tosa_bakumatsu` |
| 05 | 人物 | 五代友厚 | 採用 | 基本名は五代友厚。1865年の五代才助だけを収録し、上申と視察を区別。 | `godai-tomoatsu` `person-status-godai-tomoatsu-1865-choshu` | `ndl_godai_profile` `ichikikushikino_mission_roster` `kagoshima_uk_mission` |
| 06 | 追加名称 | 亀山社中 | 統合 | 設立と調達を一つの事件名から検索できる。活動分野全体を社中としない。 | `kameyama-shachu-procurement` | `ndl_kameyama_trade` `nagasaki_shachu_kaientai` |
| 07 | 追加名称 | 海援隊 | 統合 | 土佐藩付属となった時期の活動へ案内。1865年の社中へ名前を遡及させない。 | `kaientai-activities-1867` | `nagasaki_shachu_kaientai` `ndl_kameyama_trade` |
| 08 | 追加名称 | 新政府軍 | 統合 | 新政府側の軍として事件別に表記。政治組織の全員を軍人扱いしない。 | `new-government` `toba-fushimi-battle` | `archives_boshin_war` |
| 09 | 追加名称 | 旧幕府軍 | 統合 | 既存別名を再利用。鳥羽・伏見と箱館では構成が違うため参加者は事件ごとに限定。 | `former-bakufu` `hakodate-1869` | `archives_toba_fushimi` `hakodate_war_history` |
| 10 | 追加名称 | 徳川家 | 保留 | 家名存続は事件内に記載。家・幕府・軍を分ける対象範囲を決めてから独立化を検討。 | `edo-castle-surrender` | `chiyoda_edo_surrender_petitions` `ibusuki_atsuhime` |
| 11 | 線 | 1853 ペリー来航／米国（候補01）・司令官・ペリー（人 `perry`） | 統合 | 主要事件に東インド艦隊司令長官と明記。米国全体の司令官という省略を避ける。 | `blackships` `person-status-perry-1853-blackships` | `yokosuka_perry_blackships` |
| 12 | 線 | 1853 ペリー来航／江戸幕府（勢 `bakufu`）・国書・ペリー（人 `perry`） | 統合 | 国書を渡したのはペリー側。幕府が受領し返答を延期した経緯で示す。 | `blackships` `person-status-perry-1853-blackships` | `yokosuka_perry_blackships` `ndl_modern_opening` |
| 13 | 線 | 1853 ペリー来航／江戸幕府（勢 `bakufu`）・開国要求・米国（候補01） | 統合 | 開港要求と幕府の対応を来航説明に置き、通商開始とは区別。 | `blackships` `person-status-perry-1853-blackships` | `ndl_modern_opening` |
| 14 | 線 | 1854 日米和親条約／米国（候補01）・和親・江戸幕府（勢 `bakufu`） | 統合 | 和親条約の当事者は既存本文で分かる。港での補給が要点。 | `friendship-treaty-1854` | `mofa_treaty_1854` `ndl_treaty_1854_text` |
| 15 | 線 | 1854 日米和親条約／ペリー（人 `perry`）・交渉・江戸幕府（勢 `bakufu`） | 統合 | 林復斎らとの交渉・調印線を優先。幕府との抽象的な線は不要。 | `friendship-treaty-1854` `friendship-hayashi-perry` | `ndl_treaty_1854_text` `ndl_modern_opening` |
| 16 | 線 | 1854 日米和親条約／米国（候補01）・代表・ペリー（人 `perry`） | 統合 | 米側代表は事件内の役割で伝える。11とは年と任務を区別。 | `friendship-treaty-1854` `person-status-perry-1854-treaty` | `ndl_treaty_1854_text` `ndl_modern_opening` |
| 17 | 線 | 1854 吉田松陰の渡航計画／吉田松陰（人 `sho-in`）・渡航願・ペリー（人 `perry`） | 統合 | 黒船目撃は1853年、渡航願の拒否は1854年。後者だけに期間を限定。本人同士の面談は示さない。 | `shoin-voyage-attempt-1854` `person-relation-perry-sho-in-1854-treaty-conflict` | `hagi_shoin_timeline` `ndl_history_shoin` `ndl_portrait_shoin_detail` |
| 18 | 線 | 1854 吉田松陰の渡航計画／吉田松陰（人 `sho-in`）・藩士・長州藩（勢 `choshu`） | 不採用 | 藩の公務と誤読しやすい。当時の身分は「父預かり」を優先し出自は人物欄へ。 | `shoin-voyage-attempt-1854` `person-status-sho-in-1854-treaty` | `hagi_shoin_timeline` |
| 19 | 独自項目 | 1856 ハリス着任 | 採用 | 和親条約の後、下田に総領事が赴任。領事館の開設日・交渉開始日とは区別。 | `harris-arrival-1856` `shimoda` | `mofa_harris_credentials` `mofa_treaty_1854` |
| 20 | 線 | 1856 ハリス着任／ハリス（人 `harris`）・総領事・米国（候補01） | 統合 | 米国総領事兼条約改定全権委員を着任時の役割に記載。国への恒久線は設けない。 | `harris-arrival-1856` `harris` | `mofa_harris_credentials` |
| 21 | 線 | 1856 ハリス着任／ハリス（人 `harris`）・交渉・江戸幕府（勢 `bakufu`） | 保留 | 赴任後の外交は確認。着任当日の交渉相手と議題を示す別史料が必要。 | `harris-arrival-1856` | `mofa_harris_credentials` |
| 22 | 独自項目 | 1857 ハリスの将軍謁見 | 採用 | 日付は外務省の質問文、会場と当事者は図録23頁。条約交渉の担当者は次の転換点で区別。 | `harris-audience-1857` `edo` | `mofa_parkes_escort` `tokyo_library_harris_audience` `mofa_treaty_1858` |
| 23 | 線 | 1857 ハリスの将軍謁見／ハリス（人 `harris`）・謁見・徳川家定（人 `iesada`） | 採用 | 事件内でハリスから家定へ「将軍に謁見」。合意・署名は含めない。 | `harris-audience-1857` `audience-harris-iesada` | `mofa_parkes_escort` `tokyo_library_harris_audience` |
| 24 | 線 | 1857 ハリスの将軍謁見／徳川家定（人 `iesada`）・将軍・江戸幕府（勢 `bakufu`） | 統合 | 謁見を受けた第13代将軍。1858年の人物情報と区別。 | `harris-audience-1857` `iesada` | `dictionary_iesada` `tokyo_library_harris_audience` |
| 25 | 線 | 1857 ハリスの将軍謁見／ハリス（人 `harris`）・総領事・米国（候補01） | 統合 | 22の肩書に集約。20と同一の職を新規の任命に見せない。 | `harris-audience-1857` `harris` | `mofa_harris_credentials` `tokyo_library_harris_audience` |
| 26 | 線 | 1858 日米修好通商条約／江戸幕府（勢 `bakufu`）・通商・米国（候補01） | 統合 | 通商・開港条件を既存条約に集約。和親条約と比較できる。 | `commercial-treaty-1858` | `mofa_treaty_1858` |
| 27 | 線 | 1858 日米修好通商条約／江戸幕府（勢 `bakufu`）・大老・井伊直弼（人 `ii`） | 統合 | 大老として調印を決断。署名担当者と区別。 | `commercial-treaty-1858` `person-status-ii-1858-ansei` | `mofa_treaty_1858` `ndl_handwriting_bakumatsu_people` |
| 28 | 線 | 1858 日米修好通商条約／江戸幕府（勢 `bakufu`）・勅許なし・朝廷（勢 `imperial-court`） | 統合 | 朝幕の期間関係と事件内の勅許問題を併用。未勅許は調印時点に限定。 | `commercial-treaty-1858` `commercial-ii-komei` `faction-relation-bakufu-imperial-court-1858-ansei` | `mofa_treaty_1858` |
| 29 | 線 | 1858 日米修好通商条約／米国（候補01）・総領事・ハリス（人 `harris`） | 統合 | ハリスの1858年の役職と交渉相手は登録済み。 | `commercial-treaty-1858` `person-status-harris-1858-ansei` | `mofa_harris_credentials` `mofa_treaty_1858` |
| 30 | 独自項目 | 1858 安政の大獄 | 統合 | 期間、処分対象と密勅などの背景を収録済み。翌年の刑死まで含むため1860年の上限から表示。 | `ansei-purge` | `fukui_sanai_shungaku` `ibaraki_nariaki_ansei` `ndl_modern_timeline` |
| 31 | 線 | 1858 安政の大獄／井伊直弼（人 `ii`）・大老・江戸幕府（勢 `bakufu`） | 統合 | 大老という所属より、処分を主導した意思決定の役割が具体的。 | `ansei-purge` `purge-ii-sanai` | `ndl_handwriting_bakumatsu_people` `fukui_sanai_shungaku` |
| 32 | 線 | 1860 桜田門外の変／井伊直弼（人 `ii`）・大老・江戸幕府（勢 `bakufu`） | 統合 | 同じ大老でも事件での役割は襲撃された側。 | `sakuradamon-1860` `ii` | `ibaraki_sakuradamon` `ndl_handwriting_bakumatsu_people` |
| 33 | 線 | 1862 和宮降嫁／江戸幕府（勢 `bakufu`）・公武合体・朝廷（勢 `imperial-court`） | 統合 | 朝幕の期間関係と、婚姻を通じた公武合体策の既存説明を参照。 | `kazunomiya-marriage` `faction-relation-bakufu-imperial-court-1858-ansei` | `iwaki_kazunomiya` `kyoto_kinmon` |
| 34 | 線 | 1862 和宮降嫁／和宮（人 `kazunomiya`）・皇女・朝廷（勢 `imperial-court`） | 統合 | 皇女の立場は降嫁の役割と兄・孝明天皇の記載で分かる。 | `kazunomiya-marriage` `kazunomiya` | `iwaki_kazunomiya` |
| 35 | 線 | 1862 和宮降嫁／江戸幕府（勢 `bakufu`）・将軍・徳川家茂（人 `iemochi`） | 統合 | 将軍の肩書と婚姻線がある。幕府との所属線は重複。 | `kazunomiya-marriage` `marriage-kazunomiya-iemochi` | `iwaki_kazunomiya` |
| 36 | 線 | 1862 寺田屋事件／薩摩藩（勢 `satsuma`）・国父・島津久光（人 `hisamitsu`） | 統合 | 国父の身分と鎮撫を命じた役割を分ける。 | `teradaya-1862` `hisamitsu` | `kagoshima_library_hisamitsu_saigo` `kagoshima_teradaya` |
| 37 | 線 | 1862 寺田屋事件／薩摩藩尊攘派（候補02）・参加・有馬新七（人 `arima-shinshichi`） | 統合 | 「参加」より有馬らが挙兵を企てたことを示す。 | `teradaya-1862` `arima-shinshichi` | `kagoshima_teradaya` `kyoto_teradaya_1862` |
| 38 | 線 | 1862 寺田屋事件／薩摩藩（勢 `satsuma`）・鎮圧・薩摩藩尊攘派（候補02） | 統合 | 久光の命令と奈良原らの現場を区別。藩内対立として説明済み。 | `teradaya-1862` `teradaya-1862-hisamitsu-narahara` | `kagoshima_teradaya` `reimeikan_teradaya_sword` |
| 39 | 線 | 1862 生麦事件／薩摩藩（勢 `satsuma`）・国父・島津久光（人 `hisamitsu`） | 統合 | 久光一行の帰路という状況を使い本人による殺傷と読ませない。 | `namamugi-1862` `hisamitsu` | `kagoshima_namamugi` `kagoshima_library_hisamitsu_saigo` |
| 40 | 線 | 1862 生麦事件／英国（候補03）・商人・リチャードソン（人 `richardson`） | 統合 | 英国の民間人で商人。国家の代理人と扱わない。 | `namamugi-1862` `person-status-richardson-1862-bunkyu` | `yokohama_richardson_letters` `yokohama_namamugi_exhibition` |
| 41 | 線 | 1862 生麦事件／薩摩藩（勢 `satsuma`）・殺傷事件・英国（候補03） | 不採用 | 被害者は英国人旅行者。国家間の交戦として結ばず、後の外交要求と区別。 | `namamugi-1862` | `yokohama_namamugi_exhibition` `frus_namamugi_demands` |
| 42 | 線 | 1863 薩英戦争／薩摩藩（勢 `satsuma`）・交戦・英国（候補03） | 統合 | 交戦したのは艦隊と薩摩側。生麦から薩英戦争を経て派遣へ移動できる。 | `satsuma-britain-1863` `satsuma-mission-1865` | `kagoshima_satsuei` `frus_kagoshima_operations` |
| 43 | 線 | 1863 八月十八日の政変／薩摩藩（勢 `satsuma`）・協力・会津藩（勢 `aizu`） | 統合 | 既存の薩摩・会津の協力期間と御所警備を参照。 | `august18-coup` `faction-relation-satsuma-aizu-1863-aug18` | `yamaguchi_library_kinmon` `tondabayashi_aug18` |
| 44 | 線 | 1863 八月十八日の政変／薩摩藩（勢 `satsuma`）・排除・長州藩（勢 `choshu`） | 統合 | 既存の敵対期間のうち長州の警備解任・退京を示す。 | `august18-coup` `faction-relation-satsuma-choshu-1863-aug18` | `yamaguchi_library_kinmon` `tondabayashi_aug18` |
| 45 | 線 | 1863 八月十八日の政変／会津藩（勢 `aizu`）・排除・長州藩（勢 `choshu`） | 統合 | 会津も関与した共同の排除。単独行為の線を増やさず事件本文で説明。 | `august18-coup` | `yamaguchi_library_kinmon` `tondabayashi_aug18` |
| 46 | 線 | 1863 八月十八日の政変／長州藩（勢 `choshu`）・連携・三条実美（人 `sanjo`） | 統合 | 親征案への賛同と政変後の退京を区別。恒常的な同盟とはしない。 | `august18-coup` `person-status-sanjo-1863-joi` `aug18-sanjo-kusaka` | `kyoto_kido_1862` `tondabayashi_aug18` |
| 47 | 線 | 1863 八月十八日の政変／朝廷（勢 `imperial-court`）・公家・三条実美（人 `sanjo`） | 統合 | 公家の立場と官位を奪われた経緯を時点別に示す。 | `august18-coup` `person-status-sanjo-1863-aug18` | `jacar_sanjo_detail` `cultural_heritage_aug18` |
| 48 | 線 | 1864 禁門の変／薩摩藩（勢 `satsuma`）・藩士・西郷隆盛（人 `saigo`） | 統合 | 人物の1864年の動向で確認。事件の新たな参加者や個人間の戦闘には広げない。 | `kinmon-conflict` `person-status-saigo-1864-kinmon` | `jacar_saigo_detail` `kagoshima_library_hisamitsu_saigo` |
| 49 | 線 | 1864 禁門の変／薩摩藩（勢 `satsuma`）・藩士・川路利良（人 `kawaji`） | 統合 | 時点別に薩摩藩士としての戦闘を記載済み。後年の役職を遡らせない。 | `kinmon-conflict` `person-status-kawaji-1864-kinmon` | `kwansei_kawaji_letter` `kagoshima_cci_kawaji` |
| 50 | 線 | 1864 禁門の変／薩摩藩（勢 `satsuma`）・共闘・会津藩（勢 `aizu`） | 統合 | 既存協力期間を参照。前年の警備とこの年の戦闘は説明を分ける。 | `kinmon-conflict` `faction-relation-satsuma-aizu-1863-aug18` | `yamaguchi_library_kinmon` `ndl_history_satcho` |
| 51 | 線 | 1864 禁門の変／薩摩藩（勢 `satsuma`）・交戦・長州藩（勢 `choshu`） | 統合 | 既存敵対期間内の交戦。1865年の接近へつなぐ。 | `kinmon-conflict` `faction-relation-satsuma-choshu-1863-aug18` | `yamaguchi_library_kinmon` `ndl_history_satcho` |
| 52 | 線 | 1864 禁門の変／長州藩（勢 `choshu`）・交戦・会津藩（勢 `aizu`） | 統合 | 長州と会津の交戦は本文に明記。松平容保と久坂の人物線と勢力を区別。 | `kinmon-conflict` | `yamaguchi_library_kinmon` `ndl_history_satcho` |
| 53 | 線 | 1864 禁門の変／西郷隆盛（人 `saigo`）・見出す・川路利良（人 `kawaji`） | 保留 | 人物略歴の評価は伝承を明記した既存状態で扱う。直接接触の時期と内容を示す史料が必要。 | `kinmon-conflict` `person-status-kawaji-1864-kinmon` | `kwansei_kawaji_letter` `kagoshima_cci_kawaji` |
| 54 | 独自項目 | 1865 薩摩藩の英国留学生派遣 | 採用 | 薩英戦争後の派遣を独立化。羽島を出た留学生15人と視察員4人を区別。 | `satsuma-mission-1865` `hashima` | `kagoshima_satsuei` `kagoshima_uk_mission` `ichikikushikino_mission_roster` `kagoshima_hashima_departure` |
| 55 | 線 | 1865 薩摩藩の英国留学生派遣／薩摩藩（勢 `satsuma`）・留学・英国（候補03） | 統合 | 派遣主体は薩摩、行き先は英国。英国政府との共同事業とは断定しない。 | `satsuma-mission-1865` | `kagoshima_uk_mission` `ichikikushikino_mission_roster` |
| 56 | 線 | 1865 薩摩藩の英国留学生派遣／薩摩藩（勢 `satsuma`）・上申・五代友厚（候補05） | 採用 | 五代から藩への上申を事件・役割に記載。上申日は特定せず、藩の決定と分ける。 | `satsuma-mission-1865` `godai-tomoatsu` | `kagoshima_uk_mission` `ichikikushikino_mission_roster` |
| 57 | 独自項目 | 1865 亀山社中の結成 | 統合 | 支援から調達までを同じ事件に記載。購入日を結成年に固定しない。 | `kameyama-shachu-procurement` | `ndl_kameyama_trade` `nagasaki_shachu_kaientai` `ryoma_kondo_chojiro` |
| 58 | 線 | 1865 亀山社中の結成／坂本龍馬（人 `ryoma`）・結成・亀山社中（候補06） | 統合 | 龍馬らの結成は既存の役割。単独創設としない。 | `kameyama-shachu-procurement` `ryoma` | `nagasaki_shachu_kaientai` `ndl_kameyama_trade` |
| 59 | 線 | 1865 亀山社中の結成／薩摩藩（勢 `satsuma`）・支援・亀山社中（候補06） | 統合 | 設立を支援した薩摩藩・長崎の豪商と、調達先のグラバー、調達対象の長州を区別。 | `kameyama-shachu-procurement` | `ndl_kameyama_trade` `nagasaki_shachu_kaientai` |
| 60 | 線 | 1865 亀山社中の結成／薩摩藩（勢 `satsuma`）・支援・坂本龍馬（人 `ryoma`） | 統合 | 龍馬の1865年の動向に援助あり。59と同じ支援を個人への継続援助に広げない。 | `kameyama-shachu-procurement` `person-status-ryoma-1865-choshu` | `ndl_kameyama_trade` `nagasaki_shachu_kaientai` |
| 61 | 線 | 1866 薩長同盟／薩摩藩（勢 `satsuma`）・同盟・長州藩（勢 `choshu`） | 統合 | 接近と提携の期間内で1866年の盟約を示す。1865年から同盟成立とはしない。 | `satcho-agreement` `faction-relation-satsuma-choshu-1865-choshu` | `kagoshima_satcho_alliance` `ndl_kameyama_trade` |
| 62 | 線 | 1866 薩長同盟／薩摩藩（勢 `satsuma`）・交渉役・西郷隆盛（人 `saigo`） | 統合 | 西郷は会談当事者。小松帯刀の関与も残す。 | `satcho-agreement` `satcho-saigo-kido` `person-status-saigo-1866-satcho` | `kagoshima_satcho_alliance` |
| 63 | 線 | 1866 薩長同盟／長州藩（勢 `choshu`）・交渉役・木戸孝允（人 `kido`） | 統合 | 木戸は会談当事者。当時の表示名と登録名を両立。 | `satcho-agreement` `person-status-kido-1866-satcho` | `yamaguchi_kido_guide` `kyoto_kido_1862` `kagoshima_satcho_alliance` |
| 64 | 線 | 1866 薩長同盟／坂本龍馬（人 `ryoma`）・仲介・西郷隆盛（人 `saigo`） | 統合 | 既存仲介線を参照。木戸との書簡確認は別の具体的行為。 | `satcho-agreement` `person-relation-ryoma-saigo-1866-satcho-mediation-or-negotiation` | `ndl_history_satcho` |
| 65 | 線 | 1866 薩長同盟／中岡慎太郎（人 `nakaoka`）・仲介・西郷隆盛（人 `saigo`） | 統合 | 既存仲介線を参照。会談当日への出席を意味しない。 | `satcho-agreement` `person-relation-nakaoka-saigo-1866-satcho-mediation-or-negotiation` | `ndl_history_satcho` |
| 66 | 線 | 1866 薩長同盟／中岡慎太郎（人 `nakaoka`）・仲介・木戸孝允（人 `kido`） | 統合 | 両藩の和解を仲介した背景に集約。木戸との個別会談まで推測しない。 | `satcho-agreement` `nakaoka` | `kagoshima_satcho_alliance` `ndl_history_satcho` |
| 67 | 線 | 1867 大政奉還／山内容堂（人 `yodo`）・前藩主・土佐藩（勢 `tosa`） | 統合 | 前藩主としての建白を記す。現藩主と混同させない。 | `taisei-hokan` `person-status-yodo-1867-taisei` `taisei-yodo-yoshinobu` | `kochi_yodo_timeline` `kyoto_taisei_process` |
| 68 | 線 | 1867 大政奉還／江戸幕府（勢 `bakufu`）・将軍・徳川慶喜（人 `yoshinobu`） | 統合 | 将軍が政権返上を上表した経緯で示す。 | `taisei-hokan` `person-status-yoshinobu-1867-taisei` | `ndl_portrait_yoshinobu_detail` `kyoto_taisei_process` |
| 69 | 線 | 1867 大政奉還／朝廷（勢 `imperial-court`）・政権返上・江戸幕府（勢 `bakufu`） | 統合 | 返上は幕府側から朝廷へ。王政復古とは別の段階。 | `taisei-hokan` `faction-relation-imperial-court-bakufu-1867-taisei` | `kyoto_taisei_process` `kyoto_restoration_transition` |
| 70 | 線 | 1867 王政復古と小御所会議／明治天皇（人 `meiji`）・天皇・朝廷（勢 `imperial-court`） | 統合 | 天皇の地位は人物欄。小御所会議での発言や主導を推測しない。 | `royal-restoration` `person-status-meiji-1867-taisei` | `ndl_authority_meiji` `archives_royal_restoration` |
| 71 | 線 | 1867 王政復古と小御所会議／朝廷（勢 `imperial-court`）・辞官納地・徳川慶喜（人 `yoshinobu`） | 統合 | 官位辞退・領地返納を求められたことを既存の背景に。即日実行とはしない。 | `royal-restoration` `yoshinobu` | `kagoshima_boshin` |
| 72 | 線 | 1868 鳥羽・伏見の戦い／新政府軍（候補08）・交戦・旧幕府軍（勢 `former-bakufu`） | 統合 | 薩長中心の新政府軍と旧幕府軍の衝突として収録済み。 | `toba-fushimi-battle` | `archives_toba_fushimi` `kyoto_toba_fushimi_site` |
| 73 | 線 | 1868 鳥羽・伏見の戦い／徳川慶喜（人 `yoshinobu`）・指揮・旧幕府軍（勢 `former-bakufu`） | 不採用 | 大坂で上洛を決めた前将軍。鳥羽・伏見での現場指揮と読める線は避ける。 | `toba-fushimi-battle` `yoshinobu` | `kyoto_toba_fushimi_site` `matsudo_yoshinobu_timeline` |
| 74 | 線 | 1868 江戸開城／新政府軍（候補08）・交渉役・西郷隆盛（人 `saigo`） | 統合 | 東征軍参謀として交渉。勝・山岡との具体的な関係を使う。 | `edo-castle-surrender` `edo-katsu-saigo` `edo-yamaoka-saigo` | `sumida_katsu_edo_surrender` `jacar_saigo_detail` |
| 75 | 線 | 1868 江戸開城／旧幕府軍（勢 `former-bakufu`）・交渉役・勝海舟（人 `katsu`） | 統合 | 旧幕府側の交渉担当。軍全体の代表権まで拡張しない。 | `edo-castle-surrender` `edo-katsu-saigo` | `sumida_katsu_edo_surrender` |
| 76 | 線 | 1868 江戸開城／天璋院（人 `tenshoin`）・協力・和宮（人 `kazunomiya`） | 採用 | 存続に向けた協力は事件概要、二人の嘆願は背景。交渉への同席・共同署名・人物線は加えない。 | `edo-castle-surrender` `tenshoin` `kazunomiya` | `ibusuki_atsuhime` `ndl_kazunomiya_petition` |
| 77 | 線 | 1868 江戸開城／天璋院（人 `tenshoin`）・存続運動・徳川家（候補10） | 統合 | 天璋院から薩摩藩への嘆願を背景に明記。 | `edo-castle-surrender` `person-status-tenshoin-1868-edo` | `chiyoda_edo_surrender_petitions` `ibusuki_atsuhime` |
| 78 | 線 | 1868 江戸開城／和宮（人 `kazunomiya`）・存続運動・徳川家（候補10） | 統合 | 家茂没後の静寛院宮（和宮）から天皇家へ。朝廷への手紙を再確認。 | `edo-castle-surrender` `person-status-kazunomiya-1868-edo` | `chiyoda_edo_surrender_petitions` `ndl_kazunomiya_petition` `ndl_portrait_kazunomiya_detail` |
| 79 | 線 | 1869 箱館戦争の終結／新政府軍（候補08）・交戦・旧幕府軍（勢 `former-bakufu`） | 統合 | 箱館での交戦・後退・降伏の過程を参照。72と同じ兵員構成にしない。 | `hakodate-1869` | `hakodate_war_history` `hakodate_front1869` `hakodate_surrender1869` |
| 80 | 線 | 1869 箱館戦争の終結／旧幕府軍（勢 `former-bakufu`）・参戦・榎本武揚（人 `enomoto`） | 統合 | 総裁として降伏を決める立場が「参戦」より具体的。 | `hakodate-1869` `hakodate-enomoto-kuroda` | `hakodate_army_organization` `hakodate_surrender1869` |
| 81 | 線 | 1869 箱館戦争の終結／旧幕府軍（勢 `former-bakufu`）・参戦・土方歳三（人 `hijikata`） | 統合 | 陸軍奉行並としての防戦を使用。降伏交渉への参加を示唆しない。 | `hakodate-1869` `hakodate-otori-hijikata` | `hakodate_army_organization` `hakodate_front1869` `hakodate_war_history` |

## 出典の該当箇所

[出典正本](../../data/sources.json)の `locator` を掲載。M3で変更した主張は本文を確認した。既存情報の照合には以前の確認記録も使用しており、全出典を今回再読したものではない。確認日は正本の `contentCheckedAt` を参照。

| 出典ID | 該当箇所 |
| --- | --- |
| `archives_boshin_war` | 「1.戊辰戦争」冒頭の戦争経過、軍旗模写の解説、若松城写真・廃城建言書の解説。鳥羽・伏見の勝利と東征、奥羽25藩・北越諸藩の抵抗、会津降伏、1869年の五稜郭陥落 |
| `archives_royal_restoration` | 「解説」1867年12月9日、幕府・摂政・関白等の廃止と総裁・議定・参与の三職を置く決定 |
| `archives_toba_fushimi` | 「解説」正月3日の武力衝突と勝利、江戸城開城をはさんで箱館まで続く戦争の段落 |
| `chiyoda_edo_surrender_petitions` | 「江戸城から皇居へ」第1段落（総攻撃を前にした薩摩藩・天皇家への嘆願） |
| `cultural_heritage_aug18` | 作品情報（題名・所蔵）と解説全文。1863年8月18日の追放、久坂玄瑞・三条実美ら七卿の長州退去、薩摩・会津両藩の画策、孝明天皇の反感を背景とする留保付き説明 |
| `dictionary_iesada` | 山川日本史小辞典ほかの将軍在職・家祥の名・継嗣決定、日本大百科全書の1857年10月のハリス引見 |
| `frus_kagoshima_operations` | pp.445–447：1863年8月26日プルーイン書簡。冒頭のニールからの口頭説明、7隻の来航、ニールの要求・キューパーへの引継ぎ、汽船3隻の拿捕と交戦・被害 |
| `frus_namamugi_demands` | pp.1071–1074：英国の要求、付録ニールの4月7日書簡 |
| `fukui_sanai_shungaku` | 展示構成「国事奔走時代の橋本左内」～「橋本左内の最期と吉田松陰」 |
| `hagi_shoin_timeline` | 年譜1851年象山入門、1852年12月9日士籍削除、1853年6月4日黒船目撃、1854年3月27日下田の米艦・10月24日野山獄収容 |
| `hakodate_army_organization` | 244〜246頁、図1-1「旧幕府脱走軍組織図」（245頁、画像t2-0245h.jpgを目視） |
| `hakodate_front1869` | 252〜254頁。大鳥の転陣命令、二股の土方、4月29日の退却 |
| `hakodate_surrender1869` | 259〜260頁。17日の会見、18日の出郭と武器・兵糧引渡し |
| `hakodate_war_history` | 「箱館戦争」節：1868年の艦隊到着・総裁選出、1869年4月の反撃、5月11日の土方戦死、5月18日の降伏 |
| `ibaraki_nariaki_ansei` | 「徳川斉昭の生涯／戊午の密勅と安政の大獄」本文全文。1858年8月8日の勅諚・諸藩回達、返納要求と水戸士民の動き、鵜飼親子拘引、1859年8月27日の斉昭・慶篤・慶喜らへの処分 |
| `ibaraki_sakuradamon` | 「桜田門外の変」本文第1・2段落 |
| `ibusuki_atsuhime` | 「将軍の御台所」第1・2段落、「徳川家存続のために」第1・2段落 |
| `ichikikushikino_mission_roster` | 3頁「留学生一行の決定」冒頭と「留学生・視察員名簿」の五代の行（出航時は才助、帰国後は友厚） |
| `iwaki_kazunomiya` | 「公武合体策と和宮降嫁」本文 |
| `jacar_saigo_detail` | 「解説」欄：1864〜1866年の職歴・盟約、1868年の東征大総督下参謀と江戸城開城 |
| `jacar_sanjo_detail` | 「解説」欄 |
| `kagoshima_boshin` | 「戊辰戦争」本文冒頭（王政復古、小御所会議の辞官・納地）と続く江戸開城・箱館までの段落 |
| `kagoshima_cci_kawaji` | 本文「1864（元治元）年、京都禁門の変での活躍で…」の段落 |
| `kagoshima_hashima_departure` | 冒頭の羽島漁港（浜中港）からの渡航、基本情報と掲載地図の中心点 |
| `kagoshima_library_hisamitsu_saigo` | 「斉彬と久光・忠義の時代」内「島津久光」人物解説：忠義の父・国父・藩政の実権。出典表示は『鹿児島大百科事典』。元治元年の西郷召還と禁門の変 |
| `kagoshima_namamugi` | 本文：久光一行の帰路、幕府と薩摩それぞれへの賠償要求 |
| `kagoshima_satcho_alliance` | 本文全3段落（和解の仲介、前年の出兵拒否・武器汽船購入の斡旋、京都の小松邸における小松・西郷・木戸の盟約） |
| `kagoshima_satsuei` | 「薩英戦争」本文：生麦事件後の要求拒否、英国艦隊7隻、旧暦7月2日の交戦と城下・集成館の被害 |
| `kagoshima_teradaya` | 「寺田屋事件」本文の全4段落 |
| `kagoshima_uk_mission` | 本文第1・2段落（薩英戦争の衝撃、上申書、1865年の19人の渡英） |
| `kochi_takechi_imprisonment` | 解説（勤王党結成と藩論対立、1863年9月21日の投獄、1865年閏5月11日の切腹命令） |
| `kochi_tosa_bakumatsu` | 「黒船来航と15代豊信（容堂）の政治」「公武合体の周旋と国力増強」「大政奉還の建白と倒幕」 |
| `kochi_yodo_timeline` | 「15代 豊信（とよしげ）」容堂号・大政奉還建白・小御所会議での徳川家擁護 |
| `kwansei_kawaji_letter` | 「川路利良」の人物略歴冒頭（薩摩藩士族、禁門の変、西郷の評価、兵具奉行） |
| `kyoto_kido_1862` | 「碑文の大意」元治元年7月の段落（軽挙への戒め、敗戦後の京都潜伏・但馬逃走、帰藩と木戸準一郎への改名）。既存確認範囲：慶応2年6月まで。「碑文の大意」文久3年の三条らの賛同・退京 |
| `kyoto_kinmon` | 国立国会図書館WARP保存版（2009年3月16日）。第2〜4段落の和宮降嫁・久光の上洛と江戸下向・長州勢追放、第5〜6段落の池田屋・解兵命令と追討決定・蛤御門での戦闘と大火 |
| `kyoto_restoration_transition` | 国立国会図書館WARP保存版（2009年3月16日）。第1段落の薩摩藩の参戦拒否、家茂の病死、慶喜の大政奉還と同年12月の王政復古 |
| `kyoto_taisei_process` | 1頁「大政奉還」、14頁「船中八策」の諸説注記、15頁「山内容堂の建白を将軍慶喜が受け入れる」 |
| `kyoto_teradaya_1862` | HU040「寺田屋」冒頭本文（船宿、1862年の衝突、1866年正月21日の記載、現建物の再建） |
| `kyoto_toba_fushimi_site` | 冒頭の解説：大坂城の慶喜、薩摩討伐の上洛決定、正月3日の鳥羽・伏見街道への進軍と衝突 |
| `matsudo_yoshinobu_timeline` | 年表の慶喜欄：元治元年3月25日・7月19日、慶応2年7月31日。既存確認範囲：慶応3年12月9日〜慶応4年2月12日。追加確認範囲：慶応3年昭武欄1月11日・3月24日、慶喜欄3月28日・3月29日（出港・国書提出・大坂城での謁見） |
| `mofa_harris_credentials` | 「10．ハリス信任状」第1段落（赴任の新旧暦・肩書と家定への謁見）、第2段落（昇格） |
| `mofa_parkes_escort` | 1857年の「謁見の様子」の質問文（新旧暦・当事者）と回答、1868年のパークス襲撃の質問と回答 |
| `mofa_treaty_1854` | 「4．日米和親条約（複製）」本文第1段落 |
| `mofa_treaty_1858` | 展示史料9「日米修好通商条約」井上・岩瀬の任命から未勅許の調印、条約の内容まで |
| `nagasaki_shachu_kaientai` | 本文冒頭の1865年結成・武器取引・輸送・航海訓練、および「海援隊」節の1867年設立と約規・隊士陸奥陽之助 |
| `ndl_authority_meiji` | 典拠詳細「生年」「没年」「別名」 |
| `ndl_godai_profile` | 第2部第6章「実業家」五代友厚の見出しと略歴（書簡101の前） |
| `ndl_handwriting_bakumatsu_people` | 「井伊直弼」人物解説 |
| `ndl_history_satcho` | 薩長同盟2・4・5（禁門の変の敗北と第一次征討命令、盟約当事者・仲介・龍馬の裏書、第二次征討と薩摩不参加）。同1の政変と七卿落ち |
| `ndl_history_shoin` | 「黒船で密航を計画」第1・2段落 |
| `ndl_kameyama_trade` | 「亀山社中と兵庫商社」第1段落（1865年の設立、薩摩藩や長崎の豪商の支援、薩摩名義の長州向け購入、海援隊への改名） |
| `ndl_kazunomiya_petition` | 「徳川家の存続を願う」戊辰戦争中の手紙の段落 |
| `ndl_modern_opening` | 「1-1 開国―近代の幕開け」本文第1・2段落 |
| `ndl_modern_timeline` | 「主要年表」安政5年6月19日の日米修好通商条約調印と9月7日の安政の大獄開始、慶応3年6月の進言、10月14日の大政奉還上表、12月9日の大号令と17日の三職設置（旧暦） |
| `ndl_portrait_kazunomiya_detail` | 生没年・別称・「解説」、肖像1枚目 |
| `ndl_portrait_shoin_detail` | 解説：佐久間象山に砲術・蘭学を学ぶ、1854年下田米艦への乗り込み拒絶と投獄、1859年安政の大獄で刑死 |
| `ndl_portrait_yoshinobu_detail` | 「解説」1866年の将軍就任、翌年10月の土佐藩建白による大政奉還とその後の恭順・謹慎 |
| `ndl_treaty_1854_text` | 冒頭の全権名、第二・七・八・十二ヶ条、批准書と条約附録 |
| `reimeikan_teradaya_sword` | 本文2段落（久光による派遣、奈良原繁が使用した刀） |
| `ryoma_kondo_chojiro` | 近藤長次郎邸跡本文：1838年出生・饅頭屋長次郎・1862年勝海舟入門・亀山社中周旋役の小銃買付とユニオン号購入・慶応2年1月14日没 |
| `sumida_katsu_edo_surrender` | 「解説パネルから／江戸無血開城」全3段落 |
| `tokyo_library_harris_audience` | 資料解説のうち2010文化財ウィーク図録23頁冒頭（安政4年10月21日、本丸大広間） |
| `tondabayashi_aug18` | pp.1038–1039「八月一八日の政変」 |
| `yamaguchi_kido_guide` | 「人物紹介」第2段落（藩政改革、1866年の藩代表としての盟約締結、木戸姓の使用と維新後の改名） |
| `yamaguchi_library_kinmon` | 「禁門の変、勃発」本文第1〜4段落（旧暦7月19日の戦闘、進発論・慎重論、久坂・入江の死、大火） |
| `yokohama_namamugi_exhibition` | 企画展「生麦事件 激震、幕末日本」：事件の日付、4人の英国人と被害 |
| `yokohama_richardson_letters` | 「リチャードソンの略歴」「リチャードソンの肖像」 |
| `yokosuka_perry_blackships` | 「ペリーの黒船」の嘉永6年（1853）の項 |
