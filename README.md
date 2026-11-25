# Re:Cardventure

> **「あなたの冒険が、世界に1枚だけのカードをつくる」**

テキストアドベンチャー × トレーディングカードゲームを生成AIで融合させたWebゲームです。

---

## ゲームの流れ

最初からパートナー(AI生命体)がいて、一緒に冒険しながら育てていきます。冒険は「街」を拠点に、章ごとに繰り返します。

1. **出会い** — 最初の相棒(R)と出会い、そのまま冒険に出発する
2. **冒険** — 1章 = 4つのシーン。選択肢でパートナーの能力値が育つ
3. **道中のバトル** — 2シーン目の後に、CPUと対戦する(負けても冒険は続く)
4. **街に到着** — バトルに出した相棒が進化する(幼年期 → 成長期 → 成熟期 → 完全体 → 究極体)。章のスコアが出る
5. **街** — 次の冒険先を選んで、次の章へ。進行は自動でブラウザに保存される

タイトル画面の「続きから」で、街から再開できます。

- 手持ちは最大3体。街では新しい仲間と出会える(章ごとに1回)。手持ちが上限のときは手放す相棒を選ぶ
- 道中のバトルは、手持ちが2体以上なら出す相棒を選んでから始まる
- レアリティ(R / SR / SSR)は出会いで決まり、変わらない。進化で上がるのは成長ステージ
- 章が進むほど、CPUが強くなる
- セーブデータはブラウザの `localStorage` に保存される(別の端末・ブラウザには引き継がれない)

---

## 技術スタック

| 領域 | 技術 |
|------|------|
| フロントエンド | React 18 + Vite |
| スタイリング | CSS Modules + CSS変数 |
| 状態管理 | useReducer + useContext |
| バックエンド | Node.js + Express |
| AI (テキスト) | Amazon Bedrock / Claude 3.5 Sonnet |
| AI (画像) | Amazon Bedrock / Stable Image Core (us-west-2) |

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
BEDROCK_IMAGE_MODEL=stability.stable-image-core-v1:1
BEDROCK_IMAGE_REGION=us-west-2
PORT=3001
```

---

## AWSへのデプロイ構成

本番環境では、フロントエンドとバックエンドを分けて AWS に配置します。

1. ブラウザーは AWS Amplify Hosting から React の画面を取得します。
2. 画面からの API リクエストは CloudFront（HTTPS）を経由し、Application Load Balancer を経由して、ECS Fargate 上の Express API に届きます。
3. Express API が Amazon Bedrock を呼び出し、結果をブラウザーへ返します。

### アーキテクチャ概要

```mermaid
flowchart LR
    user["ブラウザー"]
    gh["GitHub<br/>TetsuSuzu/re-cardventure"]

    subgraph FE["フロントエンド配信"]
        amp["AWS Amplify Hosting<br/>React / Vite の静的ファイル"]
    end

    subgraph API["API（ap-northeast-1）"]
        cf["Amazon CloudFront<br/>HTTPS 終端・キャッシュなし"]
        alb["Application Load Balancer<br/>HTTP 80（CloudFront からのみ許可）"]
        subgraph ECS["ECS Fargate クラスター"]
            task["Express API タスク<br/>ポート 3001 / 非 root"]
        end
        ecr[("Amazon ECR<br/>re-cardventure-api")]
        logs[("CloudWatch Logs<br/>/ecs/re-cardventure-api")]
    end

    bedrock["Amazon Bedrock<br/>Claude Haiku 4.5（推論プロファイル jp.）"]

    gh -- "push で自動ビルド" --> amp
    user -- "1. 画面を取得" --> amp
    user -- "2. API 呼び出し（HTTPS）" --> cf
    cf -- "3. オリジン" --> alb
    alb -- "4. /api/health で死活監視・転送" --> task
    ecr -. "イメージ取得（実行ロール）" .-> task
    task -- "ログ出力（実行ロール）" --> logs
    task -- "InvokeModel（タスクロール）" --> bedrock
```

| 構成要素 | 役割 | 補足 |
|----------|------|------|
| GitHub | ソースの管理元 | `master` へ push すると Amplify が再ビルドして公開 |
| AWS Amplify Hosting | React 画面の配信 | 本番用 `VITE_API_BASE_URL` に CloudFront の URL を設定 |
| Amazon CloudFront | API の HTTPS 入口 | 独自ドメインなしで HTTPS を提供。キャッシュは無効、POST をそのまま転送 |
| Application Load Balancer | 負荷分散とヘルスチェック | ターゲットグループのヘルスチェックは `/api/health` |
| ECS Fargate | Express API の実行基盤 | サーバー管理不要。タスクは ALB からのポート 3001 のみ受け付け |
| Amazon ECR | コンテナイメージの保管 | タグは上書き不可（IMMUTABLE）、push 時にスキャン |
| CloudWatch Logs | アプリと実行ログの保管 | 保存期間 30 日 |
| Amazon Bedrock | テキスト生成（Claude Haiku 4.5） | 認証はタスクロールで行い、アクセスキーは使わない |

**リクエストの流れ**: ブラウザーが Amplify から画面を読み込み、API を CloudFront へ送ります。CloudFront は ALB を経由して Fargate のタスクへ届け、タスクは Bedrock を呼び出してブラウザーへ結果を返します。

**IAM ロールは 2 つに分けています。** `re-cardventure-ecs-execution`（実行ロール）は ECR からの取得と CloudWatch Logs への出力だけに使います。`re-cardventure-ecs-task`（タスクロール）はアプリが呼び出す Bedrock の `InvokeModel` だけに許可します。

**ネットワーク**: タスクは検証向けに公開サブネットに置き、パブリック IP を付与します。インバウンドは ALB の セキュリティグループからの 3001 番だけに制限するため、タスクへ直接アクセスすることはできません。本番運用では NAT Gateway とプライベートサブネットへの移行を検討してください（NAT Gateway は課金が発生します）。

**画像生成**: Stable Image Core（`stability.stable-image-core-v1:1`）を us-west-2 で呼び出します。東京リージョンにはこのモデルがないため、画像生成だけ環境変数 `BEDROCK_IMAGE_REGION` で別リージョンを指定します。このモデルは LEGACY で、2027-05-09 まで利用できます。ECS のタスクロールには、us-west-2 の対象モデルへの `bedrock:InvokeModel` が必要です。失敗時は画像なしで続行します（カードは属性アイコン表示）。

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
- [AWS構築手順書](./docs/構築手順書.md)

---

## 開発フェーズ

- [x] フェーズ1: 基本設計書・詳細設計書作成
- [x] フェーズ2: モックデータでMVP実装
- [ ] フェーズ3: Bedrock API連携（テキスト生成）
- [ ] フェーズ4: Bedrock API連携（画像生成）
- [ ] フェーズ5: UI/UX改善・バランス調整
