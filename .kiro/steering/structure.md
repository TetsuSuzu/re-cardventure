# フォルダ構成と命名規則

## フォルダ構成

```
/
├─ index.html, vite.config.js, package.json, .env.example
├─ dist/                 ビルド成果物(編集しない)
├─ docs/                 基本設計書.md, 詳細設計書.md (古い記述あり。コードが正)
├─ infra/schedule.yaml   ECS の稼働スケジュール(CloudFormation)
├─ server/               API サーバー(独立した package.json)
│   ├─ index.js          Express 起動・CORS・ルート登録・/api/health
│   ├─ bedrock.js        Bedrock 呼び出し(invokeText / invokeImage / extractJson)
│   ├─ prompts.js        プロンプト定義
│   ├─ mockData.js       サーバー側フォールバック用データ
│   ├─ routes/           story.js, card.js, image.js
│   └─ Dockerfile, .dockerignore, .env.example
└─ src/
    ├─ main.jsx, App.jsx, index.css
    ├─ scenes/           画面単位。XxxScene.jsx と XxxScene.css が対
    ├─ components/       CardViewer, LifeformPanel, StoryText, ChoiceButtons(各 .jsx + .css)
    └─ systems/          UI に依存しないロジック
        ├─ gameState.js      reducer・initialState・章/街/手持ちのルール
        ├─ battleEngine.js   バトル計算
        ├─ cardGenerator.js  カード生成・能力値・進化
        ├─ lifeformLogic.js  選択肢による成長・属性判定
        ├─ cardService.js    カード付随アセット(名前・画像)の取得
        ├─ apiClient.js      API 呼び出し (`apiUrl`)
        ├─ saveData.js       localStorage セーブ(saveGame/loadGame/clearSave)
        └─ mockData.js       モック用データ(生命体・シーン・CPU カード)
```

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
  - 表示用(属性・trait・ステージ名・レアリティ以外)は日本語: 炎/水/風/土/光/闇。
  - 内部識別子は英語: `status`('ongoing'/'playerWin'/'cpuWin')、スキル effect(`power_strike` など)、選択肢 type(`brave` など)、stats キー、レアリティ(`R/SR/SSR`)。

## コードスタイル
- セミコロンなし、シングルクォート、インデント 2 スペース。
- 代入や定義の `=` を縦に揃える書き方が既存コードにある(強制ではないが周辺に合わせる)。
- コメント・UI 文言・エラーメッセージは日本語。関数や定数の説明は `/** ... */` の 1 行コメントが基本。
- import: フロントは拡張子なしの箇所が多く、`systems/` 内は `.js` 付きが混在している。編集するファイルの既存スタイルに合わせる。サーバーは ESM のため相対 import に `.js` 拡張子が必須。
- `App.jsx` と `scenes/` は相互に import する(循環参照だが動作に問題なし)。

## 変更時のチェックポイント
- カードや能力値の式を変えるときは `cardGenerator.js`、バトルは `battleEngine.js`、章の長さ・難易度は `gameState.js`(`TOTAL_SCENES`, `BATTLE_AT_SCENE`, `pickCpuCard`)を見る。
- セーブ対象のフィールドを変えるときは `saveData.js` の `VERSION` とマイグレーションを更新する。
- 新しい API を足すときは `server/routes/` に追加し、フォールバックと `apiClient.js` 側の呼び出しも揃える。
