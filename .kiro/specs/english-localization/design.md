# Design Document

## Overview

この機能は Re:Cardventure の全プレイヤー向け表示を日本語から英語に切り替える。対象は `src/`(React フロントエンド)、`server/`(Express API)、`index.html`、および `.kiro/steering/` のドキュメントである。

中心となる設計上の決定は、**内部識別子(Element_Id / Stage_Id / Trait_Id)と表示文字列の分離**である。現在のコードは `'炎'` や `'幼年期'` のような日本語文字列を、ロジック判定・比較・Save_Data・UI表示のすべてに同じ値として使っている(`src/systems/lifeformLogic.js` の `determineElement`、`src/systems/cardGenerator.js` の `STAGES`、`src/components/LifeformPanel.jsx` の `ELEMENT_ICONS` など)。本設計では、ロジック層は英語の識別子だけを扱い、画面表示に必要な文字列は新設する `displayNames.js` という単一のテーブルから取得する。これにより、将来日本語表示を再度追加する場合もテーブルにエントリを増やすだけで済み、ロジックやデータ構造には触れない。

ゲームのルール・計算式(ステータス式、ステージ/レアリティ倍率、バトルのダメージ計算、`determineElement` の判定順序)は一切変更しない。変更するのは、各識別子が取る「値」(日本語 → 英語)と、画面に出す文字列の生成元だけである。

> 本機能はコード変更を伴う設計だが、本タスクは design.md の作成までであり、実装(コード変更)は行わない。

## Architecture

```mermaid
flowchart TB
    subgraph Logic["ロジック層 (英語識別子のみ)"]
        LL[lifeformLogic.js<br/>determineElement → Element_Id<br/>CHOICE_EFFECTS → Trait_Id]
        CG[cardGenerator.js<br/>STAGES → Stage_Id<br/>SKILL_MAP effect]
        BE[battleEngine.js<br/>英語ログテンプレート]
        SD[saveData.js<br/>VERSION up / 旧データ破棄]
    end

    subgraph Names["表示名テーブル (新設)"]
        DN[displayNames.js<br/>ELEMENT_NAMES<br/>STAGE_NAMES<br/>TRAIT_NAMES<br/>RARITY_NAMES<br/>SKILL_DEFAULTS<br/>getDisplayName(category, id)]
    end

    subgraph UI["画面層"]
        Scenes[scenes/*.jsx]
        Components[components/*.jsx]
    end

    subgraph Server["server/"]
        Prompts[prompts.js 英語化 + 識別子指定]
        Routes[routes/*.js サニタイズ追加]
        MockS[server/mockData.js 英語化]
    end

    LL --> Names
    CG --> Names
    Names --> UI
    Logic --> UI
    Server --> UI
```

- `displayNames.js` は `src/systems/` に置く純粋なデータモジュール。ロジック側(`lifeformLogic.js`, `cardGenerator.js`)はこのファイルに依存しない(識別子を返すだけ)。UI 側だけがこのテーブルを参照する。これにより「ロジックは識別子のみを扱う」という責務分離(`structure.md` の既存方針)に従う。
- サーバー側は `prompts.js` を英語化し、AI にも Element_Id / Trait_Id を直接返させる。AI の出力を受け取る `routes/story.js` / `routes/card.js` に、識別子の妥当性チェック(ホワイトリスト検証)を追加する。

## Components and Interfaces

### 1. `src/systems/displayNames.js`(新設)

```js
export const ELEMENT_NAMES = { fire: 'Fire', water: 'Water', wind: 'Wind', earth: 'Earth', light: 'Light', dark: 'Dark' }
export const ELEMENT_ICONS = { fire: '🔥', water: '💧', wind: '🌀', earth: '🪨', light: '✨', dark: '🌑' }
export const ELEMENT_COLORS = { fire: '#ff6b35', water: '#4a9eff', wind: '#7ae582', earth: '#c9a84c', light: '#ffd84a', dark: '#9c27b0' }

export const STAGE_NAMES = ['Hatchling', 'Juvenile', 'Adult', 'Perfect', 'Ultimate'] // STAGES と同じ並び順・添字でアクセス

export const TRAIT_NAMES = { brave: 'Brave', wise: 'Sage', swift: 'Swift', bond: 'Bonded', cautious: 'Cautious', wild: 'Wild', lone: 'Lone' }

export const RARITY_NAMES = {
  R:   { label: 'R',   description: 'Common' },
  SR:  { label: 'SR',  description: 'Rare' },
  SSR: { label: 'SSR', description: 'Super Rare' },
}

export const SKILL_DEFAULTS = {
  power_strike:   { name: 'Blazing Strike',  description: 'A fierce blow that pierces half the target\u2019s defense.' },
  speed_boost:    { name: 'Gale Step',       description: 'Greatly boosts speed for 2 turns.' },
  wisdom_barrier: { name: 'Sage\u2019s Ward', description: 'Halves damage taken for 1 turn.' },
  bond_surge:     { name: 'Bond Surge',      description: 'Raises all stats for 1 turn.' },
}

/** category: 'element' | 'stage' | 'trait' | 'rarityLabel' | 'rarityDescription'
 *  id が未定義の場合は id 自体を返す(空文字にしない) */
export function getDisplayName(category, id) { /* ... */ }
```

