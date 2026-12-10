// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import {
  boundaryFillOpacity,
  boundaryLineWidth,
  boundaryStrokeColor
} from '../../../../../test-utils/fixtures/boundary-style.js'
import { renderSavedBoundary, wireSavedBoundary } from './saved-boundary.js'
import {
  createMockMapInstance,
  loadedStyle
} from '../test-utils/mock-map-instance.js'

function createMapMock() {
  return {
    getSource: vi.fn().mockReturnValue(null),
    addSource: vi.fn(),
    addLayer: vi.fn()
  }
}

describe('renderSavedBoundary', () => {
  it('returns false when geojson is missing', () => {
    const map = createMapMock()

    const result = renderSavedBoundary(map, {
      sourceId: 'feature',
      geojson: null,
      color: '#1d70b8',
      fillOpacity: 0.2,
      lineWidth: 2
    })

    expect(result).toBe(false)
    expect(map.addSource).not.toHaveBeenCalled()
  })

  it('returns false when source already exists', () => {
    const map = createMapMock()
    map.getSource.mockReturnValue({})

    const result = renderSavedBoundary(map, {
      sourceId: 'feature',
      geojson: {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [-1.5, 52.0] }
      },
      color: '#1d70b8',
      fillOpacity: 0.2,
      lineWidth: 2
    })

    expect(result).toBe(false)
    expect(map.addLayer).not.toHaveBeenCalled()
  })

  it('adds a source and fill/line layers with the given paint properties', () => {
    const map = createMapMock()
    const geojson = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-1.5, 52.0] }
    }

    const result = renderSavedBoundary(map, {
      sourceId: 'boundary',
      geojson,
      color: '#d4351c',
      fillOpacity: 0.1,
      lineWidth: 3
    })

    expect(result).toBe(true)
    expect(map.addSource).toHaveBeenCalledWith('boundary', {
      type: 'geojson',
      data: geojson,
      tolerance: 0
    })
    expect(map.addLayer).toHaveBeenCalledWith({
      id: 'boundary-fill',
      type: 'fill',
      source: 'boundary',
      paint: {
        'fill-color': '#d4351c',
        'fill-opacity': boundaryFillOpacity
      }
    })
    expect(map.addLayer).toHaveBeenCalledWith({
      id: 'boundary-line',
      type: 'line',
      source: 'boundary',
      paint: {
        'line-color': '#d4351c',
        'line-width': 3
      }
    })
  })

  it('merges custom line paint properties', () => {
    const map = createMapMock()
    const geojson = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-1.5, 52.0] }
    }

    renderSavedBoundary(map, {
      sourceId: 'boundary',
      geojson,
      color: '#d4351c',
      fillOpacity: 0.1,
      lineWidth: 3,
      linePaint: { 'line-dasharray': [2, 2] }
    })

    expect(map.addLayer).toHaveBeenCalledWith({
      id: 'boundary-line',
      type: 'line',
      source: 'boundary',
      paint: {
        'line-color': '#d4351c',
        'line-width': 3,
        'line-dasharray': [2, 2]
      }
    })
  })
})

describe('wireSavedBoundary', () => {
  it('renders the boundary immediately when the style is already loaded', () => {
    const map = createMockMapInstance()
    const geojson = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-1.5, 52.0] }
    }

    wireSavedBoundary(map, geojson)

    expect(map.addSource).toHaveBeenCalledWith('boundary', {
      type: 'geojson',
      data: geojson,
      tolerance: 0
    })
    expect(map.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'boundary-fill',
        paint: expect.objectContaining({
          'fill-color': boundaryStrokeColor,
          'fill-opacity': boundaryFillOpacity
        })
      })
    )
    expect(map.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'boundary-line',
        paint: expect.objectContaining({
          'line-color': boundaryStrokeColor,
          'line-width': boundaryLineWidth
        })
      })
    )
  })

  it('waits for the style to finish loading before rendering', () => {
    const map = createMockMapInstance({ styleLoaded: false })
    const geojson = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-1.5, 52.0] }
    }

    wireSavedBoundary(map, geojson)

    expect(map.addSource).not.toHaveBeenCalled()
    expect(map.on).toHaveBeenCalledWith('styledata', expect.any(Function))

    map.getStyle.mockReturnValue(loadedStyle)
    map.on.mock.calls[0][1]()

    expect(map.addSource).toHaveBeenCalledWith('boundary', {
      type: 'geojson',
      data: geojson,
      tolerance: 0
    })
  })

  it('renders without waiting for the base map tiles, which can take a long time to load', () => {
    const map = {
      ...createMockMapInstance(),
      // MapLibre reports the style as not loaded while any tile is loading
      isStyleLoaded: vi.fn().mockReturnValue(false)
    }
    const geojson = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-1.5, 52.0] }
    }

    wireSavedBoundary(map, geojson)

    expect(map.addSource).toHaveBeenCalledWith(
      'boundary',
      expect.objectContaining({ type: 'geojson' })
    )
  })

  it('re-renders the boundary after a base map style switch clears it', () => {
    const map = createMockMapInstance()
    const geojson = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-1.5, 52.0] }
    }

    wireSavedBoundary(map, geojson)
    expect(map.addSource).toHaveBeenCalledTimes(1)

    // Simulate setStyle() clearing the manually-added source, then the new
    // style finishing loading — styledata fires again for the new style.
    map.getSource.mockReturnValue(null)
    map.on.mock.calls[0][1]()

    expect(map.addSource).toHaveBeenCalledTimes(2)
  })

  it('does not re-add the boundary while the existing source is still present', () => {
    const map = createMockMapInstance()
    const geojson = {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [-1.5, 52.0] }
    }

    wireSavedBoundary(map, geojson)
    expect(map.addSource).toHaveBeenCalledTimes(1)

    map.getSource.mockReturnValue({})
    map.on.mock.calls[0][1]()

    expect(map.addSource).toHaveBeenCalledTimes(1)
  })
})
