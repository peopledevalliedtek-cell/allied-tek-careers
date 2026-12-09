import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { ErrorBox, Field, Link } from '../lib/ui';
import { Logo } from '../pages/Home';
import Dashboard from './Dashboard';
import Applicants from './Applicants';
import Jobs from './Jobs';
import Pdpa from './Pdpa';
import { Users, Logs } from './System';

export type User = { username: string; name: string; role: 'admin' | 'hr' | 'interviewer'; mustChange: boolean };
export type Call = <T = any>(action: string, data?: unknown) => Promise<T>;
type Session = { token: string; user: User };

/** โหลดข้อมูลพร้อมสถานะผิดพลาด */
export function useLoad<T>(call: Call, action: string, data?: unknown) {
  const [value, set] = useState<T | null>(null); const [error, setError] = useState('');
  const key = JSON.stringify(data);
  const reload = useCallback(() => { call<T>(action, data).then(v => { set(v); setError(''); }).catch(e => setError(e.message)); }, [call, action, key]);
  useEffect(reload, [reload]);
  return { value, error, reload };
}

export default function Admin() {
  const [session, setSession] = useState<Session | null>(() => { try { return JSON.parse(sessionStorage.getItem('hr') || 'null'); } catch { return null; } });
  const [tab, setTab] = useState('');
  const save = useCallback((s: Session | null) => { setSession(s); try { s ? sessionStorage.setItem('hr', JSON.stringify(s)) : sessionStorage.removeItem('hr'); } catch { /* ignore */ } }, []);
  const token = session?.token;
  const call = useCallback<Call>(async (action, data) => {
    try { return await api(action, data, token); }
    catch (e) { if (e instanceof ApiError && e.code === 'AUTH') save(null); throw e; }
  }, [token, save]);

  if (!session) return <Login onLogin={save} />;
  const { user } = session;
  if (user.mustChange) return <ChangePassword call={call} done={() => save({ ...session, user: { ...user, mustChange: false } })} />;
  const tabs: [string, string][] = user.role === 'interviewer' ? [['applicants', 'ผู้สมัครรอสัมภาษณ์']]
    : [['dashboard', 'Dashboard'], ['applicants', 'ผู้สมัคร'], ['jobs', 'ตำแหน่งงาน'], ['pdpa', 'PDPA'], ...(user.role === 'admin' ? [['users', 'ผู้ใช้งาน'], ['logs', 'ประวัติระบบ']] as [string, string][] : [])];
  const current = tab || tabs[0][0];
  return (
    <div className="min-h-screen bg-soft">
      <header className="border-b border-gray-200 bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2">
        <Link to="/"><Logo /></Link>
        <nav className="flex flex-1 flex-wrap gap-1">{tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium ${current === k ? 'bg-brand text-white' : 'hover:bg-soft'}`}>{l}</button>)}</nav>
        <span className="text-sm">{user.name} ({user.role})</span>
        <button className="btn-o" onClick={() => { call('logout').catch(() => {}); save(null); }}><LogOut size={16} />ออก</button>
      </div></header>
      <main className="mx-auto max-w-7xl p-4">
        {current === 'dashboard' && <Dashboard call={call} />}
        {current === 'applicants' && <Applicants call={call} user={user} />}
        {current === 'jobs' && <Jobs call={call} />}
        {current === 'pdpa' && <Pdpa call={call} role={user.role} />}
        {current === 'users' && <Users call={call} />}
        {current === 'logs' && <Logs call={call} />}
      </main>
    </div>
  );
}

function Box({ title, children, onSubmit }: { title: string; children: React.ReactNode; onSubmit: () => void }) {
  return <div className="grid min-h-screen place-items-center bg-soft p-4"><form className="card w-full max-w-sm space-y-4 p-6" onSubmit={e => { e.preventDefault(); onSubmit(); }}>
    <div className="flex items-center justify-between"><Logo /><Link to="/" className="text-sm text-gray-500"><ArrowLeft className="inline" size={14} />หน้าเว็บ</Link></div>
    <h1 className="text-lg font-bold">{title}</h1>{children}</form></div>;
}
function Login({ onLogin }: { onLogin: (s: Session) => void }) {
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  return <Box title="เข้าสู่ระบบเจ้าหน้าที่" onSubmit={async () => { setBusy(true); try { onLogin(await api('login', { username: u, password: p })); } catch (e: any) { setError(e.message); } finally { setBusy(false); } }}>
    <Field label="ชื่อผู้ใช้" value={u} onChange={setU} required /><Field label="รหัสผ่าน" type="password" value={p} onChange={setP} required />
    <ErrorBox msg={error} /><button className="btn w-full" disabled={busy}>เข้าสู่ระบบ</button></Box>;
}
function ChangePassword({ call, done }: { call: Call; done: () => void }) {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [error, setError] = useState('');
  return <Box title="ตั้งรหัสผ่านใหม่ (อย่างน้อย 10 ตัว มีตัวอักษรและตัวเลข)" onSubmit={() => call('changePassword', { oldPassword: a, newPassword: b }).then(done).catch(e => setError(e.message))}>
    <Field label="รหัสผ่านเดิม" type="password" value={a} onChange={setA} required /><Field label="รหัสผ่านใหม่" type="password" value={b} onChange={setB} required />
    <ErrorBox msg={error} /><button className="btn w-full">บันทึก</button></Box>;
}
