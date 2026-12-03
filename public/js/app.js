// app.js (Loom): the app shell. Wires the UI to engine.js (Forge) and db.js (Ledger).
// Rules: never touch cv.* or indexedDB here; every cv.Mat lives in the worker; every object URL is revoked.
import { CvEngine } from './engine.js';
import * as db from './db.js';
import { t } from './copy.js';
import { $, $$, h, icon, announce, toast, openModal, initDialog, attachMenu, closeMenus } from './ui.js';
import { inspectPhoto, PhotoError, makeThumbnail, prepareOriginal, baseName, truncate, pngFileName, formatBytes } from './imaging.js';

// ---------------------------------------------------------------- constants

const PRESETS = {
  pet: { detail: 6, thickness: 3, style: 'outline' },
  portrait: { detail: 5, thickness: 2, style: 'both' },
  landscape: { detail: 5, thickness: 3, style: 'outline' },
};
const FIRST_RUN = PRESETS.pet;
const DEBOUNCE_MS = 250;
const CHANGE_DEBOUNCE_MS = 150;   // 'change' (slider release / each arrow key) waits this long before the full render
const SLOW_UPDATE_MS = 1000;   // after this a regeneration shows "Drawing your page…" with Cancel
const ENGINE_SLOW_MS = 8000;   // chip switches to engine.loadingSlow
const READY_CHIP_MS = 2500;
const DB_STUCK_MS = 10000;
const NEARLY_FULL = 0.8;
const root = document.documentElement;

// ---------------------------------------------------------------- elements

const el = {
  header: $('#app-header'), wordmark: $('#wordmark'), startOver: $('#btn-start-over'), back: $('#btn-back'),
  closeCamera: $('#btn-close-camera'), compare: $('#btn-compare'), moreWrap: $('#page-more-wrap'), moreBtn: $('#btn-page-more'),
  moreMenu: $('#page-more-menu'), newPage: $('#btn-new-page'), help: $('#btn-help'),
  chip: $('#engine-chip'), chipText: $('#chip-text'), chipSpinner: $('#chip-spinner'), chipCancel: $('#chip-cancel'),
  banner: $('#banner'), fileInput: $('#file-input'),
  libLoading: $('#lib-loading'), libEmpty: $('#lib-empty'), libGridWrap: $('#lib-grid-wrap'), libList: $('#library-list'),
  libCount: $('#lib-count'), libError: $('#lib-error'), btnCamera: $('#btn-use-camera'), btnCameraLib: $('#btn-use-camera-lib'),
  camFrame: $('#camera-frame'), camVideo: $('#camera-video'), camStill: $('#camera-still'), camStarting: $('#camera-starting'),
  camBar: $('#camera-bar'), shutter: $('#btn-shutter'), camAfter: $('#camera-after'), retake: $('#btn-retake'), usePhoto: $('#btn-use-photo'),
  camError: $('#camera-error'), chooseInstead: $('#btn-choose-instead'),
  adjustTitle: $('#adjust-title'), previewFrame: $('#preview-frame'), origImg: $('#original-img'), prevImg: $('#preview-img'),
  updating: $('#updating'), work: $('#work'), cancelWork: $('#btn-cancel-work'), waiting: $('#waiting'), prevError: $('#preview-error'),
  panel: $('#panel'), panelBody: $('#panel-body'), detail: $('#detail'), thickness: $('#thickness'),
  detailReadout: $('#detail-readout'), thicknessReadout: $('#thickness-readout'), firstHint: $('#first-hint'), printTip: $('#print-tip'),
  moreOptions: $('#btn-more-options'), extras: $('#extras'), save: $('#btn-save'),
  pageTitle: $('#page-title'), pageDate: $('#page-date'), pageImg: $('#page-img'), pageSkel: $('#page-skeleton'),
  pageError: $('#page-error'), pageActions: $('#page-actions'), btnPrint: $('#btn-print'), btnDownload: $('#btn-download'),
  pmRename: $('#pm-rename'), pmAdjust: $('#pm-adjust'), pmDelete: $('#pm-delete'),
  dlgSave: $('#dlg-save'), formSave: $('#form-save'), saveName: $('#save-name'), saveStatus: $('#save-status'), saveError: $('#save-error'),
  saveConfirm: $('#save-confirm'), saveCancel: $('#save-cancel'), saveNewCopy: $('#save-newcopy'),
  dlgRename: $('#dlg-rename'), renameConfirm: $('#rename-confirm'), formRename: $('#form-rename'), renameName: $('#rename-name'), renameError: $('#rename-error'), renameCancel: $('#rename-cancel'),
  dlgPrint: $('#dlg-print'), formPrint: $('#form-print'), printThin: $('#print-thin'), printCancel: $('#print-cancel'),
  dlgAlert: $('#dlg-alert'), alertTitle: $('#alert-title'), alertText: $('#alert-text'), alertTip: $('#alert-tip'),
  alertStatus: $('#alert-status'), alertCancel: $('#alert-cancel'), alertConfirm: $('#alert-confirm'),
  dlgHelp: $('#dlg-help'), helpMain: $('#help-main'), helpStorage: $('#help-storage'), helpUsage: $('#help-usage'),
  helpNearly: $('#help-nearly'), helpStatus: $('#help-status'), helpHow: $('#help-how'), helpResources: $('#help-resources'),
  btnManageStorage: $('#btn-manage-storage'), btnResetEngine: $('#btn-reset-engine'), btnReloadLibrary: $('#btn-reload-library'),
  btnResetData: $('#btn-reset-data'), helpDone: $('#help-done'),
  storageBack: $('#storage-back'), storageTitle: $('#storage-title'), storageUsage2: $('#storage-usage-2'), storagePages: $('#storage-pages'),
  storageOriginals: $('#storage-originals'), btnDeleteOriginals: $('#btn-delete-originals'), storageStatus: $('#storage-status'), storageError: $('#storage-error'), storageDone: $('#storage-done'),
  dropOverlay: $('#drop-overlay'), printSheet: $('#print-sheet'), printImg: $('#print-img'), printFooter: $('#print-footer'),
};
const mql900 = window.matchMedia('(min-width: 900px)');
const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

// ---------------------------------------------------------------- state

const state = {
  view: 'library',
  pageId: null,
  pages: [],                 // library records (metadata + thumbBlob)
  libReady: false,
  dbOk: true,                // false while the library is blocked / closed / failed
  hiddenId: null,            // page hidden by a pending (deferred) delete
  pendingDelete: null,       // { id, committed, undone, toast, el }
  photo: null,               // { file, name, url, width, height, fromPageId }
  settings: { ...FIRST_RUN },
  initialKey: '',
  lastSettings: null,
  firstHintSeen: false,
  moreOpen: false,
  result: null,              // { blob, url, width, height, full, key }
  renderSeq: 0,
  updating: false,
  needsRender: false,
  compare: false,
  engineProblem: null,       // 'crash' | 'load' | null ('load' = the banner already explains, so no "Waiting" line)
  entrySettings: null,       // settings when Adjust opened: Cancel restores these if there is no result yet
  editPending: false,        // a slider/preset edit has not been rendered yet (Save waits)
  savePhase: null,           // null | 'engine' | 'store' while the Save dialog is working
  loadChip: false,           // the current engine load was a start/restart (shows the chip at once and the ready chip)
  focusBeforeWork: null,     // control that had focus when drawing started (Cancel returns focus there)
  camOpener: null,           // button that opened the camera; Esc/Close returns focus to it
  page: null,                // { rec, url } shown in S4
  saving: false,
  leaving: false,
  resetPending: false,
  camToken: 0,
  camStream: null,
  camBlob: null,
  readingToken: 0,
};
const thumbUrls = new Map();
const navWaiters = [];
/** Resolves after the next popstate has been handled (or after a short fallback). */
const nextNav = () => new Promise((res) => { navWaiters.push(res); setTimeout(res, 600); });
const flushNav = () => { for (const r of navWaiters.splice(0)) r(); };
const settingsKey = (s) => `${s.detail}|${s.thickness}|${s.style}`;
const matchPreset = (s) => Object.keys(PRESETS).find((k) => settingsKey(PRESETS[k]) === settingsKey(s)) || null;
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r('timeout'), ms))]);

// ---------------------------------------------------------------- banners (one at a time, by priority)

const BANNER_PRIO = { reading: 0, db: 1, engine: 2, storage: 3, private: 4, offline: 5 };
const banners = new Map();
const dismissed = new Set();
let bannerSig = '';

function setBanner(key, spec) {
  if (dismissed.has(key)) return;
  banners.set(key, spec);
  renderBanner();
}
function clearBanner(key) { if (banners.delete(key)) renderBanner(); }

