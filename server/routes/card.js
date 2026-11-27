import { Router } from 'express'
import { invokeText, extractJson } from '../bedrock.js'
import { buildCardPrompt } from '../prompts.js'
import { sanitizeElement } from '../validators.js'

const router = Router()

router.post('/generate', async (req, res) => {
  try {
    const text   = await invokeText(buildCardPrompt(req.body))
    const parsed = JSON.parse(extractJson(text))
    // Correct with the allow list only when element is included
    if (parsed && typeof parsed === 'object' && 'element' in parsed) {
      parsed.element = sanitizeElement(parsed.element)
    }
    res.json(parsed)
  } catch (err) {
    console.error('[card/generate]', err.message)
    res.json({
      cardName:         `Avatar of ${req.body?.lifeform?.name ?? 'Mystery'}`,
      flavorText:       '"The adventure never ends."',
      skillName:        'Hand of Fate',
      skillDescription: 'Raises all stats for 1 turn.',
      _fallback: true,
    })
  }
})

export default router
