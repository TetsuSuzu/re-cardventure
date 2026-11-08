import { Router } from 'express'
import { invokeText, extractJson } from '../bedrock.js'
import { buildCardPrompt } from '../prompts.js'

const router = Router()

router.post('/generate', async (req, res) => {
  try {
    const text   = await invokeText(buildCardPrompt(req.body))
    const parsed = JSON.parse(extractJson(text))
    res.json(parsed)
  } catch (err) {
    console.error('[card/generate]', err.message)
    res.json({
      cardName:         `${req.body.lifeform?.name ?? '謎'}の化身`,
      flavorText:       '「冒険は終わらない。」',
      skillName:        '運命の一手',
      skillDescription: '全パラメータを1ターン上昇させる。',
      _fallback: true,
    })
  }
})

export default router
