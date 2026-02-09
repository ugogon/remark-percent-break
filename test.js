/**
 * @import {Root} from 'mdast'
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import {micromark} from 'micromark'
import {fromMarkdown} from 'mdast-util-from-markdown'
import {toMarkdown} from 'mdast-util-to-markdown'
import {unified} from 'unified'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import rehypeStringify from 'rehype-stringify'

import remarkPercentBreak, {
  percentBreak,
  percentBreakHtml,
  percentBreakFromMarkdown,
  percentBreakToMarkdown
} from './lib/index.js'

// =============================================================================
// Helper functions
// =============================================================================

/**
 * Parse markdown to HTML using micromark directly
 * @param {string} md
 * @returns {string}
 */
function toHtmlMicromark(md) {
  return micromark(md, {
    extensions: [percentBreak()],
    htmlExtensions: [percentBreakHtml()]
  })
}

/**
 * Parse markdown to mdast
 * @param {string} md
 * @returns {Root}
 */
function parse(md) {
  return fromMarkdown(md, {
    extensions: [percentBreak()],
    mdastExtensions: [percentBreakFromMarkdown()]
  })
}

/**
 * Serialize mdast to markdown
 * @param {Root} tree
 * @returns {string}
 */
function serialize(tree) {
  return toMarkdown(tree, {
    extensions: [percentBreakToMarkdown()]
  })
}

/**
 * Parse and convert to HTML using remark pipeline
 * @param {string} md
 * @returns {Promise<string>}
 */
async function toHtml(md) {
  const result = await unified()
    .use(remarkParse)
    .use(remarkPercentBreak)
    .use(remarkRehype)
    .use(rehypeStringify)
    .process(md)
  return String(result)
}

// =============================================================================
// Micromark: Basic parsing
// =============================================================================

test('micromark: parses 5 percent signs as thematic break', () => {
  const html = toHtmlMicromark('%%%%%')
  assert.ok(html.includes('<hr>'))
})

test('micromark: parses 10 percent signs as thematic break', () => {
  const html = toHtmlMicromark('%%%%%%%%%%')
  assert.ok(html.includes('<hr>'))
})

test('micromark: 4 percent signs is not a thematic break', () => {
  const html = toHtmlMicromark('%%%%')
  assert.ok(html.includes('<p>%%%%</p>'))
})

test('micromark: percent break with trailing whitespace', () => {
  const html = toHtmlMicromark('%%%%%   ')
  assert.ok(html.includes('<hr>'))
})

test('micromark: percent break must start at column 1', () => {
  const html = toHtmlMicromark('  %%%%%')
  // Indented - not a percent break
  assert.ok(html.includes('%%%%%'))
  assert.ok(!html.includes('<hr'))
})

// =============================================================================
// Micromark: Attributes
// =============================================================================

test('micromark: percent break with class attribute', () => {
  const html = toHtmlMicromark('%%%%% {.divider}')
  assert.ok(html.includes('<hr class="divider">'))
})

test('micromark: percent break with id attribute', () => {
  const html = toHtmlMicromark('%%%%% {#my-break}')
  assert.ok(html.includes('<hr id="my-break">'))
})

test('micromark: percent break with multiple classes', () => {
  const html = toHtmlMicromark('%%%%% {.class1 .class2 .class3}')
  assert.ok(html.includes('<hr class="class1 class2 class3">'))
})

test('micromark: percent break with id and class', () => {
  const html = toHtmlMicromark('%%%%% {#divider .fancy}')
  assert.ok(html.includes('<hr id="divider" class="fancy">'))
})

test('micromark: percent break with data attribute', () => {
  const html = toHtmlMicromark('%%%%% {data-section="main"}')
  assert.ok(html.includes('<hr data-section="main">'))
})

test('micromark: percent break with no space before attributes', () => {
  const html = toHtmlMicromark('%%%%%{.class}')
  assert.ok(html.includes('<hr class="class">'))
})

test('micromark: percent break with trailing whitespace after attributes', () => {
  const html = toHtmlMicromark('%%%%% {.class}   ')
  assert.ok(html.includes('<hr class="class">'))
})

// =============================================================================
// mdast: Node structure
// =============================================================================

