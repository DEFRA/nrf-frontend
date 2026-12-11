import { vi } from 'vitest'

const MOCK_ZOOM_LEVEL = 5

/** What MapLibre's getStyle() returns once the style JSON has loaded. */
export const loadedStyle = { layers: [] }

/**
 * @param {{ styleLoaded?: boolean }} [params]
 */
export function createMockMapInstance({ styleLoaded = true } = {}) {
  return {
    getSource: vi.fn().mockReturnValue(null),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    getStyle: vi.fn().mockReturnValue(styleLoaded ? loadedStyle : undefined),
    getZoom: vi.fn().mockReturnValue(MOCK_ZOOM_LEVEL),
    getLayer: vi.fn().mockReturnValue(true),
    setPaintProperty: vi.fn(),
    on: vi.fn(),
    scrollZoom: { disable: vi.fn() },
    doubleClickZoom: { disable: vi.fn() },
    boxZoom: { disable: vi.fn() }
  }
}
