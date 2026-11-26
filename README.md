# Re:Cardventure

> **「あなたの冒険が、世界に1枚だけのカードをつくる」**

テキストアドベンチャー × トレーディングカードゲームを生成AIで融合させたWebゲームです。

---

## ゲームの流れ

最初からパートナー(AI生命体)がいて、一緒に冒険しながら育てていきます。冒険は「街」を拠点に、章ごとに繰り返します。

1. **出会い** — 最初の相棒と出会い(レアリティは R / SR / SSR から抽選)、そのまま冒険に出発する
2. **冒険** — 1章 = 4つのシーン。選択肢でパートナーの能力値が育つ
3. **道中のバトル** — 2シーン目の後に、CPUと対戦する(負けても冒険は続く)
4. **街に到着** — バトルに出した相棒が進化する(Hatchling → Juvenile → Adult → Perfect → Ultimate)。章のスコアが出る
5. **街** — 次の冒険先を選んで、次の章へ。進行は自動でブラウザに保存される

セーブがあるとタイトル画面に「Continue」が出て、街から再開できます。このとき「New Game」を選ぶと、確認のあとセーブを消して最初から始めます。セーブがないときのボタンは「Start Adventure」だけです。UI の文言はすべて英語です。

- 手持ちは最大3体。街では新しい仲間と出会える(章ごとに1回)。手持ちが上限のときは手放す相棒を選ぶ
- 道中のバトルは、手持ちが2体以上なら、相手のカード(Opponent)を見てから出す相棒を選んで始まる
- レアリティ(R / SR / SSR)は出会いで決まり、変わらない。進化で上がるのは成長ステージ
- 章が進むほど、CPUが強くなる
- セーブデータはブラウザの `localStorage` に保存される(別の端末・ブラウザには引き継がれない)
- API モードでは、冒険シーンの挿絵とカード画像も生成する。画像が作れなかったときは画像なしで続行し、カードは属性アイコンで表示する
- `VITE_LOGIN_PASSWORD` を設定すると、最初にパスワード(合言葉)の入力画面が出る。照合はブラウザ側で行うため、簡易的なゲートにすぎない
- API モードで `/api/health` に応答がないときは、メンテナンス画面(Retry ボタン付き)を出す

---

## 技術スタック

| 領域 | 技術 |
|------|------|
| フロントエンド | React 18 + Vite |
| スタイリング | 通常の CSS(`.css` を import) + CSS変数 |
| 状態管理 | useReducer + useContext |
| バックエンド | Node.js + Express |
| AI (テキスト) | Amazon Bedrock / Claude Haiku 4.5(`BEDROCK_TEXT_MODEL` で変更可) |
| AI (画像) | Amazon Bedrock / Stable Image Core (us-west-2) |
| テスト | Vitest + fast-check |

---

## セットアップ

### フロントエンド

```bash
npm install
npm run dev
```

`http://localhost:5173` で起動します。`/api` へのリクエストは、`vite.config.js` の proxy が `http://localhost:3001` へ転送します。

### バックエンド（Bedrock API連携時）

```bash
cd server
npm install
# server/.env を作成して AWS 認証情報を設定
cp .env.example .env
node index.js
```

ルートで `npm run server` としても起動できます。API で動かすときは、ルートの `.env` で `VITE_USE_MOCK=false` にします。

### モックモードで動かす（APIキー不要）

フロントエンドのみで動作します。`VITE_USE_MOCK` が `false` 以外(未設定を含む)のときはモックモードで、サーバーも AWS も要りません。API が失敗したときも、モックのデータで続行します。

### テストとビルド

```bash
npm test          # Vitest（src/ と server/ のテストをまとめて実行）
npm run build     # dist/ に出力
```

---

## 環境変数

### フロントエンド（`.env`）

```
VITE_USE_MOCK=true          # false 以外ならモックデータ使用（未設定でもモック）
VITE_API_BASE_URL=http://localhost:3001   # 未設定なら相対パス（開発時は Vite の proxy 経由）
VITE_LOGIN_PASSWORD=your_password_here    # 未設定ならログイン画面なし
```

`VITE_` で始まる変数はビルド成果物に含まれるため、`VITE_LOGIN_PASSWORD` は機密になりません。

### バックエンド（`server/.env`）

```
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=ap-northeast-1
BEDROCK_TEXT_MODEL=jp.anthropic.claude-haiku-4-5-20251001-v1:0
BEDROCK_IMAGE_MODEL=stability.stable-image-core-v1:1
BEDROCK_IMAGE_REGION=us-west-2
PORT=3001
```

