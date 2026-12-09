import { useCompanies } from './Companies';
import { useState } from 'react';
import { ArrowLeft, Download, FileText } from 'lucide-react';
import { useLoad, type Call, type User } from './Admin';
import { api, blobToUpload, downloadBase64, saveBlob } from '../lib/api';
import { ErrorBox, Field, Grid, Section } from '../lib/ui';
import { EDU_LEVELS, emptyForm, DISEASES, type Dict, type Form } from '../lib/types';
import { flatten } from '../pages/Apply';

export const STATUSES = ['New Application', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Interviewed', 'Passed', 'Rejected', 'Hired'];
type Row = { companyName?: string; company?: string; id: string; date: string; position: string; department: string; firstName: string; lastName: string; phone: string; email: string; status: string; positionId: string };

export default function Applicants({ call, user }: { call: Call; user: User }) {
  const { value, error, reload } = useLoad<Row[]>(call, 'applicants');
  const [q, setQ] = useState(''); const [pos, setPos] = useState(''); const [status, setStatus] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [id, setId] = useState(''); const [co, setCo] = useState(''); const companies = useCompanies(call);
  if (id) return <Detail key={id} id={id} call={call} user={user} back={() => { setId(''); reload(); }} />;
  const rows = (value || []).filter(r => `${r.firstName} ${r.lastName} ${r.id}`.toLowerCase().includes(q.toLowerCase())
    && (!co || r.company === co) && (!pos || r.position === pos) && (!status || r.status === status) && (!from || r.date >= from) && (!to || r.date <= to));
  return <div className="space-y-4">
    <ErrorBox msg={error} />
    <div className="card grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-5">
      <Field label="ค้นหาชื่อ / เลขที่" value={q} onChange={setQ} />
      {companies.length > 0 && <Field label="สังกัดบริษัท" value={co} onChange={setCo} options={companies} />}
      <Field label="ตำแหน่ง" value={pos} onChange={setPos} options={[...new Set((value || []).map(r => r.position))]} />
      <Field label="สถานะ" value={status} onChange={setStatus} options={STATUSES} />
      <Field label="ตั้งแต่วันที่" type="date" value={from} onChange={setFrom} /><Field label="ถึงวันที่" type="date" value={to} onChange={setTo} />
    </div>
    <div className="card overflow-x-auto"><table className="w-full min-w-[700px] text-sm">
      <thead className="bg-ink text-left text-white"><tr>{['เลขที่', 'วันที่', 'ชื่อ - สกุล', 'สังกัด', 'ตำแหน่ง', 'โทรศัพท์', 'สถานะ'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.id} className="cursor-pointer border-t hover:bg-red-50" onClick={() => setId(r.id)}>
        <td className="p-3"><button className="font-medium text-brand underline">{r.id}</button></td><td className="p-3">{r.date}</td><td className="p-3">{r.firstName} {r.lastName}</td><td className="p-3">{r.companyName || '—'}</td><td className="p-3">{r.position}</td><td className="p-3">{r.phone}</td><td className="p-3"><span className="rounded-full bg-soft px-3 py-1">{r.status}</span></td></tr>)}</tbody>
    </table>{!rows.length && <p className="p-6 text-center text-gray-500">{value ? 'ไม่พบรายการ' : 'กำลังโหลด…'}</p>}</div>
  </div>;
}

const parse = (s: string): Dict => { try { return JSON.parse(s) || {}; } catch { return {}; } };