test('mdast: creates thematicBreak node', () => {
  const tree = parse('%%%%%')
  assert.equal(tree.children.length, 1)
  assert.equal(tree.children[0].type, 'thematicBreak')
})

test('mdast: thematicBreak has data.percentBreak marker', () => {
  const tree = parse('%%%%%')
  const node = tree.children[0]
  assert.equal(node.data?.percentBreak, true)
})

test('mdast: thematicBreak has correct position', () => {
  const tree = parse('%%%%%')
  const node = tree.children[0]
  assert.ok(node.position)
  assert.equal(node.position.start.line, 1)
  assert.equal(node.position.start.column, 1)
  assert.equal(node.position.end.line, 1)
  assert.equal(node.position.end.column, 6)
})

test('mdast: attributes stored as mdastAttributes child node', () => {
  const tree = parse('%%%%% {.class}')
  const node = tree.children[0]
  assert.equal(node.type, 'thematicBreak')
  assert.ok(node.children, 'node should have children')
  assert.equal(node.children.length, 1)
  assert.equal(node.children[0].type, 'mdastAttributes')
  assert.deepEqual(node.children[0].attributes, {class: 'class'})
})

test('mdast: multiple attributes parsed correctly', () => {
  const tree = parse('%%%%% {#id .class1 .class2 data-x="y"}')
  const node = tree.children[0]
  assert.ok(node.children)
  assert.equal(node.children[0].type, 'mdastAttributes')
  assert.deepEqual(node.children[0].attributes, {
    id: 'id',
    class: 'class1 class2',
    'data-x': 'y'
  })
})

test('mdast: no children when no attributes present', () => {
  const tree = parse('%%%%%%')
  const node = tree.children[0]
  assert.equal(node.children, undefined)
})

// =============================================================================
// mdast: Position accuracy
// =============================================================================

test('mdast: position with attributes', () => {
  const tree = parse('%%%%% {.class}')
  const node = tree.children[0]
  assert.ok(node.position)
  assert.equal(node.position.start.column, 1)
  assert.equal(node.position.end.column, 15)
})

test('mdast: position on line 2', () => {
  const tree = parse('\n%%%%%')
  const node = tree.children[0]
  assert.equal(node.position.start.line, 2)
})

// =============================================================================
// toMarkdown: Serialization
// =============================================================================

test('toMarkdown: serializes thematicBreak with mdastAttributes children', () => {
  /** @type {Root} */
  const tree = {
    type: 'root',
    children: [{
      type: 'thematicBreak',
      data: {percentBreak: true},
      children: [{
        type: 'mdastAttributes',
        attributes: {class: 'divider'},
        value: '{.divider}'
      }]
    }]
  }
  const result = serialize(tree)
  assert.ok(result.includes('%%%%%'))
  assert.ok(result.includes('{.divider}'))
})

test('toMarkdown: serializes thematicBreak with hProperties', () => {
  /** @type {Root} */
  const tree = {
    type: 'root',
    children: [{
      type: 'thematicBreak',
      data: {percentBreak: true, hProperties: {id: 'break', class: 'fancy'}}
    }]
  }
  const result = serialize(tree)
  assert.ok(result.includes('%%%%%'))
  assert.ok(result.includes('#break'))
  assert.ok(result.includes('.fancy'))
})

test('toMarkdown: percent break without attributes', () => {
  /** @type {Root} */
  const tree = {
    type: 'root',
    children: [{
      type: 'thematicBreak',
      data: {percentBreak: true}
    }]
  }
  const result = serialize(tree)
  assert.ok(result.includes('%%%%%'))
  assert.ok(!result.includes('{'))
})

test('toMarkdown: plain thematicBreak uses default syntax', () => {
  /** @type {Root} */
  const tree = {
    type: 'root',
    children: [{
      type: 'thematicBreak'
    }]
  }
  const result = serialize(tree)
  assert.ok(result.includes('***'))
  assert.ok(!result.includes('%%%%%'))
})

// =============================================================================
// Remark integration
// =============================================================================

test('remark: plugin loads and parses percent break', async () => {
  const html = await toHtml('%%%%%')
  assert.equal(html, '<hr>')
})

