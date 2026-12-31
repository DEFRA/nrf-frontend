import { within } from '@testing-library/dom'
import { loadPage } from './load-page.js'

/**
 * The page a table is on, and its caption.
 * @typedef {object} TableToLoad
 * @property {import('@hapi/hapi').Server} server
 * @property {string} requestUrl
 * @property {string} tableName
 */

/**
 * The text of each row of a table on a page, without its header row.
 * @param {TableToLoad} params tableName: the table's caption
 * @returns {Promise<string[][]>} the text of the cells on each row
 */
export const loadTableRows = async ({ server, requestUrl, tableName }) => {
  const document = await loadPage({ requestUrl, server })
  const table = within(document.body).getByRole('table', { name: tableName })
  const [, ...rows] = within(table).getAllByRole('row')
  return rows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent.trim())
  )
}
