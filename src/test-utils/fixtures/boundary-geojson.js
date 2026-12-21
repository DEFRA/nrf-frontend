// The EDP_Id the boundary check reports for the EDP a fixture boundary lies in
export const edpId = 1

export const boundaryGeojson = {
  boundaryGeometryWgs84: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0]
            ]
          ]
        },
        properties: {}
      }
    ]
  },
  boundaryGeometryOriginal: {
    type: 'FeatureCollection',
    features: []
  },
  boundaryMetadata: {
    area: { hectares: 1.2, acres: 3.5 },
    perimeter: { kilometres: 14.15, miles: 9.3 },
    centre: [1.293485, 51.203493],
    bounds: {
      topLeft: [1.2933945, 51.0],
      topRight: [1.438556, 52.685168],
      bottomRight: [1.2978945, 50.586567],
      bottomLeft: [1.427283, 52.678713]
    }
  },
  intersectingEdps: [],
  intersectingExcludedAreas: []
}

// The bounds a map is given for the 0 to 1 square these boundaries draw, with
// half its width and height added each side
export const unitSquareMapBounds = {
  bottomLeft: [-0.5, -0.5],
  topRight: [1.5, 1.5]
}

export const boundaryGeojsonWithEdp = {
  boundaryGeometryWgs84: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 0]
            ]
          ]
        },
        properties: {}
      }
    ]
  },
  boundaryGeometryOriginal: {
    type: 'FeatureCollection',
    features: []
  },
  intersectingEdps: [
    {
      label: 'Kent Downs EDP',
      edpId,
      overlap_area_ha: 0.5,
      overlap_area_sqm: 5000.0,
      overlap_percentage: 25.0
    }
  ],
  intersectingExcludedAreas: [],
  boundaryMetadata: {
    area: {
      hectares: 1.2,
      acres: 3.5
    },
    perimeter: {
      kilometres: 14.15,
      miles: 9.3
    },
    centre: [1.293485, 51.203493], // lon, lat
    bounds: {
      topLeft: [1.2933945, 51.0],
      topRight: [1.438556, 52.685168],
      bottomRight: [1.2978945, 50.586567],
      bottomLeft: [1.427283, 52.678713]
    }
  }
}

const redrawnGeometry = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [2, 0],
            [2, 2],
            [0, 0]
          ]
        ]
      },
      properties: {}
    }
  ]
}

// An eligible boundary drawn differently from boundaryGeojsonWithEdp, the one
// a complete quote session saves, for a change that replaces it. Both
// geometries differ, as the backend looks up the LPAs from the original one.
export const redrawnBoundaryGeojsonWithEdp = {
  ...boundaryGeojsonWithEdp,
  boundaryGeometryWgs84: redrawnGeometry,
  boundaryGeometryOriginal: redrawnGeometry
}

export const boundaryGeojsonWithExcludedArea = {
  ...boundaryGeojson,
  // The impact assessor populates intersectingEdps even when an excluded
  // area intersects (the zones sit inside the EDP) — a non-empty
  // intersectingExcludedAreas is the sole ineligibility signal.
  intersectingEdps: [{ label: 'Norfolk EDP', edpId }],
  intersectingExcludedAreas: ['River Wensum Exclusion Zone']
}

export const boundaryGeojsonWithExcludedAreaAndCatchments = {
  ...boundaryGeojsonWithExcludedArea,
  intersectingEdps: [
    {
      label: 'Norfolk EDP',
      edpId,
      catchments: [
        { label: 'Catchment A' },
        { label: 'Catchment B' },
        { label: 'Catchment C' }
      ]
    }
  ]
}

// The boundary geometry as the backend returns it on a saved quote
// (quote.boundary.geoJsonWgs84): JSON text, not an object.
export const boundaryGeometryWgs84Text = JSON.stringify(
  boundaryGeojson.boundaryGeometryWgs84
)
