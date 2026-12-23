// SPDX-License-Identifier: MIT
// Just enough of a browser page to run the viewer's interface without a browser.
// It checks behaviour and content, not looks.
import { LV, html, script } from "./load.mjs";

class Node {
  constructor(tag) {
    this.tagName = tag;
    this.childNodes = [];
    this.parentNode = null;
    this.attributes = {};
    this.listeners = {};
    this.value = "";
    this.scrollTop = 0;
    const classes = () => new Set((this.attributes.class || "").split(" ").filter(Boolean));
    this.classList = {
      add: (name) => { this.className = [...classes().add(name)].join(" "); },
      remove: (name) => { const s = classes(); s.delete(name); this.className = [...s].join(" "); },
      contains: (name) => classes().has(name),
    };
  }
  get className() { return this.attributes.class || ""; }
  set className(value) { this.attributes.class = value; }
  get id() { return this.attributes.id || ""; }
  get hidden() { return "hidden" in this.attributes; }
  set hidden(value) { if (value) this.attributes.hidden = ""; else delete this.attributes.hidden; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; }
  append(...nodes) {
    for (const node of nodes) {
      if (!(node instanceof Node)) throw new Error(`append: not a node: ${node}`);
      node.remove();
      node.parentNode = this;
      this.childNodes.push(node);
    }
  }
  replaceChildren(...nodes) {
    for (const child of [...this.childNodes]) child.remove();
    this.append(...nodes);
  }
  after(node) {
    node.remove();
    node.parentNode = this.parentNode;
    const list = this.parentNode.childNodes;
    list.splice(list.indexOf(this) + 1, 0, node);
  }
  remove() {
    if (!this.parentNode) return;
    const list = this.parentNode.childNodes;
    list.splice(list.indexOf(this), 1);
    this.parentNode = null;
  }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(""); }
  set textContent(value) { this.replaceChildren(text(String(value))); }
  addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
  dispatch(type, extra = {}) {
    let stopped = false;
    const event = { type, target: this, preventDefault() {}, stopPropagation() { stopped = true; }, ...extra };
    for (let node = this; node && !stopped; node = node.parentNode) {
      for (const listener of node.listeners[type] || []) listener(event);
    }
    if (!stopped) for (const listener of this.page?.listeners[type] || []) listener(event);
  }
  click() { this.dispatch("click"); }

  // Helpers for the tests.
  all(test) {
    const out = [];
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (test(child)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  byClass(name) { return this.all((n) => n.classList.contains(name)); }
  byTag(name) { return this.all((n) => n.tagName === name); }
  // Text a person could see: nothing inside hidden elements.
  get visibleText() {
    if (this.hidden) return "";
    return this.childNodes.map((c) => c.visibleText).join(" ").replace(/\s+/g, " ").trim();
  }
}

class Text extends Node {
  constructor(data) { super("#text"); this.data = data; }
  get textContent() { return this.data; }
  get visibleText() { return this.data; }
}
const text = (data) => new Text(data);

function build(source) {
  if (typeof source === "string") return text(source.replace(/\s+/g, " "));
  const node = new Node(source.n);
  Object.assign(node.attributes, source.a);
  for (const child of source.c) node.append(build(child));
  return node;
}

export function page() {
  const markup = /<body>([\s\S]*?)<script/.exec(html)[1];
  const body = build(LV.parseXml(`<body>${markup}</body>`));
  const document = {
    body,
    listeners: {},
    downloads: [],
    createElement(tag) {
      if (typeof tag !== "string" || !/^[a-z][a-z0-9]*$/.test(tag)) throw new Error(`bad element ${tag}`);
      const node = new Node(tag);
      if (tag === "a") node.click = () => document.downloads.push({ name: node.download, href: node.href });
      return node;
    },
    createTextNode: (data) => text(String(data)),
    getElementById(id) {
      const found = body.all((n) => n.id === id)[0];
      if (!found) throw new Error(`no element #${id}`);
      return found;
    },
    addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); },
  };
  body.page = document;
  const blobs = [];
  const url = { createObjectURL: (blob) => `blob:${blobs.push(blob) - 1}`, revokeObjectURL() {} };
  new Function("document", "URL", "setTimeout", script("lv-ui"))(document, url, (fn, ms) => ms < 1000 && setImmediate(fn));
  const $ = (id) => document.getElementById(id);
  const ui = globalThis.LVUI;
  return { document, $, ui, blobs };
}

// A chosen or dropped file.
export const file = (name, content) => ({
  name,
  arrayBuffer: async () => {
    const data = typeof content === "string" ? new TextEncoder().encode(content) : content;
    return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  },
});
