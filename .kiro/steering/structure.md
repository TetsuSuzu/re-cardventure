# フォルダ構成と命名規則

## フォルダ構成

```
/
├─ index.html, vite.config.js, vitest.config.js, package.json, .env.example, LICENSE(MIT)
├─ dist/                 ビルド成果物(編集しない)
├─ docs/                 基本設計書.md, 詳細設計書.md (古い記述あり。コードが正)
├─ infra/schedule.yaml   ECS の稼働スケジュール(CloudFormation)
├─ .kiro/
│   ├─ steering/         product.md, tech.md, structure.md(この文書)
│   ├─ hooks/            Kiro の hook(run-tests-and-build.json, guard-gitignore.json, check-gitignore.mjs)
│   └─ specs/            english-localization / image-generation-stable-core / adventure-illustration-and-partner-panel / party-select-opponent-preview
│                        各フォルダに requirements.md, design.md, tasks.md, .config.kiro。tasks.meta.json(Kiro のタスク実行記録)は english-localization だけ
├─ server/               API サーバー(独立した package.json)
│   ├─ index.js          Express 起動・CORS・ルート登録・/api/health
│   ├─ bedrock.js        Bedrock 呼び出し(invokeText / invokeImage / extractJson)
│   ├─ stableImage.js    Stable Image Core のリクエスト組み立て・レスポンス解析(AWS SDK に依存しない純粋関数)
│   ├─ stableImage.test.js  stableImage.js のテスト
│   ├─ prompts.js        プロンプト定義
│   ├─ prompts.test.js   prompts.js のテスト(挿絵プロンプト)
│   ├─ mockData.js       サーバー側フォールバック用データ(英語)
│   ├─ validators.js     AI 出力の許可リストとサニタイズ(sanitizeElement / sanitizeChoiceType / sanitizeTrait)
│   ├─ validators.test.js  validators.js のテスト
│   ├─ routes/           story.js, card.js, image.js
│   └─ Dockerfile, .dockerignore, .env.example
└─ src/
    ├─ main.jsx, App.jsx, index.css
    ├─ scenes/           画面単位。XxxScene.jsx と XxxScene.css が対
    ├─ components/       CardViewer, LifeformPanel, StoryText, ChoiceButtons(各 .jsx + .css)。LifeformPanel.test.js を隣に置く
    └─ systems/          UI に依存しないロジック
        ├─ gameState.js      reducer・initialState・章/街/手持ちのルール
        ├─ battleEngine.js   バトル計算
        ├─ cardGenerator.js  カード生成・能力値・進化
        ├─ lifeformLogic.js  選択肢による成長・属性判定
        ├─ cardService.js    カード付随アセット(名前・画像)の取得
        ├─ illustrationService.js  冒険シーンの挿絵の依頼(1 シーン 1 回、シーンが変わった後に届いた応答は捨てる)
        ├─ apiClient.js      API 呼び出し (`apiUrl`)
        ├─ displayNames.js   表示名テーブル・属性アイコン/色・getDisplayName(category, id)
        ├─ saveData.js       localStorage セーブ(saveGame/loadGame/clearSave)
        ├─ mockData.js       モック用データ(生命体・シーン・CPU カード。英語)
        └─ *.test.js         実装の隣に置くテスト(lifeformLogic / displayNames / gameState / saveData / noJapanese / illustrationService)
```

## テスト
- Vitest(`vitest.config.js`)。`npm test`(`vitest run`)で `src/**/*.test.js` と `server/**/*.test.js` を実行する。既定は node 環境で、localStorage が必要なテストは先頭に `// @vitest-environment jsdom` を書く(現在は `saveData.test.js` だけ)。
- プロパティベーステストには `fast-check` を使う。
- `.jsx` のコンポーネントは、`vitest.config.js` の `esbuild.jsx: 'automatic'` で変換し、`react-dom/server` の `renderToStaticMarkup` で HTML にして検証する(`LifeformPanel.test.js`)。
- `src/systems/noJapanese.test.js` は、`.js` / `.jsx` のコメントを除いたコード部分に日本語が混入していないか(UI 文言・エラーメッセージ・モックデータなど)を検査する。

## 責務の分け方
- ゲームのルール・数値・計算は `src/systems/` に置き、純関数と定数を中心にする。画面からは `dispatch` で reducer を呼ぶ。
- 画面の状態遷移は `gameState.js` の reducer が持つ。シーンは `useGame()`(`App.jsx` から export)で `state` と `dispatch` を取得する。
- シーンの登録は `App.jsx` の `SCENES` に追加する。
- セーブの保存先を変える場合は `saveData.js` の 3 関数だけを差し替える。
- AI 呼び出しはサーバーの `routes/` に集約し、失敗時は `_fallback: true` でモックを返す。

