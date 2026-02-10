# remark-percent-break

**[remark][github-remark]** plugin to support percent-sign thematic breaks
(`%%%%%`, `%%%%% {.class}`, and such).

## Contents

* [What is this?](#what-is-this)
* [When to use this](#when-to-use-this)
* [Install](#install)
* [Use](#use)
* [API](#api)
  * [`unified().use(remarkPercentBreak)`](#unifieduseremarkpercentbreak)
  * [`percentBreak()`](#percentbreak)
  * [`percentBreakHtml()`](#percentbreakhtml)
  * [`percentBreakFromMarkdown()`](#percentbreakfrommarkdown)
  * [`percentBreakToMarkdown()`](#percentbreaktomarkdown)
* [Examples](#examples)
  * [Example: simple divider](#example-simple-divider)
  * [Example: styled divider](#example-styled-divider)
  * [Example: with remark-attributes](#example-with-remark-attributes)
* [Authoring](#authoring)
* [HTML](#html)
* [Syntax](#syntax)
* [Syntax tree](#syntax-tree)
* [Types](#types)
* [Compatibility](#compatibility)
* [Security](#security)
* [Related](#related)
* [License](#license)

## What is this?

This package is a [unified][github-unified] ([remark][github-remark]) plugin
to add support for percent-sign thematic breaks in markdown.

A line starting with 5 or more percent signs (`%%%%%`) is parsed as a
thematic break (`<hr>`), with optional attributes in `{#id .class key="value"}`
syntax.
Attributes are stored as `mdastAttributes` child nodes, compatible with
[`remark-attributes`][github-remark-attributes].

**Unified** is a project that transforms content with abstract syntax trees
(ASTs).
**remark** adds support for markdown to unified.
**mdast** is the markdown AST that remark uses.
**micromark** is the markdown parser we use.
**rehype** adds support for HTML to unified.
This is a remark plugin that adds support for percent-sign thematic breaks.

## When to use this

This plugin is useful when you need a visually distinct thematic break syntax
that stands out in plain markdown.
Percent breaks can carry attributes, making them easy to style individually
(e.g., different divider styles in different sections).

This mechanism works well when you control the content:
who authors it, what tools handle it, and where it's displayed.
Example use cases are documentation websites, blogs, and static site
generators.

If standard thematic breaks (`---`, `***`, `___`) are sufficient for your
needs, you don't need this plugin.

## Install

This package is [ESM only][github-gist-esm].
In Node.js (version 16+),
install with [npm][npmjs-install]:

```sh
npm install remark-percent-break
```

## Use

Say our document `example.md` contains:

```markdown
Paragraph before.

%%%%%

Paragraph after.

%%%%% {.fancy-divider}

Another section.
```

…and our module `example.js` contains:

```js
import rehypeStringify from 'rehype-stringify'
import remarkPercentBreak from 'remark-percent-break'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import {read} from 'to-vfile'
import {unified} from 'unified'

const file = await unified()
  .use(remarkParse)
  .use(remarkPercentBreak)
  .use(remarkRehype)
  .use(rehypeStringify)
  .process(await read('example.md'))

console.log(String(file))
```

…then running `node example.js` yields:

```html
<p>Paragraph before.</p>
<hr>
<p>Paragraph after.</p>
<hr class="fancy-divider">
<p>Another section.</p>
```

## API

This package exports the identifiers
[`percentBreak`][api-percent-break],
[`percentBreakHtml`][api-percent-break-html],
[`percentBreakFromMarkdown`][api-percent-break-from-markdown], and
[`percentBreakToMarkdown`][api-percent-break-to-markdown].
The default export is
[`remarkPercentBreak`][api-remark-percent-break].

### `unified().use(remarkPercentBreak)`

Add support for percent-sign thematic breaks in markdown.

This plugin registers all three extensions (micromark syntax, mdast
from-markdown, and mdast to-markdown) with the unified processor.

###### Parameters

There are no parameters.

###### Returns

Nothing (`undefined`).

### `percentBreak()`

Create a micromark extension to parse percent-sign thematic breaks.

###### Returns

Extension for micromark (`Extension`).

### `percentBreakHtml()`

Create a micromark HTML extension to compile percent-sign thematic breaks
to HTML.

###### Returns

HTML extension for micromark (`HtmlExtension`).

### `percentBreakFromMarkdown()`

Create an mdast extension to convert percent-sign thematic break tokens
into mdast nodes.

###### Returns

Extension for `mdast-util-from-markdown` (`FromMarkdownExtension`).

### `percentBreakToMarkdown()`

Create an mdast extension to serialize percent-sign thematic breaks back
to markdown.

###### Returns

Extension for `mdast-util-to-markdown` (`ToMarkdownExtension`).

## Examples

### Example: simple divider

```markdown
Section one.

%%%%%

Section two.
```

Yields:

```html
<p>Section one.</p>
<hr>
<p>Section two.</p>
```

### Example: styled divider

```markdown
%%%%% {#main-break .fancy-divider}
```

Yields:

```html
<hr id="main-break" class="fancy-divider">
```

### Example: with remark-attributes

Attributes on percent breaks are stored as `mdastAttributes` child nodes,
the same format used by [`remark-attributes`][github-remark-attributes].
This means the two plugins work together seamlessly:

```js
import rehypeStringify from 'rehype-stringify'
import remarkAttributes from 'remark-attributes'
import remarkPercentBreak from 'remark-percent-break'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import {unified} from 'unified'

const file = await unified()
  .use(remarkParse)
  .use(remarkPercentBreak)
  .use(remarkAttributes)
  .use(remarkRehype)
  .use(rehypeStringify)
  .process('%%%%% {.fancy-divider}')

console.log(String(file))
// → '<hr class="fancy-divider">'
```

## Authoring

When authoring markdown with percent breaks, keep in mind that the syntax
requires **5 or more** consecutive percent signs at the start of a line
(no indentation):

```markdown
%%%%%              ← valid (minimum)
%%%%%%%%%%         ← valid (more is fine)
%%%%% {.class}     ← valid (with attributes)
%%%%%{.class}      ← valid (no space before attributes)
%%%%               ← not valid (too few)
  %%%%%            ← not valid (indented)
%%%%% {.class} x   ← not valid (content after attributes)
%%%%% {.class      ← not valid (unclosed brace)
```

## HTML

When used directly with micromark (via `percentBreakHtml`), attributes are
rendered directly onto the `<hr>` element.

When used with remark and [`remark-rehype`][github-remark-rehype], the
percent break becomes a standard `thematicBreak` node.
Attributes can be applied via [`remark-attributes`][github-remark-attributes]
or by accessing `node.data.hProperties` directly.

## Syntax

A percent break is a line that:

1. starts at column 1 (no indentation)
2. begins with 5 or more `%` characters
3. optionally followed by whitespace
4. optionally followed by `{…}` attributes
5. optionally followed by trailing whitespace
6. ends with a line ending or end of file

The attributes syntax supports:

* IDs: `#my-id`
* Classes: `.my-class`
* Key-value pairs: `key="value"`, `key='value'`, `key=value`

## Syntax tree

The following interfaces are added to **[mdast][github-mdast]**.

A percent break creates a `thematicBreak` node with
`data.percentBreak` set to `true`.

When attributes are present, the node has a `children` array containing
a single `mdastAttributes` node:

```js
{
  type: 'thematicBreak',
  data: {percentBreak: true},
  children: [{
    type: 'mdastAttributes',
    attributes: {class: 'divider', id: 'main'},
    value: '{.divider #main}',
    position: {/* … */}
  }]
}
```

## Types

This package is fully typed with [TypeScript][].
It exports no additional types.

## Compatibility

This package works with unified version 11+, remark version 15+, and
remark-parse version 11+.

## Security

Use of `remark-percent-break` with attributes involves injecting values
into HTML elements.
When untrusted users can author content, they could add dangerous attributes
(e.g., `onload`, `onclick`, `style`).
Make sure to sanitize the output (for example with
[`rehype-sanitize`][github-rehype-sanitize])
to prevent [cross-site scripting (XSS)][wikipedia-xss] attacks.

## Related

*   [`remark-attributes`][github-remark-attributes]
    — remark plugin to support attribute syntax
*   [`remark-directive`][github-remark-directive]
    — remark plugin to support generic directives

## License

[MIT][file-license] © Ugo

<!-- Definitions -->

[api-remark-percent-break]: #unifieduseremarkpercentbreak

[api-percent-break]: #percentbreak

[api-percent-break-html]: #percentbreakhtml

[api-percent-break-from-markdown]: #percentbreakfrommarkdown

[api-percent-break-to-markdown]: #percentbreaktomarkdown

[file-license]: license

[github-gist-esm]: https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c

[github-mdast]: https://github.com/syntax-tree/mdast

[github-rehype-sanitize]: https://github.com/rehypejs/rehype-sanitize

[github-remark]: https://github.com/remarkjs/remark

[github-remark-attributes]: https://github.com/ugogon/remark-attributes

[github-remark-directive]: https://github.com/remarkjs/remark-directive

[github-remark-rehype]: https://github.com/remarkjs/remark-rehype

[github-unified]: https://github.com/unifiedjs/unified

[npmjs-install]: https://docs.npmjs.com/cli/install

[typescript]: https://www.typescriptlang.org

[wikipedia-xss]: https://en.wikipedia.org/wiki/Cross-site_scripting
