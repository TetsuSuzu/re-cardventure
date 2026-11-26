# プロダクト概要 (Re:Cardventure)

テキストアドベンチャーとカードバトルを組み合わせたブラウザゲーム。AI 生命体の「相棒」を連れて章単位で冒険し、選択肢で能力値を育て、街に着くたびに相棒が進化する。クリア条件・エンディングはなく、章を無限に繰り返してスコアを伸ばす。

> 仕様の正は `src/systems/` と `server/` のコード。`README.md` と `docs/` には古い記述(CARD_REVEAL シーン、冒険終了時のカード生成、CSS Modules、テキストモデルが Claude 3.5 Sonnet のまま、など)が残っているため、食い違う場合はコードを優先する。

## ゲームの流れ

`state.scene` の値: `TITLE / ENCOUNTER / ADVENTURE / PARTY_SELECT / BATTLE / RESULT / EVOLUTION / TOWN` (`src/App.jsx` の `SCENES`)

```
TITLE → ENCOUNTER(最初の相棒と出会う) → ADVENTURE
  ADVENTURE: 1章 = 4シーン(TOTAL_SCENES)。2シーンこなした時点(BATTLE_AT_SCENE)で道中バトル
    手持ち2体以上 → PARTY_SELECT(相手を先に見せる) → BATTLE → RESULT → ADVENTURE
    手持ち1体     → BATTLE → RESULT → ADVENTURE
  4シーン終了 → EVOLUTION(街に到着・進化) → TOWN
TOWN: 冒険先を選んで次の章へ / 仲間と出会う(ENCOUNTER, recruiting) / タイトルへ戻る
```

- 負けてもゲームオーバーはなく、冒険は続く。スコアは減らない。負けた章は、勝利 1 回ごとの 300 点が加算されないだけ。
- `App.jsx` は描画前に 3 段階のゲートを通す: API 死活確認(MaintenanceScene) → ログイン(LoginScene) → 各シーン。
- 手持ちが 2 体以上のときは、2 シーン目を選んだ時点(`CHOOSE_OPTION`)で道中バトルの相手(CPU カード)を先に抽選して `state.pendingCpuCard` に持ち、`PARTY_SELECT` で "Opponent" として見せる。相棒を選ぶと、`startBattle` が同じカード(同じ id・同じ能力値)で戦い、`pendingCpuCard` を `null` に戻す(`START_CHAPTER` でも `null` に戻す)。手持ちが 1 体のときは、`startBattle` がその場で抽選する。

## 相棒(生命体 + カード)

- 手持ち `party` は `{ lifeform, card }` の配列。上限 `MAX_PARTY = 3`。最後の 1 体は手放せない。
- `state.card` / `state.lifeform` は `party[activeIndex]` のミラー。reducer 末尾の `syncActive` で party へ書き戻す。
- 進化するのは、その章でバトルに出した(`activeIndex` の)相棒のみ。
- 冒険画面の右パネル(`LifeformPanel`)は、バトルに出す相棒のカード画像(`card.imageUrl`。なければ属性アイコン)と、見出し "Next Battle Partner" を出す。ほかの相棒がいるときは、パネルの下に "Also in your party" として名前と属性アイコンを小さく並べる。

### 生命体の能力値と選択肢
- stats: `power / speed / wisdom / bond`(10〜100 にクランプ)。初期値は、API モードでは 4 つとも 50(`server/routes/story.js`)。モックでは生命体ごとに違う(power / speed / wisdom / bond の順に、Aurelis は 50 / 50 / 50 / 50、Mirelle は 40 / 60 / 60 / 40、Brannoch は 70 / 30 / 40 / 60)。
- 冒険の選択肢タイプ(`brave / wise / swift / bond / cautious / wild`)ごとに能力値と trait が変化する(`lifeformLogic.js` の `CHOICE_EFFECTS`)。trait は重複なしで最大 5 個(6 個目以降は追加されない)。

  | 選択肢 type | power | speed | wisdom | bond | 追加される trait |
  |---|---|---|---|---|---|
  | `brave` | +14 | +5 | -4 | +3 | `brave` |
  | `wise` | -4 | -4 | +16 | +5 | `wise` |
  | `swift` | +3 | +16 | -4 | -3 | `swift` |
  | `bond` | -4 | +3 | +5 | +16 | `bond` |
  | `cautious` | -5 | -5 | +8 | +8 | `cautious` |
  | `wild` | +16 | +8 | -8 | -5 | `wild` |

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
- レアリティ(誕生時のガチャ、一生変わらない): R ×1.0 (weight 60) / SR ×1.08 (30) / SSR ×1.16 (10)。表示上の説明は R = Common、SR = Rare、SSR = Super Rare(`RARITY_NAMES`)。
- 個体差 `variance`: hp/atk/def/spd それぞれ 0.92〜1.08 を誕生時に決定。
- 能力値は `refreshCard` で再計算(`mul = stage.mul × rarity.mul`):
  - hp = (70 + bond×1.4) × variance × mul
  - atk = (10 + power×0.8) × variance × mul
  - def = (5 + wisdom×0.5) × variance × mul
  - spd = (10 + speed×0.7) × variance × mul
