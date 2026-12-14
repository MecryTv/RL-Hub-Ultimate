'use strict';
// A small stand-in for the elements of the hub window.
const assert = require('node:assert/strict');

class El {
  constructor(tag) { Object.assign(this, { tag, className: '', kinder: [], scrollTop: 0, attr: {}, dataset: {}, hoert: {}, style: { setProperty: (k, v) => { this.style[k] = v; } }, classList: { toggle() {} } }); }
  append(...k) { this.kinder.push(...k); for (const x of k) if (x instanceof El) x.eltern = this; }
  replaceChildren(...k) { this.kinder = []; this.append(...k); }
  remove() { if (this.eltern) this.eltern.kinder = this.eltern.kinder.filter((k) => k !== this); }
  get children() { return this.kinder.filter((k) => k instanceof El); }
  setAttribute(k, v) { this.attr[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5)] = String(v); }
  addEventListener(k, f) { (this.hoert[k] ||= []).push(f); }
  set textContent(x) { this.kinder = [x]; }
  get textContent() { return this.kinder.map((k) => (k instanceof El ? k.textContent : String(k))).join(' '); }
  alle() { return [this, ...this.kinder.filter((k) => k instanceof El).flatMap((k) => k.alle())]; }
  // Enough for ".a.b" and "[data-f="x"]", alone or together
  passt(wahl) { const [, k, v] = /\[([\w-]+)(?:="([^"]*)")?\]/.exec(wahl) || [], klassen = this.className.split(' '); return (wahl.replace(/\[.*/, '').match(/[\w-]+/g) || []).every((c) => klassen.includes(c)) && (!k || (this.attr[k] != null && (v == null || this.attr[k] === v))); }
  querySelector(wahl) { return this.alle().slice(1).find((e) => e.passt(wahl)) || null; }
  querySelectorAll() { return this.alle().filter((k) => k.dataset.n != null); }
  contains(x) { return this.alle().includes(x); }
  klick() { assert.equal(this.attr.disabled, undefined, `${this.textContent} is disabled`); for (const f of this.hoert.click || []) f({ target: this }); }
  focus() { El.fokus = this; }
  showModal() { this.offen = true; }
  get firstElementChild() { return this.children[0] || null; }
  getBoundingClientRect() { return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }; }
  scrollTo() {} close() {}
}
const pause = () => new Promise((f) => setTimeout(f, 20));

module.exports = { El, pause };
