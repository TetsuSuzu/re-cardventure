/**
 * Build the API endpoint.
 * - Production (Amplify): leave it empty. Amplify forwards /api/* to API Gateway, so the API is on the same origin
 * - Development: if unset, a relative path (to localhost:3001 via the proxy in vite.config.js)
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

export function apiUrl(path) {
  return `${API_BASE_URL}${path}`
}