- `STAGE_NAMES` は配列にして `STAGES[stage].name` の添字と対応させる(`cardGenerator.js` の `STAGES` は `{ id, mul }` の配列にする。`id` は `'hatchling'` 等の Stage_Id)。
- `TRAIT_NAMES` には `CHOICE_EFFECTS` の6種に加え、`cardGenerator.js` の `traitPrefix` のデフォルト値用に `lone`(現在の「孤高」)も含める。
- `getDisplayName` は要件 5.7 を満たすため、未知の識別子に対しては識別子そのものを返す(空文字・`undefined` を返さない)。
- 第二言語(日本語)を足す場合は、`ELEMENT_NAMES_JA` のような並列テーブルと `getDisplayName(category, id, locale)` の拡張で足りる設計とする(要件 5.8)。

### 2. `src/systems/lifeformLogic.js`(識別子化)

- `CHOICE_EFFECTS` の `trait` フィールドを日本語文字列から Trait_Id に変える(`'勇敢'` → `'brave'` など、キー名と同じ命名で十分なため実質 `trait: choiceKey相当`)。
- `determineElement` の戻り値を `'炎'/'水'/'風'/'土'/'光'/'闇'` から `'fire'/'water'/'wind'/'earth'/'light'/'dark'` に変える。**判定順序・閾値・ロジック構造は変更しない。**
- `buildAdventureSummary` は Bedrock プロンプト用の日本語サマリーを作る関数。プロンプト自体を英語化するため、この関数も英語の文章を組み立てるように変える(「Scene {n}: chose "{text}"」のような形)。

### 3. `src/systems/cardGenerator.js`(識別子化)

- `STAGES` の各要素に `id`(Stage_Id)を追加、または `name` を Stage_Id に変える。表示名は `displayNames.js` から取得するため、`STAGES` 自身はロジック用の `id` と `mul` だけを持つ(例: `{ id: 'hatchling', mul: 1.0 }`)。
- `refreshCard` が返す `stageName` は、UI 互換のため残すなら `getDisplayName('stage', stageInfo.id)` の呼び出し結果にする、または `stageName` フィールド自体を廃止して UI 側で `getDisplayName` を呼ぶ形にする。**責務分離の観点では後者(UI 側で解決)が望ましい**が、`refreshCard` の戻り値を使う箇所(`CardViewer.jsx`, `TitleScene.jsx`)が多いため、移行コストを抑えるなら `card.stage`(数値インデックスまたは Stage_Id)だけを返し、表示名は呼び出し側で取得する形に統一する。
- `SKILL_MAP` の `name` / `description` は `displayNames.js` の `SKILL_DEFAULTS` に移し、`SKILL_MAP` 自体は `effect` の対応表(`power: 'power_strike'` 等)だけを持つ。
- `traitPrefix` のデフォルト値 `'孤高'` を Trait_Id `'lone'` に変える。
- `createPartnerCard` の `flavorText` 初期値(`「${lifeform.name}の冒険は、いま始まった。」`)を英語の文章に変える。

### 4. `src/systems/battleEngine.js`(ログの英語化)

- ロジック(`calcDamage`, `tickBuffs`, `applySkillBuff`, 勝敗判定)は変更しない。
- `log` 配列に積む文字列テンプレートのみ英語化する。例:
  - `` `${cpuCard.name} moves first!` `` / `'You move first!'`
  - `` `${playerCard.name} attacks! ${cpuCard.name} takes ${dmg} damage!` ``
  - `` `${playerCard.name} uses ${playerCard.skill.name}! ${cpuCard.name} takes ${dmg} damage!` ``
  - `` `${cpuCard.name} is defeated!` `` / `` `${playerCard.name} is defeated...` ``
  - スキル不足時: `'No skill uses left!'`
- `initBattle` の `isPlayerTurn` のための条件式・`mitigation` 等の数値計算には触れない。

### 5. `src/systems/saveData.js`(VERSION 更新・旧データ破棄)

