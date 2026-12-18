import { boundaryGeojsonWithEdp } from './boundary-geojson.js'

export const quoteBoundarySession = {
  boundaryFailureReason: 'invalid-file',
  boundaryGeojson: { type: 'Polygon', coordinates: [] },
  drawnBoundaryGeojson: boundaryGeojsonWithEdp,
  pendingUploadId: 'test-upload-id',
  pendingUploadUrl: '/upload-and-scan/test-upload-id',
  uploadRejectionReason: 'wrong-file-type'
}
