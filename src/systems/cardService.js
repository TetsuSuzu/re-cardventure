import { apiUrl } from './apiClient'

/**
 * For API mode: generate the card text (name, flavor, skill name) and the image.
 * It does not throw on failure and returns only what could be obtained (null in mock mode).
 * The return value is in a form that can be passed as is to UPDATE_CARD in gameState.
 */
export async function fetchCardAssets(card, lifeform, adventureSummary) {
  if (import.meta.env.VITE_USE_MOCK !== 'false') return null

  const withElement = { ...lifeform, element: card.element }
  const post = (path, body) => fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then(r => r.json())

  const [textRes, imageRes] = await Promise.allSettled([
    post('/api/card/generate', { lifeform: withElement, adventureSummary }),
    post('/api/image/card', {
      lifeformAppearance: lifeform.appearance,
      element: card.element,
      traits: lifeform.traits,
    }),
  ])

  const payload = { cardId: card.id }
  if (textRes.status === 'fulfilled') {
    const t = textRes.value
    if (t.cardName)   payload.nameOverride = t.cardName
    if (t.flavorText) payload.flavorText = t.flavorText
    if (t.skillName || t.skillDescription) {
      payload.skillText = { effect: card.skill?.effect, name: t.skillName, description: t.skillDescription }
    }
  }
  if (imageRes.status === 'fulfilled' && imageRes.value?.imageBase64) {
    payload.imageUrl = imageRes.value.imageBase64
  }
  return Object.keys(payload).length > 1 ? payload : null
}
