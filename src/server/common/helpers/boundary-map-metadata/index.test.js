import { getBoundaryMapMetadata } from './index.js'
import {
  combinedMapBounds,
  farPolygonGeometry,
  polygonGeometry,
  polygonMapBounds
} from '../../../../test-utils/fixtures/boundary-geometries.js'

describe('#getBoundaryMapMetadata', () => {
  it.each([
    ['a polygon', polygonGeometry, polygonMapBounds],
    [
      'every polygon of a multipolygon',
      {
        type: 'MultiPolygon',
        coordinates: [
          polygonGeometry.coordinates,
          farPolygonGeometry.coordinates
        ]
      },
      combinedMapBounds
    ],
    [
      'a feature collection',
      {
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', geometry: polygonGeometry, properties: {} },
          { type: 'Feature', geometry: farPolygonGeometry, properties: {} }
        ]
      },
      combinedMapBounds
    ],
    [
      'a feature',
      { type: 'Feature', geometry: polygonGeometry, properties: {} },
      polygonMapBounds
    ],
    [
      'a geometry collection',
      { type: 'GeometryCollection', geometries: [polygonGeometry] },
      polygonMapBounds
    ],
    [
      'positions that have an altitude',
      {
        type: 'Polygon',
        coordinates: [
          polygonGeometry.coordinates[0].map((position) => [...position, 30])
        ]
      },
      polygonMapBounds
    ]
  ])(
    'should add room around the bounds of %s',
    (_description, geometry, bounds) => {
      expect(getBoundaryMapMetadata({ geometry })).toEqual({ bounds })
    }
  )

  it('should handle a boundary with a very large number of vertices', () => {
    const vertexCount = 300_000
    const ring = Array.from({ length: vertexCount }, (_, index) => [
      1 + index / vertexCount,
      52 + index / vertexCount
    ])

    const { bounds } = getBoundaryMapMetadata({
      geometry: { type: 'Polygon', coordinates: [ring] }
    })

    expect(bounds.bottomLeft[0]).toBeCloseTo(0.5, 4)
    expect(bounds.bottomLeft[1]).toBeCloseTo(51.5, 4)
    expect(bounds.topRight[0]).toBeCloseTo(2.5, 4)
    expect(bounds.topRight[1]).toBeCloseTo(53.5, 4)
  })

  it('should keep the metadata from the boundary check and replace its bounds', () => {
    const boundaryMetadata = {
      area: { hectares: 1.2, acres: 3.5 },
      centre: [1.5, 53],
      bounds: { topLeft: [9, 9], bottomRight: [9, 9] }
    }

    expect(
      getBoundaryMapMetadata({
        geometry: polygonGeometry,
        boundaryMetadata
      })
    ).toEqual({
      area: { hectares: 1.2, acres: 3.5 },
      centre: [1.5, 53],
      bounds: polygonMapBounds
    })
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    [
      'a feature collection with no features',
      { type: 'FeatureCollection', features: [] }
    ],
    [
      'a feature with no geometry',
      { type: 'Feature', geometry: null, properties: {} }
    ],
    [
      'a position with only one number',
      { type: 'Polygon', coordinates: [[[1]]] }
    ]
  ])(
    'should return the metadata it was given for %s',
    (_description, geometry) => {
      const boundaryMetadata = { centre: [1.5, 53] }

      expect(getBoundaryMapMetadata({ geometry, boundaryMetadata })).toBe(
        boundaryMetadata
      )
    }
  )

  it('should return null when there is neither a boundary nor metadata', () => {
    expect(getBoundaryMapMetadata({ geometry: null })).toBeNull()
  })
})
