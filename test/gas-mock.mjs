// จำลองบริการ Google Apps Script ในหน่วยความจำ เพื่อทดสอบ backend (ไม่ใช่บริการจริงของ Google)
import vm from 'node:vm'; import fs from 'node:fs'; import crypto from 'node:crypto';
export function createGas() {
  const books = new Map(), folders = new Map(), files = new Map(), mails = [], props = {}, cache = new Map();
  const uid = () => crypto.randomUUID();
  const unq = v => typeof v === 'string' && v.startsWith("'") ? v.slice(1) : String(v);
  const sheet = name => { const rows = []; const sh = { rows, name,
    setName(n) { sh.name = n; return sh; }, setFrozenRows() {}, getLastRow: () => rows.length, deleteRow: r => rows.splice(r - 1, 1),
    getRange(r, c, n, m) { const rg = {
      setValues(v) { if (v.length !== n || v[0].length !== m) throw new Error('range size'); v.forEach((row, i) => { rows[r - 1 + i] = row.map(unq); }); return rg; },
      getDisplayValues: () => rows.slice(r - 1, r - 1 + n).map(x => x.slice(c - 1, c - 1 + m)),
      setNumberFormat: () => rg, setFontWeight: () => rg, setBackground: () => rg, setFontColor: () => rg }; return rg; } }; return sh; };
  const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
  const blob = (bytes, type, name) => ({ getBytes: () => bytes, getContentType: () => type, getName: () => name });
  const folder = name => { const id = uid(); const f = { id, name, files: [], trashed: false, getId: () => id,
    createFolder: n => folder(n), setTrashed(v) { f.trashed = v; },
    createFile(b) { const fid = uid(); const file = { trashed: false, getName: () => b.getName(), getBlob: () => b, getUrl: () => `https://drive.google.com/file/d/${fid}`, setTrashed(v) { file.trashed = v; } }; f.files.push(file); return file; },
    getFiles: () => iter(f.files.filter(x => !x.trashed)), getFilesByName: n => iter(f.files.filter(x => !x.trashed && x.getName() === n)) };
    folders.set(id, f); return f; };
  const signed = b => Array.from(b, x => (x << 24) >> 24);
  const ctx = {
    console, JSON,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    SpreadsheetApp: { flush() {}, openById: id => books.get(id), create(title) { const id = uid(), sheets = [sheet('Sheet1')]; const b = { title, sheets, getId: () => id, getSheets: () => sheets, insertSheet: n => { const s = sheet(n); sheets.push(s); return s; }, getSheetByName: n => sheets.find(s => s.name === n) }; books.set(id, b); return b; } },
    DriveApp: { createFolder: folder, getFolderById: id => folders.get(id), getFileById: () => ({ moveTo() {} }) },
    Utilities: { getUuid: uid, formatDate: (d, tz, fmt) => d.toLocaleString('sv-SE', { timeZone: tz }).slice(0, fmt.length > 10 ? 19 : 10),
      computeHmacSha256Signature: (v, k) => signed(crypto.createHmac('sha256', k).update(v).digest()),
      base64Decode: s => signed(Buffer.from(s, 'base64')), base64Encode: b => Buffer.from(Uint8Array.from(b)).toString('base64'), newBlob: blob },
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    MailApp: { sendEmail: (to, subject, body) => mails.push({ to, subject, body }) },
    ScriptApp: { newTrigger: () => { const c = { timeBased: () => c, everyDays: () => c, atHour: () => c, create() {} }; return c; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ text: s, setMimeType() { return this; } }) },
  };
  vm.createContext(ctx);
  const dir = new URL('../apps-script/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.gs'))) vm.runInContext(fs.readFileSync(new URL(f, dir), 'utf8'), ctx, { filename: f });
  Object.assign(props, { ADMIN_PASSWORD: 'TempPass12345', HR_EMAIL: 'hr@example.com', SITE_URL: 'https://careers.example.com' });
  ctx.setup();
  const post = body => ctx.doPost({ postData: { contents: body } }).text;
  const call = (action, data, token) => JSON.parse(post(JSON.stringify({ action, data, token })));
  return { ctx, post, call, books, folders, mails, props };
}
