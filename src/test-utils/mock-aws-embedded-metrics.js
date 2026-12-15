import { vi } from 'vitest'

export const mockPutMetric = vi.fn()
export const mockFlush = vi.fn()

/**
 * Factory for mocking the metrics library's AWS boundary, so tests can assert
 * on the metrics sent. Use it from a dynamic import, as a static import binding
 * is not initialised when vi.mock hoists:
 *
 *   vi.mock(import('aws-embedded-metrics'), async (importOriginal) =>
 *     (await import('<path>/test-utils/mock-aws-embedded-metrics.js'))
 *       .mockAwsEmbeddedMetrics(importOriginal)
 *   )
 * @param {() => Promise<typeof import('aws-embedded-metrics')>} importOriginal - vitest's importOriginal
 * @returns {Promise<typeof import('aws-embedded-metrics')>} the library with createMetricsLogger mocked
 */
export const mockAwsEmbeddedMetrics = async (importOriginal) => ({
  ...(await importOriginal()),
  createMetricsLogger: () => ({
    putMetric: mockPutMetric,
    flush: mockFlush
  })
})
