/**
 * Minimal DOM shim for React 18 `react-dom/client` in a Node test
 * environment. NO new dependency (no jsdom): just enough surface for
 * React to render production components, run effects, and dispatch
 * clicks. Used by the real-App-wiring tests (GAMEPLAY-STORY-008).
 *
 * `installMiniDom()` sets globals; the caller then dynamically imports
 * `react-dom/client` (so `navigator` exists before React DOM loads) and
 * renders inside `React.act`.
 */
export class MiniNode {
  ownerDocument: MiniDocument;
  nodeType: number;
  nodeName: string;
  parentNode: MiniNode | null = null;
  childNodes: MiniNode[] = [];
  listeners: Record<string, ((event: MiniEvent) => void)[]> = {};

  constructor(ownerDocument: MiniDocument, nodeType: number, nodeName: string) {
    this.ownerDocument = ownerDocument;
    this.nodeType = nodeType;
    this.nodeName = nodeName;
  }

  appendChild(child: MiniNode): MiniNode {
    child.parentNode?.removeChild(child);
    this.childNodes.push(child);
    child.parentNode = this;
    return child;
  }

  insertBefore(child: MiniNode, ref: MiniNode | null): MiniNode {
    child.parentNode?.removeChild(child);
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    if (i < 0) this.childNodes.push(child);
    else this.childNodes.splice(i, 0, child);
    child.parentNode = this;
    return child;
  }

  removeChild(child: MiniNode): MiniNode {
    const i = this.childNodes.indexOf(child);
    if (i >= 0) this.childNodes.splice(i, 1);
    child.parentNode = null;
    return child;
  }

  replaceChild(next: MiniNode, prev: MiniNode): MiniNode {
    this.insertBefore(next, prev);
    this.removeChild(prev);
    return prev;
  }

  remove(): void {
    this.parentNode?.removeChild(this);
  }

  addEventListener(type: string, fn: (event: MiniEvent) => void): void {
    (this.listeners[type] ??= []).push(fn);
  }

  removeEventListener(type: string, fn: (event: MiniEvent) => void): void {
    const l = this.listeners[type];
    if (l) {
      const i = l.indexOf(fn);
      if (i >= 0) l.splice(i, 1);
    }
  }

  dispatchEvent(event: MiniEvent): boolean {
    event.target ??= this;
    const path: MiniNode[] = [];
    let n: MiniNode | null = this;
    while (n) {
      path.push(n);
      n = n.parentNode;
    }
    for (const t of path) {
      event.currentTarget = t;
      for (const fn of [...(t.listeners[event.type] ?? [])]) fn(event);
    }
    event.currentTarget = null;
    return !event.defaultPrevented;
  }

  get firstChild(): MiniNode | null {
    return this.childNodes[0] ?? null;
  }
  get lastChild(): MiniNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  get nextSibling(): MiniNode | null {
    if (!this.parentNode) return null;
    const i = this.parentNode.childNodes.indexOf(this);
    return this.parentNode.childNodes[i + 1] ?? null;
  }
  get previousSibling(): MiniNode | null {
    if (!this.parentNode) return null;
    const i = this.parentNode.childNodes.indexOf(this);
    return this.parentNode.childNodes[i - 1] ?? null;
  }
  get parentElement(): MiniElement | null {
    return this.parentNode && this.parentNode.nodeType === 1
      ? (this.parentNode as MiniElement)
      : null;
  }
  get children(): MiniElement[] {
    return this.childNodes.filter((n) => n.nodeType === 1) as MiniElement[];
  }
  get textContent(): string {
    return this.childNodes.map((c) => c.textContent).join("");
  }
  set textContent(v: string) {
    this.childNodes = [];
    if (v !== "" && v != null) this.appendChild(new MiniText(this.ownerDocument, String(v)));
  }

  contains(other: MiniNode | null): boolean {
    let n: MiniNode | null = other;
    while (n) {
      if (n === this) return true;
      n = n.parentNode;
    }
    return false;
  }

  cloneNode(): MiniNode {
    return new MiniNode(this.ownerDocument, this.nodeType, this.nodeName);
  }

  compareDocumentPosition(): number {
    return 0;
  }

  hasChildNodes(): boolean {
    return this.childNodes.length > 0;
  }
}

export class MiniText extends MiniNode {
  text: string;
  constructor(doc: MiniDocument, text: string) {
    super(doc, 3, "#text");
    this.text = text;
  }
  override get textContent(): string {
    return this.text;
  }
  override set textContent(v: string) {
    this.text = v;
  }
  /** React DOM mutates Text `nodeValue`; alias onto `text`. */
  get nodeValue(): string {
    return this.text;
  }
  set nodeValue(v: string | null) {
    this.text = v ?? "";
  }
}

export class MiniComment extends MiniNode {
  text: string;
  constructor(doc: MiniDocument, text: string) {
    super(doc, 8, "#comment");
    this.text = text;
  }
  override get textContent(): string {
    return this.text;
  }
  override set textContent(v: string) {
    this.text = v;
  }
}