function renderBanner() {
  let top = null;
  for (const [key, spec] of banners) if (!top || BANNER_PRIO[key] < BANNER_PRIO[top.key]) top = { key, spec };
  const sig = top ? `${top.key}|${top.spec.text}|${top.spec.action ? top.spec.action.label : ''}|${top.spec.role}` : '';
  if (sig === bannerSig) return;
  bannerSig = sig;
  el.banner.replaceChildren();
  if (!top) return;
  const { key, spec } = top;
  const node = h('div', { class: `banner float-solid ${spec.kind === 'error' ? 'is-error' : spec.kind === 'warning' ? 'is-warning' : ''}`.trim(), role: spec.role || 'status', 'data-testid': `banner-${key}` },
    icon(spec.kind === 'info' ? 'info' : 'alert', 'icon-s'),
    h('span', { class: 'banner-text', text: spec.text }));
  if (spec.action) {
    node.append(h('button', { type: 'button', class: 'btn btn-secondary btn-small', 'data-testid': `banner-${key}-action`, onclick: spec.action.onClick }, spec.action.label));
  }
  if (spec.dismissible) {
    const b = h('button', { type: 'button', class: 'btn btn-plain btn-icon', 'aria-label': t('nav.dismiss'), 'data-testid': `banner-${key}-dismiss`, onclick: () => { dismissed.add(key); banners.delete(key); renderBanner(); } }, icon('close'));
    node.append(b);
  }
  el.banner.append(node);
}

/** Inline error block: icon + message + one action + optional Details disclosure. */
function fillInlineError(box, { message, action, onAction, details }) {
  box.replaceChildren(icon('alert', 'icon-s'), h('span', { class: 'msg', text: message }));
  if (action) box.append(h('button', { type: 'button', class: 'btn btn-secondary btn-small', onclick: onAction }, action));
  if (details) box.append(h('details', {}, h('summary', {}, t('button.details')), h('pre', { text: details })));
  box.hidden = false;
}
const errDetails = (err) => `${err && err.name ? err.name : 'Error'}: ${(err && err.message) || String(err)}\n${navigator.userAgent}`;

// ---------------------------------------------------------------- engine

const engine = new CvEngine();
let slowTimer = 0;
let readyChipTimer = 0;

function setChip(text, { spinning = true, cancel = false } = {}) {
  clearTimeout(readyChipTimer);
  el.chip.classList.remove('is-gone');
  el.chipText.textContent = text;
  el.chipSpinner.hidden = false;
  el.chipSpinner.firstElementChild.setAttribute('href', `/icons/icons.svg#icon-${spinning ? 'spinner' : 'check'}`);
  el.chipSpinner.classList.toggle('icon-spin', spinning);
  el.chipCancel.hidden = !cancel;
  el.chipCancel.textContent = t('button.hide');
}
function hideChip() { el.chip.classList.add('is-gone'); }

const LOAD_CHIP_REASONS = new Set(['start', 'restart']);   // internal respawns (cancel, timeout, error, heap, crash) stay quiet

function onEngineStatus({ state: s, previous, reason, error }) {
  el.chip.dataset.state = s;
  root.dataset.engine = s;
  clearTimeout(slowTimer);
  if (s === 'loading') {
    clearBanner('engine');
    state.loadChip = reason == null || LOAD_CHIP_REASONS.has(reason);
    if (state.loadChip) {
      state.engineProblem = null;
      setChip(t('engine.loading'));
      slowTimer = setTimeout(() => { if (engine.state === 'loading') setChip(t('engine.loadingSlow'), { cancel: true }); }, ENGINE_SLOW_MS);
    } else {
      hideChip();
      slowTimer = setTimeout(() => { if (engine.state === 'loading') setChip(t('engine.loading'), { cancel: true }); }, ENGINE_SLOW_MS);
    }
  } else if (s === 'ready') {
    clearBanner('engine');
    state.engineProblem = null;
    if (previous === 'loading' && state.loadChip) {
      setChip(t('engine.ready'), { spinning: false });
      readyChipTimer = setTimeout(hideChip, READY_CHIP_MS);
    } else if (previous === 'loading') hideChip();
    if (state.needsRender && state.photo && state.view === 'adjust') { state.needsRender = false; startRender('full'); }
  } else if (s === 'error') {
    hideChip();
    if (reason === 'load-timeout') {
      state.engineProblem = 'load';
      setBanner('engine', { kind: 'error', role: 'alert', text: t('error.engineTimeout'), action: { label: t('button.tryAgain'), onClick: retryEngine } });
    } else if (reason === 'load-error') {
      state.engineProblem = 'load';
      setBanner('engine', { kind: 'error', role: 'alert', text: navigator.onLine === false ? t('error.engineLoadOffline') : t('error.engineLoad'), action: { label: t('button.tryAgain'), onClick: retryEngine } });
    } else if (reason === 'crash') {
      state.engineProblem = 'crash';
      if (state.view === 'adjust') showPreviewError('crash', error);
    }
  } else if (s === 'busy') {
    hideChip();
  }
  if (state.view === 'adjust') refreshAdjustUi();
}
engine.addEventListener('status', (e) => onEngineStatus(e.detail));

function retryEngine() {
  state.engineProblem = null;
  clearBanner('engine');
  engine.restart();
}
function resetEngine() {
  state.engineProblem = null;
  state.renderSeq++;                 // results of the old worker are stale
  clearWorkTimers();
  hidePreviewError();
  clearBanner('engine');
  state.needsRender = !!state.photo && state.view === 'adjust';
  engine.restart();
}
el.chipCancel.addEventListener('click', hideChip);

// ---------------------------------------------------------------- database

let stuckTimer = 0;

function handleDbError(err) {
  state.dbOk = false;
  const code = err && err.code;
  let text = t('error.dbOpenFailed');
  let role = 'alert';
  if (code === 'version') text = t('error.versionNewer');
  else if (code === 'blocked') text = t('error.dbUpgradeStuck');
  else if (code === 'closed') text = t('error.dbClosed');
  setBanner('db', { kind: 'error', role, text, action: { label: t('button.reload'), onClick: () => location.reload() } });
  console.warn('library error', err);
}

db.onDbEvent((ev) => {
  if (ev.type === 'blocked' && ev.operation === 'open') {
    state.dbOk = false;
    setBanner('db', { kind: 'warning', role: 'status', text: t('error.dbBlocked') });
    clearTimeout(stuckTimer);
    stuckTimer = setTimeout(() => {
      setBanner('db', { kind: 'error', role: 'alert', text: t('error.dbUpgradeStuck'), action: { label: t('button.reload'), onClick: () => location.reload() } });
    }, DB_STUCK_MS);
  } else if (ev.type === 'unblocked') {
    clearTimeout(stuckTimer);
    if (ev.operation === 'delete') { if (state.resetPending) finishReset(); return; }
    clearBanner('db');
    const needsReload = !state.dbOk || !state.libReady;   // the first open gave up (DbBlockedError) or is still waiting
    state.dbOk = true;
    if (needsReload) loadLibrary();
  } else if (ev.type === 'versionchange' || ev.type === 'close') {
    if (state.resetPending) return;
    state.dbOk = false;
    // versionchange: another tab upgraded or deleted the library. close: the browser dropped the connection.
    const text = ev.type === 'versionchange' ? t('error.versionNewer') : t('error.dbClosed');
    setBanner('db', { kind: 'error', role: 'alert', text, action: { label: t('button.reload'), onClick: () => location.reload() } });
    refreshAdjustUi();
  }
});

let libLoad = null;
/** One load at a time: a second caller (e.g. the 'unblocked' event) joins the one already running. */
function loadLibrary() {
  if (!libLoad) libLoad = doLoadLibrary().finally(() => { libLoad = null; });
  return libLoad;
}

async function doLoadLibrary() {
  showLibraryState('loading');
  try {
    await db.openDB();
    state.pages = await db.listPages();
    state.dbOk = true;
    state.libReady = true;
    el.libError.hidden = true;
    clearTimeout(stuckTimer);
    clearBanner('db');
    renderLibrary();
    checkStorage();
  } catch (err) {
    state.libReady = true;      // show the (empty) library under the banner; 'unblocked' reloads it because dbOk is false
    state.pages = [];
    handleDbError(err);
    renderLibrary();
  }
  refreshAdjustUi();
}

async function checkStorage() {
  try {
    const est = await db.storageEstimate();
    if (est.supported && est.percent != null && est.percent >= NEARLY_FULL) {
      setBanner('storage', { kind: 'warning', role: 'status', text: t('storage.nearlyFull'), action: { label: t('button.manageStorage'), onClick: () => openHelp('storage') } });
    } else clearBanner('storage');
    // Private window heuristic (unverified, docs/05 I): a tiny quota usually means a private window.
    if (est.supported && est.quota != null && est.quota < 120 * 1024 * 1024) {
      setBanner('private', { kind: 'info', role: 'status', text: t('info.privateWindow'), dismissible: true });
    }
  } catch { /* storage estimate is optional */ }
  if (el.dlgHelp.open) refreshStorageInfo();
}

// ---------------------------------------------------------------- library view

function showLibraryState(which) {
  el.libLoading.hidden = which !== 'loading';
  el.libEmpty.hidden = which !== 'empty';
  el.libGridWrap.hidden = which !== 'grid';
}

const visiblePages = () => state.pages.filter((p) => p.id !== state.hiddenId);

function revokeThumbs() { for (const u of thumbUrls.values()) URL.revokeObjectURL(u); thumbUrls.clear(); }

