import { defineConfig } from 'vitest/config'

/**
 * Test settings. The default is the node environment.
 * A test that needs localStorage switches by writing `// @vitest-environment jsdom` at the top of the file.
 */
export default defineConfig({
  // To read .jsx components in render tests, transform with the same automatic runtime as the app (the Vite React plugin)
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.js', 'server/**/*.test.js']
  }
})
