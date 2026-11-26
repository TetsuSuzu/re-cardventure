# 技術スタック

## フロントエンド(リポジトリルート)
- React 18(`react` / `react-dom` `^18.3.1`)+ Vite 5(`vite` `^5.4.10`、`@vitejs/plugin-react` `^4.3.1`)。JavaScript(`.jsx` / `.js`)のみで TypeScript は使わない。
- ESM (`"type": "module"`)。
- 状態管理は `useReducer` + `createContext`(`src/systems/gameState.js` の `gameReducer`、`App.jsx` の `GameContext` / `useGame`)。外部の状態管理ライブラリは使わない。
- スタイルは通常の `.css` を side-effect import する。CSS Modules ではない(README/docs の記述は古い)。
- リンター・フォーマッタの設定はない。
- テストは Vitest(`^3.2.7`)+ fast-check(`^4.11.0`)+ jsdom(`^31.0.1`)。`npm test`(`vitest run`)で実行する。設定は `vitest.config.js`(`.jsx` を読むため `esbuild.jsx` は `'automatic'`)。コンポーネントは `react-dom/server` で描画してテストする。

## バックエンド(`server/`)
- Node.js (Dockerfile は `node:22-alpine`) + Express 4(`^4.19.2`)。独自の `package.json` を持つ ESM。
- 依存: `@aws-sdk/client-bedrock-runtime`(`^3.600.0`), `cors`(`^2.8.5`), `dotenv`(`^16.4.5`), `express`(`^4.19.2`)。
- Amazon Bedrock(テキストの既定リージョンは `ap-northeast-1`)
  - テキスト: `jp.anthropic.claude-haiku-4-5-20251001-v1:0`(`BEDROCK_TEXT_MODEL` で変更可)。README/docs の Claude 3.5 Sonnet は古い記述。
  - テキスト用クライアントは `bedrock.js` の読み込み時に `AWS_REGION` を読む。`index.js` の `dotenv.config()` はそれより後に実行されるので、`server/.env` の `AWS_REGION` はテキスト用クライアントには反映されない(OS の環境変数なら反映される。コードの読み取りで、実機では未検証)。
  - 画像: us-west-2 の Stable Image Core(`stability.stable-image-core-v1:1`)。リクエスト本文は `{ prompt, aspect_ratio: '1:1', output_format: 'jpeg' }`、戻り値は `data:image/jpeg;base64,...` の文字列。解像度(幅・高さ)はコードでは指定していない。
    - モデルは `BEDROCK_IMAGE_MODEL`、リージョンは `BEDROCK_IMAGE_REGION`(既定 `us-west-2`)で変更できる。テキスト生成とは別のクライアントで呼ぶ(`server/bedrock.js`)。画像用クライアントは初回の呼び出し時に作るので、`server/.env` の `BEDROCK_IMAGE_REGION` は反映される。
    - このモデルは LEGACY で、2027-05-09 まで利用できる(`stableImage.js` の定数のコメント)。期限前に別のモデルへ移す。
    - リクエストの組み立てとレスポンスの解析は `server/stableImage.js`(AWS SDK に依存しない純粋関数。`stableImage.test.js` でテストする)。`finish_reasons[0]` が `null` 以外(フィルター・推論エラー)や画像なしのときは例外にする。
    - JPEG にしているのは、PNG だと 1 枚が base64 で 1〜2MB になり、localStorage(約 5MB)がすぐ溢れるため(`stableImage.js` のコメントによる見積もりで、実測ではない)。
    - 失敗時(フィルター、モデルへのアクセス不可など)は画像なしで続行する。ルートが `imageBase64: null` を返し、カードは属性アイコンのプレースホルダー表示になる。
    - ECS のタスクロールに、us-west-2 の対象モデルへの `bedrock:InvokeModel` が必要(タスクロールの定義はこのリポジトリにないため、実際の権限は未確認)。
    - 以前使っていた Titan Image Generator v2 は、東京・バージニア北部のどちらでも使えなかったため外した。
- API(`server/index.js` で `/api/story`・`/api/card`・`/api/image` に `routes/` をマウント):
  - `GET  /api/health`(`{ status: 'ok' }` を返す)
  - `POST /api/story/lifeform`
  - `POST /api/story/scene`
  - `POST /api/card/generate`
  - `POST /api/image/illustration`
  - `POST /api/image/card`
- 各ルートは Bedrock 失敗時に `_fallback: true` を付けて 200 でモックデータを返す(画像は `imageBase64: null`)。`/api/story/scene` は、AI の返答の `choices` が配列でない・3 件未満のときも不正としてフォールバックする。`/api/card/generate` のフォールバックは固定の英語文言(`Hand of Fate` など)。
- `POST /api/image/illustration` は `sceneTitle` / `narrative` / `lifeformAppearance` / `element` を受け取る(選んだ選択肢は送らない)。プロンプトは `buildIllustrationPrompt` で作り、本文は 800 文字で切る。
- プロンプトは `server/prompts.js`(すべて英語。画像プロンプトも英語)。AI の返答は `extractJson` で JSON を抽出する。
- プロンプトでは Bedrock のガードレールが反応しやすい暴力的な語を避ける。
- AI には属性と選択肢タイプを内部識別子で返させ、`server/validators.js`(`sanitizeElement` / `sanitizeChoiceType` / `sanitizeTrait`)で許可リストに照らして補正する。
- JSON ボディ上限 10mb。CORS は localhost:5173、127.0.0.1:5173、`FRONTEND_ORIGINS`(カンマ区切り)を許可。
- Dockerfile(`server/`): `node:22-alpine`、`npm ci --omit=dev`、非 root の `node` ユーザーで `node index.js` を実行、`EXPOSE 3001`。

