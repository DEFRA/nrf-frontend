import { toUkLocalDate } from './index.js'

describe('#toUkLocalDate', () => {
  it.each([
    ['2026-09-01T10:00:00.000Z', [2026, 8, 1]],
    ['2026-08-31T23:30:00.000Z', [2026, 8, 1]],
    ['2026-08-31T22:59:59.000Z', [2026, 7, 31]],
    ['2026-12-31T23:30:00.000Z', [2026, 11, 31]],
    ['2027-01-01T00:00:00.000Z', [2027, 0, 1]]
  ])('should give %s as the UK day %j', (timestamp, [year, month, day]) => {
    expect(toUkLocalDate(timestamp)).toEqual(new Date(year, month, day))
  })

  it('should accept a Date', () => {
    expect(toUkLocalDate(new Date('2026-08-31T23:30:00.000Z'))).toEqual(
      new Date(2026, 8, 1)
    )
  })
})
