/**
 * @import {Root} from 'mdast'
 * @import {Processor} from 'unified'
 */

import {percentBreak} from './micromark-syntax.js'
import {percentBreakFromMarkdown} from './mdast-from-markdown.js'
import {percentBreakToMarkdown} from './mdast-to-markdown.js'

// Re-export for direct usage
export {percentBreak} from './micromark-syntax.js'
export {percentBreakHtml} from './micromark-syntax.js'
export {percentBreakFromMarkdown} from './mdast-from-markdown.js'
export {percentBreakToMarkdown} from './mdast-to-markdown.js'

/**
 * Remark plugin for percent-break thematic breaks.
 *
 * Recognizes lines starting with 5 or more percent signs as thematic breaks:
 *
 * ```markdown
 * %%%%%
 * %%%%%%%%%%%%%%
 * %%%%% {.class}
 * %%%%% {#id .class data-value="test"}
 * ```
 *
 * When used with remark-attributes, the attributes will be automatically
 * converted to hProperties:
 *
 * ```markdown
 * %%%%%%%%%%%%% {.fancy-divider}
 * ```
 *
 * Becomes: `<hr class="fancy-divider">`
 *
 * The attributes are stored in `node.data.mdastAttributes` which is the
 * standard format that remark-attributes expects for code blocks, so it
 * will be picked up automatically.
 *
 * @returns {undefined}
 */
export default function remarkPercentBreak() {
  // @ts-expect-error - TS doesn't understand `this` in plugin context
  const self = /** @type {Processor<Root>} */ (this)
  const data = self.data()

  // Add micromark extension for parsing
  const micromarkExtensions = data.micromarkExtensions || (data.micromarkExtensions = [])
  micromarkExtensions.push(percentBreak())

  // Add mdast extension for tree conversion
  const fromMarkdownExtensions = data.fromMarkdownExtensions || (data.fromMarkdownExtensions = [])
  fromMarkdownExtensions.push(percentBreakFromMarkdown())

  // Add mdast extension for serialization
  const toMarkdownExtensions = data.toMarkdownExtensions || (data.toMarkdownExtensions = [])
  toMarkdownExtensions.push(percentBreakToMarkdown())
}
