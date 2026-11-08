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

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }))
app.use(express.json({ limit: '10mb' }))

app.use('/api/story', storyRouter)
app.use('/api/card',  cardRouter)
app.use('/api/image', imageRouter)
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }))

app.listen(PORT, () => {
  const hasKey = !!process.env.AWS_ACCESS_KEY_ID
  console.log(`✅ Re:Cardventure server running on http://localhost:${PORT}`)
  console.log(`   AWS Key: ${hasKey ? '✅ 設定済み' : '⚠️  未設定（Bedrockは使用不可）'}`)
})