/** แปลงข้อมูลจากชีตกลับเป็นโครงสร้างแบบฟอร์ม เพื่อสร้าง PDF ใหม่ */
function toForm(d: any): Form {
  const f = emptyForm(d.summary.positionId), per = d.personal || {};
  f.applicationDate = d.summary.date; f.expectedSalary = d.expectedSalary; f.availableDate = d.availableDate;
  for (const [k, v] of Object.entries(per)) if (k !== 'ApplicantID') f.personal[k === 'LineID' ? 'lineId' : k[0].toLowerCase() + k.slice(1)] = String(v);
  Object.assign(f.personal, d.identity);
  if (d.emergency?.length) f.personal.emergencyConsent = 'y';
  f.emergency = (d.emergency || []).map((e: Dict) => ({ name: e.Name, occupation: e.Occupation, relation: e.Relation, phone: e.Phone }));
  f.education = EDU_LEVELS.map(level => { const e = d.education.find((x: Dict) => x.EducationLevel === level) || {}; return { level, institution: e.Institution, degree: e.Degree, major: e.Major, year: e.GraduationYear, gpa: e.GPA }; });
  f.training = d.training.map((e: Dict) => ({ course: e.CourseName, institution: e.Institution, certificate: e.Certificate, duration: e.Duration, year: e.Year }));
  f.work = d.work.map((e: Dict) => ({ company: e.CompanyName, business: e.BusinessType, phone: e.Phone, location: e.DistrictProvince, position: e.Position, duties: e.Responsibilities, salary: e.Salary, start: e.StartDate, end: e.EndDate, reason: e.ResignationReason, benefits: e.Benefits }));
  f.skills = d.skills; f.family = { ...f.family, ...d.family }; f.health = d.health || {}; f.extra = { ...d.extra, ...d.legal };
  return f;
}

const COMPETENCY: [string, string][] = [['knowledge', '3.1.1 ความรู้ของตำแหน่งงานที่สมัคร (Knowledge)'], ['skills', '3.1.2 ทักษะ ความชำนาญ ความสามารถในการทำงาน (Skills)'], ['attitude', '3.1.3 ทัศนคติ (Attitude)'], ['proud', '3.1.4 ผลงานที่ทำมาแล้วภูมิใจ'], ['training', '3.1.5 อบรมสัมมนา นำมาใช้กับการทำงานเรื่องอะไรบ้าง'], ['clarity', '3.2 ความชัดเจน'], ['courage', '3.2 ความกล้าแสดงความคิดเห็น / การถามกลับ']];
const interview = (d: any, type: string): Dict => {
  const r = d.interviews.find((x: Dict) => x.InterviewType === type) || {};
  return { interviewer: r.Interviewer || '', date: r.InterviewDate || '', comments: r.InterviewComments || '', result: r.Result || '', ...parse(r.CompetencyAssessment) };
};