/** Shared fake Canvas 2D context; `getContext("2d")` returns this. */
export interface FakeCanvas2D {
  fillStyle: unknown;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  beginPath(): void;
  arc(x: number, y: number, r: number, a0: number, a1: number): void;
  fill(): void;
  /** Recorded fillText calls (e.g. "Score 0", "Lives 3"). */
  readonly fillTexts: string[];
  /** Recorded fillRect calls. */
  readonly rects: unknown[][];
  /** Recorded arc calls. */
  readonly arcs: unknown[][];
}

export function fakeCanvas2D(): FakeCanvas2D {
  const fillTexts: string[] = [];
  const rects: unknown[][] = [];
  const arcs: unknown[][] = [];
  return {
    fillStyle: "",
    fillTexts,
    rects,
    arcs,
    fillRect(...args: unknown[]) { rects.push(args); },
    fillText(text: string, ...args: unknown[]) { fillTexts.push(text); void args; },
    beginPath() {},
    arc(...args: unknown[]) { arcs.push(args); },
    fill() {},
  } as FakeCanvas2D;
}

export class MiniElement extends MiniNode {
  tagName: string;
  attributes: Record<string, string> = {};
  namespaceURI = "http://www.w3.org/1999/xhtml";
  style: Record<string, string> = {};
  /** Times scrollIntoView was called (GAMEPLAY-FE-008.1-S4). */
  scrolledIntoView = 0;
  /** Shared fake 2D context for <canvas>. */
  readonly canvas2d: FakeCanvas2D = fakeCanvas2D();

  constructor(doc: MiniDocument, tag: string) {
    super(doc, 1, tag.toUpperCase());
    this.tagName = tag.toUpperCase();
  }

  get className(): string {
    return this.attributes.class ?? "";
  }
  set className(v: string) {
    this.attributes.class = String(v);
  }

  setAttribute(k: string, v: string): void {
    this.attributes[k] = String(v);
  }
  setAttributeNS(_ns: string | null, k: string, v: string): void {
    this.setAttribute(k, v);
  }
  getAttribute(k: string): string | null {
    return k in this.attributes ? this.attributes[k] : null;
  }
  hasAttribute(k: string): boolean {
    return k in this.attributes;
  }
  removeAttribute(k: string): void {
    delete this.attributes[k];
  }
  removeAttributeNS(_ns: string | null, k: string): void {
    this.removeAttribute(k);
  }

  getElementsByTagName(): MiniElement[] {
    return [];
  }

  querySelector(sel: string): MiniElement | null {
    return querySelector(this, sel);
  }
  querySelectorAll(sel: string): MiniElement[] {
    const out: MiniElement[] = [];
    collectQuery(this, sel, out);
    return out;
  }

  focus(): void {}
  blur(): void {}
  click(): void {
    this.dispatchEvent(makeEvent("click", this));
  }
  scrollIntoView(): void {
    this.scrolledIntoView += 1;
  }

  /** Canvas 2D context (fake); `null` for non-canvas elements. */
  getContext(): FakeCanvas2D | null {
    return this.tagName === "CANVAS" ? this.canvas2d : null;
  }

  set innerHTML(_v: string) {
    this.childNodes = [];
  }
  get innerHTML(): string {
    return "";
  }
  insertAdjacentHTML(): void {}
}

export class MiniDocument extends MiniNode {
  documentElement: MiniElement;
  body: MiniElement;
  head: MiniElement;
  defaultView: unknown = null;
  activeElement: MiniElement | null = null;

  constructor() {
    super(null as unknown as MiniDocument, 9, "#document");
    this.ownerDocument = this;
    this.documentElement = new MiniElement(this, "html");
    this.body = new MiniElement(this, "body");
    this.head = new MiniElement(this, "head");
    this.appendChild(this.documentElement);
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
  }

  createElement(tag: string): MiniElement {
    return new MiniElement(this, tag);
  }
  createElementNS(_ns: string | null, tag: string): MiniElement {
    return new MiniElement(this, tag);
  }
  createTextNode(text: string): MiniText {
    return new MiniText(this, String(text));
  }
  createComment(text: string): MiniComment {
    return new MiniComment(this, String(text));
  }
  createDocumentFragment(): MiniNode {
    return new MiniNode(this, 11, "#document-fragment");
  }
  createEvent(): MiniEvent {
    return makeEvent("");
  }
  getElementById(): MiniElement | null {
    return null;
  }
  querySelector(sel: string): MiniElement | null {
    return querySelector(this, sel);
  }
  querySelectorAll(sel: string): MiniElement[] {
    const out: MiniElement[] = [];
    collectQuery(this, sel, out);
    return out;
  }
}

