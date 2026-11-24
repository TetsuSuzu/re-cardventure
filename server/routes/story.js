import { Router } from 'express'
import { invokeText, extractJson } from '../bedrock.js'
import { buildLifeformPrompt, buildScenePrompt } from '../prompts.js'
import { MOCK_LIFEFORMS, MOCK_SCENES } from '../mockData.js'
import { sanitizeChoiceType } from '../validators.js'

const router = Router()

router.post('/lifeform', async (req, res) => {
  try {
    const text   = await invokeText(buildLifeformPrompt())
    const parsed = JSON.parse(extractJson(text))
    res.json({
      id:         crypto.randomUUID(),
      name:       parsed.name,
      appearance: parsed.appearance,
      element:    null,
      stats:      { power: 50, speed: 50, wisdom: 50, bond: 50 },
      traits:     [],
      avatarUrl:  null,
    })
  } catch (err) {
    console.error('[story/lifeform]', err.message)
    const fallback = MOCK_LIFEFORMS[Math.floor(Math.random() * MOCK_LIFEFORMS.length)]
    res.json({ ...fallback, _fallback: true })
  }
})

router.post('/scene', async (req, res) => {
  const { sceneIndex = 0 } = req.body
  try {
    const text   = await invokeText(buildScenePrompt(req.body))
    const parsed = JSON.parse(extractJson(text))
    // choices が配列でない・3 件未満なら不正とみなしてフォールバックへ
    if (!Array.isArray(parsed.choices) || parsed.choices.length < 3) {
      throw new Error('Invalid scene format: choices must be an array of at least 3 items')
    }
    const choices = parsed.choices.map((c) => ({ ...c, type: sanitizeChoiceType(c?.type) }))
    res.json({ sceneId: sceneIndex, ...parsed, choices })
  } catch (err) {
    console.error('[story/scene]', err.message)
    const mock = MOCK_SCENES[sceneIndex] ?? MOCK_SCENES[0]
    res.json({ ...mock, _fallback: true })
  }
})

export default router