function renderLibrary() {
  revokeThumbs();
  el.libList.replaceChildren();
  const list = visiblePages();
  if (!state.libReady) { showLibraryState('loading'); return; }
  if (!list.length) showLibraryState('empty');
  else {
    showLibraryState('grid');
    el.libCount.textContent = list.length === 1 ? t('library.countOne') : t('library.count', { n: list.length });
    for (const p of list) el.libList.append(buildCard(p));
  }
  updateHeader();
}

function buildCard(p) {
  const url = URL.createObjectURL(p.thumbBlob);
  thumbUrls.set(p.id, url);
  const date = dateFmt.format(new Date(p.createdAt));
  const menu = h('div', { class: 'menu', role: 'menu', hidden: true, 'aria-label': t('library.cardMenu', { title: p.name }) },
    menuItem('open', t('page.open')), menuItem('rename', t('page.rename')), menuItem('download', t('page.download')),
    menuItem('print', t('page.print')), menuItem('delete', t('page.delete'), true));
  const btn = h('button', { type: 'button', class: 'btn btn-plain btn-icon', 'aria-label': t('library.cardMenu', { title: p.name }), 'data-testid': 'card-menu-button' }, icon('more'));
  const li = h('li', { class: 'card', 'data-testid': 'library-card', 'data-id': p.id, 'data-name': p.name },
    h('a', { class: 'card-link', href: `#page/${p.id}`, 'data-testid': 'card-open' },
      h('div', { class: 'thumb-wrap' }, h('img', { class: 'thumb', src: url, alt: '', loading: 'lazy', decoding: 'async' })),
      h('div', { class: 'card-meta' },
        h('span', { class: 'sr-only', text: 'Coloring page: ' }),
        h('span', { class: 'card-title', text: p.name, 'data-testid': 'card-title' }),
        h('span', { class: 'sr-only', text: ', ' }),
        h('span', { class: 'card-date', text: date }))),
    h('div', { class: 'menu-wrap card-more' }, btn, menu));
  attachMenu(btn, menu);
  return li;
}
function menuItem(action, label, danger = false) {
  return h('button', { type: 'button', role: 'menuitem', tabindex: '-1', class: `menu-item${danger ? ' menu-item-danger' : ''}`, 'data-action': action, 'data-testid': `menu-${action}` },
    danger ? icon('trash') : null, danger ? h('span', { text: label }) : label);
}

el.libList.addEventListener('click', (e) => {
  const link = e.target.closest('a.card-link');
  const card = e.target.closest('.card');
  if (!card) return;
  const id = card.dataset.id;
  if (link) { e.preventDefault(); go('page', { id }); return; }
  const item = e.target.closest('[data-action]');
  if (!item) return;
  const rec = state.pages.find((p) => p.id === id);
  if (!rec) return;
  switch (item.dataset.action) {
    case 'open': go('page', { id }); break;
    case 'rename': openRename(rec, document.querySelector(`.card[data-id="${id}"] [data-testid="card-menu-button"]`)); break;
    case 'download': downloadPage(id, rec.name); break;
    case 'print': printSaved(id, rec); break;
    case 'delete': startDelete(id); break;
  }
});

// ---------------------------------------------------------------- views and routing

function updateHeader() {
  const v = state.view;
  const libNonEmpty = visiblePages().length > 0;
  el.wordmark.hidden = v !== 'library';
  el.startOver.hidden = v !== 'adjust';
  el.back.hidden = v !== 'page';
  el.closeCamera.hidden = v !== 'camera';
  el.compare.hidden = v !== 'adjust';
  el.moreWrap.hidden = v !== 'page';
  el.newPage.hidden = !(v === 'library' && libNonEmpty);
  el.btnCamera.hidden = !camSupported();
  el.btnCameraLib.hidden = !camSupported();
}

function showView(name) {
  state.view = name;
  document.body.dataset.view = name;
  for (const s of $$('main > section[data-view]')) s.hidden = s.dataset.view !== name;
  updateHeader();
  updateDock();
}

function urlFor(view, id) {
  if (view === 'library') return location.pathname;
  if (view === 'page') return `#page/${id}`;
  return `#${view}`;
}

/** Navigate. replace=true overwrites the current history entry. */
function go(view, { id = null, replace = false, focus = true } = {}) {
  const i = ((history.state && history.state.i) || 0) + (replace ? 0 : 1);
  const st = { v: view, id, i };
  if (replace) history.replaceState(st, '', urlFor(view, id));
  else history.pushState(st, '', urlFor(view, id));
  enterView(view, id, { focus });
}

/** Step back inside the app, or fall back to the library if this entry is the first one. */
function goBack() {
  if (history.state && history.state.i > 0) history.back();
  else go('library', { replace: true });
}

function leaveView(prev, next) {
  if (prev === 'library') el.libError.hidden = true;
  if (prev === 'camera') stopCamera();
  if (prev === 'adjust') cleanupAdjust();
  if (prev === 'page' && next !== 'page') cleanupPage();
  closeMenus();
}

function enterView(view, id, { focus = true } = {}) {
  const prev = state.view;
  if (prev !== view) leaveView(prev, view);
  if (view === 'adjust' && !state.photo) view = 'library';
  state.pageId = view === 'page' ? id : null;
  showView(view);
  let headingEl = null;
  if (view === 'library') {
    renderLibrary(); headingEl = el.libEmpty.hidden ? $('#lib-title') : $('#lib-empty-title');
    if (deleteAfterNav) { const did = deleteAfterNav; deleteAfterNav = null; startDelete(did); }
  }
  else if (view === 'camera') { startCamera(); headingEl = $('#camera-title'); }
  else if (view === 'adjust') { enterAdjust(); headingEl = el.adjustTitle; }
  else if (view === 'page') { loadPageView(id); headingEl = el.pageTitle; }
  if (focus && prev !== view && headingEl) {
    const opener = prev === 'camera' && view === 'library' ? state.camOpener : null;
    const target = opener && opener.isConnected && !opener.hidden && !opener.closest('[hidden]') ? opener : headingEl;
    target.focus({ preventScroll: true });
  }
  if (prev === 'camera' && view !== 'camera') state.camOpener = null;
  window.scrollTo(0, 0);
}

function parseLocation() {
  const m = /^#page\/(.+)$/.exec(location.hash);
  return m ? { v: 'page', id: decodeURIComponent(m[1]) } : { v: 'library', id: null };
}

window.addEventListener('popstate', async (e) => {
  try { await onPopState(e); } finally { flushNav(); }
});

async function onPopState(e) {
  for (const d of $$('dialog[open]')) { d.dataset.noRestore = ''; d.close(); delete d.dataset.noRestore; }
  const target = e.state && e.state.v ? e.state : parseLocation();
  let view = target.v;
  if ((view === 'camera' || view === 'adjust') && !(view === 'adjust' && state.photo)) view = 'library';
  if (view === state.view && (target.id || null) === (state.pageId || null)) return;   // only a sheet closed
  if (state.view === 'adjust' && view !== 'adjust' && isDirty() && !state.leaving) {
    const ok = await confirmAlert({ title: t('adjust.discardConfirmTitle'), text: t('adjust.discardConfirmText'), confirm: t('adjust.discardConfirmYes') });
    if (!ok) { history.pushState({ v: 'adjust', id: null, i: ((history.state && history.state.i) || 0) + 1 }, '', '#adjust'); return; }
  }
  state.leaving = false;
  enterView(view, target.id || null);
}

// ---------------------------------------------------------------- dock height (toasts sit above the docked panel)

function updateDock() {
  const docked = !mql900.matches;
  const target = state.view === 'adjust' ? el.panel : state.view === 'page' ? el.pageActions : null;
  const px = target && docked ? Math.ceil(target.getBoundingClientRect().height) : 0;
  root.style.setProperty('--dock-height', `${px}px`);
  updatePanelCue();
}
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(updateDock);
  ro.observe(el.panel);
  ro.observe(el.pageActions);
}
mql900.addEventListener('change', () => { layoutPanel(); updateDock(); });

// ---------------------------------------------------------------- photo input: file, drop, camera

for (const b of $$('[data-choose]')) b.addEventListener('click', () => el.fileInput.click());
el.newPage.addEventListener('click', () => el.fileInput.click());
el.fileInput.addEventListener('change', () => {
  const file = el.fileInput.files && el.fileInput.files[0];
  el.fileInput.value = '';
  if (file) handlePickedFile(file);
});

/** The inline error block of the current view (errors never live only in a toast). */
function errorBox() {
  switch (state.view) {
    case 'adjust': return el.prevError;
    case 'camera': return el.camError;
    case 'page': return el.pageError;
    default: return el.libError;
  }
}

function showInputError(err) {
  const kind = err instanceof PhotoError ? err.kind : 'unsupported';
  const message = kind === 'too-big' ? t('error.photoTooBig') : t('error.unsupportedFile');
  if (state.view === 'camera') el.chooseInstead.hidden = true;   // the error carries its own Choose photo button
  fillInlineError(errorBox(), { message, action: t('input.choose'), onAction: () => el.fileInput.click(), details: errDetails(err) });
}

