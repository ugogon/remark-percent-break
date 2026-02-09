/**
 * @import {Extension as FromMarkdownExtension, Handle as FromMarkdownHandle, Token, CompileContext} from 'mdast-util-from-markdown'
 * @import {ThematicBreak} from 'mdast'
 */

/**
 * @typedef MdastAttributes
 * @property {'mdastAttributes'} type
 * @property {Record<string, string>} attributes
 * @property {string} value - The original source text
 * @property {import('unist').Position} [position]
 */

/**
 * Create an extension for `mdast-util-from-markdown` to handle percent-break.
 * Converts percentBreak tokens to thematicBreak nodes.
 *
 * If attributes are present (%%%%% {.class}), they are created as
 * mdastAttributes child nodes, which the remark-attributes plugin
 * will process and merge into hProperties.
 *
 * @returns {FromMarkdownExtension}
 */
export function percentBreakFromMarkdown() {
  return {
    enter: {
      percentBreak: enterPercentBreak,
      percentBreakAttributes: enterAttributes
    },
    exit: {
      percentBreak: exitPercentBreak,
      percentBreakAttributes: exitAttributes,
      percentBreakAttributeContent: exitAttributeContent
    }
  }
}

/**
 * @this {CompileContext}
 * @param {Token} token
 */
function enterPercentBreak(token) {
  // Create thematicBreak with children array for potential mdastAttributes
  // Mark with data.percentBreak so serialization uses %%%%% instead of ---
  /** @type {ThematicBreak & {children?: Array<MdastAttributes>, data?: {percentBreak?: boolean}}} */
  const node = {
    type: 'thematicBreak',
    // @ts-expect-error - thematicBreak doesn't normally have children
    children: [],
    data: {
      percentBreak: true
    }
  }

  this.enter(node, token)
}

/**
 * @this {CompileContext}
 * @param {Token} token
 */
function enterAttributes(token) {
  // Store the attributes token for position info
  this.data.percentBreakAttributesToken = token
}

/**
 * @this {CompileContext}
 * @param {Token} token
 */
function exitAttributeContent(token) {
  // Get the raw text content of the attribute content (without braces)
  const content = this.sliceSerialize(token)
  this.data.percentBreakAttributeContent = content
}

/**
 * @this {CompileContext}
 * @param {Token} token
 */
function exitAttributes(token) {
  const attributeContent = this.data.percentBreakAttributeContent || ''
  const attributesToken = /** @type {Token} */ (this.data.percentBreakAttributesToken)

  // Get the full attributes string including braces for the value
  const fullValue = this.sliceSerialize(token)

  // Parse the attribute content
  const attrs = parseAttributeString(attributeContent)

  // Only create mdastAttributes node if there are actual attributes
  if (Object.keys(attrs).length > 0 || attributeContent.trim() === '') {
    /** @type {MdastAttributes} */
    const attrNode = {
      type: 'mdastAttributes',
      attributes: attrs,
      value: fullValue
    }

    // Add position from the attributes token
    if (attributesToken.start && attributesToken.end) {
      attrNode.position = {
        start: {
          line: attributesToken.start.line,
          column: attributesToken.start.column,
          offset: attributesToken.start.offset
        },
        end: {
          line: attributesToken.end.line,
          column: attributesToken.end.column,
          offset: attributesToken.end.offset
        }
      }
    }

    // Add to the thematicBreak's children
    const thematicBreak = /** @type {ThematicBreak & {children: Array<MdastAttributes>}} */ (
      this.stack[this.stack.length - 1]
    )
    thematicBreak.children.push(attrNode)
  }

  // Clean up
  this.data.percentBreakAttributeContent = undefined
  this.data.percentBreakAttributesToken = undefined
}

/**
 * @this {CompileContext}
 * @param {Token} token
 */
function exitPercentBreak(token) {
  const node = /** @type {ThematicBreak & {children?: Array<MdastAttributes>}} */ (
    this.stack[this.stack.length - 1]
  )

  // If no children were added, remove the empty children array
  if (node.children && node.children.length === 0) {
    delete node.children
  }

  this.exit(token)
}

/**
 * Parse an attribute string like "#id .class1 .class2 key=value"
 * @param {string} str
 * @returns {Record<string, string>}
 */
function parseAttributeString(str) {
  /** @type {Record<string, string>} */
  const attrs = {}
  const regex = /(?:#([\w-]+))|(?:\.([\w-]+))|(?:([\w-:]+)(?:=(?:"([^"]*)"|'([^']*)'|([\w-]+)))?)/g
  let match

  while ((match = regex.exec(str)) !== null) {
    const [, id, cls, name, quotedDouble, quotedSingle, unquoted] = match
    if (id) {
      attrs.id = id
    } else if (cls) {
      attrs.class = attrs.class ? attrs.class + ' ' + cls : cls
    } else if (name) {
      attrs[name] = quotedDouble ?? quotedSingle ?? unquoted ?? ''
    }
  }

  return attrs
}
