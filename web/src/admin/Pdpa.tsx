import { useState } from 'react';
import { useLoad, type Call } from './Admin';
import { ErrorBox, Field, Grid, Section } from '../lib/ui';

type Row = { companyName?: string; id: string; name: string; position: string; status: string; noticeVersion: string; ackStatus: string; ackAt: string; consentStatus: string; consentAt: string; withdrawnAt: string; expiry: string };
type Dash = { total: number; acknowledged: number; consentGiven: number; consentNotGiven: number; dsrPending: number; nearExpiry: number; expired: number; deleted: number; retentionConfigured: boolean; activeNotice: string; recent: Row[] };
type N = { version: string; status: string; effectiveDate: string; titleTH: string; bodyTH: string; titleEN: string; bodyEN: string; createdBy: string; updatedAt: string };

const SUBS: [string, string][] = [['dash', 'ภาพรวม'], ['records', 'ประวัติรายบุคคล'], ['notices', 'ประกาศความเป็นส่วนตัว'], ['settings', 'ตั้งค่าบริษัท / Retention']];
export default function Pdpa({ call, role }: { call: Call; role: string }) {
  const [sub, setSub] = useState('dash');
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2" role="tablist">{SUBS.map(([k, l]) => <button key={k} role="tab" aria-selected={sub === k} onClick={() => setSub(k)} className={`cursor-pointer rounded-full border px-4 py-1 text-sm ${sub === k ? 'border-brand bg-brand text-white' : 'bg-white'}`}>{l}</button>)}</div>
    <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">ระบบนี้เป็นเครื่องมือช่วยบริหารจัดการข้อมูลส่วนบุคคล ยังไม่ถือว่าบริษัทปฏิบัติตาม PDPA ครบถ้วน จนกว่าจะผ่านการตรวจสอบจากผู้รับผิดชอบด้านกฎหมาย/DPO</p>
    {sub === 'dash' && <PDash call={call} />}{sub === 'records' && <Records call={call} />}{sub === 'notices' && <Notices call={call} />}{sub === 'settings' && <Settings call={call} canEdit={role === 'admin'} />}
  </div>;
}
function PDash({ call }: { call: Call }) {
  const { value: d, error, reload } = useLoad<Dash>(call, 'pdpaDashboard');
  if (!d) return error ? <ErrorBox msg={error} /> : <p className="animate-pulse">กำลังโหลด…</p>;
  const cards: [string, number | string][] = [['ผู้สมัครทั้งหมด', d.total], ['รับทราบประกาศ', d.acknowledged], ['ให้ความยินยอมเพิ่มเติม', d.consentGiven], ['ไม่ได้ให้ความยินยอมเพิ่มเติม', d.consentNotGiven],
    ['คำร้อง DSR รอดำเนินการ', d.dsrPending], ['ใกล้ครบกำหนดเก็บ (30 วัน)', d.nearExpiry], ['ครบกำหนดเก็บ', d.expired], ['ลบข้อมูลแล้ว', d.deleted]];
  const pct = d.total ? Math.round(d.acknowledged / d.total * 100) : 0;
  return <div className="space-y-4">
    <div className="flex items-center gap-3"><button className="btn-o" onClick={reload}>รีเฟรช</button><span className="text-sm text-gray-600">ประกาศที่ใช้อยู่: <b>{d.activeNotice}</b></span></div>
    {!d.retentionConfigured && <p className="rounded-xl bg-soft p-3 text-sm">ยังไม่ได้ตั้งระยะเวลาเก็บข้อมูล จึงยังไม่คำนวณวันครบกำหนด — ตั้งได้ที่แท็บ “ตั้งค่า”</p>}
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{cards.map(([l, v]) => <div key={l} className="card border-t-4 border-brand p-4"><p className="text-sm text-gray-500">{l}</p><p className="text-3xl font-bold" data-testid={'p-' + l}>{v}</p></div>)}</div>
    <div className="card p-5"><h3 className="mb-2 font-semibold">สัดส่วนผู้สมัครที่มีบันทึกการรับทราบประกาศ</h3>
      <div className="h-4 rounded-full bg-soft"><div className="h-full rounded-full bg-brand" style={{ width: pct + '%' }} /></div><p className="mt-1 text-sm text-gray-600">{pct}% (ใบสมัครก่อนเปิดใช้ PDPA จะยังไม่มีบันทึก)</p></div>
    <RecTable rows={d.recent} title="รายการล่าสุด" />
  </div>;
}
function RecTable({ rows, title, onPick }: { rows: Row[]; title: string; onPick?: (r: Row) => void }) {
  return <div className="card overflow-x-auto p-3"><h3 className="p-2 font-semibold">{title}</h3><table className="w-full text-sm"><thead><tr className="text-left">{['เลขที่', 'ชื่อ', 'สังกัด', 'ตำแหน่ง', 'ประกาศ', 'รับทราบ', 'ยินยอมเพิ่มเติม', 'ครบกำหนดเก็บ'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={r.id} className={`border-t ${onPick ? 'cursor-pointer hover:bg-soft' : ''}`} onClick={() => onPick?.(r)}><td className="p-2">{r.id}</td><td className="p-2">{r.name}</td><td className="p-2">{r.companyName || '—'}</td><td className="p-2">{r.position}</td><td className="p-2">{r.noticeVersion || '—'}</td>
      <td className="p-2">{r.ackStatus === 'Acknowledged' ? `รับทราบ ${r.ackAt.slice(0, 10)}` : 'ไม่มีบันทึก'}</td><td className="p-2">{r.consentStatus}{r.consentAt && ` (${r.consentAt.slice(0, 10)})`}{r.withdrawnAt && ` (ถอน ${r.withdrawnAt.slice(0, 10)})`}</td><td className="p-2">{r.expiry || '—'}</td></tr>)}
      {!rows.length && <tr><td className="p-3 text-gray-500" colSpan={8}>ไม่พบข้อมูล</td></tr>}</tbody></table></div>;
}
function Records({ call }: { call: Call }) {
  const [q, setQ] = useState(''); const [applied, setApplied] = useState('');
  const { value, error, reload } = useLoad<Row[]>(call, 'pdpaRecords', { q: applied });
  const [sel, setSel] = useState<Row | null>(null);
  return <div className="space-y-3"><ErrorBox msg={error} />
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); setApplied(q); }}><input className="input max-w-xs" placeholder="ค้นหา เลขที่ใบสมัคร หรือชื่อ" aria-label="search" value={q} onChange={e => setQ(e.target.value)} /><button className="btn">ค้นหา</button></form>
    {value && <RecTable rows={value} title={`ประวัติ PDPA (${value.length})`} onPick={setSel} />}
    {sel && <History call={call} row={sel} close={() => { setSel(null); reload(); }} />}
  </div>;
}
type Hist = { acks: { version: string; at: string; channel: string }[]; ledger: { type: string; action: string; version: string; channel: string; at: string; by: string }[] };
function History({ call, row, close }: { call: Call; row: Row; close: () => void }) {
  const { value, error, reload } = useLoad<Hist>(call, 'consentHistory', { id: row.id });
  const [channel, setCh] = useState(''); const [err, setErr] = useState('');
  const act = (action: string) => call('recordConsent', { id: row.id, action, channel }).then(() => { setErr(''); reload(); }).catch(e => setErr(e.message));
  return <Section title={`ประวัติการรับทราบและความยินยอม — ${row.id} ${row.name}`}>
    <ErrorBox msg={error || err} />
    <h4 className="font-medium">การรับทราบประกาศ</h4>
    <ul className="mb-3 text-sm">{value?.acks.map((a, i) => <li key={i}>{a.at} · เวอร์ชัน {a.version} · {a.channel}</li>)}{value && !value.acks.length && <li className="text-gray-500">ไม่มีบันทึก (ใบสมัครก่อนเปิดใช้ PDPA)</li>}</ul>
    <h4 className="font-medium">ความยินยอมเพิ่มเติม (ตำแหน่งงานในอนาคต) — เก็บทุกรายการ ไม่เขียนทับ</h4>
    <ul className="mb-3 text-sm">{value?.ledger.map((l, i) => <li key={i}>{l.at} · {l.action === 'GIVEN' ? 'ให้ความยินยอม' : 'ถอนความยินยอม'} · เวอร์ชัน {l.version} · {l.channel} · โดย {l.by}</li>)}{value && !value.ledger.length && <li className="text-gray-500">ไม่มีรายการ</li>}</ul>
    <div className="flex flex-wrap items-end gap-2"><Field label="ช่องทางที่ได้รับคำขอ (เช่น email, โทรศัพท์)" value={channel} onChange={setCh} />
      <button className="btn-o" onClick={() => act('WITHDRAWN')}>บันทึกการถอนความยินยอม</button><button className="btn-o" onClick={() => act('GIVEN')}>บันทึกการให้ความยินยอม</button><button className="btn-o" onClick={close}>ปิด</button></div>
  </Section>;
}
const blankN = { version: '', effectiveDate: '', titleTH: '', bodyTH: '', titleEN: '', bodyEN: '' };
function Notices({ call }: { call: Call }) {
  const { value, error, reload } = useLoad<N[]>(call, 'notices');
  const [n, setN] = useState(blankN); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const F = (k: keyof typeof blankN) => ({ value: n[k], onChange: (v: string) => setN(o => ({ ...o, [k]: v })) });
  const run = (p: Promise<unknown>, m: string) => p.then(() => { setErr(''); setMsg(m); reload(); }).catch(e => { setMsg(''); setErr(e.message); });
  return <div className="space-y-4"><ErrorBox msg={error || err} />
    <div className="card divide-y">{value?.map(x => <div key={x.version} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
      <span><b>v{x.version}</b> · {x.status} · {x.effectiveDate || 'ยังไม่กำหนดวันเริ่มใช้'} · แก้ล่าสุด {x.updatedAt}</span>
      <span className="flex gap-2"><button className="btn-o" onClick={() => setN({ ...blankN, ...x })}>{x.status === 'Draft' ? 'แก้ไข' : 'ใช้เป็นต้นแบบเวอร์ชันใหม่'}</button>
        {x.status === 'Draft' && <button className="btn-o" onClick={() => confirm(`เผยแพร่ v${x.version}? ฉบับที่ใช้อยู่จะถูกเก็บเป็น Archived`) && run(call('publishNotice', { version: x.version }), 'เผยแพร่แล้ว')}>เผยแพร่</button>}</span></div>)}</div>
    <Section title="สร้าง / แก้ไขประกาศ (ฉบับที่เผยแพร่แล้วแก้ไม่ได้ ให้ออกเวอร์ชันใหม่)">
      <Grid><Field label="เวอร์ชัน (เช่น 1.1)" {...F('version')} /><Field label="วันเริ่มใช้" type="date" {...F('effectiveDate')} /></Grid>
      <Field label="หัวข้อ (ไทย)" {...F('titleTH')} /><Field label="เนื้อหา (ไทย)" type="textarea" max={30000} {...F('bodyTH')} />
      <Field label="Title (EN)" {...F('titleEN')} /><Field label="Body (EN)" type="textarea" max={30000} {...F('bodyEN')} />
      <button className="btn mt-3" onClick={() => run(call('saveNotice', n), 'บันทึกฉบับร่างแล้ว')}>บันทึกเป็นฉบับร่าง</button> <span role="status">{msg}</span></Section></div>;
}
const CF: [string, string][] = [['company1', 'สังกัดที่ 1 (ชื่อบริษัท)'], ['company2', 'สังกัดที่ 2 (ชื่อบริษัท)'], ['company3', 'สังกัดที่ 3 (ชื่อบริษัท)']];
const SF: [string, string][] = [['companyTH', 'ชื่อบริษัท (ไทย)'], ['companyEN', 'Company name (EN)'], ['address', 'ที่อยู่บริษัท'], ['phone', 'โทรศัพท์'], ['email', 'อีเมลติดต่อ'], ['hrEmail', 'อีเมลฝ่าย HR'], ['dpoEmail', 'อีเมล DPO / ผู้รับผิดชอบ'], ['dsrChannel', 'ช่องทางรับคำร้องใช้สิทธิ'], ['deletionApprover', 'ผู้มีอำนาจอนุมัติการลบข้อมูล']];
const RF: [string, string][] = [['retentionRejectedMonths', 'ผู้สมัครที่ไม่ผ่านการคัดเลือก (เดือน)'], ['retentionWithdrawnMonths', 'ผู้สมัครที่ถอนใบสมัคร (เดือน)'], ['retentionHiredMonths', 'ผู้สมัครที่ผ่านการคัดเลือก/รับเข้าทำงาน (เดือน)'], ['retentionFutureConsentMonths', 'ผู้ที่ยินยอมให้เก็บไว้พิจารณาในอนาคต (เดือน)']];
function Settings({ call, canEdit }: { call: Call; canEdit: boolean }) {
  const { value, error } = useLoad<Record<string, string>>(call, 'pdpaSettings');
  const [s, setS] = useState<Record<string, string> | null>(null); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const cur = s || value; if (!cur) return error ? <ErrorBox msg={error} /> : <p className="animate-pulse">กำลังโหลด…</p>;
  const F = (k: string) => ({ value: cur[k] || '', onChange: (v: string) => setS({ ...cur, [k]: v }) });
  return <div className="space-y-4"><ErrorBox msg={err} />
    {!canEdit && <p className="text-sm text-gray-600">เฉพาะผู้ดูแลระบบ (admin) แก้ไขการตั้งค่าได้</p>}
    <Section title="สังกัดบริษัท (ใช้แยกตำแหน่งงานและผู้สมัคร ตั้งชื่อก่อนจึงจะเลือกสังกัดในตำแหน่งงานได้)"><Grid>{CF.map(([k, l]) => <Field key={k} label={l} {...F(k)} />)}</Grid></Section>
    <Section title="การเปิดรับสมัคร"><label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!canEdit} checked={cur.inviteOnly !== 'FALSE'} onChange={e => setS({ ...cur, inviteOnly: e.target.checked ? 'TRUE' : 'FALSE' })} />เปิดเฉพาะลิงก์เชิญจาก HR (ไม่แสดงตำแหน่งงานบนหน้าเว็บสาธารณะ ใบสมัครต้องใช้ลิงก์ที่มีรหัสจากเมนู “ตำแหน่งงาน”)</label></Section>
    <Section title="ข้อมูลบริษัทและช่องทางติดต่อ (แสดงในหน้า Privacy Notice)"><Grid>{SF.map(([k, l]) => <Field key={k} label={l} {...F(k)} />)}</Grid></Section>
    <Section title="ระยะเวลาเก็บรักษา — ให้บริษัทและผู้รับผิดชอบด้านกฎหมายเป็นผู้กำหนด (เว้นว่าง = ยังไม่คำนวณวันครบกำหนด)"><Grid>{RF.map(([k, l]) => <Field key={k} label={l} {...F(k)} />)}</Grid></Section>
    {canEdit && <button className="btn" onClick={() => call('savePdpaSettings', cur).then(() => { setErr(''); setMsg('บันทึกแล้ว'); }).catch(e => { setMsg(''); setErr(e.message); })}>บันทึกการตั้งค่า</button>} <span role="status">{msg}</span></div>;
}