async function handlePickedFile(file, { name } = {}) {
  el.libError.hidden = true;
  const token = ++state.readingToken;
  const slow = setTimeout(() => {
    if (token === state.readingToken) setBanner('reading', { kind: 'info', role: 'status', text: t('input.reading'), action: { label: t('button.cancel'), onClick: () => { state.readingToken++; clearBanner('reading'); } } });
  }, 1000);
  let info;
  try {
    info = await inspectPhoto(file);
  } catch (err) {
    clearTimeout(slow); clearBanner('reading');
    if (token === state.readingToken) showInputError(err);
    return;
  }
  clearTimeout(slow); clearBanner('reading');
  if (token !== state.readingToken) return;
  // replace the previous photo (and its object URL)
  if (state.photo) URL.revokeObjectURL(state.photo.url);
  state.photo = { file, name: name != null ? name : baseName(file.name), url: URL.createObjectURL(file), width: info.width, height: info.height, fromPageId: null };
  state.settings = { ...(state.lastSettings || FIRST_RUN) };
  openAdjust();
}

function openAdjust() {
  if (state.view === 'adjust') { enterAdjust(); return; }
  if (state.view === 'camera') go('adjust', { replace: true });
  else go('adjust');
}

// drag and drop
let dragDepth = 0;
const hasFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
const dropAllowed = () => (state.view === 'library' || state.view === 'adjust') && !$('dialog[open]');
window.addEventListener('dragenter', (e) => { if (!hasFiles(e) || !dropAllowed()) return; e.preventDefault(); dragDepth++; el.dropOverlay.hidden = false; });
window.addEventListener('dragover', (e) => { if (hasFiles(e) && dropAllowed()) e.preventDefault(); });
window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) el.dropOverlay.hidden = true; });
window.addEventListener('drop', async (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0; el.dropOverlay.hidden = true;
  if (!dropAllowed()) return;
  const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/')) || e.dataTransfer.files[0];
  if (!file) return;
  if (state.view === 'adjust' && isDirty()) {
    const ok = await confirmAlert({ title: t('adjust.discardConfirmTitle'), text: t('adjust.discardConfirmText'), confirm: t('adjust.discardConfirmYes') });
    if (!ok) return;
  }
  handlePickedFile(file);
});

// camera
const camSupported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
for (const b of [el.btnCamera, el.btnCameraLib]) {
  b.addEventListener('click', () => { if (!camSupported()) return; state.camOpener = b; go('camera'); });
}
el.closeCamera.addEventListener('click', () => { goBack(); });
// Esc leaves the camera when nothing else (dialog, menu) is open; focus returns to the button that opened it
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented || state.view !== 'camera') return;
  if ($('dialog[open]') || $('.menu:not([hidden])')) return;
  e.preventDefault();
  goBack();
});

function stopCamera() {
  state.camToken++;
  if (state.camStream) { state.camStream.getTracks().forEach((tr) => tr.stop()); state.camStream = null; }
  el.camVideo.srcObject = null;
  if (el.camStill.src) { URL.revokeObjectURL(el.camStill.src); el.camStill.removeAttribute('src'); }
  state.camBlob = null;
}

function cameraReset() {
  el.camError.hidden = true;
  el.camFrame.hidden = false;
  el.camStill.hidden = true;
  el.camVideo.hidden = false;
  el.camStarting.hidden = false;
  el.camBar.hidden = true;
  el.camAfter.hidden = true;
  el.shutter.hidden = false;
  el.chooseInstead.hidden = false;
}

async function startCamera() {
  stopCamera();
  cameraReset();
  const token = state.camToken;
  if (!camSupported()) { showCameraError({ name: 'NotFoundError', message: 'No camera API' }); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 } }, audio: false });
    if (token !== state.camToken) { stream.getTracks().forEach((tr) => tr.stop()); return; }   // closed while the prompt was open
    state.camStream = stream;
    el.camVideo.srcObject = stream;
    await el.camVideo.play().catch(() => {});
    el.camStarting.hidden = true;
    el.camBar.hidden = false;
    announce(t('camera.ready'));
    el.shutter.focus({ preventScroll: true });
  } catch (err) {
    if (token === state.camToken) showCameraError(err);
  }
}

function showCameraError(err) {
  stopCamera();
  el.camFrame.hidden = true;
  const name = err && err.name;
  let message = t('error.cameraInUse');
  let action = t('button.tryAgain');
  let onAction = () => startCamera();
  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') { message = t('error.cameraDenied'); action = t('input.choose'); onAction = () => el.fileInput.click(); el.chooseInstead.hidden = true; }
  else if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'DevicesNotFoundError') { message = t('error.cameraNone'); action = t('input.choose'); onAction = () => el.fileInput.click(); el.chooseInstead.hidden = true; }
  fillInlineError(el.camError, { message, action, onAction, details: errDetails(err) });
}

el.shutter.addEventListener('click', async () => {
  if (!state.camStream || !el.camVideo.videoWidth) return;
  try {
    const bmp = await createImageBitmap(el.camVideo);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width; canvas.height = bmp.height;
    canvas.getContext('2d').drawImage(bmp, 0, 0);
    bmp.close();
    const blob = await new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.92));
    state.camBlob = blob;
    el.camVideo.pause();
    if (el.camStill.src) URL.revokeObjectURL(el.camStill.src);
    el.camStill.src = URL.createObjectURL(blob);
    el.camStill.hidden = false;
    el.shutter.hidden = true;
    el.camAfter.hidden = false;
    announce(t('camera.captured'));
    el.usePhoto.focus({ preventScroll: true });
  } catch (err) {
    showCameraError(err);
  }
});
el.retake.addEventListener('click', () => {
  el.camStill.hidden = true;
  if (el.camStill.src) { URL.revokeObjectURL(el.camStill.src); el.camStill.removeAttribute('src'); }
  state.camBlob = null;
  el.camAfter.hidden = true;
  el.shutter.hidden = false;
  el.camVideo.play().catch(() => {});
  el.shutter.focus({ preventScroll: true });
});
el.usePhoto.addEventListener('click', () => {
  const blob = state.camBlob;
  if (!blob) return;
  const file = new File([blob], 'camera-photo.jpg', { type: 'image/jpeg' });
  handlePickedFile(file, { name: '' });
});

// ---------------------------------------------------------------- S3 adjust

const isDirty = () => state.view === 'adjust' && !!state.photo && settingsKey(state.settings) !== state.initialKey;
let debounceTimer = 0;
let updatingTimer = 0;
let slowWorkTimer = 0;
let doneTimer = 0;

function layoutPanel() {
  if (mql900.matches) {
    el.panelBody.prepend(el.extras);          // tab order = visual order: Preset, Style, Detail, Thickness
    el.extras.hidden = false;
  } else {
    el.moreOptions.after(el.extras);          // Detail, Thickness, More options, then Preset and Style
    el.extras.hidden = !state.moreOpen;
  }
  el.moreOptions.setAttribute('aria-expanded', String(state.moreOpen));
}
el.moreOptions.addEventListener('click', () => { state.moreOpen = !state.moreOpen; layoutPanel(); updateDock(); });

function syncControls() {
  const s = state.settings;
  el.detail.value = s.detail;
  el.thickness.value = s.thickness;
  el.detail.style.setProperty('--fill', `${((s.detail - 1) / 9) * 100}%`);
  el.thickness.style.setProperty('--fill', `${((s.thickness - 1) / 4) * 100}%`);
  el.detail.setAttribute('aria-valuetext', t('adjust.detailValue', { n: s.detail }));
  el.thickness.setAttribute('aria-valuetext', t('adjust.thicknessValue', { n: s.thickness }));
  el.detailReadout.textContent = t('adjust.detailReadout', { n: s.detail });
  el.thicknessReadout.textContent = t('adjust.thicknessReadout', { n: s.thickness });
  const preset = matchPreset(s);
  for (const r of $$('input[name="preset"]')) r.checked = r.value === preset;
  for (const r of $$('input[name="style"]')) r.checked = r.value === s.style;
  el.printTip.hidden = s.thickness !== 1;
}

function enterAdjust() {
  clearTimeout(debounceTimer);
  state.renderSeq++;
  dropResult();
  state.compare = false;
  state.engineProblem = state.engineProblem === 'crash' ? null : state.engineProblem;
  hidePreviewError();
  el.compare.setAttribute('aria-pressed', 'false');
  el.origImg.src = state.photo.url;
  el.firstHint.hidden = state.firstHintSeen;
  state.initialKey = settingsKey(state.settings);
  state.entrySettings = { ...state.settings };
  state.editPending = false;
  layoutPanel();
  syncControls();
  syncPreviewImages();
  updateDock();
  if (engine.state === 'ready' || engine.state === 'busy') startRender('full');
  else state.needsRender = true;
  refreshAdjustUi();
}

function cleanupAdjust() {
  clearTimeout(debounceTimer);
  clearWorkTimers();
  state.editPending = false;
  state.renderSeq++;                  // late results are dropped
  state.needsRender = false;
  dropResult();
  if (state.photo) { URL.revokeObjectURL(state.photo.url); }
  el.origImg.removeAttribute('src');
  el.prevImg.removeAttribute('src');
  state.photo = null;
  root.style.setProperty('--dock-height', '0px');
}

function dropResult() {
  if (state.result) URL.revokeObjectURL(state.result.url);
  state.result = null;
  el.prevImg.hidden = true;
}

