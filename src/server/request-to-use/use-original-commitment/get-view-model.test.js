import { describe, it, expect } from 'vitest'
import getViewModel from './get-view-model.js'
import { useOriginalCommitmentPageHeading } from '../../../test-utils/fixtures/page-titles.js'
import {
  originalHousingUnits,
  originalHousingUnitsText,
  originalNrlReference
} from '../../../test-utils/fixtures/quote.js'

const enterOriginalReferencePath = '/request-to-use/original-reference'

describe('use-original-commitment getViewModel', () => {
  it('should use the heading in the title', () => {
    const viewModel = getViewModel()

    expect(viewModel.pageHeading).toBe(useOriginalCommitmentPageHeading)
    expect(viewModel.pageTitle).toContain(useOriginalCommitmentPageHeading)
  })

  it('should link back to the enter the original reference page', () => {
    expect(getViewModel().backLinkPath).toBe(enterOriginalReferencePath)
  })

  it('should show the saved reference in upper case and the saved housing units with a thousands separator', () => {
    const viewModel = getViewModel({
      session: {
        requestToUse: {
          originalNrlReference: originalNrlReference.toLowerCase(),
          originalHousingUnits
        }
      }
    })

    expect(viewModel.originalReference).toBe(originalNrlReference)
    expect(viewModel.originalHousingUnits).toBe(originalHousingUnitsText)
  })

  it.each([
    { scenario: 'there is no session data', input: undefined },
    {
      scenario: 'neither the reference nor the housing units is saved',
      input: { session: { requestToUse: {} } }
    }
  ])(
    'should leave the reference and the housing units out when $scenario',
    ({ input }) => {
      const viewModel = getViewModel(input)

      expect(viewModel.originalReference).toBeUndefined()
      expect(viewModel.originalHousingUnits).toBeUndefined()
    }
  )
})
