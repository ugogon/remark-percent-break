/**
 * @import {Construct, Effects, State, TokenizeContext, Code} from 'micromark-util-types'
 */

import {markdownLineEnding, markdownSpace} from 'micromark-util-character'
import {codes, types} from 'micromark-util-symbol'

/**
 * Create a micromark extension for percent-break syntax.
 * Recognizes lines starting with 5+ percent signs as thematic breaks.
 * Allows optional trailing attributes: %%%%% {.class}
 *
 * @returns {import('micromark-util-types').Extension}
 */
export function percentBreak() {
  return {
    flow: {
      [codes.percentSign]: percentBreakConstruct
    }
  }
}

/** @type {Construct} */
const percentBreakConstruct = {
  name: 'percentBreak',
  tokenize: tokenizePercentBreak
}

/**
 * Tokenize a percent-break thematic break.
 *
 * @this {TokenizeContext}
 * @param {Effects} effects
 * @param {State} ok
 * @param {State} nok
 * @returns {State}
 */
function tokenizePercentBreak(effects, ok, nok) {
  let percentCount = 0
  const self = this

  return start

  /**
   * Start of percent break.
   * ```markdown
   * > | %%%%%
   *     ^
   * ```
   * @type {State}
   */
  function start(code) {
    // Must start at beginning of line (no indentation allowed for simplicity)
    if (self.now().column !== 1) {
      return nok(code)
    }

    effects.enter('percentBreak')
    effects.enter('percentBreakSequence')
    return consumePercent(code)
  }

  /**
   * Consume percent signs.
   * @type {State}
   */
  function consumePercent(code) {
    if (code === codes.percentSign) {
      effects.consume(code)
      percentCount++
      return consumePercent
    }

    // Need at least 5 percent signs
    if (percentCount < 5) {
      return nok(code)
    }

    effects.exit('percentBreakSequence')

    // Check for optional whitespace and attributes
    if (markdownSpace(code)) {
      effects.enter('percentBreakWhitespace')
      return consumeWhitespace(code)
    }

    // Line ending or EOF - valid break without attributes
    if (code === codes.eof || markdownLineEnding(code)) {
      effects.exit('percentBreak')
      return ok(code)
    }

    // Anything else immediately after percents (like {) - check for attributes
    if (code === codes.leftCurlyBrace) {
      return startAttributes(code)
    }

    // Invalid - something else after the percent signs
    return nok(code)
  }

  /**
   * Consume whitespace after percent signs.
   * @type {State}
   */
  function consumeWhitespace(code) {
    if (markdownSpace(code)) {
      effects.consume(code)
      return consumeWhitespace
    }

    effects.exit('percentBreakWhitespace')

    // Line ending or EOF after whitespace - valid break
    if (code === codes.eof || markdownLineEnding(code)) {
      effects.exit('percentBreak')
      return ok(code)
    }

    // Start of attributes
    if (code === codes.leftCurlyBrace) {
      return startAttributes(code)
    }

    // Invalid content after whitespace
    return nok(code)
  }

  /**
   * Start consuming attributes { ... }
   * @type {State}
   */
  function startAttributes(code) {
    effects.enter('percentBreakAttributes')
    effects.enter('percentBreakAttributeMarker')
    effects.consume(code) // consume {
    effects.exit('percentBreakAttributeMarker')
    return beforeAttributeContent
  }

  /**
   * Before attribute content - check if empty or has content.
   * @type {State}
   */
  function beforeAttributeContent(code) {
    if (code === codes.eof || markdownLineEnding(code)) {
      // Unclosed brace - invalid
      return nok(code)
    }

    // Empty attributes {} - valid
    if (code === codes.rightCurlyBrace) {
      effects.enter('percentBreakAttributeMarker')
      effects.consume(code)
      effects.exit('percentBreakAttributeMarker')
      effects.exit('percentBreakAttributes')
      return afterAttributes
    }

    // Start content
    effects.enter('percentBreakAttributeContent')
    return consumeAttributeContent(code)
  }

  /**
   * Consume attribute content until closing brace.
   * @type {State}
   */
  function consumeAttributeContent(code) {
    if (code === codes.eof || markdownLineEnding(code)) {
      // Unclosed brace - invalid
      return nok(code)
    }

    if (code === codes.rightCurlyBrace) {
      effects.exit('percentBreakAttributeContent')
      effects.enter('percentBreakAttributeMarker')
      effects.consume(code) // consume }
      effects.exit('percentBreakAttributeMarker')
      effects.exit('percentBreakAttributes')
      return afterAttributes
    }

    effects.consume(code)
    return consumeAttributeContent
  }

  /**
   * After closing brace - only whitespace or line ending allowed.
   * @type {State}
   */
  function afterAttributes(code) {
    if (markdownSpace(code)) {
      effects.enter('percentBreakWhitespace')
      effects.consume(code)
      return trailingWhitespace
    }

    if (code === codes.eof || markdownLineEnding(code)) {
      effects.exit('percentBreak')
      return ok(code)
    }

    // Something after the closing brace that's not whitespace/newline
    return nok(code)
  }

  /**
   * Trailing whitespace after attributes.
   * @type {State}
   */
  function trailingWhitespace(code) {
    if (markdownSpace(code)) {
      effects.consume(code)
      return trailingWhitespace
    }

    effects.exit('percentBreakWhitespace')

    if (code === codes.eof || markdownLineEnding(code)) {
      effects.exit('percentBreak')
      return ok(code)
    }

    // Invalid content after attributes
    return nok(code)
  }
}