function Detail({ id, call, user, back }: { id: string; call: Call; user: User; back: () => void }) {
  const { value: d, error, reload } = useLoad<any>(call, 'applicant', { id });
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const run = async (fn: () => Promise<unknown>, ok = 'บันทึกแล้ว') => { setMsg('กำลังทำงาน…'); setErr(''); try { await fn(); setMsg(ok); } catch (e: any) { setErr(e.message); setMsg(''); } };
  if (!d) return <><button className="btn-o" onClick={back}>กลับ</button><ErrorBox msg={error} />{!error && <p>กำลังโหลด…</p>}</>;
  const hr = user.role !== 'interviewer', s = d.summary;
  const open = (kind: string, name?: string) => run(async () => downloadBase64(await call('file', { id, kind, name })), 'ดาวน์โหลดแล้ว');
  const regenerate = () => run(async () => {
    const img = async (name: string) => { try { const f = await call('file', { id, kind: name.split('.')[0], name }); return `data:${f.type};base64,${f.data}`; } catch { return undefined; } };
    const names: string[] = await call('file', { id, kind: 'list' });
    const photo = await img(names.find(n => n.startsWith('photo.')) || 'photo.jpg'), signature = await img('signature.png');
    const h = interview(d, 'HR'), dp = interview(d, 'Department');
    const out = await (await import('../lib/pdf')).buildPdf(toForm(d), s.position, { photo, signature }, { hr: h, dept: dp, probation: d.probation });
    await call('saveFormPdf', { id, file: await blobToUpload(out.form) });
    saveBlob(out.form, `${id}.pdf`);
  }, 'สร้าง PDF ใหม่และบันทึกแล้ว');
  const sections: [string, unknown][] = [['ประวัติส่วนตัว', { ...d.personal, ApplicantID: '', ...d.identity }], ['ผู้ติดต่อฉุกเฉิน', (d.emergency || []).map((e: Dict) => ({ ...e, ApplicantID: '' }))], ['การศึกษา', d.education.map((e: Dict) => ({ ...e, ApplicantID: '' }))], ['การฝึกอบรม', d.training.map((e: Dict) => ({ ...e, ApplicantID: '' }))], ['การทำงาน', d.work.map((e: Dict) => ({ ...e, ApplicantID: '' }))], ['ความสามารถ', d.skills], ['ครอบครัว', d.family], ['สุขภาพ (อ่อนไหว)', Object.fromEntries(Object.entries(d.health || {}).map(([k, v]) => [DISEASES.find(x => x[0] === k)?.[1] || k, v]))], ['ข้อมูลทั่วไป / ประวัติ', { ...d.extra, ...d.legal }]];
  return <div className="space-y-4">
    <button className="btn-o" onClick={back}><ArrowLeft size={16} />กลับ</button>
    <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
      <div><h2 className="text-xl font-bold">{s.firstName} {s.lastName}</h2><p className="text-sm">{s.id} · {s.position} · {s.date} · <b className="text-brand">{s.status}</b></p><p className="text-sm">{s.phone} {s.email} · เงินเดือนที่ต้องการ {d.expectedSalary} · เริ่มงาน {d.availableDate}</p></div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-o" onClick={() => open('resume')}><Download size={16} />Resume</button>
        {hr && <>
          <button className="btn-o" onClick={() => open('application-form', 'application-form.pdf')}><FileText size={16} />PDF ใบสมัคร</button>
          <button className="btn-o" onClick={() => run(async () => { const names: string[] = await call('file', { id, kind: 'list' }); for (const n of names.filter(n => /^(annex|document|photo)/.test(n))) downloadBase64(await call('file', { id, kind: n.split('.')[0], name: n })); }, 'ดาวน์โหลดแล้ว')}>เอกสารอื่นทั้งหมด</button>
          <button className="btn" onClick={regenerate}>สร้าง PDF ใหม่ (รวมหน้า 5-6)</button></>}
        {user.role === 'admin' && <button className="btn-o" onClick={() => { if (confirm(`ลบข้อมูลและไฟล์ของ ${id} ?`)) run(async () => { await call('deleteApplicant', { id }); back(); }); }}>ลบข้อมูล (PDPA)</button>}
      </div>
    </div>
    <ErrorBox msg={err} />{msg && <p role="status" className="text-green-700">{msg}</p>}
    {hr && <StatusPanel status={s.status} history={d.history} save={(status, note) => run(async () => { await (status === s.status ? call('addNote', { id, note }) : call('setStatus', { id, status, note })); reload(); })} />}
    <Section title="ข้อมูลใบสมัคร">{sections.map(([title, v]) => { const lines = flatten(v); return !!lines.length && <details key={title} className="mb-2 rounded-lg bg-soft p-3 text-sm"><summary className="cursor-pointer font-medium">{title}</summary><dl className="mt-2 grid gap-x-4 sm:grid-cols-2">{lines.map(([k, x]) => <div key={k} className="flex gap-2 break-all"><dt className="text-gray-500">{k}:</dt><dd>{x}</dd></div>)}</dl></details>; })}</Section>
    {hr && <InterviewForm title="ส่วนที่ 2 การสัมภาษณ์ (แผนกบุคคล)" initial={interview(d, 'HR')} fields={[['comments', 'ความเห็นผู้สัมภาษณ์ (ตรวจสอบประวัติ พฤติกรรมการทำงาน ฯลฯ)']]} save={v => run(async () => { await call('saveInterview', { id, type: 'HR', ...v }); reload(); })} />}
    <InterviewForm title="ส่วนที่ 3 การสัมภาษณ์ (แผนกต้นสังกัด)" initial={interview(d, 'Department')} fields={[...COMPETENCY, ['comments', 'ความเห็นผู้สัมภาษณ์']]} save={v => run(async () => { await call('saveInterview', { id, type: 'Department', ...v, competency: v }); reload(); })} />
    {hr && <ProbationForm initial={d.probation} save={data => run(async () => { await call('saveProbation', { id, data }); reload(); })} />}
  </div>;
}

