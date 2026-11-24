import { defineConfig } from 'vitest/config'

/**
 * テスト設定。既定は node 環境。
 * localStorage が必要なテストはファイル先頭に `// @vitest-environment jsdom` を書いて切り替える。
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.js', 'server/**/*.test.js']
  }
})
