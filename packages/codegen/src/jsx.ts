/** A tiny JSX tree plus a printer, so entries describe elements instead of formatting strings. */
export interface JsxExpression {
  expression: string;
}

export type JsxChild = JsxElement | JsxExpression | string;

export interface JsxElement {
  tag: string;
  attrs: string[];
  children: JsxChild[];
}

/** Single-quoted JS string literal. */
export function jsString(value: string): string {
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r');
  return `'${escaped}'`;
}

/** Returns [] for undefined so callers can spread the result into an attrs list. */
export function attr(name: string, value: string | number | boolean | undefined): string[] {
  if (value === undefined) return [];
  if (typeof value === 'number') return [`${name}={${value}}`];
  if (typeof value === 'boolean') return [value ? name : `${name}={false}`];
  // `&` is an entity start in JSX attributes, so it takes the expression form too.
  return /^[^"\\&\r\n]*$/.test(value) ? [`${name}="${value}"`] : [`${name}={${jsString(value)}}`];
}

function printText(text: string): string {
  // Plain JSX text only when it can't be misread as markup, an entity or trimmed whitespace.
  return /^[^\s{}<>&](?:[^{}<>&\r\n]*[^\s{}<>&])?$/.test(text) ? text : `{${jsString(text)}}`;
}

const MAX_LINE = 100;

export function printElement(el: JsxElement, depth: number): string {
  const pad = '  '.repeat(depth);
  const open = [el.tag, ...el.attrs].join(' ');

  if (el.children.length === 0) {
    const line = `${pad}<${open} />`;
    return line.length <= MAX_LINE || el.attrs.length === 0 ? line : printMultilineAttrs(el, pad, true);
  }

  const [only] = el.children;
  if (el.children.length === 1 && typeof only === 'string') {
    const line = `${pad}<${open}>${printText(only)}</${el.tag}>`;
    if (line.length <= MAX_LINE || el.attrs.length === 0) return line;
  }

  const oneLineHead = `${pad}<${open}>`;
  const head =
    oneLineHead.length <= MAX_LINE || el.attrs.length === 0
      ? oneLineHead
      : printMultilineAttrs(el, pad, false);
  const body = el.children.map((child) => printChild(child, depth + 1));
  return [head, ...body, `${pad}</${el.tag}>`].join('\n');
}

export function printChild(child: JsxChild, depth: number): string {
  const pad = '  '.repeat(depth);
  if (typeof child === 'string') return `${pad}${printText(child)}`;
  if ('expression' in child) return `${pad}{${child.expression}}`;
  return printElement(child, depth);
}

function printMultilineAttrs(el: JsxElement, pad: string, selfClosing: boolean): string {
  const attrs = el.attrs.map((a) => `${pad}  ${a}`);
  return [`${pad}<${el.tag}`, ...attrs, `${pad}${selfClosing ? '/>' : '>'}`].join('\n');
}