test('remark: percent break in document context', async () => {
  const html = await toHtml(`
Paragraph before.

%%%%%

Paragraph after.
`)
  assert.ok(html.includes('<p>Paragraph before.</p>'))
  assert.ok(html.includes('<hr>'))
  assert.ok(html.includes('<p>Paragraph after.</p>'))
})

test('remark: multiple percent breaks', async () => {
  const html = await toHtml(`
%%%%%

text

%%%%%%%%%%
`)
  const hrCount = (html.match(/<hr>/g) || []).length
  assert.equal(hrCount, 2)
})

// =============================================================================
// Integration with attributes format
// =============================================================================

test('mdast: format compatible with remark-attributes', () => {
  // The mdastAttributes child node format is the same as what remark-attributes
  // uses for setext-style thematic breaks, so it should be picked up automatically
  const tree = parse('%%%%% {.highlight #section data-role="separator"}')
  const node = tree.children[0]

  // This is the exact format that remark-attributes expects
  assert.ok(node.children, 'node should have children')
  assert.equal(node.children.length, 1)
  const attrNode = node.children[0]
  assert.equal(attrNode.type, 'mdastAttributes')
  assert.equal(typeof attrNode.attributes, 'object')

  // Verify structure
  assert.equal(attrNode.attributes.id, 'section')
  assert.equal(attrNode.attributes.class, 'highlight')
  assert.equal(attrNode.attributes['data-role'], 'separator')
})

test('mdast: mdastAttributes child has correct position', () => {
  const tree = parse('%%%%% {.class}')
  const node = tree.children[0]
  const attrNode = node.children[0]

  assert.ok(attrNode.position, 'mdastAttributes should have position')
  // {.class} starts at column 7 (after "%%%%% ")
  assert.equal(attrNode.position.start.column, 7)
  assert.equal(attrNode.position.end.column, 15)
})

test('mdast: mdastAttributes has original value', () => {
  const tree = parse('%%%%% {.class #id}')
  const node = tree.children[0]
  const attrNode = node.children[0]

  assert.equal(attrNode.value, '{.class #id}')
})

// =============================================================================
// Edge cases
// =============================================================================

test('edge: unclosed brace is not valid', () => {
  const html = toHtmlMicromark('%%%%% {.class')
  // Should not be a percent break (unclosed brace)
  assert.ok(html.includes('%%%%%'))
  assert.ok(!html.includes('<hr'))
})

test('edge: content after closing brace is not valid', () => {
  const html = toHtmlMicromark('%%%%% {.class} extra')
  // Should not be a percent break
  assert.ok(html.includes('%%%%%'))
  assert.ok(!html.includes('<hr'))
})

test('edge: multiple attribute blocks', () => {
  // Only first attribute block is parsed
  const html = toHtmlMicromark('%%%%% {.class1}{.class2}')
  // Invalid - content after closing brace
  assert.ok(!html.includes('<hr'))
})

test('edge: empty attributes', () => {
  const html = toHtmlMicromark('%%%%% {}')
  // Valid - empty attributes
  assert.ok(html.includes('<hr>'))
})

test('edge: whitespace-only attributes', () => {
  const html = toHtmlMicromark('%%%%%{   }')
  assert.ok(html.includes('<hr>'))
})

// =============================================================================
// Roundtrip: parse and serialize
// =============================================================================

test('roundtrip: percent break without attributes', () => {
  const tree = parse('%%%%%')
  const result = serialize(tree)
  assert.ok(result.includes('%%%%%'))
  assert.ok(!result.includes('***'))
})

test('roundtrip: percent break with attributes', () => {
  const tree = parse('%%%%% {.class #id}')
  const result = serialize(tree)
  assert.ok(result.includes('%%%%%'))
  assert.ok(result.includes('.class'))
  assert.ok(result.includes('#id'))
})

test('roundtrip: many percent signs preserved as percent break', () => {
  const tree = parse('%%%%%%%%%%')
  const result = serialize(tree)
  // Serializes as %%%%% (minimum), not ***
  assert.ok(result.includes('%%%%%'))
  assert.ok(!result.includes('***'))
})

console.log('All remark-percent-break tests defined')