- `AWS_REGION` はテキスト生成用、`BEDROCK_IMAGE_REGION` は画像生成用です。
- `FRONTEND_ORIGINS`(カンマ区切り)は、CORS で許可するフロントエンドのオリジンです。`.env.example` にはありません。`http://localhost:5173` と `http://127.0.0.1:5173` は、指定なしでも許可されます。
- テキスト生成用のクライアントは `server/bedrock.js` の読み込み時に `AWS_REGION` を読みます。`server/.env` の読み込みより前なので、`server/.env` の `AWS_REGION` は反映されません。既定の `ap-northeast-1` 以外にするときは、OS の環境変数で渡してください(コードの読み取りによる説明で、実機では未検証です)。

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
    bedrockImg["Amazon Bedrock（us-west-2）<br/>Stable Image Core"]

    gh -- "push で自動ビルド" --> amp
    user -- "1. 画面を取得" --> amp
    user -- "2. API 呼び出し（HTTPS）" --> cf
    cf -- "3. オリジン" --> alb
    alb -- "4. /api/health で死活監視・転送" --> task
    ecr -. "イメージ取得（実行ロール）" .-> task
    task -- "ログ出力（実行ロール）" --> logs
    task -- "InvokeModel（タスクロール）" --> bedrock
    task -- "InvokeModel（画像生成）" --> bedrockImg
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
| Amazon Bedrock | テキスト生成（Claude Haiku 4.5）と画像生成（Stable Image Core、us-west-2） | 認証はタスクロールで行い、アクセスキーは使わない |

**リクエストの流れ**: ブラウザーが Amplify から画面を読み込み、API を CloudFront へ送ります。CloudFront は ALB を経由して Fargate のタスクへ届け、タスクは Bedrock を呼び出してブラウザーへ結果を返します。

**IAM ロールは 2 つに分けています。** `re-cardventure-ecs-execution`（実行ロール）は ECR からの取得と CloudWatch Logs への出力だけに使います。`re-cardventure-ecs-task`（タスクロール）はアプリが呼び出す Bedrock の `InvokeModel` だけに許可します。

**ネットワーク**: タスクは検証向けに公開サブネットに置き、パブリック IP を付与します。インバウンドは ALB の セキュリティグループからの 3001 番だけに制限するため、タスクへ直接アクセスすることはできません。本番運用では NAT Gateway とプライベートサブネットへの移行を検討してください（NAT Gateway は課金が発生します）。

**画像生成**: Stable Image Core（`stability.stable-image-core-v1:1`）を us-west-2 で呼び出します。東京リージョンにはこのモデルがないため、画像生成だけ環境変数 `BEDROCK_IMAGE_REGION` で別リージョンを指定します。このモデルは LEGACY で、2027-05-09 まで利用できます。ECS のタスクロールには、us-west-2 の対象モデルへの `bedrock:InvokeModel` が必要です。失敗時は画像なしで続行します（カードは属性アイコン表示）。

- **フロントエンド:** Vite でビルドした静的ファイル（`dist`）を Amplify Hosting で配信します。
- **バックエンド:** `server/` の Express API をコンテナ化し、ECS Fargate で実行します。Application Load Balancer を通じて HTTPS で API を公開します。
- **生成AI:** Express API から Amazon Bedrock を呼び出します。AWS 上では ECS タスクに IAM ロールを割り当て、Bedrock の呼び出し権限を付与します。

ブラウザーから呼び出す API の URL は、環境変数 `VITE_API_BASE_URL` で指定します(Amplify の環境変数にも設定します)。未設定のときは相対パスで呼び出します。`vite.config.js` の `/api` proxy はローカル開発用であり、本番環境では使用されません。

CORS は、`http://localhost:5173`、`http://127.0.0.1:5173`、環境変数 `FRONTEND_ORIGINS`(カンマ区切り)に入れたオリジンだけを許可します。本番では、Amplify の URL を ECS タスクの `FRONTEND_ORIGINS` に設定してください。

### 稼働スケジュール

API の費用を抑えるため、ECS を平日 9:00〜21:00（JST）だけ動かします。定義は `infra/schedule.yaml`（CloudFormation）です。

- 毎日 21:00 に、EventBridge Scheduler が ECS サービスの `DesiredCount` を 0 にします。
- 毎日 9:00 に、Lambda が土日と祝日（内閣府の祝日 CSV で判定）を除いて `DesiredCount` を 1 にします。祝日の取得に失敗したときは、起動を優先します。
- ALB・CloudFront・Amplify は止めません。API が止まっている間は、フロントが `/api/health` の確認に失敗して、メンテナンス画面を表示します。
- パラメーター `ClusterName`(既定 `re-cardventure`)と `ServiceName`(既定 `re-cardventure-api`)で、対象のサービスを指定します。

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
- [`.kiro/steering/`](./.kiro/steering/): プロダクト概要・技術スタック・フォルダ構成。現在のコードに合わせてある
- [`.kiro/specs/`](./.kiro/specs/): 機能ごとの要件・設計・タスク
- [`infra/schedule.yaml`](./infra/schedule.yaml): ECS の稼働スケジュール

基本設計書と詳細設計書には、実装と食い違う古い記述が残っています。食い違うときは、コード(`src/systems/` と `server/`)と `.kiro/steering/` を正としてください。

---

## 開発フェーズ

- [x] フェーズ1: 基本設計書・詳細設計書作成
- [x] フェーズ2: モックデータでMVP実装
- [x] フェーズ3: Bedrock API連携（テキスト生成）
- [x] フェーズ4: Bedrock API連携（画像生成）
- [ ] フェーズ5: UI/UX改善・バランス調整
