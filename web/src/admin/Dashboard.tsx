import { useLoad, type Call } from './Admin';
import { ErrorBox } from '../lib/ui';
type Stats = { total: number; today: number; openJobs: number; status: Record<string, number>; monthly: Record<string, number>; position: Record<string, number>; department: Record<string, number>; source: Record<string, number> };

function Bars({ title, data, byKey }: { title: string; data: Record<string, number>; byKey?: boolean }) {
  const rows = Object.entries(data).sort((a, b) => byKey ? a[0].localeCompare(b[0]) : b[1] - a[1]).slice(byKey ? -12 : 0);
  const max = Math.max(1, ...rows.map(r => r[1]));
  return <div className="card p-5"><h3 className="mb-3 font-semibold">{title}</h3>
    {!rows.length && <p className="text-sm text-gray-500">ยังไม่มีข้อมูล</p>}
    {rows.map(([k, v]) => <div key={k} className="mb-2 grid grid-cols-[9rem_1fr_2.5rem] items-center gap-2 text-sm">
      <span className="truncate" title={k}>{k}</span><span className="h-3 rounded-full bg-soft"><span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${v / max * 100}%` }} /></span><b className="text-right">{v}</b></div>)}
  </div>;
}
export default function Dashboard({ call }: { call: Call }) {
  const { value: s, error, reload } = useLoad<Stats>(call, 'dashboard');
  if (!s) return error ? <ErrorBox msg={error} /> : <p className="animate-pulse">กำลังโหลด…</p>;
  const n = (k: string) => s.status[k] || 0;
  const cards: [string, number][] = [['ผู้สมัครทั้งหมด', s.total], ['ผู้สมัครวันนี้', s.today], ['ตำแหน่งที่เปิดรับ', s.openJobs], ['รอตรวจสอบ', n('New Application') + n('Under Review')], ['ผ่านการคัดกรอง', n('Shortlisted')], ['รอสัมภาษณ์', n('Interview Scheduled')], ['ผ่านสัมภาษณ์', n('Passed')], ['ไม่ผ่านการคัดเลือก', n('Rejected')], ['รับเข้าทำงาน', n('Hired')]];
  return <div className="space-y-4">
    <button className="btn-o" onClick={reload}>รีเฟรช</button>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">{cards.map(([l, v]) => <div key={l} className="card border-t-4 border-brand p-4"><p className="text-sm text-gray-500">{l}</p><p className="text-3xl font-bold" data-testid={l}>{v}</p></div>)}</div>
    <div className="grid gap-4 lg:grid-cols-2"><Bars title="ผู้สมัครรายเดือน" data={s.monthly} byKey /><Bars title="แยกตามตำแหน่ง" data={s.position} /><Bars title="แยกตามแผนก" data={s.department} /><Bars title="แหล่งที่มาของผู้สมัคร" data={s.source} /></div>
  </div>;
}
