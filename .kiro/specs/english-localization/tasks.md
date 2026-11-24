# Implementation Plan: English Localization

## Overview

実装言語は既存コードと同じ JavaScript(`.js` / `.jsx`)。順序は次のとおり。

1. テスト基盤(vitest / fast-check)を導入する。
2. 識別子化(`displayNames.js`、`determineElement`、`STAGES`、`CHOICE_EFFECTS`、`saveData` の `VERSION`)を行う。
3. シーン・コンポーネントの文言を置換する。
4. サーバー側(prompts、サニタイズ、モック、ルート)を英語化する。
5. 日本語残存検出テスト、steering 更新、モックモードでの通し確認を行う。

ゲームのルール・計算式は変更しない。コード中のコメントは日本語のまま残す。

Property 1〜7 のテストは要件 14.4 で必須とされているため、`*`(任意)は付けない。

## Tasks

- [ ] 1. テスト基盤を導入する
  - [ ] 1.1 vitest と fast-check を導入する
    - ルート `package.json` の `devDependencies` に `vitest`、`fast-check`、`jsdom` を追加する(`npm install` で `package-lock.json` も更新する)。
    - `scripts` に `"test": "vitest run"` を追加する。既存の `dev` / `build` / `preview` / `server` は変更しない。
    - ルートに `vitest.config.js` を新設する。既定 `environment` は `'node'`。`localStorage` が必要なテストはファイル先頭の `// @vitest-environment jsdom` で切り替える。`vite.config.js` には `test` セクションを足さない。
    - _Requirements: 14.1, 14.2, 14.3, 14.9_

- [ ] 2. 表示名テーブルを作成する
  - [ ] 2.1 `src/systems/displayNames.js` を新設する
    - `ELEMENT_NAMES`、`ELEMENT_ICONS`、`ELEMENT_COLORS`、`STAGE_NAMES`(Hatchling / Juvenile / Adult / Perfect / Ultimate)、`TRAIT_NAMES`(`lone` を含む 7 種)、`RARITY_NAMES`、`SKILL_DEFAULTS` を識別子キーで定義する。
    - `getDisplayName(category, id)` を実装する。未知の id、`null`、`undefined`、不正なカテゴリでは例外を投げず、id を文字列化して返す。
    - 第二言語を並列テーブルとして足せる構造にする。
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 5.8, 7.4_

  - [ ] 2.2 `src/systems/displayNames.test.js` に Property 4 のテストを書く
    - **Property 4: 表示名ルックアップは常に非空の英語文字列を返す**
    - fast-check で定義済み識別子と任意の文字列を生成し、結果が非空で日本語文字(U+3040–U+30FF、U+4E00–U+9FFF、U+3000–U+303F)を含まないことを確認する。未知の識別子では識別子自体が返ることも確認する。`numRuns` は 100 以上。
    - 具体例として各カテゴリの既知 ID と未知 ID のユニットテストも書く。
    - **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.7, 12.6, 14.6**

- [ ] 3. 生命体ロジックを識別子化する
  - [ ] 3.1 `src/systems/lifeformLogic.js` を識別子化する
    - `CHOICE_EFFECTS` の `trait` を Trait_Id(`brave` / `wise` / `swift` / `bond` / `cautious` / `wild`)にする。
    - `determineElement` の戻り値を Element_Id(`fire` / `water` / `wind` / `earth` / `light` / `dark`)にする。判定順序と閾値は変更しない。
    - `buildAdventureSummary` が組み立てる文を英語にする。
    - 定数 `ELEMENT_IDS`、`TRAIT_IDS` をエクスポートする(テストで使用)。
    - _Requirements: 4.1, 4.3, 4.5, 4.6, 4.7_

  - [ ] 3.2 `src/systems/lifeformLogic.test.js` に Property 1 と Property 2 のテストを書く
    - **Property 1: determineElement は常に有効な Element_Id を返す**(stats 各 10〜100)。
    - **Property 2: determineElement の判定順序は変更前と同値である**。変更前の判定規則を英語識別子に 1:1 で対応させたリファレンス実装をテストファイル内に置いて比較する。
    - 境界値(power・speed ≥70、wisdom・bond ≥70、合計 <200、各 stat が最大)のユニットテストも書く。
    - **Validates: Requirements 4.1, 4.5, 4.6, 14.5**

  - [ ] 3.3 `src/systems/lifeformLogic.test.js` に Property 3 のテストを書く
    - **Property 3: applyChoice は Trait_Id をゲームの Trait_Id 集合からのみ追加する**
    - 追加される trait は高々 1 つで、`TRAIT_IDS` の要素であり、総数は 5 を超えず重複しないことを確認する。
    - 各 choiceType を 1 回ずつ適用するユニットテストと、5 件到達時に増えないことの確認も書く。
    - **Validates: Requirements 4.3**

