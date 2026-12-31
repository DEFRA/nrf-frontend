import {
  PANEL_ROOT_ID,
  SAVE_ACTION,
  buildPanelHtml,
  renderPanel,
  setSaveButtonDisabled
} from './boundary-info-panel.js'
import { logger } from '../../../logger/index.js'
import { postJson } from './post-json.js'
import { stopTileLoading } from './stop-tile-loading.js'

/**
 * What the draw page tracks about the boundary check: the latest result, whether
 * a check is running, and the MapLibre map once it is ready.
 * @typedef {object} BoundaryInfoState
 * @property {import('../../../../../server/common/types/boundary.js').BoundaryCheck | null} latestPayload
 * @property {boolean} checkInFlight
 * @property {import('maplibre-gl').Map | null} mapInstance
 */
import { ALL_LAYER_IDS } from '../../shared-helpers/datasets.js'

const PANEL_ID = 'boundaryInfo'
// Client-only reason: the check request never got a response (network
// failure, timeout, etc), so there's no backend failureReason to report.
const CHECK_REQUEST_ERROR_REASON = 'boundary_check_request_error'

/**
 * @param {{ status: 'success'|'fail', failureReason?: string }} params
 */
function pushBoundaryValidationEvent({ status, failureReason }) {
  window.dataLayer = window.dataLayer || []
  window.dataLayer.push({
    event: 'rlb_boundary_validation',
    rlb_option: 'draw',
    rlb_status: status,
    // dataLayer.push merges into GTM's persistent data model rather than
    // replacing it, so a stale rlb_failure_reason from a previous failed
    // check would otherwise leak into a later successful event unless it's
    // explicitly cleared here.
    rlb_failure_reason: status === 'fail' ? failureReason : undefined
  })
}
// The library's own Done button ('drawDone' -> 'im-c-map-button--draw-done')
// re-derives its disabled state from the plugin's vertex count each render,
// so toggling it via interactiveMap.toggleButtonState gets immediately
// reverted. Blocking the click in the capture phase (before it reaches the
// library's own bubble-phase handler) and dimming it via a body class is the
// only way to hold it disabled for the duration of an in-flight check.
const DONE_BUTTON_SELECTOR = '.im-c-map-button--draw-done'
const CHECKING_BODY_CLASS = 'app-draw-boundary-checking'

/**
 * Where to save the boundary, and the panel state it is in.
 * @typedef {object} SaveAndContinueParams
 * @property {string} saveAndContinueUrl
 * @property {string} csrfToken
 * @property {BoundaryInfoState} state
 */

/**
 * @param {SaveAndContinueParams} params
 */
async function submitSaveAndContinue({ saveAndContinueUrl, csrfToken, state }) {
  if (!saveAndContinueUrl || !state.latestPayload) {
    return
  }

  setSaveButtonDisabled(true)

  let response
  try {
    ;({ response } = await postJson(
      saveAndContinueUrl,
      {},
      { csrfToken, parseJson: false }
    ))
  } catch {
    setSaveButtonDisabled(false)
    return
  }

  if (response.redirected) {
    // Navigation is guaranteed from here, so it's safe to abort any tile
    // requests still in flight from panning/zooming while drawing — they'd
    // otherwise keep competing for the same-origin connection pool that the
    // destination page's own requests need.
    stopTileLoading(state.mapInstance, ALL_LAYER_IDS)
    window.location.assign(response.url)
    return
  }

  setSaveButtonDisabled(false)
}

/**
 * Where to check the boundary, and the panel state to update.
 * @typedef {object} BoundaryCheckParams
 * @property {string} checkUrl
 * @property {string} csrfToken
 * @property {BoundaryInfoState} state
 */

/**
 * @param {import('@defra/interactive-map').InteractiveMap} interactiveMap
 * @param {BoundaryCheckParams} params
 * @param {import('geojson').Feature} feature
 */
async function runBoundaryCheck(
  interactiveMap,
  { checkUrl, csrfToken, state },
  feature
) {
  if (state.checkInFlight) {
    return
  }
  state.checkInFlight = true
  document.body.classList.add(CHECKING_BODY_CLASS)

  state.latestPayload = null
  interactiveMap.showPanel(PANEL_ID)
  renderPanel({ summary: 'Checking boundary...' })

  try {
    const { response, payload } = await postJson(
      checkUrl,
      { geometry: feature?.geometry },
      { csrfToken }
    )

    if (!response.ok) {
      pushBoundaryValidationEvent({
        status: 'fail',
        failureReason: payload?.failureReason || CHECK_REQUEST_ERROR_REASON
      })
      renderPanel({
        error: payload?.error || 'An error occurred checking the boundary'
      })
      return
    }

    state.latestPayload = payload
    pushBoundaryValidationEvent({ status: 'success' })
    renderPanel({ results: payload })
  } catch {
    pushBoundaryValidationEvent({
      status: 'fail',
      failureReason: CHECK_REQUEST_ERROR_REASON
    })
    renderPanel({
      error: 'An error occurred checking the boundary'
    })
  } finally {
    state.checkInFlight = false
    document.body.classList.remove(CHECKING_BODY_CLASS)
  }
}

