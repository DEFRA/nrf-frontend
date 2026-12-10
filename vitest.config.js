import { defineConfig, configDefaults } from 'vitest/config'

// Dates are formatted in the server's local time, which is Europe/London in the
// Dockerfile, so make tests and CI match
process.env.TZ = 'Europe/London'

export default defineConfig({
  test: {
    globals: true,
    // Inline @defra/nrf-library so vi.mock intercepts the packages it
    // imports (for example aws-embedded-metrics in the metrics helper)
    server: {
      deps: {
        inline: ['@defra/nrf-library']
      }
    },
    setupFiles: ['.vite/setup-files.js'],
    globalSetup: ['.vite/global-setup.js'],
    environment: 'node',
    mockReset: true,
    unstubGlobals: true,
    testTimeout: 10000,
    // GitHub runners are dedicated, so use every core there
    maxWorkers: process.env.CI ? '100%' : '50%',
    minWorkers: 1,
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.js'],
      exclude: [
        ...configDefaults.exclude,
        '.public',
        'coverage',
        'postcss.config.js',
        'stylelint.config.js'
      ]
    }
  }
})
