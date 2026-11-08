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
