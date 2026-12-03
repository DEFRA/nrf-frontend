/**
 * Flags `object` (or `Object`) as a JSDoc type in `@param`, `@returns` and
 * `@property` tags, so callers get the fields rather than an opaque type. A
 * params container is allowed when its fields are documented as `name.field`,
 * as in `@param {object} params` followed by `@param {string} params.reference`.
 */

const TAG_PATTERN =
  /@(param|arg|argument|returns?|property|prop)\s+\{((?:[^{}]|\{[^{}]*\})*)\}\s*(\[?[\w.$]+)?/g
const OBJECT_TYPE_PATTERN = /(^|[^\w.'"$])(object|Object)(?![\w'"$])/
const BARE_OBJECT_PATTERN = /^\s*(object|Object)\s*[=?]?\s*$/
const NAMED_TAGS = new Set(['param', 'arg', 'argument', 'property', 'prop'])

/**
 * @param {string | undefined} rawName
 * @returns {string}
 */
const tagName = (rawName) => (rawName ?? '').replace(/^\[/, '')

/**
 * @param {string} commentText - the text of one JSDoc block
 * @returns {Array<{ tag: string, type: string, name: string, index: number }>}
 */
const parseTags = (commentText) =>
  [...commentText.matchAll(TAG_PATTERN)].map((match) => ({
    tag: match[1],
    type: match[2],
    name: tagName(match[3]),
    index: match.index
  }))

/**
 * A bare `object` param or property is a container when sibling tags document
 * its fields as `name.field`.
 * @param {{ tag: string, type: string, name: string }} entry
 * @param {Array<{ name: string }>} entries - every tag in the same block
 * @returns {boolean}
 */
const isDocumentedContainer = (entry, entries) =>
  NAMED_TAGS.has(entry.tag) &&
  BARE_OBJECT_PATTERN.test(entry.type) &&
  entry.name !== '' &&
  entries.some((other) => other.name.startsWith(`${entry.name}.`))

/** @type {import('eslint').Rule.RuleModule} */
export const noObjectJsdocType = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow `object` as a JSDoc type unless it is a params container whose fields are documented'
    },
    schema: [],
    messages: {
      objectType:
        '`{{type}}` in @{{tag}} hides the fields. List them, e.g. `{ reference: string }`, or reference a @typedef. A params container is allowed when its fields are documented as `{{name}}.field`.'
    }
  },
  create(context) {
    const { sourceCode } = context
    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          if (comment.type !== 'Block' || !comment.value.startsWith('*')) {
            continue
          }
          const entries = parseTags(comment.value)
          for (const entry of entries) {
            if (
              !OBJECT_TYPE_PATTERN.test(entry.type) ||
              isDocumentedContainer(entry, entries)
            ) {
              continue
            }
            const offset = comment.range[0] + 2 + entry.index
            context.report({
              loc: {
                start: sourceCode.getLocFromIndex(offset),
                end: sourceCode.getLocFromIndex(offset + entry.tag.length + 1)
              },
              messageId: 'objectType',
              data: {
                type: entry.type.trim(),
                tag: entry.tag,
                name: entry.name || 'params'
              }
            })
          }
        }
      }
    }
  }
}

export const localPlugin = {
  rules: { 'no-object-jsdoc-type': noObjectJsdocType }
}
