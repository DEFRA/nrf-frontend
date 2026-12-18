export const validGeojson = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-1.5, 52.0],
            [-1.4, 52.0],
            [-1.4, 52.1],
            [-1.5, 52.1],
            [-1.5, 52.0]
          ]
        ]
      },
      properties: {}
    }
  ]
}

// The Polygon geometry the draw page posts to the boundary check
export const drawnPolygon = validGeojson.features[0].geometry
