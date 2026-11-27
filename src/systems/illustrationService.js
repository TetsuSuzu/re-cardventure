import { apiUrl } from './apiClient'

/**
 * Build the request body for an adventure scene illustration.
 * Based on the scene title and body (narrative). The chosen option is not used (because the request is made before choosing).
 */
export function buildIllustrationBody(scene, lifeform) {
  return {
    sceneTitle: scene?.title ?? '',
    narrative: scene?.narrative ?? '',
    lifeformAppearance: lifeform?.appearance,
    element: lifeform?.element,
  }
}

const defaultPost = (path, body) => fetch(apiUrl(path), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
}).then(r => r.json())

/**
 * For API mode: request just one illustration for the scene. One request per call (each image costs money).
 * It does not throw on failure and returns null.
 * When isStale() is true (a response that arrived after the scene changed), the image is discarded and null is returned.
 * post is for swapping in (used in tests).
 */
export async function fetchSceneIllustration(scene, lifeform, isStale = () => false, post = defaultPost) {
  try {
    const res = await post('/api/image/illustration', buildIllustrationBody(scene, lifeform))
    if (isStale()) return null
    const image = res?.imageBase64
    return typeof image === 'string' && image.length > 0 ? image : null
  } catch {
    return null
  }
}
