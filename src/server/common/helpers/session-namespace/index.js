/**
 * The functions for one session key.
 * @typedef {object} SessionNamespace
 * @property {(request: import('@hapi/hapi').Request) => void} init
 * @property {(request: import('@hapi/hapi').Request) => Record<string, unknown> | null} get
 * @property {(request: import('@hapi/hapi').Request, data: Record<string, unknown>, options?: { discard?: string[] }) => Record<string, unknown> | null} save
 * @property {(request: import('@hapi/hapi').Request) => void} clear
 */

/**
 * Creates the init, get, save and clear functions for one top-level session
 * key whose contents are checked against a closed Joi schema. `save` merges
 * into what is stored, first removing any keys named in `discard`.
 * @param {object} params
 * @param {string} params.key - top-level session key
 * @param {import('joi').ObjectSchema} params.schema - schema for the stored object
 * @returns {SessionNamespace} namespace functions
 */
export const createSessionNamespace = ({ key, schema }) => {
  const get = (request) => request.yar.get(key)

  return {
    init: (request) => request.yar.set(key, {}),
    get,
    save: (request, data, { discard = [] } = {}) => {
      const kept = Object.entries(get(request) ?? {}).filter(
        ([name]) => !discard.includes(name)
      )
      const { error, value } = schema.validate({
        ...Object.fromEntries(kept),
        ...data
      })
      if (error) {
        request.logger.error(
          error,
          `session namespace ${key}: invalid data on save`
        )
      }
      request.yar.set(key, value)
      return get(request)
    },
    clear: (request) => request.yar.clear(key)
  }
}