- `VERSION` を `2` → `3` に上げる(要件 6.1)。
- `migrateV1` を削除する(要件 6.5)。
- `loadGame` は `data.version !== VERSION` の場合は常に `null` を返す(v1 特別扱いの分岐も削除)。これにより旧 v1/v2 データは「パースできないデータ」と同じ扱いになり、`App.jsx` 側は従来どおり新規ゲーム(タイトル画面)から始まる(要件 6.2, 6.3)。
- 旧レコードの明示的な削除は行わない(要件 6.4 は「削除する、または次回保存時に上書きされる」のいずれでも良い)。`saveGame` は毎回 `VERSION` 付きで同じキーに書き込むため、次回保存時に自然に上書きされる。これは追加のコードを要しない最小実装であり、`clearSave` を使った明示的な削除は行わない。
- `toSaveData` が書き出す `party` の `lifeform.element` / `card.stage` / `lifeform.traits` は、識別子化後は自動的に英語識別子になる(`lifeformLogic.js` / `cardGenerator.js` 側の変更の結果であり、`saveData.js` 自体のロジック変更は不要)。

### 6. UI コンポーネント・シーン

全14ファイル(`src/scenes/*.jsx` 8本 + `src/components/*.jsx` 4本 + `App.jsx`)の日本語文字列リテラルを英語に置き換える。対応するロジック上の変更点:

- `CardViewer.jsx` / `LifeformPanel.jsx`: `ELEMENT_ICONS` / `ELEMENT_COLORS` のキーを日本語から `displayNames.js` の英語キーに変更(実体は `displayNames.js` から import して共通化し、2箇所の重複定義を解消)。`data-element` 属性値も英語識別子になるため、対応する CSS セレクタ(`LifeformPanel.css` の `[data-element='炎']` など)も識別子に変える。
- `TownScene.jsx` の `DESTINATIONS`: `name` を英語に(`'Misty Forest'`, `'Scorching Desert'`, `'Frozen Pass'` 等)。`id` フィールド(`forest`/`desert`/`peak`)は既に英語なので変更不要。`dispatch` に渡している値が `d.name`(表示名)である点は、英語化後も動作に影響しない(表示用の目的地名を物語生成に渡す用途のまま)。
- `TitleScene.jsx` の「続きから」ラベル生成(`${a.card.stageName ?? '幼年期'}` 等)は、`stageName` が無くなる場合は `getDisplayName('stage', ...)` 呼び出しに変える。
- `MaintenanceScene.jsx`: 文言を `"The game is temporarily unavailable. Please try again later."` の固定テキストに変える。営業時間・タイムゾーンの表示は削除する(要件 2.2)。

### 7. `server/prompts.js`(英語化・識別子出力指示)

- `buildLifeformPrompt`: 日本語指示文を英語化。出力 JSON の構造(`name`, `appearance`)は変えない。名前の文字種に関する指示(現在「カタカナ」)は、英語名を求める指示に変える。
- `buildScenePrompt`: 英語指示文に変更。`type` フィールドに許可される値を明示(`brave | wise | swift | bond | cautious | wild`、既に英語)。
- `buildCardPrompt`: 英語指示文に変更。`element` の指示を Element_Id の一覧(`fire/water/wind/earth/light/dark`)で明示する(要件 8.5)。`statLabel` のマッピング(力/速さ/知恵/絆)は英語ラベル(Power/Speed/Wisdom/Bond)に変える。
- `buildIllustrationPrompt` / `buildCardImagePrompt`: 既に英語のため変更なし(要件 8.9)。

### 8. サーバー側の識別子サニタイズ(要件 8.6, 8.7)

AI の応答は JSON 構造として `extractJson` + `JSON.parse` で解析されるが、現在は値の内容を検証していない。本設計では、`server/routes/story.js` の `/scene` ハンドラと `server/routes/card.js` の `/generate` ハンドラに、返却前の軽量なサニタイズを追加する:

- `server/validators.js`(新設、`server/` 配下): `ELEMENT_IDS = ['fire','water','wind','earth','light','dark']`、`TRAIT_IDS`、`CHOICE_TYPES` の配列と、`sanitizeChoiceType(value)` のような「許可リストに含まれなければ既定値にフォールバックする」関数を提供する。
- `/api/story/scene` のレスポンスで、各 `choices[].type` が `CHOICE_TYPES` に含まれない場合は `'brave'` のような既定値に置き換える(要件 8.6)。
- 既存の `try/catch` による `_fallback: true` のモックデータ返却(`JSON.parse` 失敗時)はそのまま使う(要件 8.7 は既存の仕組みで満たされている。変更不要)。

### 9. Mock_Data の英語化

