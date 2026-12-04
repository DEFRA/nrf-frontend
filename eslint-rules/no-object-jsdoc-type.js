/**
 * Flags `object` (or `Object`) as a JSDoc type in `@param`, `@returns` and
 * `@property` tags, so callers get the fields rather than an opaque type. A
 * params container is allowed when its fields are documented as `name.field`,
 * as in `@param {object} params` followed by `@param {string} params.reference`.
 */

const TAG_PATTERN = /@(param|arg|argument|returns?|property|prop)\b/g
const NAME_PATTERN = /^\s*\[?([\w.$]+)/
const OBJECT_TYPE_PATTERN = /(^|[^\w.'"$])(object|Object)(?![\w'"$])/
const BARE_OBJECT_TYPES = new Set([
  'object',
  'Object',
  'object=',
  'Object=',
  'object?',
  'Object?'
])
const NAMED_TAGS = new Set(['param', 'arg', 'argument', 'property', 'prop'])

/**
 * @typedef {{ tag: string, type: string, name: string, index: number }} TagEntry
 */

/**
 * Reads a JSDoc type from the brace at `start` to its matching brace, so
 * nested shapes such as `{{ a: { b: string } }}` are read whole.
 * @param {string} text
 * @param {number} start - the index of the opening brace
 * @returns {{ type: string, end: number } | null} the type and the index after its closing brace
 */
const readBracedType = (text, start) => {
  let depth = 0
  for (let index = start; index < text.length; index++) {
    if (text[index] === '{') {
      depth++
    } else if (text[index] === '}') {
      depth--
      if (depth === 0) {
        return { type: text.slice(start + 1, index), end: index + 1 }
      }
    }
  }
  return null
}

/**
 * @param {string} commentText - the text of one JSDoc block
 * @param {RegExpExecArray} match - a tag found by TAG_PATTERN
 * @returns {TagEntry | null} null when the tag has no braced type
 */
const parseTag = (commentText, match) => {
  const [tagText, tag] = match
  const afterTag = match.index + tagText.length
  const typeStart = afterTag + commentText.slice(afterTag).search(/\S/)
  if (typeStart < afterTag || commentText[typeStart] !== '{') {
    return null
  }
  const braced = readBracedType(commentText, typeStart)
  if (!braced) {
    return null
  }
  const [, name = ''] = commentText.slice(braced.end).match(NAME_PATTERN) ?? []
  return { tag, type: braced.type, name, index: match.index }
}

/**
 * @param {string} commentText - the text of one JSDoc block
 * @returns {TagEntry[]}
 */
const parseTags = (commentText) =>
  [...commentText.matchAll(TAG_PATTERN)]
    .map((match) => parseTag(commentText, match))
    .filter(Boolean)

/**
 * A bare `object` param or property is a container when sibling tags document
 * its fields as `name.field`.
 * @param {{ tag: string, type: string, name: string }} entry
 * @param {Array<{ name: string }>} entries - every tag in the same block
 * @returns {boolean}
 */
const isDocumentedContainer = (entry, entries) =>
  NAMED_TAGS.has(entry.tag) &&
  BARE_OBJECT_TYPES.has(entry.type.replaceAll(/\s/g, '')) &&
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
    // A JSDoc block's text starts after its opening slash and asterisk
    const blockOpenerLength = '/*'.length

    const checkComments = () => {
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
          const offset = comment.range[0] + blockOpenerLength + entry.index
          context.report({
            loc: {
              start: sourceCode.getLocFromIndex(offset),
              end: sourceCode.getLocFromIndex(offset + `@${entry.tag}`.length)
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

    return { Program: checkComments }
  }
}

export const localPlugin = {
  rules: { 'no-object-jsdoc-type': noObjectJsdocType }
}
