import { vi } from 'vitest'

/**
 * @param {Record<string, import('vitest').Mock>} mocks - the hoisted module mocks
 * @param {{ on: import('vitest').Mock } & Record<string, unknown>} mapInstance - the mock MapLibre map the map:ready event carries
 */
export function configureMocks(mocks, mapInstance) {
  const mockMap = { on: vi.fn() }

  mocks.interactiveMapConstruct.mockReturnValue(mockMap)
  mocks.maplibreProvider.mockReturnValue({ provider: 'maplibre' })
  mocks.mapStylesPlugin.mockReturnValue({ id: 'mapStyles' })
  mocks.scaleBarPlugin.mockReturnValue({ id: 'scaleBar' })
  mocks.datasetsPlugin.mockReturnValue({ id: 'datasets' })
  mocks.mapKeyPlugin.mockReturnValue({ id: 'mapKey' })

  return {
    _mock: mocks.interactiveMapConstruct,
    mapStylesPlugin: mocks.mapStylesPlugin,
    _mockMap: mockMap,
    _triggerReady() {
      mockMap.on.mock.calls
        .filter((c) => c[0] === 'map:ready')
        .forEach((c) => c[1]({ map: mapInstance }))
    }
  }
}
