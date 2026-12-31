/**
 * A row's Change link.
 * @typedef {object} ChangeLink
 * @property {string} href
 * @property {string} text
 * @property {string} visuallyHiddenText
 */

/**
 * Summary list row actions for one row's Change link.
 * @param {string} visuallyHiddenText - row name announced to screen readers
 * @param {string} href - the page that changes this answer
 * @returns {{ items: Array<ChangeLink> }} the row's actions
 */
export const changeAction = (visuallyHiddenText, href) => ({
  items: [{ href, text: 'Change', visuallyHiddenText }]
})
