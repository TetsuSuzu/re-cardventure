# プロダクト概要 (Re:Cardventure)

テキストアドベンチャーとカードバトルを組み合わせたブラウザゲーム。AI 生命体の「相棒」を連れて章単位で冒険し、選択肢で能力値を育て、街に着くたびに相棒が進化する。クリア条件・エンディングはなく、章を無限に繰り返してスコアを伸ばす。

> 仕様の正は `src/systems/` のコード。`README.md` と `docs/` には古い記述(CARD_REVEAL シーン、冒険終了時のカード生成、CSS Modules など)が残っているため、食い違う場合はコードを優先する。

## ゲームの流れ

`state.scene` の値: `TITLE / ENCOUNTER / ADVENTURE / PARTY_SELECT / BATTLE / RESULT / EVOLUTION / TOWN` (`src/App.jsx` の `SCENES`)

```
TITLE → ENCOUNTER(最初の相棒と出会う) → ADVENTURE
  ADVENTURE: 1章 = 4シーン(TOTAL_SCENES)。2シーンこなした時点(BATTLE_AT_SCENE)で道中バトル
    手持ち2体以上 → PARTY_SELECT → BATTLE → RESULT → ADVENTURE
    手持ち1体     → BATTLE → RESULT → ADVENTURE
  4シーン終了 → EVOLUTION(街に到着・進化) → TOWN
TOWN: 冒険先を選んで次の章へ / 仲間と出会う(ENCOUNTER, recruiting) / タイトルへ戻る
```

- 負けてもゲームオーバーはなく、冒険は続く。スコアは減らない。負けた章は、勝利 1 回ごとの 300 点が加算されないだけ。
- `App.jsx` は描画前に 3 段階のゲートを通す: API 死活確認(MaintenanceScene) → ログイン(LoginScene) → 各シーン。

## 相棒(生命体 + カード)

- 手持ち `party` は `{ lifeform, card }` の配列。上限 `MAX_PARTY = 3`。最後の 1 体は手放せない。
- `state.card` / `state.lifeform` は `party[activeIndex]` のミラー。reducer 末尾の `syncActive` で party へ書き戻す。
- 進化するのは、その章でバトルに出した(`activeIndex` の)相棒のみ。

### 生命体の能力値と選択肢
- stats: `power / speed / wisdom / bond`(初期は 50 前後、10〜100 にクランプ)。
- 冒険の選択肢タイプ(`brave / wise / swift / bond / cautious / wild`)ごとに能力値と trait が変化する(`lifeformLogic.js` の `CHOICE_EFFECTS`)。trait は重複なしで最大 5 個。
- trait は内部識別子(Trait_Id)で保持し、表示名は `displayNames.js` の `TRAIT_NAMES` で引く。

  | 識別子 | 表示名 |
  |---|---|
  | `brave` | Brave |
  | `wise` | Sage |
  | `swift` | Swift |
  | `bond` | Bonded |
  | `cautious` | Cautious |
  | `wild` | Wild |
  | `lone` | Lone(trait が無いときの既定。カード名の接頭辞にのみ使う) |

- 属性は内部識別子(Element_Id)`fire / water / wind / earth / light / dark`(表示名 Fire / Water / Wind / Earth / Light / Dark)。`determineElement` が決定する。判定順: power・speed ≥70 → `fire`、wisdom・bond ≥70 → `dark`、合計 <200 → `earth`、それ以外は最大値の stat(power→`fire`、speed→`wind`、wisdom→`light`、bond→`water`)。
- 表示名・属性アイコン・属性色は `src/systems/displayNames.js` のテーブル(`getDisplayName(category, id)`)から取得する。ロジック層は識別子だけを扱う。

### カード
- 成長ステージ(冒険で育つ): `hatchling`(Hatchling)×1.0 → `juvenile`(Juvenile)×1.12 → `adult`(Adult)×1.25 → `perfect`(Perfect)×1.4 → `ultimate`(Ultimate)×1.6(`STAGES`, `MAX_STAGE = 4`)。`card.stage` は 0〜4 の添字。街に着くたびに 1 段階上がる。
- レアリティ(誕生時のガチャ、一生変わらない): R ×1.0 (weight 60) / SR ×1.08 (30) / SSR ×1.16 (10)。
- 個体差 `variance`: hp/atk/def/spd それぞれ 0.92〜1.08 を誕生時に決定。
- 能力値は `refreshCard` で再計算(`mul = stage.mul × rarity.mul`):
  - hp = (70 + bond×1.4) × variance × mul
  - atk = (10 + power×0.8) × variance × mul
  - def = (5 + wisdom×0.5) × variance × mul
  - spd = (10 + speed×0.7) × variance × mul
- スキルは stats の最大値で決まる: power=Blazing Strike(`power_strike`) / speed=Gale Step(`speed_boost`) / wisdom=Sage’s Ward(`wisdom_barrier`) / bond=Bond Surge(`bond_surge`)。名前と説明の既定値は `displayNames.js` の `SKILL_DEFAULTS`。AI 生成のスキル名・説明は effect が同じ間だけ使う。

## バトル (`battleEngine.js`)