function StatusPanel({ status, history, save }: { status: string; history: Dict[]; save: (s: string, n: string) => void }) {
  const [s, setS] = useState(status); const [note, setNote] = useState('');
  return <Section title="สถานะและหมายเหตุ"><Grid><Field label="สถานะ" value={s} onChange={setS} options={STATUSES} /><Field label="หมายเหตุ" value={note} onChange={setNote} max={2000} /></Grid>
    <button className="btn mt-3" onClick={() => { save(s || status, note); setNote(''); }}>บันทึกสถานะ / หมายเหตุ</button>
    <ul className="mt-3 space-y-1 text-sm">{[...history].reverse().map((h, i) => <li key={i}>{h.Timestamp} · <b>{h.Status}</b> · {h.User}{h.Note && ` — ${h.Note}`}</li>)}</ul></Section>;
}
function InterviewForm({ title, initial, fields, save }: { title: string; initial: Dict; fields: [string, string][]; save: (v: Dict) => void }) {
  const [v, setV] = useState(initial);
  const F = (k: string) => ({ value: v[k] || '', onChange: (x: string) => setV(o => ({ ...o, [k]: x })) });
  return <Section title={title}><div className="space-y-3">{fields.map(([k, l]) => <Field key={k} label={l} type="textarea" max={3000} {...F(k)} />)}
    <Grid><Field label="ผู้สัมภาษณ์" {...F('interviewer')} /><Field label="วันที่" type="date" {...F('date')} /><Field label="ผลการสัมภาษณ์" options={['ผ่าน', 'ไม่ผ่าน', 'รอพิจารณา']} {...F('result')} /></Grid>
    <button className="btn" onClick={() => save(v)}>บันทึกผลสัมภาษณ์</button></div></Section>;
}
function ProbationForm({ initial, save }: { initial: Dict; save: (v: Dict) => void }) {
  const [v, setV] = useState<Dict>(initial || {});
  const F = (k: string) => ({ value: v[k] || '', onChange: (x: string) => setV(o => ({ ...o, [k]: x })) });
  const plus = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  return <Section title="ส่วนที่ 4 การรับเป็นพนักงานเพื่อทดลองงาน"><Grid>
    <Field label="ตำแหน่งงาน" {...F('position')} /><Field label="สังกัดแผนก" {...F('department')} /><Field label="ส่วน" {...F('section')} />
    <Field label="ประเภทค่าจ้าง" options={[['daily', 'รายวัน'], ['monthly', 'รายเดือน'], ['other', 'อื่นๆ']]} {...F('wageType')} /><Field label="วันละ (บาท)" {...F('dailyWage')} /><Field label="เดือนละ (บาท)" {...F('monthlyWage')} /><Field label="อื่นๆ" {...F('otherWage')} />
    {/* 89 วันตามที่ระบุในฟอร์ม ปรับแก้ได้ */}
    <Field label="วันที่เริ่มปฏิบัติงาน" type="date" value={v.startDate} onChange={x => setV(o => ({ ...o, startDate: x, noticeDate: x ? plus(x, 89) : '', endDate: x ? plus(x, 119) : '' }))} />
    <Field label="วันที่แจ้งผลการทดลองงาน (89 วัน)" type="date" {...F('noticeDate')} /><Field label="วันครบกำหนดทดลองงาน" type="date" {...F('endDate')} />
    <Field label="ถ้าผ่าน บรรจุเป็นพนักงาน" options={[['monthly', 'รายเดือน'], ['daily', 'รายวัน'], ['later', 'ระบุในวันประเมินผล']]} {...F('confirmType')} />
    <Field label="Job Description สำหรับการทดลองงาน" type="textarea" max={500} span {...F('jobDescription')} />
  </Grid><button className="btn mt-3" onClick={() => save(v)}>บันทึกส่วนที่ 4</button></Section>;
}
