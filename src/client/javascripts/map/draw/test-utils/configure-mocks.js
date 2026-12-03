import { vi } from 'vitest'
import { createMockInteractiveMap } from './mock-interactive-map.js'

/**
 * @param {Record<string, import('vitest').Mock>} mocks - the hoisted module mocks
 */
export function configureMocks(mocks) {
  const mockMap = createMockInteractiveMap()

  mocks.interactiveMapConstruct.mockReturnValue(mockMap)
  mocks.mapStylesPlugin.mockReturnValue({ id: 'mapStyles' })
  mocks.scaleBarPlugin.mockReturnValue({ id: 'scaleBar' })
  mocks.searchPlugin.mockReturnValue({ id: 'search' })
  mocks.interactPlugin.mockReturnValue({
    id: 'interact',
    enable: vi.fn(),
    disable: vi.fn(),
    clear: vi.fn(),
    selectFeature: vi.fn()
  })
  mocks.drawPlugin.mockReturnValue({
    newPolygon: vi.fn(),
    editFeature: vi.fn(),
    deleteFeature: vi.fn(),
    addFeature: vi.fn()
  })
  mocks.datasetsPlugin.mockReturnValue({ id: 'datasets' })
  mocks.mapKeyPlugin.mockReturnValue({ id: 'mapKey' })

  return {
    _mock: mocks.interactiveMapConstruct,
    _mockMap: mockMap,
    drawPlugin: mocks.drawPlugin,
    _emit(eventName, ...args) {
      mockMap.on.mock.calls
        .filter((c) => c[0] === eventName)
        .forEach((c) => c[1](...args))
    }
  }
}
