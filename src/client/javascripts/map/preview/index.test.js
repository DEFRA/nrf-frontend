// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { validGeojson } from '../../../../test-utils/fixtures/boundary-map-geojson.js'
import {
  boundaryFillOpacity,
  boundaryLineWidth,
  boundaryStrokeColor
} from '../../../../test-utils/fixtures/boundary-style.js'
import { createInteractiveMapConstructMock } from '../test-utils/interactive-map-construct-mock.js'
import { createModuleLoader } from '../test-utils/module-loader.js'
import { createMapElement } from './test-utils/create-map-element.js'
import {
  createMockMapInstance,
  loadedStyle
} from './test-utils/mock-map-instance.js'
import { configureMocks } from './test-utils/configure-mocks.js'

const MAP_ELEMENT_ID = 'boundary-map'

const mocks = vi.hoisted(() => ({
  interactiveMapConstruct: vi.fn(),
  mapStylesPlugin: vi.fn(),
  scaleBarPlugin: vi.fn(),
  datasetsPlugin: vi.fn(),
  mapKeyPlugin: vi.fn()
}))

vi.mock('@defra/interactive-map', () => ({
  InteractiveMap: createInteractiveMapConstructMock(
    mocks.interactiveMapConstruct
  )
}))
vi.mock('@defra/interactive-map/plugins/map-styles', () => ({
  default: mocks.mapStylesPlugin
}))
vi.mock('@defra/interactive-map/plugins/scale-bar', () => ({
  default: mocks.scaleBarPlugin
}))
vi.mock('@defra/interactive-map/plugins/datasets', () => ({
  default: mocks.datasetsPlugin
}))
vi.mock('@defra/interactive-map/plugins/map-key', () => ({
  default: mocks.mapKeyPlugin
}))

const { interceptDOMContentLoaded, loadModule } = createModuleLoader(
  () => import('./index.js')
)

