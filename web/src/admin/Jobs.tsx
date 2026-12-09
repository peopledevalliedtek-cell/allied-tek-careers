import { useState } from 'react';
import QRCode from 'qrcode';
import { useLoad, type Call } from './Admin';
import { BASE, ErrorBox, Field, Grid, Section } from '../lib/ui';
import type { Job } from '../lib/types';
import { CompanyField } from './Companies';

const link = (id: string, k: string) => `${location.origin}${BASE}/apply?position=${id}&k=${k}`;
const blank = { id: '', nameTH: '', nameEN: '', department: '', description: '', qualifications: '', vacancies: '1', openDate: '', closeDate: '', status: 'Draft', location: '', salary: '', showSalary: false, company: '' } as Job;

export default function Jobs({ call }: { call: Call }) {
  const { value, error, reload } = useLoad<Job[]>(call, 'jobs');
  const [edit, setEdit] = useState<Job | null>(null); const [err, setErr] = useState('');
  const [qr, setQr] = useState<{ id: string; url: string } | null>(null); const [copied, setCopied] = useState('');
  const F = (k: keyof Job) => ({ value: String(edit![k]), onChange: (v: string) => setEdit(e => ({ ...e!, [k]: v })) });
  const act = (p: Promise<unknown>) => p.then(() => { setEdit(null); setErr(''); reload(); }).catch(e => setErr(e.message));
  return <div className="space-y-4">
    <ErrorBox msg={error || err} />
    <button className="btn" onClick={() => setEdit({ ...blank })}>+ เพิ่มตำแหน่งงาน</button>
    {edit && <Section title={edit.id ? `แก้ไข ${edit.id}` : 'ตำแหน่งใหม่'}><form onSubmit={e => { e.preventDefault(); act(call('saveJob', edit)); }}><Grid>
      <CompanyField value={edit.company || ''} onChange={v => setEdit(e => ({ ...e!, company: v }))} call={call} />
      <Field label="ชื่อตำแหน่ง (ไทย)" required {...F('nameTH')} /><Field label="ชื่อตำแหน่ง (อังกฤษ)" {...F('nameEN')} /><Field label="แผนก" required {...F('department')} />
      <Field label="สถานที่ทำงาน" {...F('location')} /><Field label="จำนวนอัตรา" type="number" {...F('vacancies')} /><Field label="สถานะ" options={['Open', 'Closed', 'Draft']} required {...F('status')} />
      <Field label="วันเปิดรับ" type="date" {...F('openDate')} /><Field label="วันปิดรับ" type="date" {...F('closeDate')} /><Field label="เงินเดือน / ช่วงเงินเดือน" {...F('salary')} />
      <label className="flex items-center gap-2"><input type="checkbox" checked={edit.showSalary} onChange={e => setEdit({ ...edit, showSalary: e.target.checked })} />แสดงเงินเดือนบนเว็บ</label>
      <Field label="รายละเอียดงาน" type="textarea" max={5000} span {...F('description')} /><Field label="คุณสมบัติ" type="textarea" max={5000} span {...F('qualifications')} />
    </Grid><div className="mt-3 flex gap-2"><button className="btn">บันทึก</button><button type="button" className="btn-o" onClick={() => setEdit(null)}>ยกเลิก</button></div></form></Section>}
    <div className="grid gap-3 md:grid-cols-2">{value?.map(j => <div key={j.id} className="card space-y-2 p-4">
      <p className="font-semibold">{j.id} · {j.nameTH} <span className={`rounded-full px-2 py-0.5 text-xs ${j.status === 'Open' ? 'bg-green-100 text-green-800' : 'bg-gray-200'}`}>{j.status}</span></p>
      <p className="text-sm text-gray-500">{j.companyName && <b>{j.companyName} · </b>}{j.department} · {j.vacancies} อัตรา · {j.openDate || '—'} ถึง {j.closeDate || '—'}</p>
      <p className="break-all text-xs">{link(j.id, j.applyKey || '')}</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-o" onClick={() => setEdit(j)}>แก้ไข</button>
        {j.status === 'Open' && <button className="btn-o" onClick={() => act(call('saveJob', { ...j, status: 'Closed' }))}>ปิดประกาศ</button>}
        <button className="btn-o" onClick={() => { if (confirm(`ลบ ${j.id} ?`)) act(call('deleteJob', { id: j.id })); }}>ลบ</button>
        <button className="btn-o" onClick={() => navigator.clipboard.writeText(link(j.id, j.applyKey || '')).then(() => setCopied(j.id))}>{copied === j.id ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}</button>
        <button className="btn-o" onClick={async () => setQr({ id: j.id, url: await QRCode.toDataURL(link(j.id, j.applyKey || ''), { width: 800, margin: 2 }) })}>QR Code</button>
      </div>
      {qr?.id === j.id && <div className="text-center"><img src={qr.url} alt={`QR ${j.id}`} className="mx-auto w-56" /><a className="btn-o" download={`QR-${j.id}.png`} href={qr.url}>ดาวน์โหลด QR</a></div>}
    </div>)}</div>
  </div>;
}
