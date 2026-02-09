/**
 * @import {Options as ToMarkdownExtension, Handle as ToMarkdownHandle} from 'mdast-util-to-markdown'
 * @import {ThematicBreak} from 'mdast'
 */

/**
 * Create an extension for `mdast-util-to-markdown` to serialize percent-breaks.
 *
 * If a thematicBreak has data.percentBreak = true or data.mdastAttributes,
 * it will be serialized as %%%%% syntax. Otherwise, uses standard --- syntax.
 *
 * @returns {ToMarkdownExtension}
 */
export function percentBreakToMarkdown() {
  return {
    handlers: {
      thematicBreak: handleThematicBreak
    }
  }
}

/**
 * @type {ToMarkdownHandle}
 * @param {ThematicBreak & {children?: Array<{type: string, attributes?: Record<string, string>}>, data?: {percentBreak?: boolean, mdastAttributes?: Record<string, string>, hProperties?: Record<string, string>}}} node
 */
function handleThematicBreak(node, parent, state, info) {
  // Check if this is a percent-break (marked during parsing)
  const isPercentBreak = node.data?.percentBreak === true

  // If not a percent-break, use default thematic break syntax
  if (!isPercentBreak) {
    return '***'
  }

  // Serialize as percent-break
  let result = '%%%%%'

  // Get attributes from children (mdastAttributes nodes), data.mdastAttributes, or data.hProperties
  let attrs = null

  // Check for mdastAttributes child nodes first
  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      if (child.type === 'mdastAttributes' && child.attributes) {
        attrs = attrs || {}
        Object.assign(attrs, child.attributes)
      }
    }
  }

  // Fall back to data.mdastAttributes or data.hProperties
  if (!attrs) {
    attrs = node.data?.mdastAttributes || node.data?.hProperties
  }

  if (attrs && Object.keys(attrs).length > 0) {
    result += ' ' + serializeAttributes(attrs)
  }

  return result
}

/**
 * Serialize attributes to {#id .class key="value"} syntax
 * @param {Record<string, string>} attrs
 * @returns {string}
 */
function serializeAttributes(attrs) {
  const parts = []

  if (attrs.id) {
    parts.push('#' + attrs.id)
  }

  if (attrs.class) {
    const classes = attrs.class.split(/\s+/)
    for (const cls of classes) {
      if (cls) {
        parts.push('.' + cls)
      }
    }
  }

  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'id' || key === 'class') continue

    if (value === '' || value === true) {
      parts.push(key)
    } else {
      const escaped = String(value).replace(/"/g, '&quot;')
      parts.push(`${key}="${escaped}"`)
    }
  }

  if (parts.length === 0) {
    return ''
  }

  return '{' + parts.join(' ') + '}'
}