- [ ] 4. カード生成を識別子化する
  - [ ] 4.1 `src/systems/cardGenerator.js` を識別子化する
    - `STAGES` を `{ id, mul }`(`hatchling` / `juvenile` / `adult` / `perfect` / `ultimate`)にする。倍率は変更しない。
    - `refreshCard` が表示名を持たないようにする。または `getDisplayName('stage', id)` で解決する。方針は design.md に従い、呼び出し側で解決する形を優先する。
    - `SKILL_MAP` を effect の対応表だけにし、名前と説明は `SKILL_DEFAULTS` を参照する。AI 生成のスキル文は、effect が同じ間だけ使う既存ルールを維持する。
    - `traitPrefix` の既定値を `'lone'` にする。`createPartnerCard` の `flavorText` 初期値を英語にする。
    - ステータス式、ステージ倍率、レアリティ倍率は変更しない。
    - _Requirements: 4.2, 4.3, 4.6, 4.7, 5.5, 5.6, 8.8_

- [ ] 5. 識別子化に伴う参照箇所を修正する
  - [ ] 5.1 日本語の値で比較・参照している箇所を洗い出して修正する
    - `rg` で `src/systems/gameState.js`、`cardService.js`、`apiClient.js` などの日本語文字列の比較・分岐・ログを検索し、識別子による比較に直す(`stageName` 参照、`'幼年期'` 等の既定値、属性比較など)。
    - `gameState.js` の reducer・定数(`TOTAL_SCENES`、`BATTLE_AT_SCENE`、`pickCpuCard`)の挙動は変更しない。
    - ユーザー向け文言(フォールバックメッセージ等)があれば英語にする。
    - _Requirements: 4.7, 9.3, 1.3_

- [ ] 6. セーブデータを更新する
  - [ ] 6.1 `src/systems/saveData.js` の `VERSION` を 3 に上げ、旧データを破棄する
    - `migrateV1` を削除する。`loadGame` は `data.version !== VERSION` またはパース失敗で例外なく `null` を返す。
    - 保存容量超過時に画像 URL を落として再試行する既存の処理は維持する。
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [ ] 6.2 `src/systems/saveData.test.js`(先頭に `// @vitest-environment jsdom`)に Property 5 と Property 6 のテストを書く
    - **Property 5: Save_Data の往復は game state を保存する**。party(1〜3 件)、`activeIndex`、`chaptersCleared`、`wins`、`score` を生成し、`saveGame` → `loadGame` で等しいことを確認する。各実行前に `localStorage.clear()` する。
    - **Property 6: 壊れた Save_Data や旧バージョンの読み込みは必ず null になる**。非 JSON 文字列と version が異なる JSON を生成する。`version: 1` と `version: 2` の具体例も書く。
    - **Validates: Requirements 6.2, 6.3, 6.7, 14.3, 14.7**

- [ ] 7. バトルログとモックデータを英語化する
  - [ ] 7.1 `src/systems/battleEngine.js` のログを英語にする
    - 先攻、通常攻撃、スキル使用、撃破、スキル残数なしの各ログを design.md のテンプレートで英語にする。
    - ダメージ計算、`tickBuffs`、勝敗判定など数値ロジックは変更しない。バフの既知の不具合も直さない。
    - _Requirements: 3.1, 3.2, 3.3, 4.6_

  - [ ] 7.2 `src/systems/mockData.js` を英語化し識別子化する
    - 生命体の名前・外見、シーンのタイトル・本文・選択肢 3 つ、CPU カード、スキル文を英語にする。
    - CPU カード名は「Ironwall Golem」「Windblade Sylph」「Freya, the Flame Empress」とする。`element` は `earth` / `wind` / `fire` にする。
    - シーン選択肢の `type` は変更しない。
    - _Requirements: 7.1, 7.3, 7.5, 7.6_

- [ ] 8. Checkpoint - 識別子化の確認
  - `npm test` を実行して全テストが通ることを確認する。通らない場合や疑問がある場合はユーザーに確認する。

- [ ] 9. コンポーネントの文言と識別子対応
  - [ ] 9.1 `CardViewer.jsx` と `LifeformPanel.jsx` を英語化する
    - 重複している `ELEMENT_ICONS` / `ELEMENT_COLORS` を `displayNames.js` からの import に置き換える。
    - 属性、ステージ、trait、レアリティ、スキルの表示は `getDisplayName` / `SKILL_DEFAULTS` から取得する。
    - `data-element` の値が識別子になるため、`LifeformPanel.css` と `CardViewer.css` の `[data-element='炎']` 等のセレクタを識別子に直す。
    - すべてのラベル、ボタン、ツールチップを英語にする。
    - _Requirements: 1.2, 1.7, 4.7, 5.6_

  - [ ] 9.2 `StoryText.jsx` と `ChoiceButtons.jsx` を英語化する
    - ラベル、ローディング、ツールチップの文言を英語にする。
    - _Requirements: 1.2, 1.3_

