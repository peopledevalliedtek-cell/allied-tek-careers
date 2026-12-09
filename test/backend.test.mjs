import test from 'node:test'; import assert from 'node:assert/strict';
import { createGas } from './gas-mock.mjs';
const g = createGas(); const { call } = g;
const ok = r => { assert.equal(r.ok, true, r.error); return r.data; };
const no = (r, re) => { assert.equal(r.ok, false); if (re) assert.match(r.error + r.code, re); };
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]).toString('base64'), pdf = Buffer.from('%PDF-1.4 x').toString('base64');
let admin, job, appId;
const login = (u, p, n) => { const t = ok(call('login', { username: u, password: p })).token; ok(call('changePassword', { oldPassword: p, newPassword: n }, t)); return t; };
const payload = (extra = {}) => ({ requestId: crypto.randomUUID(), consent: { application: true, sensitive: true, thirdParty: true, declaration: true, privacyAck: true },
  form: { positionId: job.id, expectedSalary: '20000', personal: { firstName: '=HYPERLINK("x")', lastName: 'ใจดี', mobile: '0812345678', birthDate: '1995-01-01', idCard: '1101700230708', religion: 'พุทธ' }, work: [{ company: 'A' }], extra: { source: 'Facebook' } },
  files: { photo: { type: 'image/png', data: png }, signature: { type: 'image/png', data: png }, resume: { type: 'application/pdf', data: pdf }, formPdf: { type: 'application/pdf', data: pdf } }, ...extra });

test('ต้องเปลี่ยนรหัสผ่านครั้งแรก และปฏิเสธคำขอไม่มีสิทธิ์', () => {
  no(call('applicants', {}), /AUTH/);
  const t = ok(call('login', { username: 'admin', password: 'TempPass12345' })).token;
  no(call('dashboard', {}, t), /MUST_CHANGE/);
  ok(call('changePassword', { oldPassword: 'TempPass12345', newPassword: 'NewPass123456' }, t)); admin = t;
  no(call('constructor', {}, t)); no(call('toString', {}));
});
test('ตำแหน่งงาน: เฉพาะ Open แสดงต่อสาธารณะ และซ่อนเงินเดือน', () => {
  ok(call('savePdpaSettings', { inviteOnly: 'FALSE' }, admin));
  job = ok(call('saveJob', { nameTH: 'ช่างเทคนิค', department: 'ผลิต', status: 'Open', salary: '15000', showSalary: false }, admin));
  ok(call('saveJob', { nameTH: 'ร่าง', department: 'x', status: 'Draft' }, admin));
  const list = ok(call('listJobs'));
  assert.equal(list.length, 1); assert.equal(list[0].id, 'AT001'); assert.equal(list[0].salary, '');
});
test('ส่งใบสมัคร: บันทึกครบ กันส่งซ้ำ แยกข้อมูลอ่อนไหว และแจ้งอีเมล', () => {
  const p = payload(); appId = ok(call('submit', p)).applicantId;
  assert.match(appId, /^ATK-\d{4}-00001$/);
  assert.equal(ok(call('submit', p)).applicantId, appId);
  assert.equal(ok(call('applicants', {}, admin)).length, 1);
  assert.equal(g.mails.length, 1); assert.doesNotMatch(g.mails[0].body, /ใจดี|1101700230708/);
  const main = [...g.books.values()].find(b => b.title.endsWith('DB'));
  assert.doesNotMatch(JSON.stringify(main.sheets.map(s => s.rows)), /1101700230708|พุทธ/);
  const d = ok(call('applicant', { id: appId }, admin));
  assert.equal(d.identity.religion, 'พุทธ'); assert.equal(d.summary.phone, '0812345678'); assert.equal(d.work[0].CompanyName, 'A');
});
test('ตรวจข้อมูลและไฟล์', () => {
  const bad = (m, re) => { const p = payload(); m(p); no(call('submit', p), re); };
  bad(p => { p.form.personal.idCard = '1111111111111'; }, /บัตรประชาชน/);
  bad(p => { p.consent.sensitive = false; }, /ยินยอม/);
  bad(p => { p.files.resume = { type: 'application/pdf', data: Buffer.from('MZ exe').toString('base64') }; }, /ไม่ตรง/);
  bad(p => { p.files.resume = { type: 'text/html', data: pdf }; }, /ชนิดไฟล์/);
  bad(p => { p.files.photo = { type: 'image/png', data: png + 'A'.repeat(4e6) }; }, /ใหญ่เกิน/);
  bad(p => { p.website = 'spam'; });
});
test('สถานะ หมายเหตุ ไฟล์ แดชบอร์ด', () => {
  ok(call('setStatus', { id: appId, status: 'Interview Scheduled', note: 'นัด' }, admin));
  ok(call('addNote', { id: appId, note: 'โน้ต' }, admin));
  assert.equal(ok(call('file', { id: appId, kind: 'resume' }, admin)).data, pdf);
  ok(call('saveFormPdf', { id: appId, file: { type: 'application/pdf', data: pdf } }, admin));
  const s = ok(call('dashboard', {}, admin));
  assert.equal(s.total, 1); assert.equal(s.today, 1); assert.equal(s.status['Interview Scheduled'], 1); assert.equal(s.source.Facebook, 1);
});
test('ผู้สัมภาษณ์ถูกจำกัดสิทธิ์', () => {
  ok(call('saveUser', { username: 'boss', role: 'interviewer', active: true, password: 'TempPass12345' }, admin));
  const t = login('boss', 'TempPass12345', 'BossPass12345');
  const d = ok(call('applicant', { id: appId }, t));
  assert.equal(d.identity, undefined); assert.equal(d.health, undefined); assert.equal(d.personal, undefined);
  ok(call('saveInterview', { id: appId, type: 'Department', comments: 'ดี' }, t));
  no(call('saveInterview', { id: appId, type: 'HR' }, t), /FORBIDDEN/);
  no(call('dashboard', {}, t), /FORBIDDEN/);
  no(call('file', { id: appId, kind: 'application-form', name: 'application-form.pdf' }, t), /FORBIDDEN/);
  no(call('file', { id: appId, kind: 'resume', name: 'application-form.pdf' }, t));
  ok(call('file', { id: appId, kind: 'resume' }, t));
  ok(call('saveUser', { username: 'boss', role: 'interviewer', active: false }, admin));
  no(call('applicants', {}, t), /AUTH/);
});
test('ล็อกเมื่อใส่รหัสผิดซ้ำ', () => { for (let i = 0; i < 5; i++) no(call('login', { username: 'x', password: 'y' })); no(call('login', { username: 'x', password: 'y' }), /15 นาที/); });
test('ลบข้อมูลตาม PDPA', () => {
  no(call('deleteJob', { id: job.id }, admin));
  ok(call('deleteApplicant', { id: appId }, admin));
  for (const b of g.books.values()) for (const s of b.sheets) if (s.name !== 'SystemLogs') assert.ok(!JSON.stringify(s.rows).includes(appId), s.name);
});