/**
 * Create HTML extension for percent-break.
 * @returns {import('micromark-util-types').HtmlExtension}
 */
export function percentBreakHtml() {
  /** @type {string} */
  let currentAttributes = ''

  return {
    enter: {
      percentBreak: enterPercentBreak
    },
    exit: {
      percentBreak: exitPercentBreak,
      percentBreakAttributeContent: exitAttributeContent
    }
  }

  /** @this {import('micromark-util-types').CompileContext} */
  function enterPercentBreak() {
    // Reset attributes for this percent break
    currentAttributes = ''
  }

  /**
   * @this {import('micromark-util-types').CompileContext}
   * @param {import('micromark-util-types').Token} token
   */
  function exitAttributeContent(token) {
    // Get the attribute content from the token
    currentAttributes = this.sliceSerialize(token)
  }

  /** @this {import('micromark-util-types').CompileContext} */
  function exitPercentBreak() {
    // Parse simple attributes for HTML output
    let attrString = ''
    if (currentAttributes && currentAttributes.trim()) {
      const parsed = parseSimpleAttributes(currentAttributes)
      if (parsed.id) {
        attrString += ` id="${escapeHtml(parsed.id)}"`
      }
      if (parsed.class) {
        attrString += ` class="${escapeHtml(parsed.class)}"`
      }
      for (const [key, value] of Object.entries(parsed.other)) {
        attrString += ` ${key}="${escapeHtml(value)}"`
      }
    }

    currentAttributes = ''
    this.tag(`<hr${attrString}>`)
    this.lineEndingIfNeeded()
  }
}

/**
 * Parse simple attribute string like "#id .class1 .class2 key=value"
 * @param {string} str
 * @returns {{id?: string, class?: string, other: Record<string, string>}}
 */
function parseSimpleAttributes(str) {
  const result = {other: {}}
  const regex = /(?:#([\w-]+))|(?:\.([\w-]+))|(?:([\w-:]+)(?:=(?:"([^"]*)"|'([^']*)'|([\w-]+)))?)/g
  let match

  while ((match = regex.exec(str)) !== null) {
    const [, id, cls, name, quotedDouble, quotedSingle, unquoted] = match
    if (id) {
      result.id = id
    } else if (cls) {
      result.class = result.class ? result.class + ' ' + cls : cls
    } else if (name) {
      result.other[name] = quotedDouble ?? quotedSingle ?? unquoted ?? ''
    }
  }

  return result
}

/**
 * Escape HTML special characters.
 * @param {string} str
 * @returns {string}
 */
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
