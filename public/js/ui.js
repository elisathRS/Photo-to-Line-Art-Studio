// ui.js (Loom): small DOM helpers: live region, toasts (one at a time, pause on hover/focus),
// modal dialogs with focus return, popover menus. No app logic here.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Create an element. attrs: class, dataset, text, on{click}, any attribute. children: nodes or strings. */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null) node.append(c);
  return node;
}

/** <svg class="icon"><use href="/icons/icons.svg#icon-NAME"/></svg>, decorative. */
export function icon(name, extra = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', ('icon ' + extra).trim());
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `/icons/icons.svg#icon-${name}`);
  svg.append(use);
  return svg;
}

// ---------------------------------------------------------------- live region

let liveEl = null;
export function announce(text) {
  liveEl = liveEl || $('#live');
  if (!liveEl) return;
  liveEl.textContent = '';
  setTimeout(() => { liveEl.textContent = text; }, 40);
}

// ---------------------------------------------------------------- toasts

const toastQueue = [];
let currentToast = null;
let toastSeq = 0;

function cssMs(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return fallback;
  return v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n;
}

/**
 * Queue a toast. One shows at a time. 4 s (6 s with an action); hover or focus pauses; leaving restarts at full length.
 * @param {string} text
 * @param {{action?:string, onAction?:Function, onEnd?:(reason:'timeout'|'action'|'replaced'|'dismissed')=>void, tone?:'success'|'info'|'error', description?:string}} [opts]
 */
export function toast(text, opts = {}) {
  const item = { text, opts, ctx: null };
  if (opts.urgent) {                       // e.g. Undo: must not wait behind another toast
    toastQueue.unshift(item);
    if (currentToast) endToast(currentToast, 'replaced'); else showNextToast();
  } else {
    toastQueue.push(item);
    if (!currentToast) showNextToast();
  }
  /** cancel(): drop it from the queue, or end it now if it is showing (onEnd gets 'replaced'). */
  return {
    cancel() {
      const i = toastQueue.indexOf(item);
      if (i >= 0) { toastQueue.splice(i, 1); return; }
      if (item.ctx) endToast(item.ctx, 'replaced');
    },
  };
}

function showNextToast() {
  const item = toastQueue.shift();
  const host = $('#toasts');
  if (!item || !host) { currentToast = null; return; }
  const { text, opts } = item;
  const duration = opts.action ? cssMs('--toast-duration-action', 6000) : cssMs('--toast-duration', 4000);
  const el = h('div', { class: 'toast glass-thick', 'data-testid': 'toast' },
    icon(opts.tone === 'error' ? 'alert' : opts.tone === 'info' ? 'info' : 'check', 'icon-s toast-icon'),
    h('span', { class: 'toast-text', text }));
  const descId = opts.description ? `toast-desc-${++toastSeq}` : null;
  if (descId) el.append(h('span', { class: 'sr-only', id: descId, text: opts.description }));
  const ctx = { el, timer: 0, ended: false, opts };
  item.ctx = ctx;
  if (opts.action) {
    const btn = h('button', { type: 'button', class: 'btn btn-plain toast-action', 'data-testid': 'toast-action', 'aria-describedby': descId }, opts.action);
    btn.addEventListener('click', () => { try { opts.onAction && opts.onAction(); } finally { endToast(ctx, 'action'); } });
    el.append(btn);
  }
  const start = () => { clearTimeout(ctx.timer); ctx.timer = setTimeout(() => endToast(ctx, 'timeout'), duration); };
  const pause = () => clearTimeout(ctx.timer);
  el.addEventListener('pointerenter', pause);
  el.addEventListener('pointerleave', start);
  el.addEventListener('focusin', pause);
  el.addEventListener('focusout', () => { if (!el.contains(document.activeElement)) start(); });
  currentToast = ctx;
  host.append(el);
  start();
}

function endToast(ctx, reason) {
  if (ctx.ended) return;
  ctx.ended = true;
  clearTimeout(ctx.timer);
  const hadFocus = ctx.el.contains(document.activeElement);
  ctx.el.remove();
  if (hadFocus) document.body.focus?.();
  if (currentToast === ctx) currentToast = null;
  try { ctx.opts.onEnd && ctx.opts.onEnd(reason); } catch (e) { console.error(e); }
  showNextToast();
}

/** End the visible toast now (used when a newer delete commits the older one). */
export function endCurrentToast(reason = 'replaced') {
  if (currentToast) endToast(currentToast, reason);
}

// ---------------------------------------------------------------- dialogs

/** showModal() and remember who opened it, so focus returns on close. Focus goes to [data-autofocus], else the heading. */
export function openModal(dlg, focusEl) {
  if (dlg.open) return;
  dlg._opener = document.activeElement;
  dlg.showModal();
  const target = focusEl || dlg.querySelector('[data-autofocus]') || dlg.querySelector('h2');
  if (target) target.focus({ preventScroll: true });
}

export function initDialog(dlg) {
  dlg.addEventListener('close', () => {
    const o = dlg._opener;
    dlg._opener = null;
    if (o && o.isConnected && typeof o.focus === 'function' && !dlg.dataset.noRestore) o.focus({ preventScroll: true });
  });
}

// ---------------------------------------------------------------- popover menus

let openMenu = null;

export function closeMenus({ restoreFocus = false } = {}) {
  if (!openMenu) return;
  const { button, menu } = openMenu;
  menu.hidden = true;
  button.setAttribute('aria-expanded', 'false');
  openMenu = null;
  if (restoreFocus) button.focus();
}

/** Wire a trigger button to a role=menu element (items: [role=menuitem]). */
export function attachMenu(button, menu) {
  button.setAttribute('aria-haspopup', 'menu');
  button.setAttribute('aria-expanded', 'false');
  const items = () => [...menu.querySelectorAll('[role="menuitem"]:not([hidden])')];
  const open = (focusIndex) => {
    closeMenus();
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    openMenu = { button, menu };
    const list = items();
    if (list.length) list[focusIndex === 'last' ? list.length - 1 : 0].focus();
  };
  button.addEventListener('click', () => { if (openMenu && openMenu.menu === menu) closeMenus(); else open(0); });
  button.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); open(0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); open('last'); }
  });
  menu.addEventListener('keydown', (e) => {
    const list = items();
    const i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
    else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenus({ restoreFocus: true }); }
    else if (e.key === 'Tab') closeMenus();
  });
  menu.addEventListener('click', (e) => { if (e.target.closest('[role="menuitem"]')) closeMenus(); });
}

document.addEventListener('pointerdown', (e) => {
  if (openMenu && !openMenu.menu.contains(e.target) && !openMenu.button.contains(e.target)) closeMenus();
});
