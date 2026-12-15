// Small WGS84 geometries with their map bounds, for tests of code that reads a
// boundary's positions. The values are binary fractions, so the bounds are exact.

export const polygonGeometry = {
  type: 'Polygon',
  coordinates: [
    [
      [1, 52],
      [2, 52],
      [2, 54],
      [1, 54],
      [1, 52]
    ]
  ]
}

// polygonGeometry's own bounds, with half its width and height added each side
export const polygonMapBounds = {
  bottomLeft: [0.5, 51],
  topRight: [2.5, 55]
}

export const farPolygonGeometry = {
  type: 'Polygon',
  coordinates: [
    [
      [0, 50],
      [1, 50],
      [1, 51],
      [0, 50]
    ]
  ]
}

// The same, for polygonGeometry and farPolygonGeometry together
export const combinedMapBounds = {
  bottomLeft: [-1, 48],
  topRight: [3, 56]
}
