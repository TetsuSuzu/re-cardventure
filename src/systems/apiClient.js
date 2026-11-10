/**
 * API の接続先を組み立てる。
 * - 本番: VITE_API_BASE_URL に ALB/CloudFront の HTTPS URL を設定する
 * - 開発: 未設定なら相対パス（vite.config.js の proxy 経由で localhost:3001 へ）
 */
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

export function apiUrl(path) {
  return `${API_BASE_URL}${path}`
}