/**
 * @param {import('@defra/interactive-map').InteractiveMap} interactiveMap
 */
function onDrawModeStarted(interactiveMap) {
  setSaveButtonDisabled(true)
  interactiveMap.hidePanel(PANEL_ID)
}

/**
 * @param {import('@defra/interactive-map').InteractiveMap} interactiveMap
 */
function addBoundaryInfoPanel(interactiveMap) {
  interactiveMap.addPanel(PANEL_ID, {
    label: 'Boundary information',
    focus: false,
    html: buildPanelHtml(),
    // showLabel renders the library's own heading (also the panel's
    // aria-labelledby target) instead of a second, duplicate one in
    // buildPanelHtml - renderPanel toggles its visibility and moves focus to
    // it once a check completes.
    mobile: {
      slot: 'drawer',
      modal: false,
      open: false,
      dismissible: false,
      showLabel: true
    },
    tablet: {
      slot: 'right-bottom',
      modal: false,
      width: '340px',
      open: false,
      dismissible: false,
      showLabel: true
    },
    desktop: {
      slot: 'right-bottom',
      modal: false,
      width: '340px',
      open: false,
      dismissible: false,
      showLabel: true
    }
  })
}

/**
 * @param {BoundaryInfoState} state
 * @param {MouseEvent} clickEvent
 */
function onDoneClickCapture(state, clickEvent) {
  if (!state.checkInFlight) {
    return
  }
  if (clickEvent.target.closest(DONE_BUTTON_SELECTOR)) {
    clickEvent.preventDefault()
    clickEvent.stopImmediatePropagation()
  }
}

/**
 * @param {BoundaryInfoState} state
 * @param {{ saveAndContinueUrl: string, csrfToken: string }} params
 * @param {MouseEvent} clickEvent
 */
function onSaveClick(state, { saveAndContinueUrl, csrfToken }, clickEvent) {
  const button = clickEvent.target.closest(
    `#${PANEL_ROOT_ID} [data-boundary-action="${SAVE_ACTION}"]`
  )
  if (!button || button.disabled) {
    return
  }

  submitSaveAndContinue({ saveAndContinueUrl, csrfToken, state }).catch(
    (error) => {
      setSaveButtonDisabled(false)
      logger.error(error, 'Failed to save the boundary and continue')
    }
  )
}

/**
 * @param {import('@defra/interactive-map').InteractiveMap} interactiveMap
 * @param {BoundaryInfoState} state
 */
function onDrawCancelled(interactiveMap, state) {
  if (state.latestPayload) {
    setSaveButtonDisabled(false)
    interactiveMap.showPanel(PANEL_ID)
  }
}

/**
 * @param {import('@defra/interactive-map').InteractiveMap} interactiveMap
 * @param {BoundaryInfoState} state
 */
function onDrawDelete(interactiveMap, state) {
  state.latestPayload = null
  renderPanel({ summary: '' })
  interactiveMap.hidePanel(PANEL_ID)
}

/**
 * The URLs the panel posts to, and the token they need.
 * @typedef {object} BoundaryInfoUrls
 * @property {string} checkUrl
 * @property {string} csrfToken
 * @property {string} saveAndContinueUrl
 */

/**
 * @param {import('@defra/interactive-map').InteractiveMap} interactiveMap
 * @param {BoundaryInfoUrls} params
 */
export function wireBoundaryInfoPanel(
  interactiveMap,
  { checkUrl, csrfToken, saveAndContinueUrl }
) {
  const state = { latestPayload: null, checkInFlight: false, mapInstance: null }
  const runCheck = (feature) =>
    runBoundaryCheck(interactiveMap, { checkUrl, csrfToken, state }, feature)

  interactiveMap.on('map:ready', (mapReadyEvent) => {
    state.mapInstance = mapReadyEvent?.map ?? null
    addBoundaryInfoPanel(interactiveMap)
  })
  document.addEventListener('click', (clickEvent) =>
    onSaveClick(state, { saveAndContinueUrl, csrfToken }, clickEvent)
  )
  document.addEventListener(
    'click',
    (clickEvent) => onDoneClickCapture(state, clickEvent),
    true
  )
  interactiveMap.on('draw:created', runCheck)
  interactiveMap.on('draw:edited', runCheck)
  interactiveMap.on('draw:started', () => onDrawModeStarted(interactiveMap))
  interactiveMap.on('draw:editstart', () => onDrawModeStarted(interactiveMap))
  interactiveMap.on('draw:cancelled', () =>
    onDrawCancelled(interactiveMap, state)
  )
  interactiveMap.on('draw:delete', () => onDrawDelete(interactiveMap, state))

  return {
    checkExistingBoundary: runCheck
  }
}