## インフラ
- フロントエンド: AWS Amplify(`VITE_*` 変数は Amplify の環境変数にも設定する)。
- API: ECS Fargate(IAM ロールで認証、本番では AWS キー不要)。ALB / CloudFront 経由(CloudFront → ALB → ECS の順。README のデプロイ節の記載で、このリポジトリにあるインフラ定義は `infra/schedule.yaml` だけ)。
- `infra/schedule.yaml`(CloudFormation。パラメータ `ClusterName` = `re-cardventure`、`ServiceName` = `re-cardventure-api`): ECS を平日 9:00〜21:00 JST のみ稼働させる。毎日 21:00 に EventBridge Scheduler が `DesiredCount=0`、毎日 9:00 に Lambda(Python 3.12)を呼び、Lambda が土日と祝日(内閣府の祝日 CSV で判定)を除いて `DesiredCount=1` にする。祝日の取得に失敗したときは起動を優先する。ALB 等は止めず、停止中はフロントがメンテナンス画面を出す。

## コマンド

| 用途 | コマンド | 場所 |
|---|---|---|
| 依存インストール | `npm install` | ルートと `server/` の両方 |
| フロント開発サーバー | `npm run dev`(5173) | ルート |
| ビルド | `npm run build` | ルート(出力は `dist/`) |
| ビルド確認 | `npm run preview` | ルート |
| テスト実行 | `npm test`(`vitest run`) | ルート |
| API サーバー起動 | `npm run server` または `node index.js` | ルート / `server/` |
| API の Docker ビルド | `docker build` | コンテキストは `server/` |

- dev サーバーは `/api` を `http://localhost:3001` にプロキシする(`vite.config.js`。`base` は `'./'`)。
- 開発サーバーやウォッチ系コマンドは常駐するので、エージェントは実行せずユーザーに任せる。
- `npm test`(`vitest run`)は実行して終了するコマンドなので、エージェントも実行してよい。
- テストは既定で `node` 環境。`localStorage` が必要なテストは、ファイル先頭に `// @vitest-environment jsdom` を書いて jsdom に切り替える。
- テストは開発サーバー・API・Bedrock を使わない。`server/*.test.js` もルートの vitest で実行される(`server/` で別途実行する必要はない)。

## Kiro の hooks(`.kiro/hooks/`)
- 設定は `version: "v1"` の JSON を `.kiro/hooks/*.json` に置く。
- `run-tests-and-build.json`: エージェントが応答を終えるたび(`Stop`)に `npm test` と `npm run build` を実行する。英語化の途中で、テストは通ってもビルドが失敗する不具合(`BattleScene.jsx` の文字列)があったため。どちらも自分で終了するコマンドで、常駐しない。依存を入れていない作業ツリーでは `npm test` が失敗するので、その場合は `enabled: false` にするか、先に `npm install` する。
- `guard-gitignore.json`: `.gitignore` が保存されたとき(`PostFileSave`、`matcher` は `.gitignore` のパス)に `node .kiro/hooks/check-gitignore.mjs` を実行する。`.kiro` を含む行(コメントと `!` で始まる行を除く)があると、行番号つきで知らせて終了コード 1 になる。Kiroween のルールで、`.kiro` やサブフォルダを `.gitignore` に入れると失格になることがあるため。`.kiro/` は `.gitignore` に入れない。
- `check-gitignore.mjs` は、サンプルの `.gitignore` 10 通りで動作を確かめた。Kiro 上での発火は未確認(手動で保存したときに `PostFileSave` が発火するかも含む)。

## 環境変数

フロント(ルートの `.env`、雛形は `.env.example`。雛形の値は `VITE_USE_MOCK=true`、`VITE_API_BASE_URL=http://localhost:3001`、`VITE_LOGIN_PASSWORD=your_password_here`):
- `VITE_USE_MOCK`: `'false'` 以外ならモックモード(サーバー・AWS 不要)。未設定でもモック。
- `VITE_API_BASE_URL`: API の接続先(末尾スラッシュは除去される)。未設定なら相対パス(dev は Vite proxy)。
- `VITE_LOGIN_PASSWORD`: 未設定ならログインなし。クライアントに埋め込まれるため機密にならない。

サーバー(`server/.env`、雛形は `server/.env.example`):
- `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION`
- `BEDROCK_TEXT_MODEL` / `BEDROCK_IMAGE_MODEL` / `BEDROCK_IMAGE_REGION`(画像生成のリージョン。既定 `us-west-2`。`AWS_REGION` はテキスト生成用)
- `PORT`(既定 3001)
- `FRONTEND_ORIGINS`(`.env.example` には未記載)

## 開発時の注意
- ローカルで AWS なしに動かすなら、ルートの `.env` で `VITE_USE_MOCK=true`。
- 実 API で動かすなら `VITE_USE_MOCK=false` にして `server/.env` に AWS 認証情報を設定し、API サーバーを起動する。
- `.env` は秘密情報を含むのでコミットしない。
