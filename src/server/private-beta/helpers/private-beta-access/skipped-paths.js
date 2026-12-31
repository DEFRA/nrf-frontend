import { config } from '../../../../config/config.js'
import {
  AUTH_SIGN_IN_PATH,
  AUTH_SIGN_OUT_PATH,
  CHANGE_ORGANISATION_PATH,
  RETURN_PATH,
  SIGNED_OUT_PATH
} from '../../../auth/auth-urls.js'
import { COOKIE_ROUTE } from '../../../cookies/helpers/constants.js'
import { routePath as impactAssessorMapPath } from '../../../impact-assessor-map/route-path.js'
import { routePath as osBaseMapPath } from '../../../os-base-map/route-path.js'
import { routePath as osNamesSearchPath } from '../../../os-names-search/route-path.js'
import { routePath as accessPagePath } from '../../signup/route-path.js'

// Never gated: the access page itself, what the platform probes, and the
// sign-in handshake, which must finish even when access runs out mid-flow
const SKIPPED_PATHS = new Set([
  accessPagePath,
  '/favicon.ico',
  '/health',
  '/version',
  AUTH_SIGN_IN_PATH,
  AUTH_SIGN_OUT_PATH,
  CHANGE_ORGANISATION_PATH,
  RETURN_PATH,
  SIGNED_OUT_PATH,
  // A service call with its own API key, made with no browser session
  '/admin/tile-cache'
])

const MAP_PATHS = [impactAssessorMapPath, osBaseMapPath]

// Requests a page makes for data. A user cannot be sent back to one, so it
// must not replace the page they asked for.
const DATA_PATHS = ['/api/browser-logs', osNamesSearchPath, ...MAP_PATHS]

/**
 * @param {{ path: string, parent: string }} params
 * @returns {boolean} whether the path is the parent or lies under it
 */
const isUnder = ({ path, parent }) =>
  path === parent || path.startsWith(`${parent}/`)

/**
 * Whether a request is the cookie form's submit. A page can still show the
 * banner once access has run out, so the submit must pass: it sets only the
 * browser's own cookie, and the page it sends the browser back to is gated like
 * any other request.
 * @param {import('@hapi/hapi').Request} request
 * @returns {boolean}
 */
const isCookieChoiceSubmit = (request) =>
  request.method === 'post' && request.path === COOKIE_ROUTE

/**
 * Whether a request needs no invited email address.
 * @param {import('@hapi/hapi').Request} request
 * @returns {boolean}
 */
export const isSkipped = (request) =>
  SKIPPED_PATHS.has(request.path) ||
  isCookieChoiceSubmit(request) ||
  request.path.startsWith(`${config.get('assetPath')}/`)

/**
 * Whether a request is for part of a map, such as a tile. A browser may cache
 * the response, so it must not carry a cookie.
 * @param {import('@hapi/hapi').Request} request
 * @returns {boolean}
 */
export const isMapRequest = (request) =>
  MAP_PATHS.some((parent) => isUnder({ path: request.path, parent }))

/**
 * Whether a request is for a page the user can be sent back to: not one a
 * page makes for data, and either a GET or a submit to a path that also
 * serves a page.
 * @param {import('@hapi/hapi').Request} request
 * @returns {boolean}
 */
export const isPageRequest = (request) =>
  !DATA_PATHS.some((parent) => isUnder({ path: request.path, parent })) &&
  (request.method === 'get' ||
    Boolean(request.server.match('get', request.path)))
