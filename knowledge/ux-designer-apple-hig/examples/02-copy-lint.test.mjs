// Worked example 2: lint the UI copy against rules taken from Apple's HIG (Writing, Alerts, Buttons).
// Each rule cites its source line; see knowledge/ux-designer-apple-hig/docs/02-writing.md and 03-alerts-and-feedback.md.
import { readFileSync } from 'node:fs';
const copy = JSON.parse(readFileSync(new URL('./02-copy.json', import.meta.url)));
const flowSpec = readFileSync(new URL('./01-save-and-library-flow.md', import.meta.url), 'utf8');
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) failed++; };

const VERBS = /^(Choose|Use|Open|Undo|Delete|Try|Reset|Reload|Manage|Export|Cancel|Save|Print|Allow)\b/;
const entries = Object.entries(copy);

// Writing: "Interjections like 'oops!' or 'uh-oh' are typically unnecessary and can sound insincere."
check('no "oops"/"uh-oh"/"whoops" interjections', entries.every(([, v]) => !/\b(oops|uh-oh|whoops)\b/i.test(JSON.stringify(v))));
// Writing: "When labeling buttons and links, it's almost always best to use a verb."
const actions = entries.flatMap(([, v]) => v.actions || []);
check('every button label starts with a verb', actions.every(a => VERBS.test(a)), actions.filter(a => !VERBS.test(a)).join(', ') || `${actions.length} labels`);
// Alerts: "Avoid using OK as the default button title unless the alert is purely informational."
check('no "OK" buttons', !actions.includes('OK'));
// Writing: avoid blame, "be clear about what someone can do to fix it" → every error offers a next step.
const errors = entries.filter(([, v]) => v.kind === 'error');
check('every error says what to do (an action, or "Close…"/"Try…")', errors.every(([, v]) => (v.actions && v.actions.length) || /\b(close|try|reload)\b/i.test(v.text)),
      errors.filter(([, v]) => !((v.actions && v.actions.length) || /\b(close|try|reload)\b/i.test(v.text))).map(([k]) => k).join(', '));
check('errors do not blame the user ("you failed", "invalid", "illegal")', errors.every(([, v]) => !/\b(you failed|invalid|illegal|wrong)\b/i.test(v.text)));
// Writing: "Provide clear next steps on any blank screens."
check('empty state has actions', (copy['library.empty'].actions || []).length > 0);
// Alerts: "If there's a destructive action, include a Cancel button"; destructive button is named for the action.
const alerts = entries.filter(([, v]) => v.kind === 'alert');
check('alerts with a destructive action include Cancel', alerts.every(([, v]) => !v.destructive || v.actions.includes('Cancel')));
check('destructive button repeats the action, not "Yes"', alerts.every(([, v]) => !v.destructive || /^Delete/.test(v.destructive)));
// Alerts: "Avoid displaying alerts for common, undoable actions" → single delete must be a toast with Undo.
check('single delete uses an Undo toast, not an alert', copy['delete.undo'].kind === 'toast' && copy['delete.undo'].actions.includes('Undo'));
// Consistency: every copy key used in the flow spec exists here.
const keysInSpec = [...flowSpec.matchAll(/`([a-z]+\.[a-zA-Z]+)`/g)].map(m => m[1]);
const missing = keysInSpec.filter(k => !(k in copy));
check('every copy key in the flow spec is defined', missing.length === 0, missing.join(', ') || `${new Set(keysInSpec).size} keys`);
// Brevity for toasts/banners (fits a phone line or two).
check('toasts ≤ 40 characters', entries.filter(([, v]) => v.kind === 'toast').every(([, v]) => v.text.length <= 40));
process.exit(failed ? 1 : 0);
