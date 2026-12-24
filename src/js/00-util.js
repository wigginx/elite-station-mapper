/* 00-util.js: small helpers shared by every module. */
const $ = i => document.getElementById(i);
const DPR = window.devicePixelRatio || 1;
const cs = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
/** First property of o among the given names that is neither null nor empty. */
const g = (o, ...k) => { for (const x of k) if (o[x] != null && o[x] !== '') return o[x]; };
/** Escape text for use inside innerHTML. */
const hx = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
/** Yield to the browser so it can repaint and run timers. */
const tick = () => new Promise(r => setTimeout(r, 0));
