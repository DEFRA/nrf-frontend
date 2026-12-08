const ukDateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric'
})

/**
 * The UK calendar day of an instant, so a certificate issued at 00:30 on
 * 1 September British Summer Time (23:30 on 31 August UTC) is dated the 1st
 * whatever time zone the server runs in.
 * @param {string | Date} value - an instant, e.g. an ISO 8601 timestamp
 * @returns {Date} midnight on that UK day in the process's time zone, for the date helpers in nrf-library
 */
export const toUkLocalDate = (value) => {
  const parts = Object.fromEntries(
    ukDateFormatter
      .formatToParts(new Date(value))
      .map(({ type, value: part }) => [type, Number(part)])
  )
  return new Date(parts.year, parts.month - 1, parts.day)
}