- スキルは stats の最大値で決まる(同値なら power → speed → wisdom → bond の順に先のもの): power=Blazing Strike(`power_strike`) / speed=Gale Step(`speed_boost`) / wisdom=Sage’s Ward(`wisdom_barrier`) / bond=Bond Surge(`bond_surge`)。名前と説明の既定値は `displayNames.js` の `SKILL_DEFAULTS`。AI 生成のスキル名・説明は effect が同じ間だけ使う。

## バトル (`battleEngine.js`)

- ターン制 1 対 1。`spd` が高い(同値ならプレイヤー)側が先攻。行動は「Attack」か「Skill」。スキルは双方とも 1 バトル 2 回まで。
- 軽減率 `100 / (100 + def)`。通常攻撃は `atk × 軽減率`(バリア中は半減、最低 1)。`power_strike` は `atk × 1.3` で def を半分貫通。
- `power_strike` 以外のスキル(`speed_boost` / `wisdom_barrier` / `bond_surge`)は、通常攻撃と同じ式のダメージ(バリアは掛からない)を与え、同時にバフを付ける。
- スキルのバフ(意図と現状は下記「バフの意図と現状」を参照)。
- CPU は残りスキルがあり、HP 比 <0.35 または 30% の確率でスキルを使う。
- CPU カードは `mockData.js` の 3 体から抽選し、`scale = min(1.6, 0.88 + 0.12 × クリア章数)` を hp/atk/def に掛ける(spd・スキルには掛けない。第 1 章の勝率 約 65% を狙った調整)。下表は `scale` を掛ける前の基本値。

  | カード | 属性 | レアリティ | HP | ATK | DEF | SPD | スキル(effect) |
  |---|---|---|---|---|---|---|---|
  | Ironwall Golem | `earth` | R | 150 | 58 | 70 | 20 | Bedrock Guard(`wisdom_barrier`) |
  | Windblade Sylph | `wind` | SR | 110 | 66 | 30 | 95 | Gale Flurry(`speed_boost`) |
  | Freya, the Flame Empress | `fire` | SR | 130 | 58 | 40 | 65 | Inferno Surge(`power_strike`) |

- 現状未使用: `heal` 効果の分岐(`cardGenerator.js` の `SKILL_MAP` に heal スキルがない)。

### バフの意図と現状 (既知の不具合)

原因は、`applyPlayerAction` / `cpuTurn` が 1 回のアクションごとに双方へ `tickBuffs` を呼ぶこと。さらに `tickBuffs` が `atkMul` / `defMul` / `spdMul` を、ターン数を減らす前の値から計算する。1 ターン効果のバフは、スキルを使った行動の直後に切れる。`atkMul` はスキル使用時のダメージ計算より後に更新される。以下は挙動を `battleEngine.js` から読み取った結果で、実機では未検証。CPU 側がスキルを使った場合も同じ。

- `wisdom_barrier`(Sage’s Ward)
  - 意図: 使った側の被ダメージを 1 ターン半減する。
  - 現状: 効かない。`barrierTurns = 1` を付けた直後の `tickBuffs` で 0 に戻り、相手の攻撃時には `barrierTurns > 0` が成立しない。
  - 補足: 仮に残ったとしても、半減は通常攻撃にしか掛からない(`calcDamage` のスキル分岐に barrier の処理がない)。
- `speed_boost`(Gale Step)
  - 意図: 素早さが 2 ターン大幅にアップする。
  - 現状: 効かない。`boostTurns` と `spdMul`(×1.5)は更新されるが、`spdMul` は初期化と `tickBuffs` の更新以外のどこでも参照されない。先攻判定は `initBattle` で素のカード `spd` を比べるだけ。
