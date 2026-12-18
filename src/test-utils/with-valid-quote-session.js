import { submitForm } from './submit-form.js'
import { startQuoteJourney } from './start-quote-journey.js'

export const withValidQuoteSession = async (server, requestUrl = null) => {
  const cookie = await startQuoteJourney({ server })
  if (!requestUrl) return cookie
  const { cookie: updatedCookie } = await submitForm({
    requestUrl,
    server,
    formData: {},
    cookie
  })
  return updatedCookie
}