## 命名規則
- ファイル名
  - コンポーネント・シーン: PascalCase の `.jsx`。シーンは末尾に `Scene`(例 `TownScene.jsx`)。
  - `systems/` とサーバー: camelCase の `.js`。
  - CSS は対応する `.jsx` と同名。CSS Modules は使わず `import './XxxScene.css'` する。
- コンポーネント: 関数コンポーネントのみ。シーンは `export default function XxxScene()`。
- 関数・変数: camelCase、動詞始まり(`applyChoice`, `refreshCard`, `pickCpuCard`)。ハンドラは `handleXxx`。
- 定数: UPPER_SNAKE_CASE(`TOTAL_SCENES`, `MAX_PARTY`, `STAGES`, `RARITIES`, `MOCK_*`)。例外として `initialState`。
- reducer のアクション名・シーン名: UPPER_SNAKE_CASE(`ADD_MEMBER`, `'PARTY_SELECT'`)。
- CSS クラス: BEM 風のケバブケース。ブロック名はシーン名を kebab 化(`PartySelectScene` → `party-select-scene`)。`block__element`、`block--modifier`。共通は `.app`, `.btn`, `.btn--primary`, `.spinner` など。
- CSS 変数: `index.css` の `:root` に定義(`--color-*`, `--element-*`, `--font-base`, `--font-title`)。色の直書きより変数を使う。
- ドメイン値
  - 表示用・内部識別子ともに英語。表示名は `src/systems/displayNames.js`(`getDisplayName(category, id)`)から取得する。
  - 識別子(`fire/water/wind/earth/light/dark`)と表示名(`Fire/Water/Wind/Earth/Light/Dark`)を分けて持つ。ロジック層は識別子だけを扱い、後から別言語のテーブルを足せる。
  - 内部識別子の例: 属性(`fire` など)、trait(`brave` など)、`status`('ongoing'/'playerWin'/'cpuWin')、スキル effect(`power_strike` など)、選択肢 type(`brave` など)、stats キー、レアリティ(`R/SR/SSR`)。

## コードスタイル
- セミコロンなし、シングルクォート、インデント 2 スペース。
- 代入や定義の `=` を縦に揃える書き方が既存コードにある(強制ではないが周辺に合わせる)。
- コメントは日本語。UI 文言・エラーメッセージ・AI 出力・モックデータは英語。関数や定数の説明は `/** ... */` の 1 行コメントが基本。
- コード部分(コメント以外)に日本語を入れると `noJapanese.test.js` が失敗する。
- import: フロントは拡張子なしの箇所が多く、`systems/` 内は `.js` 付きが混在している。編集するファイルの既存スタイルに合わせる。サーバーは ESM のため相対 import に `.js` 拡張子が必須。
- `App.jsx` と `scenes/` は相互に import する(循環参照だが動作に問題なし)。

## 変更時のチェックポイント
- カードや能力値の式を変えるときは `cardGenerator.js`、バトルは `battleEngine.js`、章の長さ・難易度は `gameState.js`(`TOTAL_SCENES`, `BATTLE_AT_SCENE`, `pickCpuCard`)を見る。
- 道中バトルの開始(`CHOOSE_OPTION` → `PARTY_SELECT` / `startBattle`)を変えるときは、パーティ選択で見せる相手 `pendingCpuCard` と、実際に戦う相手が同じになることを保つ(`gameState.test.js` が検証する)。
- セーブ対象のフィールドを変えるときは `saveData.js` の `VERSION`(現在 3)を上げる。移行処理(マイグレーション)は持たず、`VERSION` が一致しない旧データは破棄される。引き継ぎたい場合は `loadGame` に移行処理を足す。
- 表示名(属性・trait・ステージ・レアリティ・スキル既定名など)を足す・変えるときは `displayNames.js` を編集する。
- 新しい属性・trait を足すときは、識別子の許可リストを `lifeformLogic.js`(`ELEMENT_IDS` / `TRAIT_IDS`)と `server/validators.js` の両方で更新し、`displayNames.js` に表示名も足す。
- スマートフォン幅(360px)でも横スクロールを出さない。`.card--sm/md/lg` の `width` は変えず、画面側の CSS で並べ方を変えて収める。現在の対応は次のとおり。
  - `EvolutionScene.css`: 600px 以下で進化前後のカードを縦並びにする(`.evolution-scene__cards` を `flex-direction: column`、矢印を 90 度回転)。
  - `TownScene.css`: 640px 以下で手持ちの一覧(`.town-scene__party-list`)を 1 列にする。`.card--sm`(170px)は 3 列に収まらない。
  - 並べ方を変えたら、360px・768px・1280px で横スクロールがないか確認する。
- 変更後は `npm test` を実行する。
- 新しい API を足すときは `server/routes/` に追加し、フォールバックと `apiClient.js` 側の呼び出しも揃える。