- ターン制 1 対 1。`spd` が高い(同値ならプレイヤー)側が先攻。行動は「Attack」か「Skill」。スキルは双方とも 1 バトル 2 回まで。
- 軽減率 `100 / (100 + def)`。通常攻撃は `atk × 軽減率`(バリア中は半減、最低 1)。`power_strike` は `atk × 1.3` で def を半分貫通。
- スキルのバフ(意図と現状は下記「バフの意図と現状」を参照)。
- CPU は残りスキルがあり、HP 比 <0.35 または 30% の確率でスキルを使う。
- CPU カードは `mockData.js` の 3 体(Ironwall Golem(`earth`)/ Windblade Sylph(`wind`)/ Freya, the Flame Empress(`fire`))から抽選し、`scale = min(1.6, 0.88 + 0.12 × クリア章数)` を hp/atk/def に掛ける(第 1 章の勝率 約 65% を狙った調整)。
- 現状未使用: `heal` 効果の分岐(`SKILL_MAP` に heal スキルがない)。

### バフの意図と現状 (既知の不具合)

原因は、`applyPlayerAction` / `cpuTurn` が 1 回のアクションごとに双方へ `tickBuffs` を呼ぶこと。さらに `tickBuffs` が `atkMul` / `defMul` / `spdMul` を、ターン数を減らす前の値から計算する。1 ターン効果のバフは、スキルを使った行動の直後に切れる。`atkMul` はスキル使用時のダメージ計算より後に更新される。以下は挙動を `battleEngine.js` から読み取った結果で、実機では未検証。CPU 側がスキルを使った場合も同じ。

- `wisdom_barrier`(Sage’s Ward)
  - 意図: 使った側の被ダメージを 1 ターン半減する。
  - 現状: 効かない。`barrierTurns = 1` を付けた直後の `tickBuffs` で 0 に戻り、相手の攻撃時には `barrierTurns > 0` が成立しない。
  - 補足: 仮に残ったとしても、半減は通常攻撃にしか掛からない(`calcDamage` のスキル分岐に barrier の処理がない)。
- `speed_boost`(Gale Step)
  - 意図: 素早さが 2 ターン大幅にアップする。
  - 現状: 効かない。`boostTurns` と `spdMul`(×1.5)は更新されるが、`spdMul` はどこでも参照されない。先攻判定は `initBattle` で素のカード `spd` を比べるだけ。
- `bond_surge`(Bond Surge)
  - 意図: 全パラメータが 1 ターン上昇する(atk・def・spd が ×1.2)。
  - 現状: 一部だけ効く。
    - atk: 効かない。`atkMul` はスキルのダメージ計算より後に 1.2 になり、次の自分のアクションの `tickBuffs` で 1 に戻る。そのため自分の攻撃ダメージには使われない。
    - def: 効く。直後の相手 1 回の攻撃に `defMul` ×1.2 が掛かり、そのアクションの `tickBuffs` で切れる。
    - spd: 効かない(`spdMul` が未参照)。
- `power_strike`(Blazing Strike)はバフではなく単発ダメージ(`atk × 1.3`、def を半分貫通)で、意図どおり動く。
- AI 生成を含むスキル説明文は、上記の意図どおりの効果を書いている。実際の効果と食い違う点に注意する。

## 街・スコア

- 街に着くたびに仲間との出会いが 1 回(`recruitAvailable`)。満員時は手放す相棒を必ず選ばせる。
- 冒険先は 3 つ(Misty Forest / Scorching Desert / Frozen Pass。`TownScene.jsx` の `DESTINATIONS`、id は `forest` / `desert` / `peak`)。モックでは冒険先によるシーン内容の違いはない。
- 章スコア = `chapterWins × 300 + 500 + 進化後stage × 200`(街に着いた時に `score` へ加算。減算はない)。
  - 勝利 1 回につき +300。道中バトルは 1 章に 1 回なので、勝てば +300、負ければ +0。基本の +500 と進化後ステージ分の加算は勝敗に関係なく入る。

## セーブ・認証・メンテナンス

- セーブ: localStorage キー `re-cardventure:save:v1`、データ `version: 3`。`version` が一致しない旧データ(v1・v2 を含む)は読み込まず破棄し、新規開始になる(マイグレーションはない)。街への到着時と章の出発時に自動保存。再開は常に街から。保存容量超過時は画像 URL を落として再試行。
- ログイン: `VITE_LOGIN_PASSWORD` が未設定ならパスワードなし。照合はクライアント側で、ビルド成果物に含まれる簡易ゲートにすぎない(認証済みフラグは sessionStorage `rcv_auth`)。
- メンテナンス: API モードで `/api/health` が失敗すると MaintenanceScene を表示する。画面には汎用メッセージ「The game is temporarily unavailable. Please try again later.」と再試行ボタン(Retry)だけを出し、営業時間やタイムゾーンは表示しない。インフラ側では ECS を EventBridge で平日 9:00〜21:00 JST のみ稼働させている(`infra/schedule.yaml`)。

## AI 生成

- UI 文言はすべて英語。AI へのプロンプト(`server/prompts.js`)も英語で、AI の出力(生命体名・シーン・カード文)は英語になる。モックデータ(`src/systems/mockData.js`、`server/mockData.js`)も英語。AI には属性と選択肢タイプを内部識別子で返させ、サーバー側(`server/validators.js` の `sanitizeElement` / `sanitizeChoiceType`)で許可リストに照らして補正する。
- 生成対象: 生命体、冒険シーン(タイトル・本文・選択肢 3 つ)、カードの名前/フレーバー/スキル文、カード画像、挿絵。
- モックモード(`VITE_USE_MOCK` が `'false'` 以外)では AI を使わず `src/systems/mockData.js` の固定データで動く。API 失敗時はサーバー・フロントの両方でモックにフォールバックする。