- `bond_surge`(Bond Surge)
  - 意図: 全パラメータが 1 ターン上昇する(atk・def・spd が ×1.2)。
  - 現状: 一部だけ効く。
    - atk: 効かない。`atkMul` はスキルのダメージ計算より後に 1.2 になり、直後の相手のアクション(双方に `tickBuffs` が掛かる)で 1 に戻る。そのため自分の攻撃ダメージには使われない。
    - def: 効く。直後の相手 1 回の攻撃に `defMul` ×1.2 が掛かり、そのアクションの `tickBuffs` で切れる。
    - spd: 効かない(`spdMul` が未参照)。
- `power_strike`(Blazing Strike)はバフではなく単発ダメージ(`atk × 1.3`、def を半分貫通)で、意図どおり動く。
- AI 生成を含むスキル説明文は、上記の意図どおりの効果を書いている。実際の効果と食い違う点に注意する。

## 街・スコア

- 街に着くたびに仲間との出会いが 1 回(`recruitAvailable`)。セーブから再開した直後の街でも 1 回出会える(`LOAD_GAME` で `true` になる)。満員時は手放す相棒を必ず選ばせる。
- 冒険先は 3 つ(Misty Forest / Scorching Desert / Frozen Pass。`TownScene.jsx` の `DESTINATIONS`、id は `forest` / `desert` / `peak`)。選ぶと `START_CHAPTER` の `destination` に表示名(id ではなく `Misty Forest` など)が渡る。モックでは冒険先によるシーン内容の違いはない。
- 章スコア = `chapterWins × 300 + 500 + 進化後stage × 200`(街に着いた時に `score` へ加算。減算はない)。
  - 勝利 1 回につき +300。道中バトルは 1 章に 1 回なので、勝てば +300、負ければ +0。基本の +500 と進化後ステージ分の加算は勝敗に関係なく入る。

## セーブ・認証・メンテナンス

- セーブ: localStorage キー `re-cardventure:save:v1`、データ `version: 3`。`version` が一致しない旧データ(v1・v2 を含む)は読み込まず破棄し、新規開始になる(マイグレーションはない)。街への到着時と章の出発時に自動保存。再開は常に街から。保存容量超過時は画像 URL を落として再試行。
- ログイン: `VITE_LOGIN_PASSWORD` が未設定ならパスワードなし。照合はクライアント側で、ビルド成果物に含まれる簡易ゲートにすぎない(認証済みフラグは sessionStorage `rcv_auth`)。
- メンテナンス: API モードで `/api/health` が失敗すると MaintenanceScene を表示する。画面には汎用メッセージ「The game is temporarily unavailable. Please try again later.」と再試行ボタン(Retry)だけを出し、営業時間やタイムゾーンは表示しない。インフラ側では ECS を EventBridge で平日(祝日を除く)9:00〜21:00 JST のみ稼働させている(`infra/schedule.yaml`)。

## AI 生成

- UI 文言はすべて英語。AI へのプロンプト(`server/prompts.js`)も英語で、AI の出力(生命体名・シーン・カード文)は英語になる。モックデータ(`src/systems/mockData.js`、`server/mockData.js`)も英語。AI には属性と選択肢タイプを内部識別子で返させ、サーバー側(`server/validators.js` の `sanitizeElement` / `sanitizeChoiceType`)で許可リストに照らして補正する。
- 生成対象: 生命体、冒険シーン(タイトル・本文・選択肢 3 つ)、カードの名前/フレーバー/スキル文、カード画像、挿絵。
- 冒険シーンの挿絵(API モードのみ): 本文が届いた直後に、そのシーンのタイトルと本文から、1 シーンにつき 1 回だけ頼む(`illustrationService.js`)。そのシーンにいる間に届けば表示し、シーンが変わった後に届いた応答は捨てる。生成中は "Generating illustration…" を出す。表示した挿絵は、選択時に `CHOOSE_OPTION` の payload で冒険ログの `illustrationUrl` に残す。
- モックモード(`VITE_USE_MOCK` が `'false'` 以外)では AI を使わず `src/systems/mockData.js` の固定データで動く。API 失敗時はサーバー・フロントの両方でモックにフォールバックする。