function syncPreviewImages() {
  const showOrig = state.compare || !state.result;
  el.previewFrame.classList.toggle('is-original', showOrig);   // paper softening never applies to the original photo
  el.origImg.hidden = !showOrig;
  el.prevImg.hidden = showOrig;
}

function refreshAdjustUi() {
  if (state.view !== 'adjust') return;
  const waiting = !!state.photo && !state.result && (engine.state === 'loading') && !state.engineProblem;
  el.waiting.hidden = !waiting;
  el.compare.disabled = !state.result;
  el.save.disabled = !(state.result && !state.updating && !state.editPending && state.dbOk && !state.saving);
  updatePanelCue();
}

/** Bottom fade on the panel body while more content is hidden below (mask is set by .has-more). */
function updatePanelCue() {
  const b = el.panelBody;
  b.classList.toggle('has-more', b.scrollHeight - b.clientHeight - b.scrollTop > 2);
}
el.panelBody.addEventListener('scroll', updatePanelCue, { passive: true });
window.addEventListener('resize', updatePanelCue);

function clearWorkTimers() {
  clearTimeout(updatingTimer); clearTimeout(slowWorkTimer);
  state.updating = false;
  el.previewFrame.classList.remove('is-updating');
  el.updating.hidden = true;
  el.work.hidden = true;
}

function startRender(mode) {
  if (!state.photo) return;
  clearTimeout(debounceTimer);
  if (engine.state === 'loading' || engine.state === 'error') { state.needsRender = true; refreshAdjustUi(); return; }
  hidePreviewError();
  const id = ++state.renderSeq;
  const used = { ...state.settings };
  const settings = { ...used, preset: matchPreset(used) };
  const key = settingsKey(used);
  state.editPending = false;
  const active = document.activeElement;
  state.focusBeforeWork = active && active !== document.body && (el.panel.contains(active) || el.header.contains(active)) ? active : null;
  clearWorkTimers();
  state.updating = true;
  updatingTimer = setTimeout(() => {
    if (id !== state.renderSeq) return;
    if (state.result) { el.previewFrame.classList.add('is-updating'); el.updating.hidden = false; }
  }, 200);
  slowWorkTimer = setTimeout(() => {
    if (id !== state.renderSeq) return;
    el.updating.hidden = true;
    el.work.hidden = false;
    announce(t('work.inProgress'));
  }, SLOW_UPDATE_MS);
  refreshAdjustUi();
  engine.process(state.photo.file, settings, { preview: mode === 'preview' }).then((res) => {
    if (id !== state.renderSeq) return;
    clearWorkTimers();
    applyResult(res, { full: mode === 'full', key, settings: used });
  }, (err) => {
    if (err && (err.name === 'StaleResultError' || err.name === 'AbortError')) return;
    if (id !== state.renderSeq) return;
    clearWorkTimers();
    handleRenderError(err);
    refreshAdjustUi();
  });
}

function applyResult(res, { full, key, settings }) {
  const url = URL.createObjectURL(res.blob);
  const old = state.result;
  state.result = { blob: res.blob, url, width: res.width, height: res.height, full, key, settings };
  el.prevImg.src = url;
  if (old) URL.revokeObjectURL(old.url);
  state.engineProblem = null;
  syncPreviewImages();
  refreshAdjustUi();
  clearTimeout(doneTimer);
  doneTimer = setTimeout(() => announce(t('work.done')), 500);
}

function handleRenderError(err) {
  const kind = err && err.kind;
  if (err && err.name === 'TimeoutError' && kind === 'load-timeout') { state.needsRender = true; return; }   // the banner explains
  if (kind === 'load') { state.needsRender = true; return; }
  if (err && err.name === 'TimeoutError') showPreviewError('timeout', err);          // the engine was restarted: Reset engine
  else if (kind === 'decode') showPreviewError('decode', err);
  else if (kind === 'crash' || kind === 'fatal') showPreviewError('crash', err);      // Reset engine
  else showPreviewError('draw', err);                                                 // opencv / pipeline / input: the engine is fine
}

function showPreviewError(type, err) {
  if (type === 'timeout' || type === 'crash') state.engineProblem = type;   // no "Waiting for the drawing engine…" next to this error
  if (type === 'timeout') fillInlineError(el.prevError, { message: t('error.timeout'), action: t('button.resetEngine'), onAction: resetEngine, details: errDetails(err) });
  else if (type === 'decode') fillInlineError(el.prevError, { message: t('error.unsupportedFile'), action: t('input.choose'), onAction: () => el.fileInput.click(), details: errDetails(err) });
  else if (type === 'draw') fillInlineError(el.prevError, { message: t('error.drawFailed'), action: t('button.tryAgain'), onAction: () => startRender('full'), details: errDetails(err) });
  else fillInlineError(el.prevError, { message: t('error.engineFailed'), action: t('button.resetEngine'), onAction: resetEngine, details: errDetails(err) });
}
function hidePreviewError() { el.prevError.hidden = true; el.prevError.replaceChildren(); }

el.cancelWork.addEventListener('click', () => {
  state.renderSeq++;
  state.needsRender = false;
  clearTimeout(debounceTimer);
  state.editPending = false;
  clearWorkTimers();
  engine.cancel();
  // Save stores what is shown, so the controls go back to the settings of the drawing still on screen
  // (or to the entry defaults when there is no drawing yet).
  const back = state.result ? state.result.settings : state.entrySettings;
  if (back) { state.settings = { ...back }; syncControls(); }
  syncPreviewImages();
  refreshAdjustUi();
  const f = state.focusBeforeWork;
  (f && f.isConnected && !f.disabled && !f.closest('[hidden]') ? f : el.detail).focus({ preventScroll: true });
  toast(t('work.cancelled'), { tone: 'info' });   // the toast region is the only announcer
});

// controls
function setCompare(on, { say = true } = {}) {
  if (on && !state.result) return;
  state.compare = on;
  el.compare.setAttribute('aria-pressed', String(on));
  syncPreviewImages();
  if (say) announce(on ? t('adjust.showingOriginal') : t('adjust.showingPage'));
}
el.compare.addEventListener('click', () => setCompare(!state.compare));

function onSettingsEdited() {
  if (state.compare) setCompare(false);
  state.editPending = true;
  syncControls();
  refreshAdjustUi();
}
el.detail.addEventListener('input', () => {
  state.settings.detail = Number(el.detail.value);
  onSettingsEdited();
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => startRender('preview'), DEBOUNCE_MS);
});
el.thickness.addEventListener('input', () => {
  state.settings.thickness = Number(el.thickness.value);
  onSettingsEdited();
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => startRender('preview'), DEBOUNCE_MS);
});
for (const sl of [el.detail, el.thickness]) {
  // 'change' fires on release and on every arrow-key press: wait briefly so a burst makes one full render
  sl.addEventListener('change', () => { clearTimeout(debounceTimer); debounceTimer = setTimeout(() => startRender('full'), CHANGE_DEBOUNCE_MS); });
}
el.detail.addEventListener('change', () => {
  if (!state.firstHintSeen) {
    state.firstHintSeen = true;
    el.firstHint.hidden = true;
    db.setSetting('firstHintSeen', true).catch(() => {});
  }
});
for (const r of $$('input[name="preset"]')) {
  r.addEventListener('change', () => {
    if (!r.checked) return;
    state.settings = { ...PRESETS[r.value] };
    onSettingsEdited();
    startRender('full');
  });
}
for (const r of $$('input[name="style"]')) {
  r.addEventListener('change', () => {
    if (!r.checked) return;
    state.settings.style = r.value;
    onSettingsEdited();
    startRender('full');
  });
}

el.startOver.addEventListener('click', async () => {
  if (isDirty()) {
    const ok = await confirmAlert({ title: t('adjust.discardConfirmTitle'), text: t('adjust.discardConfirmText'), confirm: t('adjust.discardConfirmYes') });
    if (!ok) return;
  }
  state.leaving = true;
  goBack();
});

// ---------------------------------------------------------------- save

el.save.addEventListener('click', () => {
  if (el.save.disabled) return;
  el.saveName.value = (state.photo && state.photo.name) || t('save.namePlaceholder');
  el.saveError.hidden = true; el.saveStatus.hidden = true;
  el.saveNewCopy.textContent = t('save.newCopy');
  el.saveNewCopy.hidden = !(state.photo && state.photo.fromPageId);
  el.saveConfirm.disabled = false; el.saveConfirm.textContent = t('button.save');
  el.saveCancel.disabled = false;
  openModal(el.dlgSave, el.saveName);
  el.saveName.select();
});

/** Cancel in the Save dialog: closes it, or (while the full-size drawing runs) stops that drawing first. */
function cancelSave() {
  if (!state.saving) { el.dlgSave.close(); return; }
  if (state.savePhase === 'engine') engine.cancel();   // the pending job rejects with AbortError: a quiet close below
}
el.saveCancel.addEventListener('click', cancelSave);
el.dlgSave.addEventListener('cancel', (e) => { if (state.saving) { e.preventDefault(); cancelSave(); } });