- `src/systems/mockData.js` と `server/mockData.js` は、`structure.md` に記載の通り「同一内容」を保つ運用のため、英語化後も両ファイルを同期して書き換える。
- `MOCK_LIFEFORMS` の名前・外見文、`MOCK_SCENES` のタイトル・本文・選択肢テキスト、`MOCK_CPU_CARDS` の名前・フレーバー・スキル文を英語化する。
- `MOCK_CPU_CARDS` の `element` フィールド値を日本語(`'土'`, `'風'`, `'炎'`)から識別子(`'earth'`, `'wind'`, `'fire'`)に変える。
- CPU カード名の英訳(確定、要件 7.3): 「鉄壁のゴーレム」→ **Ironwall Golem**、「風刃のシルフ」→ **Windblade Sylph**、「炎帝フレイア」→ **Freya, the Flame Empress**。
- `MOCK_SCENES` の選択肢 `type` フィールド(`brave`/`wise` 等)は既に英語のため変更不要。

### 10. `index.html`

- `<html lang="ja">` → `<html lang="en">`。
- `<meta name="description">` の内容を英語化(例: `"Your adventure forges a card that exists nowhere else in the world."`)。
- `<title>` は現在も英語(`Re:Cardventure - Your Adventure, Your Card -`)のため変更不要。

### 11. レイアウト対策(要件 11)

英語化で文字列が長くなりやすい箇所と対応方針:

| 対象ファイル | リスク | 対応 |
|---|---|---|
| `CardViewer.css`(`.card__name`, `.card__skill-name`, `.card__skill-desc`) | カード名・スキル名・説明が日本語より長くなる | `.card__name` に `overflow-wrap: break-word` を追加、`.card__skill-desc` に既存の折り返しに加え行数制限(`-webkit-line-clamp`)を検討。カード枠サイズ(`.card--sm/md/lg` の `width`)は変更しない |
| `ChoiceButtons.css`(`.choice-btn__text`) | 選択肢英文が3行では収まらない可能性 | 既存のボタン高さを可変にする(`min-height` へ変更、固定 `height` があれば削除) |
| `TownScene.css`(`.town-scene__member-name`) | 既に `text-overflow: ellipsis; white-space: nowrap` あり | 変更不要。英語名もこの既存ルールで省略表示される |
| `EncounterScene.css` / `EvolutionScene.css` の `max-width: 420px` 系の説明文 | 英文は日本語より改行位置が不自然になりやすい | `word-break: normal`(デフォルト)を維持し、`overflow-wrap: anywhere` は使わない(単語の不自然な分断を避ける) |
| `BattleScene.css`(`.battle-scene__action-btn`, `min-width: 140px`) | "⚔️ Attack" 等は日本語より長くなる場合がある | `min-width` を `160px` 程度に増やす、または `white-space: nowrap` を確認し横幅内に収まるか調整 |
| `index.css`(`--font-base: 'Noto Sans JP'`) | 和文フォントはラテン文字のレンダリング品質が最適でない場合がある | `--font-base` のフォントスタックに `'Inter', 'Segoe UI', sans-serif` 等のラテン向けフォントを先頭に追加する(要件 11.5)。`--font-title` の `'Cinzel'` は既にラテン文字用でそのまま使える |
| `src/index.css` の `@import` (Google Fonts) | Noto Sans JP の読み込みが不要になる可能性 | 日本語コメントは残るため、完全に `@import` を削除するかはフォント表示の実機確認後に判断する(本設計では保持を既定とし、必要なら削除候補とする) |

いずれのファイルも、カードやボタンの **外枠サイズ(width/height)は変更しない**。文字が収まらない場合は折り返し・省略(ellipsis)・縮小のいずれかで吸収する(要件 11.1, 11.4)。

### 12. メンテナンス画面の文言(要件 2.2)

`MaintenanceScene.jsx` の文言を次の固定テキストに変える:

```
The game is temporarily unavailable. Please try again later.
```

営業時間・タイムゾーン(JST/UTC)の表示は行わない(要件 2.2)。`infra/schedule.yaml` の稼働スケジュール自体は変更しない(本機能のスコープ外)が、画面上は運用時間に関する情報を一切出さない。

## Data Models

### Element_Id

```
type ElementId = 'fire' | 'water' | 'wind' | 'earth' | 'light' | 'dark'
```
`lifeform.element`, `card.element` が持つ値。`determineElement(lifeform): ElementId`。

### Stage_Id / Stage index

```
STAGES: { id: StageId, mul: number }[]  // index 0..4 が hatchling..ultimate
type StageId = 'hatchling' | 'juvenile' | 'adult' | 'perfect' | 'ultimate'
```
`card.stage` は現状どおり配列インデックス(`0..4`)で保持し、表示名解決時に `STAGES[card.stage].id` → `getDisplayName('stage', id)` とする。Save_Data にはインデックス(数値)のみが入るため、英語化による Save_Data のスキーマ変更はこの点に関しては発生しない。

