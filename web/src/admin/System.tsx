import { useState } from 'react';
import { useLoad, type Call } from './Admin';
import { ErrorBox, Field, Grid, Section } from '../lib/ui';
type U = { username: string; name: string; role: string; active: boolean };
const blank = { username: '', name: '', role: 'hr', active: true, password: '' };
export function Users({ call }: { call: Call }) {
  const { value, error, reload } = useLoad<U[]>(call, 'users');
  const [u, setU] = useState(blank); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const F = (k: 'username' | 'name' | 'role' | 'password') => ({ value: u[k], onChange: (v: string) => setU(o => ({ ...o, [k]: v })) });
  return <div className="space-y-4"><ErrorBox msg={error || err} />
    <Section title="เพิ่ม / แก้ไขผู้ใช้"><Grid><Field label="ชื่อผู้ใช้" {...F('username')} /><Field label="ชื่อที่แสดง" {...F('name')} /><Field label="บทบาท" options={['admin', 'hr', 'interviewer']} {...F('role')} /><Field label="รหัสผ่านชั่วคราว (เว้นว่าง = ไม่เปลี่ยน)" type="password" {...F('password')} />
      <label className="flex items-center gap-2"><input type="checkbox" checked={u.active} onChange={e => setU({ ...u, active: e.target.checked })} />เปิดใช้งาน</label></Grid>
      <button className="btn mt-3" onClick={() => call('saveUser', u).then(() => { setU(blank); setMsg('บันทึกแล้ว'); setErr(''); reload(); }).catch(e => setErr(e.message))}>บันทึก</button> <span role="status">{msg}</span></Section>
    <div className="card divide-y">{value?.map(x => <button key={x.username} className="flex w-full justify-between p-3 text-left hover:bg-soft" onClick={() => setU({ ...x, password: '' })}><span>{x.name} ({x.username})</span><span>{x.role} · {x.active ? 'ใช้งาน' : 'ปิด'}</span></button>)}</div></div>;
}
export function Logs({ call }: { call: Call }) {
  const { value, error } = useLoad<Record<string, string>[]>(call, 'logs');
  return <div className="card overflow-x-auto p-3"><ErrorBox msg={error} /><table className="w-full text-sm"><thead><tr className="text-left">{['เวลา', 'ผู้ใช้', 'การกระทำ', 'รายการ'].map(h => <th key={h} className="p-2">{h}</th>)}</tr></thead>
    <tbody>{value?.map(l => <tr key={l.LogID} className="border-t"><td className="p-2">{l.Timestamp}</td><td className="p-2">{l.User}</td><td className="p-2">{l.Action}</td><td className="p-2">{l.RecordID}</td></tr>)}</tbody></table></div>;
}