el.formSave.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (state.saving) return;
  const name = el.saveName.value.trim().slice(0, 80) || t('save.namePlaceholder');
  state.saving = true;
  state.savePhase = 'engine';
  el.saveError.hidden = true;
  el.saveConfirm.disabled = true; el.saveCancel.disabled = false;   // Cancel stays live while the engine draws
  el.saveConfirm.textContent = t('save.inProgress');
  el.saveStatus.hidden = false; el.saveStatus.replaceChildren(icon('spinner', 'icon-s icon-spin'), h('span', { text: t('save.inProgress') }));
  announce(t('save.inProgress'));
  el.saveConfirm.setAttribute('aria-busy', 'true');
  try {
    let page = state.result;
    const used = page.settings || state.settings;
    if (!page.full) {          // the preview was small: render full size with the settings that produced it
      const res = await engine.process(state.photo.file, { ...used, preset: matchPreset(used) }, { supersede: false, timeoutMs: 60000 });
      page = { blob: res.blob, width: res.width, height: res.height };
    }
    state.savePhase = 'store';
    el.saveCancel.disabled = true;
    const [thumbnail, original] = await Promise.all([
      makeThumbnail(page.blob, { width: page.width, height: page.height }),
      prepareOriginal(state.photo.file, { width: state.photo.width, height: state.photo.height }),
    ]);
    const wasEmpty = state.pages.length === 0;
    const fromPage = !!state.photo.fromPageId;
    const rec = await db.savePage({
      name, original, page: page.blob, thumbnail,
      settings: { ...used, preset: matchPreset(used) }, width: page.width, height: page.height,
    });
    state.lastSettings = { ...used };
    db.setSetting('lastSettings', state.lastSettings).catch(() => {});
    state.pages = await db.listPages();
    el.dlgSave.close();
    state.saving = false; state.savePhase = null;
    afterSave(rec.id, name, wasEmpty, fromPage);
  } catch (err) {
    state.saving = false; state.savePhase = null;
    el.saveStatus.hidden = true;
    el.saveConfirm.disabled = false; el.saveCancel.disabled = false;
    el.saveConfirm.removeAttribute('aria-busy');
    if (err && err.name === 'AbortError') {      // the user cancelled the drawing: nothing to report
      el.saveConfirm.textContent = t('button.save');
      el.dlgSave.close();
      return;
    }
    el.saveConfirm.textContent = t('button.tryAgain');
    if (err && err.code === 'quota') {
      fillInlineError(el.saveError, { message: t('error.storageFull'), action: t('button.manageStorage'), onAction: () => { el.dlgSave.close(); openHelp('storage'); }, details: errDetails(err) });
    } else {
      if (err && ['version', 'closed', 'unavailable', 'blocked'].includes(err.code)) handleDbError(err);
      fillInlineError(el.saveError, { message: t('error.saveFailed'), details: errDetails(err) });
    }
  } finally {
    refreshAdjustUi();
  }
});

/**
 * Go back to the library without leaving a stray history entry. `steps` = entries to pop (default: the Adjust entry,
 * plus the page entry when Adjust was opened from a saved page).
 */
async function returnToLibrary(steps) {
  const i = (history.state && history.state.i) || 0;
  state.leaving = true;                       // popstate must not ask "Start over?" again
  const n = Math.min(steps, i);
  if (n > 0) { const done = nextNav(); history.go(-n); await done; }
  if (state.view !== 'library') go('library', { replace: true, focus: false });
  state.leaving = false;
}

async function afterSave(id, name, wasEmpty, fromPage) {
  await returnToLibrary(fromPage ? 2 : 1);
  const first = $('.card-link');
  if (first) first.focus({ preventScroll: true });
  toast(t('save.success'), { action: t('button.open'), onAction: () => go('page', { id }) });
  // Ask the browser to keep our data after every save until it says yes; tell the user once, when that happens.
  try {
    const est = await db.storageEstimate();
    if (est.supported && est.persisted === false && (await db.requestPersist()) === true) toast(t('save.firstPersist'), { tone: 'info' });
  } catch { /* optional */ }
  checkStorage();
}

// ---------------------------------------------------------------- S4 page view

async function loadPageView(id) {
  cleanupPage();
  el.pageImg.hidden = true; el.pageSkel.hidden = false; el.pageError.hidden = true;
  el.pageTitle.textContent = ''; el.pageDate.textContent = '';
  el.btnPrint.disabled = true; el.btnDownload.disabled = true;
  if (!id || id === state.hiddenId) { go('library', { replace: true, focus: false }); if (id) toast(t('page.notFound'), { tone: 'info' }); return; }
  let rec;
  try {
    await db.openDB();
    rec = await db.getPage(id);
  } catch (err) {
    if (state.view !== 'page' || state.pageId !== id) return;
    el.pageSkel.hidden = true;
    handleDbError(err);
    fillInlineError(el.pageError, { message: t('error.dbOpenFailed'), action: t('button.reload'), onAction: () => location.reload(), details: errDetails(err) });
    return;
  }
  if (state.view !== 'page' || state.pageId !== id) return;
  if (!rec) { go('library', { replace: true, focus: false }); toast(t('page.notFound'), { tone: 'info' }); return; }
  const url = URL.createObjectURL(rec.pageBlob);
  state.page = { rec, url };
  el.pageImg.src = url;
  el.pageImg.alt = t('page.imageAlt', { title: rec.name });
  el.pageImg.hidden = false; el.pageSkel.hidden = true;
  el.pageTitle.textContent = rec.name;
  el.pageDate.textContent = dateFmt.format(new Date(rec.createdAt));
  el.btnPrint.disabled = false; el.btnDownload.disabled = false;
  el.pmAdjust.hidden = !rec.originalId;
  updateDock();
}

function cleanupPage() {
  if (state.page) { URL.revokeObjectURL(state.page.url); state.page = null; }
  el.pageImg.removeAttribute('src');
}

el.back.addEventListener('click', goBack);
attachMenu(el.moreBtn, el.moreMenu);
el.btnPrint.addEventListener('click', () => { if (state.page) openPrint({ blob: state.page.rec.pageBlob, title: state.page.rec.name, thickness: state.page.rec.settings && state.page.rec.settings.thickness, width: state.page.rec.width, height: state.page.rec.height, opener: el.btnPrint }); });
el.btnDownload.addEventListener('click', () => { if (state.page) downloadBlob(state.page.rec.pageBlob, state.page.rec.name); });
el.pmRename.addEventListener('click', () => { if (state.page) openRename(state.page.rec, el.moreBtn); });
el.pmDelete.addEventListener('click', () => {
  if (!state.page) return;
  deleteAfterNav = state.page.rec.id;
  goBack();
});
el.pmAdjust.addEventListener('click', async () => {
  if (!state.page || !state.page.rec.originalId) return;
  const rec = state.page.rec;
  try {
    const orig = await db.getOriginal(rec.originalId);
    if (!orig || !orig.blob) throw new Error('original missing');
    const file = orig.blob;
    const info = await inspectPhoto(file);
    if (state.photo) URL.revokeObjectURL(state.photo.url);
    state.photo = { file, name: rec.name, url: URL.createObjectURL(file), width: info.width, height: info.height, fromPageId: rec.id };
    const s = rec.settings || {};
    state.settings = { detail: s.detail || FIRST_RUN.detail, thickness: s.thickness || FIRST_RUN.thickness, style: s.style || FIRST_RUN.style };
    go('adjust');
  } catch (err) {
    // the page stays open; the error sits under it with the fallback
    fillInlineError(el.pageError, { message: t('error.originalMissing'), action: t('input.choose'), onAction: () => el.fileInput.click(), details: errDetails(err) });
  }
});

let deleteAfterNav = null;   // S4 "Delete": go back to the library first, then start the deferred delete

// ---------------------------------------------------------------- download

function downloadBlob(blob, title) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: pngFileName(title) });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(t('page.downloadStarted', { title: truncate(title, 30) }), { tone: 'info' });
}

async function downloadPage(id, title) {
  try {
    const rec = await db.getPage(id);
    if (!rec) throw new Error('not found');
    downloadBlob(rec.pageBlob, rec.name || title);
  } catch (err) {
    fillInlineError(errorBox(), { message: t('error.downloadFailed'), action: t('button.tryAgain'), onAction: () => { errorBox().hidden = true; downloadPage(id, title); }, details: errDetails(err) });
  }
}

// ---------------------------------------------------------------- rename

