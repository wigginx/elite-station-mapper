/* 20-source.js: open a file as a stream of text, whatever its container.
   Plain text, gzip and zip are recognised from their first bytes, not from the file name,
   so a saved dataset keeps loading however it has been renamed. Progress is measured in
   compressed bytes read, which is what the user sees on disk. */
async function sniff(file) {
  const b = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (b[0] === 0x1f && b[1] === 0x8b) return 'gzip';
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4) return 'zip';
  return 'plain';
}
/** Locate the single entry of a zip file (reads only its local header). */
async function zipEntry(file) {
  const dv = new DataView(await file.slice(0, 30).arrayBuffer());
  const flags = dv.getUint16(6, true), method = dv.getUint16(8, true), size = dv.getUint32(18, true);
  const n = dv.getUint16(26, true), extra = dv.getUint16(28, true);
  if (flags & 8) throw new Error('this zip defers its sizes (data descriptor), which is not supported; use a .json, a .gz, or a zip saved by this tool');
  if (method !== 0 && method !== 8) throw new Error('unsupported zip compression method ' + method);
  const name = new TextDecoder().decode(new Uint8Array(await file.slice(30, 30 + n).arrayBuffer()));
  return { name, method, start: 30 + n + extra, size };
}
async function openText(file) {
  const kind = await sniff(file);
  let blob = file, total = file.size, entry = null;
  if (kind === 'zip') { entry = await zipEntry(file); blob = file.slice(entry.start, entry.start + entry.size); total = entry.size; }
  let read = 0;
  const counter = new TransformStream({ transform(c, ctl) { read += c.byteLength; ctl.enqueue(c); } });
  let s = blob.stream().pipeThrough(counter);
  if (kind === 'gzip') s = s.pipeThrough(new DecompressionStream('gzip'));
  else if (kind === 'zip' && entry.method === 8) s = s.pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = s.pipeThrough(new TextDecoderStream()).getReader();
  return {
    kind, name: entry ? entry.name : file.name, total,
    get read() { return read; },
    async next() { const r = await reader.read(); return r.done ? null : r.value; },
    cancel() { try { reader.cancel(); } catch (e) { /* already closed */ } },
  };
}