describe('preview map init', () => {
  beforeEach(() => {
    interceptDOMContentLoaded()
  })

  it('does nothing when the map element does not exist', async () => {
    const mockDefra = configureMocks(mocks, createMockMapInstance())

    await loadModule()

    expect(mockDefra._mock).not.toHaveBeenCalled()
  })

  it('creates the map with zoom controls and the datasets and map styles plugins', async () => {
    createMapElement({ existingBoundaryGeojson: validGeojson })
    const mockDefra = configureMocks(mocks, createMockMapInstance())

    await loadModule()

    expect(mockDefra._mock).toHaveBeenCalledWith(
      MAP_ELEMENT_ID,
      expect.objectContaining({
        behaviour: 'inline',
        mapLabel: 'Red line boundary',
        mapStyle: expect.objectContaining({ id: 'hybrid' }),
        center: [1.1405503, 52.7089441],
        bounds: null,
        containerHeight: '100%',
        enableZoomControls: true,
        transformRequest: expect.any(Function),
        plugins: [
          { id: 'datasets' },
          { id: 'mapKey' },
          { id: 'mapStyles' },
          { id: 'scaleBar' }
        ]
      })
    )
    expect(mockDefra.mapStylesPlugin).toHaveBeenCalledWith({
      mapStyles: expect.arrayContaining([
        expect.objectContaining({ id: 'aerial' })
      ])
    })
  })

  describe('when the page asks for a plain map', () => {
    const plainMapDataset = {
      mapStyleId: 'black-and-white',
      mapControls: 'none'
    }

    it('uses the requested style and shows only the scale bar, with no controls', async () => {
      createMapElement({
        existingBoundaryGeojson: validGeojson,
        dataset: plainMapDataset
      })
      const mockDefra = configureMocks(mocks, createMockMapInstance())

      await loadModule()

      expect(mockDefra._mock).toHaveBeenCalledWith(
        MAP_ELEMENT_ID,
        expect.objectContaining({
          mapStyle: expect.objectContaining({
            id: 'black-and-white',
            url: expect.stringContaining('OS_VTS_3857_Black_and_White.json')
          }),
          enableMapControls: false,
          enableZoomControls: false,
          enableFullscreen: false,
          plugins: [{ id: 'scaleBar' }]
        })
      )
    })
  })

  it('shows the zoom buttons without the other controls when the page asks for zoom controls', async () => {
    createMapElement({
      existingBoundaryGeojson: validGeojson,
      dataset: { mapControls: 'zoom' }
    })
    const mockDefra = configureMocks(mocks, createMockMapInstance())

    await loadModule()

    expect(mockDefra._mock).toHaveBeenCalledWith(
      MAP_ELEMENT_ID,
      expect.objectContaining({
        enableMapControls: false,
        enableZoomControls: true,
        enableFullscreen: false,
        plugins: [{ id: 'scaleBar' }]
      })
    )
  })

  describe('mouse zoom', () => {
    it('is turned off when the page asks for it', async () => {
      createMapElement({
        existingBoundaryGeojson: validGeojson,
        dataset: { mapMouseZoom: 'off' }
      })
      const mapInstance = createMockMapInstance()
      const mockDefra = configureMocks(mocks, mapInstance)

      await loadModule()
      mockDefra._triggerReady()

      expect(mapInstance.scrollZoom.disable).toHaveBeenCalled()
      expect(mapInstance.doubleClickZoom.disable).toHaveBeenCalled()
      expect(mapInstance.boxZoom.disable).toHaveBeenCalled()
    })

    it('is left on when the page does not ask', async () => {
      createMapElement({ existingBoundaryGeojson: validGeojson })
      const mapInstance = createMockMapInstance()
      const mockDefra = configureMocks(mocks, mapInstance)

      await loadModule()
      mockDefra._triggerReady()

      expect(mapInstance.scrollZoom.disable).not.toHaveBeenCalled()
    })
  })

  it('keeps the default style when the requested style id is unknown', async () => {
    createMapElement({
      existingBoundaryGeojson: validGeojson,
      dataset: { mapStyleId: 'no-such-style' }
    })
    const mockDefra = configureMocks(mocks, createMockMapInstance())

    await loadModule()

    expect(mockDefra._mock).toHaveBeenCalledWith(
      MAP_ELEMENT_ID,
      expect.objectContaining({
        mapStyle: expect.objectContaining({ id: 'hybrid' })
      })
    )
  })

  it('keeps the default style and controls when the page does not ask for a plain map', async () => {
    createMapElement({ existingBoundaryGeojson: validGeojson })
    const mapInstance = createMockMapInstance()
    const mockDefra = configureMocks(mocks, mapInstance)

    await loadModule()
    mockDefra._triggerReady()

    const options = mockDefra._mock.mock.calls[0][1]
    expect(options).not.toHaveProperty('enableMapControls')
    expect(options.enableFullscreen).toBe(true)
    expect(mapInstance.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        paint: expect.objectContaining({ 'line-width': boundaryLineWidth })
      })
    )
  })

  it('uses the id of the map element as the map id, so each page keeps its own chosen style', async () => {
    createMapElement({
      id: 'certificate-boundary-map',
      existingBoundaryGeojson: validGeojson
    })
    const mockDefra = configureMocks(mocks, createMockMapInstance())

    await loadModule()

    expect(mockDefra._mock).toHaveBeenCalledWith(
      'certificate-boundary-map',
      expect.anything()
    )
  })

  it('uses the centre and bounds from existing boundary metadata when present', async () => {
    createMapElement({
      existingBoundaryGeojson: validGeojson,
      existingBoundaryMetadata: {
        centre: [-1.45, 52.05],
        bounds: {
          bottomLeft: [-1.5, 52.0],
          topRight: [-1.4, 52.1]
        }
      }
    })
    const mockDefra = configureMocks(mocks, createMockMapInstance())

    await loadModule()

    expect(mockDefra._mock).toHaveBeenCalledWith(
      MAP_ELEMENT_ID,
      expect.objectContaining({
        center: [-1.45, 52.05],
        bounds: [-1.5, 52.0, -1.4, 52.1]
      })
    )
  })

  it('adds the boundary source and layers when the map is ready', async () => {
    createMapElement({ existingBoundaryGeojson: validGeojson })
    const mapInstance = createMockMapInstance()
    const mockDefra = configureMocks(mocks, mapInstance)

    await loadModule()
    mockDefra._triggerReady()

    expect(mapInstance.addSource).toHaveBeenCalledWith('boundary', {
      type: 'geojson',
      data: {
        type: 'Feature',
        id: expect.any(String),
        geometry: validGeojson.features[0].geometry,
        properties: {}
      },
      tolerance: 0
    })
    expect(mapInstance.addLayer).toHaveBeenCalledWith({
      id: 'boundary-fill',
      type: 'fill',
      source: 'boundary',
      paint: {
        'fill-color': boundaryStrokeColor,
        'fill-opacity': boundaryFillOpacity
      }
    })
    expect(mapInstance.addLayer).toHaveBeenCalledWith({
      id: 'boundary-line',
      type: 'line',
      source: 'boundary',
      paint: {
        'line-color': boundaryStrokeColor,
        'line-width': boundaryLineWidth
      }
    })
  })

  it('waits for the style to finish loading before adding the boundary source', async () => {
    createMapElement({ existingBoundaryGeojson: validGeojson })
    const mapInstance = createMockMapInstance({ styleLoaded: false })
    const mockDefra = configureMocks(mocks, mapInstance)

    await loadModule()
    mockDefra._triggerReady()

    expect(mapInstance.addSource).not.toHaveBeenCalled()
    const styleDataCall = mapInstance.on.mock.calls.find(
      (c) => c[0] === 'styledata'
    )
    expect(styleDataCall).toBeTruthy()

    mapInstance.getStyle.mockReturnValue(loadedStyle)
    styleDataCall[1]()

    expect(mapInstance.addSource).toHaveBeenCalledWith(
      'boundary',
      expect.objectContaining({ type: 'geojson' })
    )
  })

  // styledata is a MapLibre GL JS map event: it fires whenever any part of the map's style changes or finishes loading (e.g. the style JSON loads, a source loads, a sprite/glyphs load). It's not a single-shot "style is fully ready" signal — it can fire multiple times as different pieces of the style come in.
  it('re-checks after every styledata event until the style is actually loaded', async () => {
    createMapElement({ existingBoundaryGeojson: validGeojson })
    const mapInstance = createMockMapInstance({ styleLoaded: false })
    const mockDefra = configureMocks(mocks, mapInstance)

    await loadModule()
    mockDefra._triggerReady()

    const styleDataCalls = () =>
      mapInstance.on.mock.calls.filter((c) => c[0] === 'styledata')
    expect(styleDataCalls()).toHaveLength(1)
    const onStyleData = styleDataCalls()[0][1]

    // Style still isn't loaded after the first 'styledata'
    onStyleData()
    expect(mapInstance.addSource).not.toHaveBeenCalled()

    // Now the style has finished loading
    mapInstance.getStyle.mockReturnValue(loadedStyle)
    onStyleData()

    expect(mapInstance.addSource).toHaveBeenCalledWith(
      'boundary',
      expect.objectContaining({ type: 'geojson' })
    )
  })

  it('re-adds the boundary source after a base map style switch clears it', async () => {
    createMapElement({ existingBoundaryGeojson: validGeojson })
    const mapInstance = createMockMapInstance()
    const mockDefra = configureMocks(mocks, mapInstance)

    await loadModule()
    mockDefra._triggerReady()
    expect(mapInstance.addSource).toHaveBeenCalledTimes(1)

    // Simulate switching the base map style: maplibre's setStyle() clears
    // the manually-added source, then 'styledata' fires again once the new
    // style has loaded.
    mapInstance.getSource.mockReturnValue(null)
    const onStyleData = mapInstance.on.mock.calls.find(
      (c) => c[0] === 'styledata'
    )[1]
    onStyleData()

    expect(mapInstance.addSource).toHaveBeenCalledTimes(2)
  })

  it('suppresses map tile errors', async () => {
    createMapElement({ existingBoundaryGeojson: validGeojson })
    const mapInstance = createMockMapInstance()
    const mockDefra = configureMocks(mocks, mapInstance)

    await loadModule()
    mockDefra._triggerReady()

    const errorCall = mapInstance.on.mock.calls.find((c) => c[0] === 'error')
    expect(errorCall).toBeTruthy()
    expect(() =>
      errorCall[1]({ error: new Error('tile load failed') })
    ).not.toThrow()
  })

  it('wires fill opacity on zoom with the EDP fill layer ids', async () => {
    createMapElement({ existingBoundaryGeojson: validGeojson })
    const mapInstance = createMockMapInstance()
    const mockDefra = configureMocks(mocks, mapInstance)

    await loadModule()
    mockDefra._triggerReady()

    expect(mapInstance.on).toHaveBeenCalledWith('zoomend', expect.any(Function))
    expect(mapInstance.on).toHaveBeenCalledWith('idle', expect.any(Function))
  })
})