let renameTarget = null;
function openRename(rec, opener) {
  renameTarget = rec;
  el.renameName.value = rec.name;
  el.renameName.removeAttribute('aria-invalid');
  el.renameError.hidden = true;
  el.renameConfirm.textContent = t('button.save');
  openModal(el.dlgRename, el.renameName);
  if (opener) el.dlgRename._opener = opener;
  el.renameName.select();
}
el.renameCancel.addEventListener('click', () => el.dlgRename.close());
el.formRename.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = el.renameName.value.trim();
  if (!name) { el.renameName.setAttribute('aria-invalid', 'true'); el.renameError.querySelector('span').textContent = t('page.renameError'); el.renameError.hidden = false; el.renameName.focus(); return; }
  try {
    await db.renamePage(renameTarget.id, name.slice(0, 80));
    const clean = name.slice(0, 80);
    renameTarget.name = clean;
    const local = state.pages.find((p) => p.id === renameTarget.id);
    if (local) local.name = clean;
    if (state.page && state.page.rec.id === renameTarget.id) {
      state.page.rec.name = clean; el.pageTitle.textContent = clean; el.pageImg.alt = t('page.imageAlt', { title: clean });
    }
    el.dlgRename.close();
    if (state.view === 'library') renderLibrary();
  } catch (err) {
    el.renameName.setAttribute('aria-invalid', 'true');
    el.renameError.hidden = false;
    el.renameError.querySelector('span').textContent = t('error.renameFailed');
    el.renameConfirm.textContent = t('button.tryAgain');
    el.renameName.focus();
  }
});
el.renameName.addEventListener('input', () => { el.renameName.removeAttribute('aria-invalid'); el.renameError.hidden = true; el.renameConfirm.textContent = t('button.save'); });

// ---------------------------------------------------------------- delete (deferred until the Undo toast ends)

async function commitDelete(pd) {
  if (!pd || pd.committed || pd.undone) return;
  pd.committed = true;
  try {
    await db.deletePage(pd.id);
    state.pages = state.pages.filter((p) => p.id !== pd.id);
    const u = thumbUrls.get(pd.id);
    if (u) { URL.revokeObjectURL(u); thumbUrls.delete(pd.id); }
    const node = el.libList.querySelector(`.card[data-id="${CSS.escape(pd.id)}"]`);
    if (node) node.remove();
    checkStorage();
  } catch (err) {
    pd.committed = false; pd.undone = true;
    const box = state.view === 'page' ? el.pageError : el.libError;      // library stays the home of this error if the user is elsewhere
    fillInlineError(box, { message: t('error.deleteFailed'), action: t('button.tryAgain'), onAction: () => { box.hidden = true; startDelete(pd.id); }, details: errDetails(err) });
  } finally {
    if (state.pendingDelete === pd) { state.pendingDelete = null; state.hiddenId = null; if (state.view === 'library') renderLibrary(); }
  }
}

function startDelete(id) {
  const prev = state.pendingDelete;
  if (prev) { prev.toast.cancel(); commitDelete(prev); }
  const node = el.libList.querySelector(`.card[data-id="${CSS.escape(id)}"]`);
  const siblings = node ? [node.nextElementSibling, node.previousElementSibling].filter(Boolean) : [];
  const pd = { id, committed: false, undone: false, toast: null };
  state.pendingDelete = pd;
  state.hiddenId = id;
  if (node) node.classList.add('is-deleting');
  setTimeout(() => { if (state.pendingDelete === pd && !pd.undone) renderLibrary(); }, 220);
  if (state.view === 'library') {
    const next = siblings[0];
    setTimeout(() => { const f = el.libList.querySelector(next ? `.card[data-id="${CSS.escape(next.dataset.id)}"] .card-link` : 'x') || (el.libEmpty.hidden ? $('#lib-title') : $('#lib-empty-title')); f && f.focus({ preventScroll: true }); }, 240);
  }
  pd.toast = toast(t('delete.undo'), {
    action: t('button.undo'), urgent: true,
    onAction: () => undoDelete(pd),
    description: t('delete.undoShortcut'),
    onEnd: (reason) => { if (reason !== 'action') commitDelete(pd); },
  });          // the toast region announces "Page deleted"; no second announce() with the same words
}

function undoDelete(pd) {
  if (!pd || pd.committed) return;
  pd.undone = true;
  if (state.pendingDelete === pd) { state.pendingDelete = null; state.hiddenId = null; }
  renderLibrary();
  announce(t('delete.undone'));
  const link = el.libList.querySelector(`.card[data-id="${CSS.escape(pd.id)}"] .card-link`);
  if (link) link.focus({ preventScroll: true });
}

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && state.pendingDelete && !state.pendingDelete.committed) {
    const tgt = e.target;
    if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA')) return;
    e.preventDefault();
    const pd = state.pendingDelete;
    undoDelete(pd);        // first: cancelling the toast calls onEnd, which would otherwise commit the delete
    pd.toast.cancel();
  }
});

// ---------------------------------------------------------------- print

let printOpener = null;
let printData = null;
let printUrl = null;

async function printSaved(id, rec) {
  try {
    const full = await db.getPage(id);
    if (!full) throw new Error('not found');
    openPrint({ blob: full.pageBlob, title: full.name, thickness: full.settings && full.settings.thickness, width: full.width, height: full.height,
      opener: document.querySelector(`.card[data-id="${CSS.escape(id)}"] [data-testid="card-menu-button"]`) });
  } catch (err) {
    fillInlineError(errorBox(), { message: t('error.printFailed'), action: t('button.tryAgain'), onAction: () => { errorBox().hidden = true; printSaved(id, rec); }, details: errDetails(err) });
  }
}

async function defaultPaper() {
  let saved = null;
  try { saved = await db.getSetting('paper', null); } catch { /* optional */ }
  if (saved === 'a4' || saved === 'letter') return saved;
  const region = ((navigator.language || '').split('-')[1] || '').toUpperCase();
  return ['US', 'CA', 'MX'].includes(region) ? 'letter' : 'a4';
}

async function openPrint(data) {
  printData = data;
  printOpener = data.opener || document.activeElement;
  const paper = await defaultPaper();
  for (const r of $$('input[name="paper"]')) r.checked = r.value === paper;
  for (const r of $$('input[name="orient"]')) r.checked = r.value === 'auto';
  el.printThin.hidden = data.thickness !== 1;
  openModal(el.dlgPrint, $('#print-title'));
  if (printOpener) el.dlgPrint._opener = printOpener;
}
el.printCancel.addEventListener('click', () => el.dlgPrint.close());
el.formPrint.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = printData;
  if (!data) return;
  const paper = ($('input[name="paper"]:checked') || {}).value || 'a4';
  let orient = ($('input[name="orient"]:checked') || {}).value || 'auto';
  if (orient === 'auto') orient = data.width > data.height ? 'landscape' : 'portrait';
  db.setSetting('paper', paper).catch(() => {});
  el.dlgPrint.close();
  if (printUrl) URL.revokeObjectURL(printUrl);
  printUrl = URL.createObjectURL(data.blob);
  el.printImg.src = printUrl;
  el.printImg.alt = t('page.imageAlt', { title: data.title });
  el.printFooter.textContent = t('print.footer', { title: data.title || t('page.untitled') });
  try { await el.printImg.decode(); } catch { /* print anyway */ }
  root.classList.add(`print-${paper}-${orient}`, 'is-printing');
  const cleanup = () => {
    root.classList.remove('is-printing', 'print-a4-portrait', 'print-a4-landscape', 'print-letter-portrait', 'print-letter-landscape');
    if (printUrl) { URL.revokeObjectURL(printUrl); printUrl = null; }
    el.printImg.removeAttribute('src');
    window.removeEventListener('afterprint', cleanup);
    if (printOpener && printOpener.isConnected) printOpener.focus({ preventScroll: true });
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
});

// ---------------------------------------------------------------- alerts (reset, start over, delete originals)

let alertResolve = null;
/** Generic confirm. Resolves true on confirm, false on cancel/Esc. `onConfirm` (async) may keep the dialog open by returning false. */
function confirmAlert({ title, text, tip, confirm, cancel = t('button.cancel'), onConfirm = null, testid = null }) {
  return new Promise((resolve) => {
    el.alertTitle.textContent = title;
    el.alertText.textContent = text;
    el.alertTip.textContent = tip || ''; el.alertTip.hidden = !tip;
    el.alertStatus.hidden = true; el.alertStatus.textContent = ''; el.alertStatus.removeAttribute('role'); el.alertStatus.classList.remove('is-error');
    el.alertConfirm.textContent = confirm; el.alertConfirm.disabled = false;
    el.alertCancel.textContent = cancel; el.alertCancel.disabled = false;
    el.alertConfirm.dataset.testid = testid || 'alert-confirm';
    alertResolve = resolve;
    const done = (v) => { if (!alertResolve) return; const r = alertResolve; alertResolve = null; if (el.dlgAlert.open) el.dlgAlert.close(); r(v); };
    el.alertCancel.onclick = () => done(false);
    el.alertConfirm.onclick = async () => {
      if (!onConfirm) { done(true); return; }
      const keep = await onConfirm({ setStatus: (msg, isError) => { if (!msg) { el.alertStatus.hidden = true; el.alertStatus.textContent = ''; el.alertStatus.removeAttribute('role'); el.alertStatus.classList.remove('is-error'); return; }
        // errors are role=alert (set before the line is shown); a plain confirmation goes through the live region
        el.alertStatus.textContent = '';
        if (isError) el.alertStatus.setAttribute('role', 'alert'); else el.alertStatus.removeAttribute('role');
        el.alertStatus.classList.toggle('is-error', !!isError);
        el.alertStatus.hidden = false;
        el.alertStatus.textContent = msg;
        if (!isError) announce(msg); }, button: el.alertConfirm, cancelBtn: el.alertCancel });
      if (keep !== false) done(true);
    };
    el.dlgAlert.onclose = () => { if (alertResolve) { const r = alertResolve; alertResolve = null; r(false); } };
    openModal(el.dlgAlert, el.alertCancel);
  });
}

