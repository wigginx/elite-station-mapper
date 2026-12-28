/* 90-load-ui.js: the Load / Save buttons, progress display and merge log.
   Runs after the interface exists (80-legacy.js builds the DOM this wires into). */
const LD = { active: false, cancel: false, stage: '', file: '', pct: null, kept: 0, dot: 0 };
const keptCount = () => S.length + NM.length + pend.length;
function renderProgress() {
  const p = LD.pct == null ? '' : `<span class=nm>${Math.round(LD.pct)}</span>% \u00b7 `;
  $('ms').innerHTML = `<span class=fn>${hx(LD.stage)}${LD.file ? ' ' + hx(LD.file) : ''}</span><span class=ln>${p}<span class=nm>${LD.kept}</span> stations<span class=dt>${'.'.repeat(LD.dot + 1)}</span></span>`;
}
/* The dots keep moving while the work runs, so a long step never looks hung. */
setInterval(() => { if (LD.active) { LD.dot = (LD.dot + 1) % 4; renderProgress(); } }, 300);
async function setStage(t, file) { LD.stage = t; LD.file = file || ''; LD.pct = null; LD.kept = keptCount(); renderProgress(); await tick(); }
/** Everything that has to be recomputed once data has changed. */
async function afterLoad() {
  await setStage('Calculating derived fields');
  const A = S.concat(NM);
  for (let i = 0; i < A.length; i += 20000) { derive(A.slice(i, i + 20000)); await tick(); }
  allocationFields(A); await tick();
  await setStage('Indexing fields');
  scan(); defCf(); bands(); aliasLabels();
  await setStage('Building lists');
  chips($('ca'), [...new Set(A.map(s => s.al))].sort(), on.al);
  chips($('ct'), [...new Set(A.map(s => s.ty))].sort(), on.ty);
  await setStage('Drawing');
  update(1);
  if (PENDING_VIEW) { await setStage('Applying shared view'); await applyView(PENDING_VIEW); }
}
async function runLoad() {
  const files = [...$('fi').files];
  if (!files.length) { $('ms').textContent = 'Choose one or more files first, then click Load.'; return; }
  LA = $('la').value.trim().toLowerCase();
  LD.active = true; LD.cancel = false; $('lb').textContent = 'Cancel'; sv.disabled = true;
  const notes = []; let failed = null;
  const P = { get cancel() { return LD.cancel; }, tick(src, count) { LD.pct = src.total ? Math.min(100, src.read / src.total * 100) : null; LD.kept = keptCount(); renderProgress(); } };
  for (const f of files) {
    const key = f.name + '|' + f.size + '|' + f.lastModified;
    if (LOADED.has(key)) { notes.push(`skipped ${f.name} (already loaded this session)`); continue; }
    SRC = f.name; LD.stage = 'Reading'; LD.file = f.name; LD.pct = 0; LD.kept = keptCount(); renderProgress();
    try {
      const r = await parseFile(f, P);
      if (!LD.cancel) LOADED.add(key);
      if (r.bad) notes.push(`${r.bad} unreadable record${r.bad > 1 ? 's' : ''} in ${f.name} skipped`);
    } catch (err) { failed = `${f.name}: ${err.message}`; break; }
    if (LD.cancel) break;
    await setStage('Matching coordinates', f.name); resolve();
  }
  resolve();
  await afterLoad();
  const placed = S.length + NM.length;
  let msg = `${S.length} stations located (+${NM.length} without a Market ID)${dupNote()}`;
  if (pend.length) msg += `; ${pend.length} still lack coordinates (load a systems file with coordinates, e.g. EDSM systemsPopulated.json, to place them)`;
  if (!placed && !pend.length && !failed) msg = 'No stations found in the chosen file(s) with the current allegiance filter.';
  if (notes.length) msg += '; ' + notes.join('; ');
  if (LD.cancel) msg = 'Cancelled; kept what was read so far. ' + msg;
  if (failed) msg = `Error in ${failed}. Kept what was read so far. ` + msg;
  $('ms').textContent = msg;
  mergeButton();
  LD.active = false; $('lb').textContent = 'Load'; sv.disabled = false;
}
$('lb').onclick = () => { if (LD.active) { LD.cancel = true; $('lb').textContent = 'Cancelling\u2026'; } else runLoad(); };
/* ---- merge details ---- */
function mergeButton() { mlb.style.display = MLOG.length ? '' : 'none'; }
mlb.onclick = () => {
  const f = v => v ? v : '\u2014', row = e => `<tr><td style='text-align:left'>${hx(e.kind)}</td><td style='text-align:left'>${hx(e.sy)}</td><td style='text-align:left'>${hx(e.nm)}</td><td>${f(e.eid)}</td><td>${hx(e.esrc)}</td><td>${f(e.rid)}</td><td>${hx(e.rsrc)}</td></tr>`;
  show(`<h3>Merge details</h3><p class=m>${DUP.id} merged by Market ID, ${DUP.name} by system and name (${DUP.up} of them gained a Market ID), ${DUP.same} same-file name coincidences kept separate, ${DUP.conf} allegiance/type disagreements. The first record keeps its fields; the other adds what it lacks.${MLOG.length >= 500 ? ' Showing the first 500 decisions.' : ''}</p><table><tr><th>decision</th><th>system</th><th>station</th><th>kept ID</th><th>kept from</th><th>other ID</th><th>other from</th></tr>${MLOG.map(row).join('')}</table>`);
};
/* ---- save ---- */
async function saveDataset() {
  if (LD.active) return;
  const say = t => $('ms').textContent = t, n = keptCount();
  if (!n) { say('Nothing to save yet.'); return; }
  say('Preparing ' + n.toLocaleString('en-US') + ' stations\u2026'); await tick();
  const parts = datasetParts(), plain = new Blob(parts), mode = svf.value;
  let blob = plain, name = 'edme_dataset.json';
  if (mode !== 'plain') { say('Compressing\u2026'); await tick(); blob = await zipOf(parts, 'edme_dataset.json'); name = 'edme_dataset.zip'; }
  const mb = b => (b.size / 1048576).toFixed(1) + ' MB';
  const sizes = mode === 'plain' ? mb(blob) : `${mb(blob)}, from ${mb(plain)}`;
  try {
    const d = window.claude && claude.use ? await claude.use('downloads').catch(() => null) : null;   // used only where plain downloads are blocked
    if (d) await d.save({ filename: name, data: blob });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }
    say(`Saved ${name} (${sizes}). Reload it with the file picker.`);
  } catch (e) { say('Save not completed: ' + (e.code || e.message)); }
}
sv.onclick = saveDataset;
sv.title = 'Save the loaded stations so you can reload them without re-parsing the big dumps.';
/* ---- optional built-in galaxy map (see build.js and assets/README) ---- */
if (typeof BUILTIN_GALAXY !== 'undefined') {
  const img = new Image();
  img.onload = () => { GI = img; draw(); };
  img.src = BUILTIN_GALAXY.src;
  if (BUILTIN_GALAXY.extents) $('ge').value = BUILTIN_GALAXY.extents.join(',');
}