### Trait_Id

```
type TraitId = 'brave' | 'wise' | 'swift' | 'bond' | 'cautious' | 'wild' | 'lone'
```
`lifeform.traits: TraitId[]`(最大5件、重複なし)。

### Display_Name_Table (`displayNames.js`)

```
ELEMENT_NAMES:  Record<ElementId, string>
ELEMENT_ICONS:  Record<ElementId, string>   // 既存の絵文字マップを統合
ELEMENT_COLORS: Record<ElementId, string>   // 既存の色マップを統合
STAGE_NAMES:    string[]                     // index が Stage の配列index と対応
TRAIT_NAMES:    Record<TraitId, string>
RARITY_NAMES:   Record<Rarity, { label: string, description: string }>
SKILL_DEFAULTS: Record<SkillEffect, { name: string, description: string }>
getDisplayName(category: string, id: string): string
```

### Save_Data (v3)

```
{
  version: 3,
  savedAt: string,
  party: { lifeform: Lifeform, card: Card }[],
  activeIndex: number,
  chaptersCleared: number,
  wins: number,
  score: number,
}
```
`Lifeform.element: ElementId`, `Lifeform.traits: TraitId[]`, `Card.stage: number(0-4)` の値域が変わるのみで、トップレベルのフィールド構成は現行 v2 と同一。

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

この機能の大部分(UI文言・モックデータ・プロンプト・ドキュメントの英語化)は、個々の文字列リテラルを置き換える作業であり、「あらゆる入力に対して成り立つ性質」という形で表現できない。そのためプロパティベーステストの対象は、入力によって振る舞いが変わる以下の純関数・識別子ロジックに限定する。

### Property 1: determineElement は常に有効な Element_Id を返す

*For any* stats の組み合わせ(`power, speed, wisdom, bond` がそれぞれ 10〜100 の整数)について、`determineElement` の戻り値は `['fire','water','wind','earth','light','dark']` のいずれかである。

**Validates: Requirements 4.1, 4.5**

### Property 2: determineElement の判定順序は変更前と同値である

*For any* stats の組み合わせについて、変更前のロジック(日本語を返す版の判定規則をそのまま英語識別子にマッピングしたリファレンス実装)の結果と、変更後の `determineElement` の結果が、同じカテゴリ(fire/water/wind/earth/light/dark)を指す。

**Validates: Requirements 4.5, 4.6**

### Property 3: applyChoice は Trait_Id をゲームの Trait_Id 集合からのみ追加する

*For any* 有効な lifeform と `CHOICE_EFFECTS` に存在する choiceType について、`applyChoice` が返す `traits` 配列は、呼び出し前の `traits` に含まれていた要素と、追加された高々1つの新しい Trait_Id (`TRAIT_IDS` の要素) のみから構成され、要素数は5を超えない。

**Validates: Requirements 4.3**

### Property 4: 表示名ルックアップは常に非空の英語文字列を返す

*For any* 文字列 `id`(ゲームが定義する Element_Id / Stage_Id / Trait_Id / Rarity / Skill effect のいずれか、または未知の文字列)について、`getDisplayName(category, id)` は空文字列を返さず、結果には日本語文字(ひらがな・カタカナ・CJK統合漢字・全角句読点の Unicode 範囲)を含まない。

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 12.6**

### Property 5: Save_Data の往復は game state を保存する

*For any* 有効な game state(`party` が1〜3件、各要素が有効な `lifeform`/`card` を持つ)について、`saveGame` で保存し `loadGame` で読み込んだ結果は、`party` / `activeIndex` / `chaptersCleared` / `wins` / `score` の各フィールドが元の state と等しい(round-trip)。

**Validates: Requirements 6.7**

### Property 6: 壊れた Save_Data や旧バージョンの読み込みは必ず null になる

*For any* `localStorage` に格納された文字列(パース不能な文字列、または `version` が現在の `VERSION` と異なる正しい形式の JSON)について、`loadGame()` は例外を投げず `null` を返す。

**Validates: Requirements 6.2, 6.3**

### Property 7: シーンの選択肢タイプのサニタイズは常に許可リスト内の値を返す

*For any* 文字列(AI が返しうる任意の `type` 値、空文字列、許可リスト外の値を含む)について、`sanitizeChoiceType` は `CHOICE_TYPES`(`brave/wise/swift/bond/cautious/wild`)のいずれかを返す。

**Validates: Requirements 8.6**

#### Property Reflection

