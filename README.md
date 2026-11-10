# Re:Cardventure

> **「あなたの冒険が、世界に1枚だけのカードをつくる」**

テキストアドベンチャー × トレーディングカードゲームを生成AIで融合させたWebゲームです。

---

## ゲームの流れ

1. **出会い** — AI生命体と出会う
2. **冒険** — 4つのシーンで選択肢を選ぶ
3. **成長** — 選択によってAI生命体のパラメータが変化する
4. **カード完成** — 冒険の結果から世界に1枚だけのカードが生まれる
5. **バトル** — 完成したカードでCPUと対戦する

---

## 技術スタック

| 領域 | 技術 |
|------|------|
| フロントエンド | React 18 + Vite |
| スタイリング | CSS Modules + CSS変数 |
| 状態管理 | useReducer + useContext |
| バックエンド | Node.js + Express |
| AI (テキスト) | Amazon Bedrock / Claude 3.5 Sonnet |
| AI (画像) | Amazon Bedrock / Titan Image Generator v2 |

---

## セットアップ

### フロントエンド

```bash
npm install
npm run dev
```

`http://localhost:5173` で起動します。

### バックエンド（Bedrock API連携時）

```bash
cd server
npm install
# server/.env を作成して AWS 認証情報を設定
cp .env.example .env
node index.js
```

### モックモードで動かす（APIキー不要）

フロントエンドのみで動作します。`VITE_USE_MOCK=true`（デフォルト）のままでOKです。

---

## 環境変数

### フロントエンド（`.env`）

```
VITE_USE_MOCK=true          # true でモックデータ使用
VITE_API_BASE_URL=http://localhost:3001
```

### バックエンド（`server/.env`）

```
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=ap-northeast-1
BEDROCK_TEXT_MODEL=anthropic.claude-3-5-sonnet-20241022-v2:0
BEDROCK_IMAGE_MODEL=amazon.titan-image-generator-v2:0
PORT=3001
```

---

## AWSへのデプロイ構成

本番環境では、フロントエンドとバックエンドを分けて AWS に配置します。

1. ブラウザーは AWS Amplify Hosting から React の画面を取得します。
2. 画面からの API リクエストは Application Load Balancer を経由して、ECS Fargate 上の Express API に届きます。
3. Express API が Amazon Bedrock を呼び出し、結果をブラウザーへ返します。

- **フロントエンド:** Vite でビルドした静的ファイル（`dist`）を Amplify Hosting で配信します。
- **バックエンド:** `server/` の Express API をコンテナ化し、ECS Fargate で実行します。Application Load Balancer を通じて HTTPS で API を公開します。
- **生成AI:** Express API から Amazon Bedrock を呼び出します。AWS 上では ECS タスクに IAM ロールを割り当て、Bedrock の呼び出し権限を付与します。

ブラウザーから呼び出す API の URL は、本番用の環境変数として設定します。`vite.config.js` の `/api` proxy はローカル開発用であり、本番環境では使用されません。現在の画面コードは API を相対パスで呼び出しているため、本番公開前に API の接続先設定と Express の CORS 許可オリジンを本番 URL に合わせる必要があります。

### 認証情報の取り扱い

- Bedrock 用の AWS 認証は、長期のアクセスキーをアプリに埋め込まず、ECS タスクの IAM ロールを使用します。
- Bedrock 以外のサービスが発行する API キーを利用する場合は、Express API からのみ使用し、AWS Secrets Manager などで管理します。
- API キーや AWS 認証情報を React のコード、ブラウザーへ配信される環境変数（`VITE_` で始まる変数）、Git リポジトリに含めないでください。
- 本番公開前に、API の認証、呼び出し回数・利用量の制限、Bedrock の予算管理も検討してください。

AWS アカウントを利用する前に、Bedrock の利用許可、利用可能なモデルとリージョン、IAM ロールの設定可否、予算上限を AWS 管理者に確認してください。

---

## ドキュメント

- [基本設計書](./docs/基本設計書.md)
- [詳細設計書](./docs/詳細設計書.md)

---

## 開発フェーズ

- [x] フェーズ1: 基本設計書・詳細設計書作成
- [x] フェーズ2: モックデータでMVP実装
- [ ] フェーズ3: Bedrock API連携（テキスト生成）
- [ ] フェーズ4: Bedrock API連携（画像生成）
- [ ] フェーズ5: UI/UX改善・バランス調整
