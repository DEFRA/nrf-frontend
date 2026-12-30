import { basename } from 'node:path'
import { getMainText } from '../../../../../test-utils/get-main-text.js'
import { loadPage } from '../../../../../test-utils/load-page.js'
import { mockReadQuote } from '../../../../../test-utils/mock-get-quote.js'
import { setupSignedInTestServer } from '../../../../../test-utils/setup-signed-in-test-server.js'
import { withTemplateVersion } from '../../../../../test-utils/with-template-version.js'
import {
  certificateQuote,
  individualCertificateQuote
} from '../../../../../test-utils/fixtures/quote.js'

// The number in this folder's name, so that this test keeps testing this
// version when a later one is current, and a copy of the folder tests the copy
const templateVersion = Number(basename(import.meta.dirname).slice(1))

const businessNameLine = `Business name: ${certificateQuote.commitmentCertificate.organisationName}`

// The whole certificate, word for word: it must read the same however the
// code around it changes. Details the page shows as they were saved come from
// the fixture; those it formats are typed here
const wording = `Nature restoration levy – commitment certificate
Contents
Details of the relevant development
Environmental Delivery Plan (EDP)
Nature restoration levy amount
Commitment details
Get help with the nature restoration levy
Share this certificate with your local planning authority
Use your print option to save as a PDF or print this certificate.
Save as a PDF or print this certificate to send as part of your planning application.
Save or print this certificate
Full name: ${certificateQuote.developerFullName}
${businessNameLine}
Address: Development Road, Development, DV1 6RP
NRL reference: ${certificateQuote.reference}
Date of issue: 1 September 2026
Expiry date: 1 March 2027
Details of the relevant development
The relevant development is planned to have housing with a total of 120 units.
Red line boundary
Environmental Delivery Plan (EDP)
${certificateQuote.edps[0].edpName}.
Nature restoration levy amount
Provisional nature restoration levy amount
£4,500 (plus VAT)
The provisional amount is calculated from the charging schedule in the relevant EDP.
Inflation-adjusted nature restoration levy amount
£4,725.50 (plus VAT)
The inflation-adjusted amount shows the indicative levy amount for the year this commitment was issued.
Inflation adjustments will continue to apply until the total levy amount has been paid.
Commitment details
This commitment may be relied upon through the planning application process to disapply the relevant environmental obligations that would otherwise have arisen because of the environmental impact of the development.
For the purposes of this commitment, that obligation is the requirement to carry out a habitats regulations assessment in respect of nutrient pollution, specifically the wastewater, surface water runoff or both from new dwellinghouses (including flats), affecting one or more of the following: the Broads Special Area of Conservation, the Broadland Ramsar and the River Wensum Special Area of Conservation, under the Habitats Regulations 2017.
All other environmental impacts of the development will need to be addressed through other environmental assessment processes such as a habitats regulations assessment (opens in new tab).
What this commitment enables
For the purposes of section 72 of the Planning and Infrastructure Act 2025, this certificate confirms you have committed to pay the nature restoration levy.
A local planning authority will accept this commitment certificate as part of any planning and decision-making processes, provided the details that were given to inform this commitment cover the relevant development for which a planning application is made.
Your commitment will expire after 6 months from the date of issue stated above, unless an application for planning permission is made.
Read our guidance on cancelling your commitment (opens in new tab) and the options available to you.
Planning conditions to be imposed
Regulation 5 of the nature restoration levy regulations ("Levy Regulations") 2026, requires the local planning authority to impose the statutory pre-commencement planning condition, requiring payment of the levy in full or the first instalment prior to commencement. This applies to any grant of permission relying on a commitment to pay the nature restoration levy.
In accordance with the requirements of the Environmental Delivery Plan set out above the local planning authority may be required to impose additional conditions as conservation measures where relevant.
Planning conditions to be imposed
Planning condition
Condition to be imposed*
Statutory Nature Restoration Levy Condition
Development must not begin before either: liability to pay the levy is discharged, or if the levy is to be paid by instalments, liability to pay the first instalment is discharged.
Non-mains drainage (where relevant)
The development shall not be occupied unless a package treatment plant is installed on the site and operational to manage foul water; with operating efficiency rates achieving a discharge concentration of 5mg/l for Total Phosphorus and 27 mg/l for Total Nitrogen or lower, that will be maintained thereafter for the lifetime of the development.
*Planning decision-makers may make limited and reasonable amendments to planning conditions (with the exception of the statutory pre-commencement condition), to ensure conditions are operable for specific developments providing the intended outcome is maintained.
See guidance for local planning authorities on handling commitment certificates throughout the planning process (opens in new tab)
Get help with the nature restoration levy
If you need help with the nature restoration levy, contact Natural England.
Email: enquiries@naturalengland.org.uk
Telephone: 0300 060 3900
Monday to Friday, 10am to 4pm, except bank holidays
Find out about call charges (opens in new tab)`

describe(`Commitment certificate version ${templateVersion}`, () => {
  const { getServer, signIn, mswServer } = setupSignedInTestServer()

  /**
   * @param {typeof certificateQuote | typeof individualCertificateQuote} quote
   * @returns {Promise<Document>} the quote's certificate at this version, opened by its owner
   */
  const load = async (quote) => {
    const { cookie } = await signIn()
    mockReadQuote(mswServer, withTemplateVersion({ quote, templateVersion }))
    return loadPage({
      requestUrl: `/request-to-use/commitment-certificate/${quote.reference}`,
      server: getServer(),
      cookie
    })
  }

  it('should show an agent or employee every word and figure', async () => {
    const document = await load(certificateQuote)

    expect(getMainText(document)).toBe(wording)
  })

  it('should show an individual the same without a business name', async () => {
    const document = await load(individualCertificateQuote)

    expect(getMainText(document)).toBe(
      wording.replace(`${businessNameLine}\n`, '')
    )
  })
})