- Property 1 と Property 2 は一見似ているが、Property 1 は「値域の健全性」(新しい識別子セットに収まっているか)、Property 2 は「判定ロジックが変わっていないか」(リグレッション防止)という異なる懸念を検証しており、どちらも残す。Property 2 がリファレンス実装との比較である一方、Property 1 は単体の出力検証であるため、Property 2 が成立すれば Property 1 は論理的に導かれるが、Property 2 のリファレンス実装にバグがあった場合の保険として Property 1 も独立に残す価値がある。
- Property 4 は要件 5.1〜5.5(各カテゴリに表示名がある)と要件 5.7(未知キーのフォールバック)・12.6(日本語非混入)をまとめて1つのプロパティで検証できるため統合した(個別カテゴリごとのプロパティに分割すると冗長になる)。
- 「Save_Data に日本語が入らない」という性質は、Property 1〜4 が「ロジックが返す識別子は日本語を含まない」ことを既に保証しているため、Save_Data 側で重複して検証する必要はなく、Property 5 のラウンドトリップ検証に含めない。

## Error Handling

- `getDisplayName(category, id)`: `id` が `null`/`undefined`/テーブルに存在しない場合は、`id` をそのまま文字列化して返す(`String(id ?? '')`)。カテゴリ名自体が不正な場合も同様にフォールバックし、例外を投げない(UI のレンダリングを止めないことを優先する)。
- `loadGame()`: 既存の `try/catch` を維持する。`JSON.parse` の例外、`data.version !== VERSION` の不一致、`party` の形が不正な場合のいずれも `null` を返し、呼び出し元(`TitleScene.jsx`)は「セーブなし」として新規ゲーム導線を表示する。例外はログに出さない(既存同様)。
- `server/routes/story.js`, `server/routes/card.js`: 既存の `try/catch` による `_fallback: true` のモック返却を維持する。新設するサニタイズ処理(識別子の許可リスト検証)はパース成功後に行い、不正値を検出した場合は例外を投げず既定値に置き換えてレスポンスを返す(要件 8.6 は「フォールバックデータに差し替える」ではなく「有効な識別子に補正する」ことで満たす。AI のテキスト自体は活かしたいため)。
- `index.html` / CSS の変更は実行時エラーの対象ではない。

## Testing Strategy

### テスト基盤の導入(確定、要件 14)

本機能で `vitest` と `fast-check` を新規導入し、Correctness Properties(Property 1〜7)をそれぞれ1本のプロパティベーステストとして実装する。手動確認のみで済ませる案は採らない。

#### 依存とスクリプト

- `package.json` の `devDependencies` に `vitest` と `fast-check` を追加する(要件 14.1)。既存の `@vitejs/plugin-react` / `vite` と同じ devDependencies に並べる。
- `package.json` の `scripts` に `"test": "vitest run"` を追加する(要件 14.2)。`vitest run` はウォッチモードに入らず1回で終了するため、CI やエージェントからの実行に適する。
- 既存の `dev` / `build` / `preview` / `server` スクリプトは変更しない。

#### 設定とテスト環境(jsdom を採用)

- Vite の既存設定(`vite.config.js`)とは分離し、`vitest.config.js` を新設する(`vite.config.js` に `test` セクションを混在させると本番ビルドに無関係な設定が増えるため避ける)。
- `vitest.config.js` の既定 `environment` は `'node'` とする。`localStorage` に依存するテスト(`saveData.test.js`)だけ、ファイル先頭に `// @vitest-environment jsdom` を指定して jsdom 環境に切り替える(Vitest のファイル単位環境オーバーライド)。他の純粋関数のテスト(`lifeformLogic`, `displayNames`, `validators`)は既定の `node` 環境で実行し、DOM 初期化コストを避ける(要件 14.3)。
- **jsdom を採用し、happy-dom は採用しない。** 理由: jsdom は Vitest がドキュメントで第一に案内する標準の DOM 実装であり、`localStorage` の挙動がブラウザの実運用に近い互換性実績を持つ。happy-dom は起動が速い利点があるが、本機能で DOM 環境が必要なテストは `saveData.test.js` 1ファイルのみで実行コストの差が問題にならないため、互換性の実績を優先する。
- `vitest` が `environment: 'jsdom'` を解決するために `jsdom` パッケージ自体が別途必要な場合は、`jsdom` も devDependencies に追加する。

#### テストファイル構成

| テストファイル | 対象 | 対応する Correctness Property |
|---|---|---|
| `src/systems/lifeformLogic.test.js` | `determineElement`, `applyChoice` | Property 1, 2, 3 |
| `src/systems/displayNames.test.js` | `getDisplayName` | Property 4 |
| `src/systems/saveData.test.js`(`// @vitest-environment jsdom`) | `saveGame`, `loadGame` | Property 5, 6 |
| `server/validators.test.js` | `sanitizeChoiceType` | Property 7 |
| `src/systems/noJapanese.test.js` | `src/` と `server/` のソース走査 | 要件 12.5, 14.8(プロパティではないため単体テストとして実装、下記参照) |

