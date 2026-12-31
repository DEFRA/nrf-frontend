import getViewModelV1 from './v1/get-view-model.js'

/**
 * A version of the certificate's wording: its template, and the view model
 * that feeds it.
 * @typedef {object} TemplateVersion
 * @property {string} template - the view's path
 * @property {typeof getViewModelV1} getViewModel
 */

// Sent with each request to use, and saved with the certificate it creates.
// To change the wording, copy the latest version's folder, edit the copy, add
// it below and make it the current one
export const currentTemplateVersion = 1

/**
 * Every version there has been. One is never removed, because certificates
 * created with it are still shown with it.
 * @type {Map<number, TemplateVersion>}
 */
export const templateVersions = new Map([
  [
    1,
    {
      template: 'request-to-use/commitment-certificate/versions/v1/index',
      getViewModel: getViewModelV1
    }
  ]
])
