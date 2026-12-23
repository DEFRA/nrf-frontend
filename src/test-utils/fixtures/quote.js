import { mockUser } from './mock-user.js'
import { boundaryGeometryWgs84Text } from './boundary-geojson.js'

export const originalNrlReference = 'NRL-654321'

export const malformedReference = 'not-a-reference'

// A number of housing units different from the saved quote's, for a change
export const changedHousingUnits = 50

// Housing units of a thousand or more, and the figure as a page or an email
// shows it, with a comma between the thousands
export const housingUnitsInThousands = 1200
export const housingUnitsInThousandsText = '1,200'

// The housing units on the original commitment certificate, and the figure as
// a page shows it
export const originalHousingUnits = housingUnitsInThousands
export const originalHousingUnitsText = housingUnitsInThousandsText

export const fullQuote = {
  reference: 'NRL-123456',
  boundary: {
    userInputType: 'upload',
    filename: 'site-plan.geojson'
  },
  housingUnits: '42',
  email: {
    address: 'test@example.com'
  },
  levyGbp: '£1500 - £3500',
  edps: [
    {
      edpId: 1,
      edpName: 'Norfolk Fens East',
      impact: {
        nitrogenTotal: {
          amount: 1.5,
          unit: 'mg/I TP',
          band: { min: 1, max: 2 }
        },
        phosphorusTotal: {
          amount: 0.8,
          unit: 'mg/I TP',
          band: { min: 1, max: 3 }
        }
      },
      levyGbp: { min: 1000, max: 2000 }
    },
    {
      edpId: 2,
      edpName: 'Broadland Rivers',
      impact: {
        nitrogenTotal: {
          amount: 2.1,
          unit: 'mg/I TP',
          band: { min: 2, max: 3 }
        },
        phosphorusTotal: {
          amount: 1.2,
          unit: 'mg/I TP',
          band: { min: 1, max: 2 }
        }
      },
      levyGbp: { min: 500, max: 1500 }
    }
  ]
}

/** A quote that has already been committed to, so it cannot be retrieved. */
export const committedQuote = {
  ...fullQuote,
  commitmentCertificateCreatedAt: '2026-01-15T10:00:00.000Z'
}

/** A quote that has been committed to, as the commitment certificate shows it. */
export const certificateQuote = {
  ...fullQuote,
  boundary: {
    ...fullQuote.boundary,
    geoJsonWgs84: boundaryGeometryWgs84Text
  },
  commitmentCertificateCreatedAt: '2026-09-01T10:00:00.000Z',
  developerFullName: 'Trevor Barker',
  user: { defraId: mockUser.sub, email: mockUser.email },
  organisation: {
    defraId: 'org-1',
    name: 'Greenfield Developments Ltd',
    relationshipType: 'agent'
  },
  address: {
    addressLine1: 'Development Road',
    addressLine2: '',
    townOrCity: 'Development',
    county: '',
    postcode: 'DV1 6RP'
  },
  edps: [
    {
      edpId: 1,
      edpName: 'Norfolk',
      levyGbp: {
        units: 120,
        amountExcludingVat: '4500.00',
        amountInflationAdjusted: '4725.50'
      }
    }
  ]
}
