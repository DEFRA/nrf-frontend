import { mockUser } from './mock-user.js'
import { boundaryGeometryWgs84Text } from './boundary-geojson.js'
import { withTemplateVersion } from '../with-template-version.js'

export const originalNrlReference = 'NRL-654321'

export const malformedReference = 'not-a-reference'

// A number of housing units different from the saved quote's, for a change
export const changedHousingUnits = 50

// A figure of a thousand or more housing units, and the figure as a page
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
          unit: 'kg/yr'
        },
        phosphorusTotal: {
          amount: 0.8,
          unit: 'kg/yr'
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
          unit: 'kg/yr'
        },
        phosphorusTotal: {
          amount: 1.2,
          unit: 'kg/yr'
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

// The version of the certificate's wording that a new certificate is given
export const certificateTemplateVersion = 1

/**
 * A quote that has been committed to, as the commitment certificate shows it.
 * The organisation was renamed after the certificate was created.
 */
export const certificateQuote = {
  ...fullQuote,
  boundary: {
    ...fullQuote.boundary,
    geoJsonWgs84: boundaryGeometryWgs84Text
  },
  commitmentCertificateCreatedAt: '2026-09-01T10:00:00.000Z',
  commitmentCertificate: {
    templateVersion: certificateTemplateVersion,
    expiresOn: '2027-03-01',
    organisationName: 'Greenfield Developments Ltd'
  },
  developerFullName: 'Trevor Barker',
  user: { defraId: mockUser.sub, email: mockUser.email },
  organisation: {
    defraId: 'org-1',
    name: 'Greenfield Homes Ltd',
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
      edpName: 'Norfolk Broads Environmental Delivery Plan',
      levyGbp: {
        units: 120,
        amountExcludingVat: '4500.00',
        amountInflationAdjusted: '4725.50'
      }
    }
  ]
}

/** A certificate for an individual, who has no organisation. */
export const individualCertificateQuote = {
  ...certificateQuote,
  organisation: null,
  commitmentCertificate: {
    ...certificateQuote.commitmentCertificate,
    organisationName: null
  }
}

// A template version the frontend does not have
export const unknownTemplateVersion = 99

export const unknownVersionCertificateQuote = withTemplateVersion({
  quote: certificateQuote,
  templateVersion: unknownTemplateVersion
})
