import { getByRole } from '@testing-library/dom'

/**
 * The text of the page's main content, for a test that compares all of it.
 * @param {Document} document
 * @returns {string} one line for each line of text, without indents or blank lines
 */
export const getMainText = (document) =>
  getByRole(document, 'main')
    .textContent.split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
