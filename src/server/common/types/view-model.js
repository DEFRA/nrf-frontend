// JSDoc typedefs for what page view models hand their templates. The module
// has no runtime code.

/**
 * A page's template context. Every page has a title; the other fields depend
 * on the page.
 * @typedef {{ pageTitle: string, pageHeading?: string, backLinkPath?: string, formData?: Record<string, unknown> } & Record<string, unknown>} ViewModel
 */

/**
 * @typedef {{ items: Array<{ href: string, text: string, visuallyHiddenText?: string }> }} SummaryListActions
 */

/**
 * @typedef {{ key: { text: string }, value: { text?: string, html?: string }, actions?: SummaryListActions }} SummaryListRow
 */

export {}