- [ ] 10. シーンの文言と識別子対応
  - [ ] 10.1 `TitleScene.jsx`、`EncounterScene.jsx`、`AdventureScene.jsx` を英語化する
    - ゲームタイトル、ボタン、ローディング、エラー表示を英語にする。
    - 「続きから」ラベルのステージ名は `getDisplayName` で解決する。
    - _Requirements: 1.1, 1.3, 1.4, 1.6, 1.7, 12.4_

  - [ ] 10.2 `PartySelectScene.jsx`、`BattleScene.jsx`、`ResultScene.jsx` を英語化する
    - 行動ボタン、スキル残数、ターン表示、HP ラベル、結果、スコア加算、続行ボタンを英語にする。
    - _Requirements: 1.1, 1.5, 3.4, 3.5_

  - [ ] 10.3 `EvolutionScene.jsx` と `TownScene.jsx` を英語化する
    - `DESTINATIONS` の `name` を英語にする(Misty Forest / Scorching Desert / Frozen Pass)。`id` は変更しない。
    - 仲間との出会い、手持ちの管理、手放す確認ダイアログ、スコア表示を英語にする。
    - 進化前後のステージ名は `getDisplayName` で解決する。
    - _Requirements: 1.1, 1.4, 1.5, 12.3_

  - [ ] 10.4 `MaintenanceScene.jsx`、`LoginScene.jsx`、`App.jsx` を英語化する
    - MaintenanceScene は「The game is temporarily unavailable. Please try again later.」だけを表示する。営業時間とタイムゾーンは表示しない。
    - LoginScene のラベル、プレースホルダー、ボタン、パスワード不一致のエラーを英語にする。
    - `App.jsx` 内の日本語文言があれば英語にする。
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 1.3_

- [ ] 11. レイアウトとページメタデータ
  - [ ] 11.1 英語の長文に耐えるように CSS を調整する
    - `CardViewer.css`: `.card__name` に `overflow-wrap`、`.card__skill-desc` に行数制限を入れる。枠サイズは変更しない。
    - `ChoiceButtons.css`: 固定 `height` があれば `min-height` にする。
    - `BattleScene.css`: アクションボタンの `min-width` を広げる。
    - `index.css`: `--font-base` の先頭にラテン向けフォントを追加し、`--font-title` を確認する。
    - 360px 幅で横スクロールが出ないことを CSS 上で確認する。
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5_

  - [ ] 11.2 `index.html` を英語にする
    - `<html lang="en">` にする。`<title>` は英語のタイトルを維持する。`meta description` があれば英語にする。
    - _Requirements: 10.1, 10.2, 10.3_

- [ ] 12. サーバー側を英語化する
  - [ ] 12.1 `server/validators.js` を新設する
    - `ELEMENT_IDS`、`TRAIT_IDS`、`CHOICE_TYPES` と、許可リスト外で既定値に補正する `sanitizeChoiceType`、`sanitizeElement`、`sanitizeTrait` を実装する。
    - 相対 import は `.js` 拡張子付きにする。
    - _Requirements: 8.5, 8.6_

  - [ ] 12.2 `server/validators.test.js` に Property 7 のテストを書く
    - **Property 7: シーンの選択肢タイプのサニタイズは常に許可リスト内の値を返す**
    - 任意の文字列、空文字、`undefined` に対し `CHOICE_TYPES` のいずれかが返ることを確認する。Express は起動しない。
    - **Validates: Requirements 8.6, 14.9**

  - [ ] 12.3 `server/prompts.js` を英語化する
    - 生命体、シーン、カードのプロンプトを英語の指示にし、AI の出力を英語にする。JSON の出力構造は変更しない。
    - カードのプロンプトで `element` の候補を `fire/water/wind/earth/light/dark` と明示する。trait を返させる場合も許可リストを明示する。
    - `statLabel` を Power / Speed / Wisdom / Bond にする。画像プロンプトは変更しない。
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.9_

  - [ ] 12.4 `server/mockData.js` を英語化し識別子化する
    - `src/systems/mockData.js` と内容を同期する。`element` などの値は識別子にする。
    - _Requirements: 7.2, 7.5, 9.2_

  - [ ] 12.5 `server/routes/` と `server/index.js` にサニタイズと英語のエラーメッセージを入れる
    - `routes/story.js` の `/scene` で各 `choices[].type` を `sanitizeChoiceType` で補正する。
    - `routes/card.js` の `/generate` で `element` を `sanitizeElement` で補正する。
    - Bedrock 失敗時や JSON 解析失敗時の `_fallback: true`(HTTP 200)を維持する。
    - 不正リクエストのエラーメッセージを英語にする。
    - `index.js`、`routes/image.js` に日本語の文字列があれば英語にする。
    - _Requirements: 8.6, 8.7, 9.1, 9.2_

