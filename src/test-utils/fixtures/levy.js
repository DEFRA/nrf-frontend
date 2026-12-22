import { boundaryGeojsonWithEdp } from './boundary-geojson.js'

// The levy endpoint's response for the EDP of boundaryGeojsonWithEdp
export const recalculatedLevy = {
  edpId: boundaryGeojsonWithEdp.intersectingEdps[0].edpId,
  edpName: boundaryGeojsonWithEdp.intersectingEdps[0].label,
  calculationDate: '2026-10-14T09:30:00Z',
  provisionalAmount: 26750,
  inflationAdjustedAmount: 27123.5,
  originalBaseAmount: 26750,
  baseChargePerUnit: 2675,
  originalBaseChargePerUnit: 2675,
  calculatorVersion: 1,
  units: 10
}

const {
  edpId: _edpId,
  edpName: _edpName,
  ...levyFieldsWithoutEdp
} = recalculatedLevy

// A levy saved by a release from before the levy endpoint returned the EDP
export const levyWithoutEdp = levyFieldsWithoutEdp