各プロパティテストは `fc.assert(fc.property(...), { numRuns: 100 })` の形で最低100回の実行を指定し(要件 14 / Property Test Configuration)、テスト本文の直前にプロパティを参照するコメントを付与する。タグ形式は次のとおり:

```js
// Feature: english-localization, Property 1: For any stats combination (power, speed, wisdom, bond integers 10-100), determineElement returns one of fire/water/wind/earth/light/dark
it('determineElement always returns a valid ElementId', () => {
  fc.assert(
    fc.property(statArb, statArb, statArb, statArb, (power, speed, wisdom, bond) => {
      const result = determineElement({ power, speed, wisdom, bond })
      return ELEMENT_IDS.includes(result)
    }),
    { numRuns: 100 },
  )
})
```

Property 2(変更前との判定順序の同値性)は、変更前の判定規則(日本語分岐をそのまま英語識別子に1:1マッピングしたリファレンス実装)をテストファイル内のローカル関数として用意し、`determineElement` の結果と比較する。リファレンス実装は本番コードにはエクスポートしない(テスト専用)。

Property 5(save/load のラウンドトリップ)は、`fast-check` の `fc.record` / `fc.array` 等で `party`(1〜3件)・`activeIndex`・`chaptersCleared`・`wins`・`score` を生成し、`saveGame` → `loadGame` の結果を元の値と比較する。`localStorage` は jsdom 環境が提供するものを使い、各テスト実行前に `localStorage.clear()` でリセットする。

Property 6(壊れたデータ・旧バージョンの読み込み)は、`fc.oneof` で「ランダムな非JSON文字列」と「`version` が現在の `VERSION` と異なる正しい形式の JSON 文字列」を生成し、`localStorage.setItem` 後に `loadGame()` が例外を投げず `null` を返すことを確認する。

#### Unit Tests(プロパティを補う具体例・境界値)

- `determineElement`: 境界値(power/speed≥70、wisdom/bond≥70、合計<200、各 stat が最大値のケース)を具体例として個別に確認する。
- `applyChoice`: 各 `choiceType` を1回ずつ適用し、対応する Trait_Id が追加されることを確認する。Trait が5件に達している場合に増えないことを確認する。
- `getDisplayName`: 既知の ID(各カテゴリ1件以上)と未知の ID(例: `'unknown_id'`)を渡し、既知の場合は英語名、未知の場合は ID 自体が返ることを確認する。
- `saveData.js`: `migrateV1` 削除後、`version: 1` のデータが `null` になることを明示的に確認する(Property 6 の一般化の中に含まれるが、旧仕様からの回帰を示す具体例として残す)。
- `sanitizeChoiceType`: 許可リスト内の値・外の値・空文字列・`undefined` を渡し、常に許可リスト内の値が返ることを具体例で確認する(Property 7 の補完)。

#### 日本語残存チェックのテスト化(要件 12.5, 14.8)

`src/systems/noJapanese.test.js` に、`src/` と `server/` の `.js`/`.jsx` ファイルを再帰的に読み込み、コメント行(`//` および `/* ... */`)を除いた文字列リテラル・JSX テキストに日本語文字(Japanese_Text の定義範囲)が含まれないことを確認するテストを1本置く。これは「全ソースファイルに対する網羅的な静的チェック」であり、入力を生成して性質を検証するプロパティテストの対象ではないため、example-based の単体テストとして実装する(PBT 対象外)。

#### `npm test` の実行条件(要件 14.9)

すべてのテストは純粋関数またはモック化した `localStorage` のみに依存し、開発サーバーの起動・`API_Server` への HTTP 呼び出し・Amazon Bedrock への呼び出しを行わない。`server/validators.test.js` は `server/validators.js` のサニタイズ関数のみを直接 import してテストし、Express サーバーは起動しない。

### 日本語残存チェック(grep によるスキャン、要件 12.1, 12.5)

実装完了後、以下のコマンドで日本語文字(ひらがな・カタカナ・CJK統合漢字・全角句読点)を含む行をスキャンし、コメント行以外に一致がないことを確認する:

```
# PowerShell 例(ripgrep 使用)
rg "[\x{3040}-\x{30FF}\x{4E00}-\x{9FFF}\x{3000}-\x{303F}]" src server --glob "*.{js,jsx,html}"
```

検出された行のうち、`//` または `/* */` で始まる(あるいは行全体がコメント内にある)ものは許容する(要件は「コメントは日本語のまま」と明記)。JSX のテキストノードや文字列リテラル中に一致する行はすべて修正対象とする。CI 化はスコープ外だが、実装 PR のレビュー観点としてこのコマンドをチェックリストに含める。