- [ ] 13. 日本語残存検出テスト
  - [ ] 13.1 `src/systems/noJapanese.test.js` を新設する
    - `src/` と `server/` の `.js` / `.jsx` を再帰的に読み込む。`node_modules` と `dist` は除外する。
    - `//` と `/* */` のコメント(JSX の `{/* */}` を含む)を除いた文字列リテラルと JSX テキストに、Japanese_Text の範囲が無いことを確認する。
    - 違反時はファイル名と該当行を報告する。`index.html` の可視テキストも対象に含める。
    - _Requirements: 12.5, 14.8, 12.1_

- [ ] 14. steering ドキュメントを更新する
  - [ ] 14.1 `.kiro/steering/product.md` を更新する
    - 属性、ステージ、trait、スキル名、CPU カード名を、識別子と英語表示名で記載する。
    - セーブの `version` を 3 にし、`migrateV1` の記載を削除する。
    - メンテナンス画面を「temporarily unavailable」の汎用メッセージとして記載し、営業時間の表示への言及を外す(インフラ側のスケジュールの記載は残す)。
    - _Requirements: 13.1, 13.3, 13.4_

  - [ ] 14.2 `.kiro/steering/structure.md` を更新する
    - ドメイン値の規則を「表示用・内部識別子ともに英語。表示名は `src/systems/displayNames.js` から取得する」に変える。
    - `src/systems/` の一覧に `displayNames.js` を、`server/` の一覧に `validators.js` を追加する。
    - _Requirements: 13.2_

  - [ ] 14.3 `.kiro/steering/tech.md` を更新する
    - 「テスト・リンター・フォーマッタの設定はない」を削除し、Vitest、fast-check、jsdom、`npm test`(`vitest run`)を記載する。
    - コマンド表に `npm test` を追加し、既定の `node` 環境と `localStorage` 用の jsdom の使い分けを書く。
    - _Requirements: 13.5, 14.3_

- [ ] 15. Checkpoint - 全テストと日本語残存の確認
  - `npm test` を実行して Property 1〜7 と `noJapanese` テストを含む全テストが通ることを確認する。通らない場合や疑問がある場合はユーザーに確認する。

- [ ] 16. モックモードでの通し確認(ユーザーが手動で実施)
  - 開発サーバーは常駐するため、エージェントは起動しない。ユーザーが `VITE_USE_MOCK=true` で `npm run dev` を実行して確認する。
  - 確認項目:
    - 最初から章クリアまでの流れで日本語が表示されない。流れはタイトル → 出会い → 冒険 4 シーン(2 シーン目後にバトル) → 結果 → 進化 → 街。
    - `undefined` や空の表示名が出ない。
    - 街での仲間との出会い、満員時の手放す確認、手持ちが 2 体以上のときのパーティ選択が英語である。
    - 保存データなしでタイトルが英語である。
    - 旧バージョンのセーブ(`version: 2`)が残っていても、新規ゲームとして始まる。
    - ビューポート幅 360px・768px・1280px で横スクロールやボタン文字の欠けがない。
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 11.1, 11.3_

## Notes

- Property 1〜7 のテストは要件 14.4 により必須。各 Property に 1 本のテストを対応させ、fast-check の `numRuns` は 100 以上にする。
- `localStorage` が必要な `saveData.test.js` だけ jsdom を使う。他は既定の `node` 環境で実行する。
- 要件 12.2〜12.4 と 11.x の画面確認は自動テストでは検証できないため、最後の手動確認タスクで行う。
- 各タスクは要件の番号で追跡できる。
- 実装時、コード中のコメントは日本語のまま残す。

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "6.1", "7.1", "12.1", "12.3", "12.4"] },
    { "id": 2, "tasks": ["2.2", "3.2", "4.1", "6.2", "12.2", "12.5"] },
    { "id": 3, "tasks": ["3.3", "5.1", "7.2"] },
    { "id": 4, "tasks": ["8"] },
    { "id": 5, "tasks": ["9.1", "9.2", "10.1", "10.2", "10.3", "10.4", "11.2"] },
    { "id": 6, "tasks": ["11.1"] },
    { "id": 7, "tasks": ["13.1", "14.1", "14.2", "14.3"] },
    { "id": 8, "tasks": ["15"] },
    { "id": 9, "tasks": ["16"] }
  ]
}
```
