# 技術スタック

## フロントエンド(リポジトリルート)
- React 18 + Vite 5 (`@vitejs/plugin-react`)。JavaScript(`.jsx` / `.js`)のみで TypeScript は使わない。
- ESM (`"type": "module"`)。
- 状態管理は `useReducer` + `createContext`(`src/systems/gameState.js` の `gameReducer`、`App.jsx` の `GameContext` / `useGame`)。外部の状態管理ライブラリは使わない。
- スタイルは通常の `.css` を side-effect import する。CSS Modules ではない(README/docs の記述は古い)。
- リンター・フォーマッタの設定はない。
- テストは Vitest(`^3.2.7`)+ fast-check(`^4.11.0`)+ jsdom(`^31.0.1`)。`npm test`(`vitest run`)で実行する。設定は `vitest.config.js`。

## バックエンド(`server/`)
- Node.js (Dockerfile は `node:22-alpine`) + Express 4。独自の `package.json` を持つ ESM。
- 依存: `@aws-sdk/client-bedrock-runtime`, `cors`, `dotenv`, `express`。
- Amazon Bedrock(テキストの既定リージョンは `ap-northeast-1`)
  - テキスト: `jp.anthropic.claude-haiku-4-5-20251001-v1:0`(`BEDROCK_TEXT_MODEL` で変更可)
  - 画像: us-west-2 の Stable Image Core(`stability.stable-image-core-v1:1`)。1:1(約 1MP)の JPEG。
    - モデルは `BEDROCK_IMAGE_MODEL`、リージョンは `BEDROCK_IMAGE_REGION`(既定 `us-west-2`)で変更できる。テキスト生成とは別のクライアントで呼ぶ(`server/bedrock.js`)。
    - このモデルは LEGACY で、2027-05-09 まで利用できる。期限前に別のモデルへ移す。
    - リクエストの組み立てとレスポンスの解析は `server/stableImage.js`(AWS SDK に依存しない純粋関数。`stableImage.test.js` でテストする)。
    - JPEG にしているのは、PNG だと 1 枚が base64 で 1〜2MB になり、localStorage(約 5MB)がすぐ溢れるため。
    - 失敗時(フィルター、モデルへのアクセス不可など)は画像なしで続行する。ルートが `imageBase64: null` を返し、カードは属性アイコンのプレースホルダー表示になる。
    - ECS のタスクロールに、us-west-2 の対象モデルへの `bedrock:InvokeModel` が必要。
    - 以前使っていた Titan Image Generator v2 は、東京・バージニア北部のどちらでも使えなかったため外した。
- API:
  - `GET  /api/health`
  - `POST /api/story/lifeform`
  - `POST /api/story/scene`
  - `POST /api/card/generate`
  - `POST /api/image/illustration`
  - `POST /api/image/card`
- 各ルートは Bedrock 失敗時に `_fallback: true` を付けて 200 でモックデータを返す(画像は `imageBase64: null`)。
- プロンプトは `server/prompts.js`(すべて英語。画像プロンプトも英語)。AI の返答は `extractJson` で JSON を抽出する。
- プロンプトでは Bedrock のガードレールが反応しやすい暴力的な語を避ける。
- AI には属性と選択肢タイプを内部識別子で返させ、`server/validators.js`(`sanitizeElement` / `sanitizeChoiceType` / `sanitizeTrait`)で許可リストに照らして補正する。
- JSON ボディ上限 10mb。CORS は localhost:5173、127.0.0.1:5173、`FRONTEND_ORIGINS`(カンマ区切り)を許可。

## インフラ
- フロントエンド: AWS Amplify(`VITE_*` 変数は Amplify の環境変数にも設定する)。
- API: ECS(IAM ロールで認証、本番では AWS キー不要)。ALB / CloudFront 経由。
- `infra/schedule.yaml`(CloudFormation): ECS を平日 9:00〜21:00 JST のみ稼働させる。21:00 に EventBridge Scheduler が `DesiredCount=0`、9:00 に Lambda(Python 3.12、土日祝を除外、祝日取得失敗時は起動を優先)が `DesiredCount=1`。ALB 等は止めず、停止中はフロントがメンテナンス画面を出す。

## コマンド

| 用途 | コマンド | 場所 |
|---|---|---|
| 依存インストール | `npm install` | ルートと `server/` の両方 |
| フロント開発サーバー | `npm run dev`(5173) | ルート |
| ビルド | `npm run build` | ルート(出力は `dist/`) |
| ビルド確認 | 
pm run preview | ルート |
| テスト実行 | `npm test`(`vitest run`) | ルート |
| API サーバー起動 | `npm run server` または `node index.js` | ルート / `server/` |
| API の Docker ビルド | `docker build` | コンテキストは `server/` |

- dev サーバーは `/api` を `http://localhost:3001` にプロキシする(`vite.config.js`)。
- 開発サーバーやウォッチ系コマンドは常駐するので、エージェントは実行せずユーザーに任せる。
- `npm test`(`vitest run`)は実行して終了するコマンドなので、エージェントも実行してよい。
- テストは既定で `node` 環境。`localStorage` が必要なテストは、ファイル先頭に `// @vitest-environment jsdom` を書いて jsdom に切り替える。
- テストは開発サーバー・API・Bedrock を使わない。`server/*.test.js` もルートの vitest で実行される(`server/` で別途実行する必要はない)。

## 環境変数

フロント(ルートの `.env`、雛形は `.env.example`):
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