test('PDPA: ต้องรับทราบประกาศ, consent เพิ่มเติมแยกและไม่บังคับ, ledger เป็น append-only', () => {
  const p = payload(); delete p.consent.privacyAck; no(call('submit', p), /รับทราบ/);
  const withFuture = ok(call('submit', payload({ consent: { application: true, sensitive: true, thirdParty: true, declaration: true, privacyAck: true, futureConsent: true } }))).applicantId;
  const without = ok(call('submit', payload())).applicantId;
  const rows = ok(call('pdpaRecords', {}, admin));
  const a = rows.find(r => r.id === withFuture), b = rows.find(r => r.id === without);
  assert.equal(a.consentStatus, 'Given'); assert.equal(b.consentStatus, 'Not given'); assert.equal(a.ackStatus, 'Acknowledged');
  assert.match(a.noticeVersion, /^1\.0/);
  ok(call('recordConsent', { id: withFuture, action: 'WITHDRAWN', channel: 'email' }, admin));
  const h = ok(call('consentHistory', { id: withFuture }, admin));
  assert.deepEqual(h.ledger.map(x => x.action), ['GIVEN', 'WITHDRAWN']);
  assert.equal(ok(call('pdpaRecords', { q: withFuture }, admin))[0].consentStatus, 'Withdrawn');
  no(call('recordConsent', { id: withFuture, action: 'WITHDRAWN' }, admin), /ช่องทาง/);
});
test('PDPA: เวอร์ชันประกาศ แก้ได้เฉพาะ Draft, เผยแพร่แล้วเก็บฉบับเก่า, ผู้สมัครเห็นฉบับที่ใช้', () => {
  assert.equal(ok(call('privacy', {})).notice.provisional, true);
  ok(call('publishNotice', { version: '1.0' }, admin));
  assert.equal(ok(call('privacy', {})).notice.version, '1.0');
  no(call('saveNotice', { version: '1.0', titleTH: 'x', bodyTH: 'y' }, admin), /เผยแพร่แล้ว/);
  ok(call('saveNotice', { version: '1.1', titleTH: 'ใหม่', bodyTH: 'เนื้อหา', titleEN: 'New', bodyEN: 'Body' }, admin));
  ok(call('publishNotice', { version: '1.1' }, admin));
  const list = ok(call('notices', {}, admin));
  assert.deepEqual(list.map(n => n.status), ['Active', 'Archived']);
  const id = ok(call('submit', payload())).applicantId;
  assert.equal(ok(call('pdpaRecords', { q: id }, admin))[0].noticeVersion, '1.1');
});
test('PDPA: settings/retention ไม่กำหนดเองเมื่อว่าง, เฉพาะ admin แก้ settings, คำนวณวันครบกำหนดเมื่อตั้งค่า, audit', () => {
  const t = ok(call('pdpaDashboard', {}, admin)); assert.equal(t.expired, 0); assert.equal(t.retentionConfigured, false); assert.ok(t.acknowledged >= 3);
  ok(call('saveUser', { username: 'hr1', name: 'HR', role: 'hr', active: true, password: 'HrTemp123456' }, admin));
  const hr = login('hr1', 'HrTemp123456', 'HrNew1234567');
  no(call('savePdpaSettings', { dpoEmail: 'x@y.com' }, hr), /FORBIDDEN/);
  ok(call('pdpaRecords', {}, hr));
  ok(call('saveUser', { username: 'iv1', name: 'IV', role: 'interviewer', active: true, password: 'IvTemp123456' }, admin));
  const iv = login('iv1', 'IvTemp123456', 'IvNew1234567'); no(call('pdpaRecords', {}, iv), /FORBIDDEN/); no(call('notices', {}, iv), /FORBIDDEN/);
  no(call('savePdpaSettings', { retentionRejectedMonths: 'abc' }, admin), /เดือน/);
  ok(call('savePdpaSettings', { dpoEmail: 'dpo@example.com', retentionFutureConsentMonths: '12' }, admin));
  assert.equal(ok(call('privacy', {})).company.dpoEmail, 'dpo@example.com');
  assert.equal(ok(call('pdpaSettings', {}, hr)).hrEmail, '');
  const rows = ok(call('pdpaRecords', {}, admin)); assert.ok(rows.every(r => r.expiry === '' || /^\d{4}-\d\d-\d\d$/.test(r.expiry)));
  const logs = ok(call('logs', {}, admin)).map(l => l.Action);
  assert.ok(logs.includes('PUBLISH_NOTICE') && logs.includes('SAVE_SETTING:dpoEmail') && logs.includes('CONSENT_WITHDRAWN'));
});

