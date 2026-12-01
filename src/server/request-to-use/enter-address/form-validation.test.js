import { describe, it, expect } from 'vitest'
import getSchema from './form-validation.js'

const postcode = 'DV1 6RP'
const postcodeNoSpace = 'DV16RP'

const validRequiredData = {
  formVariant: 'individual',
  addressLine1: '1 Development Road',
  townOrCity: 'Development',
  postcode
}

describe('enter address form validation', () => {
  describe('formVariant', () => {
    it.each(['individual', 'employee', 'agent'])(
      'passes for %s',
      (formVariant) => {
        const { error } = getSchema().validate({
          ...validRequiredData,
          formVariant,
          ...(formVariant === 'agent' && { fullName: 'Trevor Barker' })
        })
        expect(error).toBeUndefined()
      }
    )

    it('fails when absent', () => {
      const { formVariant, ...withoutVariant } = validRequiredData
      const { error } = getSchema().validate(withoutVariant)
      expect(error.details[0].message).toBe(
        'Enter the details for the request to use'
      )
    })

    it('fails for an unrecognised value', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        formVariant: 'someone-else'
      })
      expect(error.details[0].message).toBe(
        'Enter the details for the request to use'
      )
    })
  })

  describe('fullName', () => {
    it('passes when the variant is agent and a name is given', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        formVariant: 'agent',
        fullName: 'Trevor Barker'
      })
      expect(error).toBeUndefined()
    })

    it('fails with the full name error when the variant is agent and it is empty', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        formVariant: 'agent',
        fullName: ''
      })
      expect(error.details[0].message).toBe('Enter the full name')
    })

    it('fails with the full name error when the variant is agent and it is only spaces', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        formVariant: 'agent',
        fullName: '   '
      })
      expect(error.details[0].message).toBe('Enter the full name')
    })

    it('passes when the variant is not agent and no name is submitted', () => {
      const { error } = getSchema().validate(validRequiredData)
      expect(error).toBeUndefined()
    })

    it('passes when the variant is not agent and the name is empty', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        fullName: ''
      })
      expect(error).toBeUndefined()
    })
  })

  describe('addressLine1', () => {
    it('fails when empty', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        addressLine1: ''
      })
      expect(error.details[0].message).toBe(
        'Enter address line 1, typically the building and street'
      )
    })

    it('fails when longer than 255 characters', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        addressLine1: 'a'.repeat(256)
      })
      expect(error.details[0].message).toBe(
        'Address line 1 must be 255 characters or fewer'
      )
    })

    it('applies the length limit to the line once angle brackets are stripped', () => {
      const { error, value } = getSchema().validate({
        ...validRequiredData,
        addressLine1: `${'<'.repeat(10)}${'a'.repeat(250)}`
      })
      expect(error).toBeUndefined()
      expect(value.addressLine1).toBe('a'.repeat(250))
    })
  })

  describe('townOrCity', () => {
    it('fails when empty', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        townOrCity: ''
      })
      expect(error.details[0].message).toBe('Enter town or city')
    })
  })

  describe('postcode', () => {
    it.each([
      ['lower case', 'dv1 6rp', postcode],
      ['upper case', postcode, postcode],
      ['no spaces', postcodeNoSpace, postcodeNoSpace],
      ['a space in the wrong place', 'AB12C D', 'AB12CD'],
      ['several misplaced spaces', 'D V16 RP', postcodeNoSpace],
      ['extra spaces at both ends', `  ${postcode}  `, postcode],
      ['extra spaces in the middle', 'DV1   6RP', postcode],
      ['hyphens', 'DV1-6RP', postcodeNoSpace],
      ['brackets', '(DV1) 6RP', postcode],
      ['full stops', 'DV1.6RP', postcodeNoSpace],
      ['digits before letters', '123ABC', '123ABC'],
      ['the longest accepted, 8 characters', 'ABCD 123', 'ABCD 123']
    ])('accepts a postcode with %s', (_, postcode, normalised) => {
      const { error, value } = getSchema().validate({
        ...validRequiredData,
        postcode
      })
      expect(error).toBeUndefined()
      expect(value.postcode).toBe(normalised)
    })

    it.each([
      ['empty', ''],
      ['spaces only', '   ']
    ])(
      'fails with the empty-field error when the postcode is %s',
      (_, postcode) => {
        const { error } = getSchema().validate(
          { ...validRequiredData, postcode },
          { abortEarly: false }
        )
        expect(error.details).toHaveLength(1)
        expect(error.details[0].message).toBe('Enter postcode')
      }
    )

    it.each([
      ['punctuation only', '-.-'],
      ['exclamation marks only', '!!!!!'],
      ['a hyphen between spaces', ' - '],
      ['more punctuation than the length limit', '!!!!!!!!!!!'],
      ['letters only', 'DDDD'],
      ['letters only, longer than the length limit', 'DDDDDDDDD'],
      ['digits only', '12345'],
      ['letters and a space only', 'DD DD']
    ])('fails with the format error when the postcode is %s', (_, postcode) => {
      const { error } = getSchema().validate(
        { ...validRequiredData, postcode },
        { abortEarly: false }
      )
      expect(error.details).toHaveLength(1)
      expect(error.details[0].message).toBe('Enter a full UK postcode')
    })

    it.each([
      ['a valid postcode and extra text', 'SW1A 1AA EXTRA'],
      ['ten letters or digits', 'ABCDEFGH12']
    ])(
      'fails when the postcode is longer than 8 characters after normalising: %s',
      (_, postcode) => {
        const { error } = getSchema().validate(
          { ...validRequiredData, postcode },
          { abortEarly: false }
        )
        expect(error.details).toHaveLength(1)
        expect(error.details[0].message).toBe(
          'Postcode must be 8 characters or fewer'
        )
      }
    )
  })

  describe('optional fields', () => {
    it('passes when address line 2 and county are absent', () => {
      const { error } = getSchema().validate(validRequiredData)
      expect(error).toBeUndefined()
    })

    it('passes when address line 2 and county are empty strings', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        addressLine2: '',
        county: ''
      })
      expect(error).toBeUndefined()
    })

    it('passes when address line 2 and county have values', () => {
      const { error } = getSchema().validate({
        ...validRequiredData,
        addressLine2: 'Building 2',
        county: 'Devonshire'
      })
      expect(error).toBeUndefined()
    })
  })

  describe('markup', () => {
    it('strips angle brackets from every text field', () => {
      const { value } = getSchema().validate({
        ...validRequiredData,
        formVariant: 'agent',
        fullName: '<b>Trevor</b>',
        addressLine1: '<script>1 Development Road',
        addressLine2: 'Building <2>',
        townOrCity: 'Development>',
        county: '<Devonshire'
      })

      expect(value).toMatchObject({
        fullName: 'bTrevor/b',
        addressLine1: 'script1 Development Road',
        addressLine2: 'Building 2',
        townOrCity: 'Development',
        county: 'Devonshire'
      })
    })

    it.each([
      ['fullName', 'Enter the full name'],
      [
        'addressLine1',
        'Enter address line 1, typically the building and street'
      ],
      ['townOrCity', 'Enter town or city']
    ])(
      'fails %s with its required error when it is only angle brackets',
      (field, message) => {
        const { error } = getSchema().validate({
          ...validRequiredData,
          formVariant: 'agent',
          fullName: 'Trevor Barker',
          [field]: '<>'
        })

        expect(error.message).toBe(message)
      }
    )
  })
})
