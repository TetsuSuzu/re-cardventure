import express  from 'express'
import cors     from 'cors'
import dotenv   from 'dotenv'
import { fileURLToPath } from 'url'
import { dirname, join }  from 'path'
import storyRouter from './routes/story.js'
import cardRouter  from './routes/card.js'
import imageRouter from './routes/image.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '.env') })

const app  = express()
const PORT = process.env.PORT ?? 3001

// 許可オリジン: ローカル開発用の既定値 + 環境変数 FRONTEND_ORIGINS（カンマ区切り、例: https://main.xxxx.amplifyapp.com）
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.FRONTEND_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
]

app.use(cors({
  origin: (origin, callback) => {
    // オリジンなし（curl・ヘルスチェック等）は許可、ブラウザーは許可リストで判定
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(null, false)
  },
}))
app.use(express.json({ limit: '10mb' }))

app.use('/api/story', storyRouter)
app.use('/api/card',  cardRouter)
app.use('/api/image', imageRouter)
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))

app.listen(PORT, () => {
  const hasKey = !!process.env.AWS_ACCESS_KEY_ID
  console.log(`✅ Re:Cardventure server running on http://localhost:${PORT}`)
  console.log(`   AWS Key: ${hasKey ? '✅ configured' : '⚠️  not set (Bedrock unavailable)'}`)
})