function matches(node: MiniNode, sel: string): boolean {
  if (node.nodeType !== 1) return false;
  const el = node as MiniElement;
  if (sel.startsWith(".")) return el.className.split(/\s+/).includes(sel.slice(1));
  if (sel.startsWith("#")) return el.attributes.id === sel.slice(1);
  return el.nodeName.toLowerCase() === sel.toLowerCase();
}

function querySelector(node: MiniNode, sel: string): MiniElement | null {
  if (matches(node, sel)) return node as MiniElement;
  for (const c of node.childNodes) {
    const r = querySelector(c, sel);
    if (r) return r;
  }
  return null;
}

function collectQuery(node: MiniNode, sel: string, out: MiniElement[]): void {
  if (matches(node, sel)) out.push(node as MiniElement);
  for (const c of node.childNodes) collectQuery(c, sel, out);
}

export interface MiniEvent {
  type: string;
  target: MiniNode | null;
  currentTarget: MiniNode | null;
  bubbles: boolean;
  cancelable: boolean;
  cancelBubble: boolean;
  defaultPrevented: boolean;
  timeStamp: number;
  eventPhase: number;
  preventDefault(): void;
  stopPropagation(): void;
  stopImmediatePropagation(): void;
  persist(): void;
  isDefaultPrevented(): boolean;
  isPropagationStopped(): boolean;
}

export function makeEvent(type: string, target: MiniNode | null = null): MiniEvent {
  const event = {
    type,
    target,
    currentTarget: null,
    bubbles: true,
    cancelable: true,
    cancelBubble: false,
    defaultPrevented: false,
    timeStamp: 0,
    eventPhase: 0,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.cancelBubble = true; },
    stopImmediatePropagation() { this.cancelBubble = true; },
    persist() {},
    isDefaultPrevented() { return this.defaultPrevented; },
    isPropagationStopped() { return this.cancelBubble; },
    // React DOM `invokeGuardedCallbackDev` uses document.createEvent + initEvent
    initEvent(t: string, _bubbles?: boolean, _cancelable?: boolean) { event.type = t; },
  };
  return event;
}

/** Serialize a node tree back to HTML (for assertions). */
export function serialize(node: MiniNode): string {
  if (node.nodeType === 3) return (node as MiniText).text;
  if (node.nodeType === 8) return `<!--${(node as MiniComment).text}-->`;
  const el = node as MiniElement;
  const attrs = Object.entries(el.attributes ?? {})
    .map(([k, v]) => ` ${k}="${v}"`)
    .join("");
  const kids = node.childNodes.map(serialize).join("");
  if (node.nodeType === 9) return kids;
  return `<${node.nodeName.toLowerCase()}${attrs}>${kids}</${node.nodeName.toLowerCase()}>`;
}

const GLOBAL_CLASSES = [
  "HTMLElement", "HTMLIFrameElement", "HTMLInputElement", "HTMLTextAreaElement",
  "HTMLAnchorElement", "HTMLSelectElement", "HTMLButtonElement", "HTMLFormElement",
  "SVGElement", "Element", "Text", "Comment", "DocumentFragment", "Event",
  "MouseEvent", "KeyboardEvent", "FocusEvent", "InputEvent", "CustomEvent", "Node",
  "HTMLBodyElement", "HTMLHtmlElement", "HTMLCanvasElement",
];

/** Install a fresh mini-DOM on globalThis; returns the document. */
export function installMiniDom(): MiniDocument {
  const g = globalThis as Record<string, unknown>;
  const document = new MiniDocument();
  g.document = document;
  g.window = globalThis;
  g.IS_REACT_ACT_ENVIRONMENT = true;
  if (!("navigator" in globalThis)) g.navigator = { userAgent: "minidom" };
  document.defaultView = globalThis;
  (globalThis as { getSelection?: () => null }).getSelection = () => null;
  // window === globalThis; React + InputHandler need EventTarget methods
  g.addEventListener ??= () => {};
  g.removeEventListener ??= () => {};
  g.dispatchEvent ??= () => true;
  // React DOM invokes callbacks via a synthetic event needing initEvent
  g.requestAnimationFrame ??= () => 0; // don't auto-run the game loop in tests
  g.cancelAnimationFrame ??= () => {};
  g.performance ??= { now: () => 0 };
  for (const name of GLOBAL_CLASSES) {
    if (!(name in globalThis)) g[name] = class {};
  }
  return document;
}

/** Find every element whose className contains `cls`. */
export function byClass(root: MiniNode, cls: string): MiniElement[] {
  return (root as MiniElement).querySelectorAll
    ? (root as MiniElement).querySelectorAll(`.${cls}`)
    : [];
}

/** Click a found button (React 18 `act` should wrap the call). */
export function findButton(root: MiniNode, match: string): MiniElement | null {
  const buttons = (root as MiniElement).querySelectorAll("button");
  return (
    buttons.find(
      (b) => b.textContent.trim() === match || b.className.split(/\s+/).includes(match),
    ) ?? null
  );
}
