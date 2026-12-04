export const originalNrlReference = 'NRL-654321'

export const malformedReference = 'not-a-reference'

// A number of housing units different from the saved quote's, for a change
export const changedHousingUnits = 50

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
      edpId: 'EDP-001',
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
      edpId: 'EDP-002',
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