### 統合・手動確認(E2E 相当)

Vitest は DOM 操作やシーン遷移を伴う E2E 相当のプレイフローまでは検証しないため、要件 12.2〜12.4(1章プレイの完走、未定義ラベルがない、出会い・手放し確認が英語)は `VITE_USE_MOCK=true` でのブラウザ手動プレイで確認する:
1. タイトル → 出会い → 4シーンの冒険(2シーン目でパーティ選択/バトル/結果を経由) → 進化 → 街、の一連を1周する。
2. 街で「新しい仲間と出会う」→ 満員状態を作って「手放す」確認ダイアログの文言を確認する。
3. 画面遷移の各地点で日本語が出ていないか目視し、`undefined` や空文字のラベルがないか確認する。

### レイアウト確認(要件 11、手動)

ブラウザの DevTools でビューポート幅 360px・768px・1280px の3段階に切り替え、カード・選択肢ボタン・パネルが横スクロールを発生させないこと、ボタン文字が欠けないことを目視確認する。

## Steering 更新(要件 13、ユーザー指示1)

- `.kiro/steering/product.md`:
  - 「生命体の能力値と選択肢」節: `CHOICE_EFFECTS` の trait を Trait_Id(`brave/wise/swift/bond/cautious/wild/lone`)で記載し、カッコ書きで英語表示名を添える。
  - 「属性」の説明(炎/水/風/土/光/闇)を Element_Id(`fire/water/wind/earth/light/dark`)の記載に変え、表示名は `displayNames.js` で定義される旨を追記する。
  - 「カード」節の成長ステージ名(幼年期→成長期→成熟期→完全体→究極体)を Stage_Id と英語表示名(採用案、下記参照)に変える。
  - 「スキル」節のスキル名(烈火の一撃 等)を `SKILL_DEFAULTS` の英語名に変える。
  - 「CPU カード」節の名称(鉄壁のゴーレム 等)を英語名(Ironwall Golem 等)に変える。
  - 「セーブ・認証・メンテナンス」節の `version: 2` の記載を新しい `VERSION`(3)に更新し、`migrateV1` の記載を削除する。
- `.kiro/steering/structure.md`:
  - 「ドメイン値」の規則(表示用は日本語、内部識別子は英語)を「表示用・内部識別子ともに英語。表示名は `src/systems/displayNames.js` のテーブルから取得する」という記載に変える。
  - `src/systems/` のファイル一覧に `displayNames.js`(表示名テーブル)を追加する。
- `.kiro/steering/tech.md`(要件 13.5):
  - フロントエンドの項目にある「テスト・リンター・フォーマッタの設定はない」の記載を削除する。
  - テストランナー `vitest`、プロパティベーステストライブラリ `fast-check`、コマンド `npm test`(`vitest run`)を明記する。テスト環境(既定 `node`、`localStorage` 依存テストは jsdom)についても追記する。

## ステージ名の英訳(確定)

現在の5段階(幼年期 → 成長期 → 成熟期 → 完全体 → 究極体)の英語名を次のとおり確定する(要件 7.4)。

| 日本語(現状) | 英語(確定) | Stage_Id |
|---|---|---|
| 幼年期 | Hatchling | `hatchling` |
| 成長期 | Juvenile | `juvenile` |
| 成熟期 | Adult | `adult` |
| 完全体 | Perfect | `perfect` |
| 究極体 | Ultimate | `ultimate` |

生物の成長段階(Hatchling=卵から出た幼体、Juvenile=未成熟、Adult=成熟)という、英語圏のクリーチャー育成ゲームで馴染みのある語彙を踏襲しつつ、"Perfect"/"Ultimate" で「完全体」「究極体」のニュアンス(強さの最終段階)を保持する。5語とも1〜2単語の短い形容詞/名詞で、カード UI の限られた表示領域(`.card__stage` バッジ)に収まる。

却下案: "Larva / Juvenile / Adult / Perfected / Ultimate"(昆虫的な "Larva" がAI生命体の設定に不自然、"Perfected" は語感が硬い)、"Newborn / Growing / Mature / Evolved / Ultimate"(直訳色は弱いが "Evolved" が「完全体」の持つ「これ以上ない、極まった」ニュアンスを弱め、"Ultimate" との差別化が薄れる)。

本設計では `STAGE_NAMES = ['Hatchling', 'Juvenile', 'Adult', 'Perfect', 'Ultimate']` として採用する(Data Models 節に記載済み)。Stage_Id 自体(`hatchling/juvenile/adult/perfect/ultimate`)もこの表示名から素直に導出する。
