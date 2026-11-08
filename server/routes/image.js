import { Router } from 'express'
import { invokeImage } from '../bedrock.js'
import { buildIllustrationPrompt, buildCardImagePrompt } from '../prompts.js'

const router = Router()

router.post('/illustration', async (req, res) => {
  try {
    const imageBase64 = await invokeImage(buildIllustrationPrompt(req.body))
    res.json({ imageBase64 })
  } catch (err) {
    console.error('[image/illustration]', err.message)
    res.json({ imageBase64: null, _fallback: true })
  }
})

router.post('/card', async (req, res) => {
  try {
    const imageBase64 = await invokeImage(buildCardImagePrompt(req.body))
    res.json({ imageBase64 })
  } catch (err) {
    console.error('[image/card]', err.message)
    res.json({ imageBase64: null, _fallback: true })
  }
})

export default router