test('ลิงก์เชิญ: เปิดโดยค่าเริ่มต้น ซ่อนตำแหน่งสาธารณะ ต้องมีรหัสถึงจะดู/สมัครได้', () => {
  ok(call('savePdpaSettings', { inviteOnly: 'TRUE' }, admin));
  assert.deepEqual(ok(call('listJobs')), []);
  const key = ok(call('jobs', {}, admin)).find(j => j.id === job.id).applyKey; assert.match(key, /^[0-9a-f]{16}$/);
  no(call('getJob', { id: job.id }), /ลิงก์/); no(call('getJob', { id: job.id, key: 'wrong' }), /ลิงก์/);
  assert.equal(ok(call('getJob', { id: job.id, key })).id, job.id);
  no(call('submit', payload()), /ลิงก์/); no(call('submit', payload({ key: 'x' })), /ลิงก์/);
  assert.match(ok(call('submit', payload({ key }))).applicantId, /^ATK-/);
  ok(call('savePdpaSettings', { inviteOnly: 'FALSE' }, admin)); assert.equal(ok(call('listJobs')).length, 1);
});

test('สังกัดบริษัท: ตั้งชื่อ, กำหนดให้ตำแหน่ง, กรอง dashboard/ผู้สมัคร, ปฏิเสธรหัสที่ไม่มี', () => {
  ok(call('savePdpaSettings', { company1: 'บริษัท ก', company2: 'บริษัท ข', company3: 'บริษัท ค' }, admin));
  const j2 = ok(call('saveJob', { nameTH: 'พนักงานบัญชี', department: 'บัญชี', status: 'Open', company: 'C2' }, admin));
  no(call('saveJob', { nameTH: 'x', department: 'y', status: 'Open', company: 'C9' }, admin), /สังกัด/);
  assert.equal(ok(call('saveJob', { ...job, company: 'C1' }, admin)).companyName, 'บริษัท ก');
  assert.equal(j2.companyName, 'บริษัท ข');
  const key2 = ok(call('jobs', {}, admin)).find(x => x.id === j2.id).applyKey;
  const a2 = ok(call('submit', { ...payload({ key: key2 }), form: { ...payload().form, positionId: j2.id } })).applicantId;
  const all = ok(call('applicants', {}, admin));
  assert.equal(all.find(r => r.id === a2).companyName, 'บริษัท ข'); const key1 = ok(call('jobs', {}, admin)).find(x => x.id === job.id).applyKey; const a1 = ok(call('submit', payload({ key: key1 }))).applicantId;
  assert.equal(ok(call('applicants', {}, admin)).find(r => r.id === a1).companyName, 'บริษัท ก');
  assert.equal(ok(call('dashboard', { company: 'C2' }, admin)).total, 1); assert.ok(ok(call('dashboard', { company: 'C1' }, admin)).total >= 2);
  assert.ok(ok(call('dashboard', {}, admin)).total > 1);
  assert.equal(ok(call('dashboard', {}, admin)).companyBreakdown['บริษัท ข'], 1);
  assert.equal(ok(call('pdpaRecords', { q: a2 }, admin))[0].companyName, 'บริษัท ข');
});
