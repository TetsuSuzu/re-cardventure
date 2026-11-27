/**
 * Build the API endpoint.
 * - Production: set the HTTPS URL of the ALB/CloudFront in VITE_API_BASE_URL
 * - Development: if unset, a relative path (to localhost:3001 via the proxy in vite.config.js)
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

export function apiUrl(path) {
  return `${API_BASE_URL}${path}`
}
