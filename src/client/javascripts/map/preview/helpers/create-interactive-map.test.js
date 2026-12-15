// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createInteractiveMapConstructMock } from '../../test-utils/interactive-map-construct-mock.js'

const mockConstruct = vi.hoisted(() => vi.fn())

vi.mock('@defra/interactive-map', () => ({
  InteractiveMap: createInteractiveMapConstructMock(mockConstruct)
}))

import { createInteractiveMap } from './create-interactive-map.js'

describe('createInteractiveMap', () => {
  it('creates the map with the expected default options', () => {
    const mapInstance = { id: 'map' }
    mockConstruct.mockReturnValue(mapInstance)
    const mapStyles = [{ id: 'style-1' }]
    const plugins = [{ id: 'plugin-1' }]

    createInteractiveMap('boundary-map', {
      mapStyles,
      plugins,
      bounds: null,
      center: null
    })

    expect(mockConstruct).toHaveBeenCalledWith(
      'boundary-map',
      expect.objectContaining({
        behaviour: 'inline',
        mapLabel: 'Red line boundary',
        mapStyle: mapStyles[0],
        center: [1.1405503, 52.7089441],
        bounds: null,
        maxBounds: [-7.5, 49.5, 2.5, 56.2],
        maxZoom: 21,
        containerHeight: '100%',
        enableZoomControls: true,
        enableFullscreen: true,
        urlPosition: 'none',
        transformRequest: expect.any(Function),
        plugins
      })
    )
  })

  it('uses the given centre and bounds when provided', () => {
    mockConstruct.mockReturnValue({})

    createInteractiveMap('boundary-map', {
      mapStyles: [{ id: 'style-1' }],
      plugins: [],
      bounds: [1, 2, 3, 4],
      center: [-1.1, 51.1]
    })

    expect(mockConstruct).toHaveBeenCalledWith(
      'boundary-map',
      expect.objectContaining({
        center: [-1.1, 51.1],
        bounds: [1, 2, 3, 4]
      })
    )
  })

  it('lets the caller override the default style and controls', () => {
    mockConstruct.mockReturnValue({})
    const otherStyle = { id: 'style-2' }

    createInteractiveMap('boundary-map', {
      mapStyles: [{ id: 'style-1' }],
      plugins: [],
      bounds: null,
      center: null,
      overrides: {
        mapStyle: otherStyle,
        enableZoomControls: false,
        enableFullscreen: false
      }
    })

    expect(mockConstruct).toHaveBeenCalledWith(
      'boundary-map',
      expect.objectContaining({
        mapStyle: otherStyle,
        enableZoomControls: false,
        enableFullscreen: false,
        maxZoom: 21
      })
    )
  })
})