// ---------------------------------------------------------------- Help, Storage, Reset app data

let helpOpener = null;

function showHelpPane(which) {
  el.helpMain.hidden = which !== 'help';
  el.helpStorage.hidden = which !== 'storage';
}

async function refreshStorageInfo() {
  let est = null;
  try { est = await db.storageEstimate(); } catch { /* optional */ }
  const text = est && est.supported && est.usage != null && est.quota
    ? t('storage.usage', { used: formatBytes(est.usage), total: formatBytes(est.quota) }) : '';
  el.helpUsage.textContent = text; el.helpUsage.hidden = !text;
  el.storageUsage2.textContent = text;
  const nearly = !!(est && est.percent != null && est.percent >= NEARLY_FULL);
  el.helpNearly.hidden = !nearly;
  return est;
}

async function openHelp(pane = 'help') {
  const inAdjust = state.view === 'adjust';
  for (const a of [el.helpHow, el.helpResources]) {
    const label = a.querySelector('span');
    label.querySelector('.sr-only')?.remove();
    if (inAdjust) {
      a.target = '_blank'; a.rel = 'noopener';
      label.append(h('span', { class: 'sr-only', text: t('nav.newTab') }));
    } else { a.removeAttribute('target'); a.removeAttribute('rel'); }
  }
  el.helpStatus.hidden = true; el.storageStatus.hidden = true; el.storageError.hidden = true;
  showHelpPane(pane === 'storage' ? 'storage' : 'help');
  if (el.dlgHelp.open) el.dlgHelp.close();
  if (!history.state || !history.state.sheet) history.pushState({ ...(history.state || { v: state.view, id: state.pageId, i: 0 }), sheet: 'help', i: ((history.state && history.state.i) || 0) + 1 }, '');
  openModal(el.dlgHelp, pane === 'storage' ? el.storageTitle : $('#help-title'));
  refreshStorageInfo();
  if (pane === 'storage') fillStorage();
}

function closeHelp() {
  if (!el.dlgHelp.open) return;
  el.dlgHelp.close();
}
el.dlgHelp.addEventListener('close', () => {
  if (history.state && history.state.sheet) history.back();
});
el.help.addEventListener('click', () => openHelp('help'));
el.helpDone.addEventListener('click', closeHelp);
el.storageDone.addEventListener('click', closeHelp);
el.btnManageStorage.addEventListener('click', () => { showHelpPane('storage'); el.storageTitle.focus(); fillStorage(); });
el.storageBack.addEventListener('click', () => { showHelpPane('help'); $('#help-title').focus(); });

async function fillStorage() {
  el.storagePages.textContent = state.pages.length === 1 ? t('library.countOne') : t('library.count', { n: state.pages.length });
  el.storageOriginals.textContent = '';
  let total = 0;
  try {
    for (const p of state.pages) {
      if (!p.originalId) continue;
      const o = await db.getOriginal(p.originalId);
      if (o && o.blob) total += o.blob.size;
    }
    el.storageOriginals.textContent = t('storage.originals', { size: formatBytes(total) });
  } catch { /* optional */ }
  el.btnDeleteOriginals.hidden = total <= 0;
}
async function deleteOriginalsNow() {
  el.storageError.hidden = true;
  try {
    await db.deleteOriginals();
    state.pages = await db.listPages();
    el.storageStatus.hidden = false; el.storageStatus.textContent = t('storage.originalsDeleted');
    announce(t('storage.originalsDeleted'));
    await fillStorage();
    refreshStorageInfo();
    checkStorage();
  } catch (err) {
    fillInlineError(el.storageError, { message: t('error.originalsDeleteFailed'), action: t('button.tryAgain'), onAction: deleteOriginalsNow, details: errDetails(err) });
  }
}
el.btnDeleteOriginals.addEventListener('click', async () => {
  const ok = await confirmAlert({ title: t('storage.originalsConfirmTitle'), text: t('storage.originalsConfirmText'), confirm: t('storage.deleteOriginals') });
  if (ok) deleteOriginalsNow();
});

el.btnResetEngine.addEventListener('click', () => {
  resetEngine();
  el.helpStatus.hidden = false; el.helpStatus.replaceChildren(icon('check', 'icon-s'), h('span', { text: t('help.engineReset') }));
  announce(t('help.engineReset'));      // the line itself has no live role: it goes from hidden to shown
});
el.btnReloadLibrary.addEventListener('click', async () => {
  await loadLibrary();
  refreshStorageInfo();
});

let resetQueued = false;   // the delete is waiting for another tab; it finishes by itself (db.js keeps it queued)

el.btnResetData.addEventListener('click', async () => {
  resetQueued = false;
  const ok = await confirmAlert({
    title: t('reset.title'), text: t('reset.text'), tip: t('reset.tip'), confirm: t('reset.confirm'), cancel: t('reset.cancel'), testid: 'reset-confirm',
    onConfirm: async ({ setStatus, button, cancelBtn }) => {
      if (resetQueued) {
        // The delete is already queued in db.js and finishes by itself. Never start a second one: just say so again.
        cancelBtn.disabled = true;
        setStatus('');
        setStatus(`${t('reset.blocked')} ${t('reset.blockedQueued')}`, true);
        button.focus();
        return false;
      }
      button.disabled = true; cancelBtn.disabled = true;
      button.textContent = t('reset.working');
      setStatus('');
      state.resetPending = true;
      try {
        const res = await db.resetAppData();
        if (res.status === 'deleted') { await finishReset(); return false; }
        // Blocked: db.js keeps the delete queued, so it WILL finish when the other tab closes.
        // Cancel would look like an undo and is not one: it stays disabled, and the text says so.
        resetQueued = true;
        setStatus(`${t('reset.blocked')} ${t('reset.blockedQueued')}`, true);
        button.textContent = t('button.tryAgain'); button.disabled = false; cancelBtn.disabled = true;
        button.focus();
        return false;
      } catch (err) {
        state.resetPending = false;
        setStatus(t('reset.failed'), true);
        button.textContent = t('button.tryAgain'); button.disabled = false; cancelBtn.disabled = false;
        button.focus();
        return false;
      }
    },
  });
  if (!ok && !resetQueued) state.resetPending = false;    // closed without a reset: a late 'unblocked' must not run finishReset
});
el.dlgAlert.addEventListener('cancel', (e) => { if (resetQueued && state.resetPending) e.preventDefault(); });

async function finishReset() {
  if (!state.resetPending) return;
  state.resetPending = false;
  resetQueued = false;
  if (state.pendingDelete) {      // mark it undone BEFORE cancelling the toast: onEnd would otherwise commit a delete on the new database
    const pd = state.pendingDelete;
    pd.undone = true; pd.toast.cancel();
    state.pendingDelete = null; state.hiddenId = null;
  }
  if (el.dlgAlert.open) { const r = alertResolve; alertResolve = null; el.dlgAlert.close(); if (r) r(true); }
  const hadSheet = !!(history.state && history.state.sheet);
  if (el.dlgHelp.open) { el.dlgHelp.dataset.noRestore = '1'; const w = hadSheet ? nextNav() : null; el.dlgHelp.close(); delete el.dlgHelp.dataset.noRestore; if (w) await w; }
  state.pages = []; state.libReady = false; state.lastSettings = null; state.firstHintSeen = false;
  clearBanner('db'); state.dbOk = true;
  if (state.view !== 'library') await returnToLibrary((history.state && history.state.i) || 0);   // pop to the first entry: no stray history
  await loadLibrary();
  toast(t('reset.done'), { tone: 'success' });
  const hd = el.libEmpty.hidden ? $('#lib-title') : $('#lib-empty-title');
  hd.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- offline / online

function onConnection() {
  if (navigator.onLine === false) setBanner('offline', { kind: 'info', role: 'status', text: t('offline.banner'), dismissible: true });
  else { clearBanner('offline'); dismissed.delete('offline'); }
}
window.addEventListener('offline', () => { onConnection(); });   // the banner (role=status) is the one announcer
window.addEventListener('online', () => { onConnection(); announce(t('offline.back')); });

// ---------------------------------------------------------------- init

for (const d of $$('dialog')) initDialog(d);
if (new URLSearchParams(location.search).get('glass') === 'solid') root.dataset.glass = 'solid';   // test hook for Vera

async function init() {
  onEngineStatus({ state: engine.state, previous: null, reason: null, error: null });
  showView('library');
  history.replaceState({ v: 'library', id: null, i: 0 }, '', location.pathname + location.hash);
  onConnection();
  await loadLibrary();
  try {
    state.lastSettings = await db.getSetting('lastSettings', null);
    state.firstHintSeen = !!(await db.getSetting('firstHintSeen', false));
  } catch { /* settings are optional */ }
  const target = parseLocation();
  if (target.v === 'page') { history.replaceState({ v: 'page', id: target.id, i: 0 }, '', urlFor('page', target.id)); enterView('page', target.id, { focus: false }); }
  else if (location.hash) history.replaceState({ v: 'library', id: null, i: 0 }, '', location.pathname);
}
init();
