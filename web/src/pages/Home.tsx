import type React from 'react';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, Briefcase, MapPin, Menu, X } from 'lucide-react';
import { api } from '../lib/api';
import { COMPANY } from '../config';
import { BASE, LangCtx, Link, useT, ErrorBox, useRevealScan, ScrollBar } from '../lib/ui';
import type { Job } from '../lib/types';

export const Logo = () => <img src={`${BASE}/logo.png`} alt="ALLIED-TEK" className="h-12 w-auto" />;

export function Layout({ children }: { children: ReactNode }) {
  const t = useT(); const { lang, setLang } = useContext(LangCtx); const [open, setOpen] = useState(false);
  const nav = [['/', t('หน้าแรก', 'Home')], ['/#jobs', t('ตำแหน่งงาน', 'Jobs')], ['/#about', t('เกี่ยวกับเรา', 'About')]];
  return (
    <div className="flex min-h-screen flex-col">
      <ScrollBar />
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
          <Link to="/"><Logo /></Link>
          <nav className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full flex-col gap-4 border-b border-gray-200 bg-white p-4 md:static md:flex md:flex-row md:border-0 md:p-0`} onClick={() => setOpen(false)}>
            {nav.map(([to, l]) => <a key={to} href={BASE + to} className="nav-link font-medium hover:text-brand">{l}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            {(['th', 'en'] as const).map(l => <button key={l} onClick={() => setLang(l)} className={`lang-btn cursor-pointer px-1 font-semibold uppercase ${lang === l ? 'text-brand' : 'text-gray-400'}`}>{l}</button>)}
            <button className="p-2 md:hidden" aria-label="menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          </div>
        </div>
      </header>
      <main className="flex-1 bg-soft">{children}</main>
      <footer className="bg-ink px-4 py-8 text-sm text-gray-200">
        <div className="mx-auto max-w-6xl space-y-1">
          <p className="font-semibold text-white">{COMPANY.name}</p>
          {[COMPANY.address, COMPANY.phone, COMPANY.email, COMPANY.line && `LINE: ${COMPANY.line}`].filter(Boolean).map(x => <p key={x}>{x}</p>)}
          <p className="pt-2 text-gray-400">Grow Together · <Link to="/privacy" className="underline">{t('ประกาศความเป็นส่วนตัว (Privacy Notice)', 'Privacy Notice')}</Link> · <Link to="/admin" className="underline">HR Login</Link></p>
        </div>
      </footer>
    </div>
  );
}

export function useJobs() {
  const [jobs, setJobs] = useState<Job[] | null>(null); const [error, setError] = useState('');
  useEffect(() => {
    // แสดงรายการที่เคยโหลดไว้ทันที (ถ้ามี) แล้วค่อยอัปเดตเมื่อเซิร์ฟเวอร์ตอบ
    try { const c = sessionStorage.getItem('jobs'); if (c) setJobs(JSON.parse(c)); } catch { /* ignore */ }
    api<Job[]>('listJobs').then(j => { setJobs(j); try { sessionStorage.setItem('jobs', JSON.stringify(j)); } catch { /* ignore */ } })
      .catch(e => { setError(e.message); setJobs(p => p ?? []); });
  }, []);
  return { jobs, error };
}

/** หน้าสมัคร: ถ้ามีรหัส k ใช้ลิงก์เชิญโหลดเฉพาะตำแหน่งนั้น ไม่เช่นนั้นโหลดรายการสาธารณะ (ว่างเมื่อเปิดโหมดลิงก์เชิญ) */
export function useApplyJobs(id: string, k: string) {
  const [jobs, setJobs] = useState<Job[] | null>(null); const [error, setError] = useState('');
  useEffect(() => {
    (k ? api<Job>('getJob', { id, key: k }).then(j => [j]) : api<Job[]>('listJobs')).then(setJobs).catch(e => { setError(e.message); setJobs([]); });
  }, [id, k]);
  return { jobs, error };
}
export function Home() {
  const t = useT(); const { lang } = useContext(LangCtx); const { jobs, error } = useJobs(); const [sel, setSel] = useState<Job | null>(null);
  const jobName = (j: Job) => lang === 'en' && j.nameEN ? j.nameEN : j.nameTH;
  useRevealScan(jobs);
  useEffect(() => { if (jobs && location.hash) document.querySelector(location.hash)?.scrollIntoView(); }, [jobs]);
  return (
    <>
      <section className="hidden bg-white md:block">
        <div className="relative mx-auto w-full max-w-[1672px] overflow-hidden [container-type:inline-size]" style={{ aspectRatio: '1672 / 941' }}
          onMouseMove={e => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--px', String(((e.clientX - r.left) / r.width - .5).toFixed(3))); e.currentTarget.style.setProperty('--py', String(((e.clientY - r.top) / r.height - .5).toFixed(3))); }}
          onMouseLeave={e => { e.currentTarget.style.setProperty('--px', '0'); e.currentTarget.style.setProperty('--py', '0'); }}>
          <div className="parallax absolute inset-0">
            <img src={`${BASE}/hero-full.jpg`} alt="ALLIED-TEK" className="hero-img h-full w-full" />
            <div className="glow-red" /><div className="glow-cool" />
            <div className="machine" style={{ left: '46%', top: '7%', width: '20%', height: '20%' }} />
            <div className="weld" style={{ left: '75.4%', top: '25.2%', width: '7.2%', height: '12.8%' }} />
            {[[ '4cqw', '-7cqw', '2.1s', '0s' ], [ '6cqw', '-4.5cqw', '1.8s', '.35s' ], [ '7.5cqw', '-1.5cqw', '2.4s', '.8s' ], [ '3cqw', '-8.5cqw', '1.7s', '1.1s' ], [ '8.5cqw', '-5.5cqw', '2.2s', '1.5s' ], [ '5cqw', '-2.5cqw', '2s', '.6s' ]].map(([dx, dy, tt, dd], i) =>
              <span key={i} className="spark" style={{ left: '79%', top: '30%', '--dx': dx, '--dy': dy, '--t': tt, '--d': dd } as React.CSSProperties} />)}
            <div className="sweep" />
          </div>
          <h1 className="reveal shine absolute whitespace-nowrap font-bold" style={{ '--d': '.5s', left: '4.8%', top: '27.5%', fontSize: '5.35cqw', lineHeight: 1.1, transform: 'skewX(-9deg)', transformOrigin: 'left bottom' } as React.CSSProperties}>ALLIED-TEK</h1>
          <div className="slide-in absolute" style={{ '--d': '1.4s', left: '7.2%', top: '48.7%', width: '20.3%' } as React.CSSProperties}>
            <Link to="/apply" className="hero-btn flex w-full items-center justify-center rounded-full bg-brand font-bold text-white shadow-lg">
              <span className="flex items-center gap-[1cqw] py-[1.1cqw]" style={{ fontSize: '2.1cqw' }}>{t('สมัครงานกับเรา', 'Apply with us')} <ArrowRight style={{ width: '2.4cqw', height: '2.4cqw' }} /></span>
            </Link>
          </div>
        </div>
      </section>
      <section className="relative overflow-hidden bg-white md:hidden">
        {COMPANY.heroImage ? <>
          <img src={`${BASE}/${COMPANY.heroImage}`} alt="" className="hero-img absolute inset-y-0 right-0 h-full w-full object-cover object-right md:w-[68%]" />
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/85 to-white/40 md:from-white md:via-white md:via-[46%] md:to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-brand" />
        </> : <div className="absolute -right-24 top-0 h-full w-72 -skew-x-[20deg] bg-gradient-to-b from-brand to-red-900 opacity-90 max-sm:opacity-15" />}
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:py-28 md:min-h-[460px]">
          <h1 className="text-3xl font-bold leading-snug sm:text-5xl">
            <span className="reveal block" style={{ '--d': '.2s' } as React.CSSProperties}>{t('ร่วมเป็นส่วนหนึ่งกับ', 'Build your career with')}</span>
            <span className="reveal shine block" style={{ '--d': '.7s' } as React.CSSProperties}>ALLIED-TEK</span>
          </h1>
          <p className="reveal mt-3 max-w-md text-lg" style={{ '--d': '1.3s' } as React.CSSProperties}>{t('สมัครงานออนไลน์ สะดวก รวดเร็ว ทุกที่ทุกเวลา', 'Apply online — quick and easy, anywhere, anytime')}</p>
          <div className="slide-in mt-6 inline-block" style={{ '--d': '1.9s' } as React.CSSProperties}><Link to="/apply" className="btn">{t('เริ่มกรอกใบสมัคร', 'Start application')} <ArrowRight size={18} /></Link></div>
        </div>
      </section>
      <section id="jobs" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-10">
        <h2 data-rv className="mb-5 text-2xl font-bold">{t('ตำแหน่งงานที่เปิดรับสมัคร', 'Open positions')}</h2>
        <ErrorBox msg={error} />
        {!jobs && <p className="animate-pulse">{t('กำลังโหลด…', 'Loading…')}</p>}
        {jobs && !jobs.length && !error && <p>{t('การรับสมัครเปิดผ่านลิงก์ที่ได้รับจากฝ่ายบุคคลเท่านั้น หากต้องการสมัคร กรุณาติดต่อฝ่ายบุคคล', 'Applications are open by invitation link from HR only. Please contact HR to apply.')}</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {jobs?.map((j, i) => (
            <article key={j.id} data-rv style={{ '--d': `${Math.min(i, 5) * 0.09}s` } as React.CSSProperties} className="card flex flex-col gap-3 p-5 transition hover:-translate-y-1 hover:shadow-xl">
              <div className="flex gap-3"><span className="h-fit rounded-xl bg-soft p-3 text-brand"><Briefcase /></span>
                <div><h3 className="font-semibold">{jobName(j)}</h3>{j.companyName && <p className="text-xs font-medium text-brand">{j.companyName}</p>}<p className="flex flex-wrap items-center gap-1 text-sm text-gray-500">{j.department}{j.location && <><MapPin size={14} />{j.location}</>}</p></div></div>
              <button className="btn-o mt-auto" onClick={() => setSel(j)}>{t('ดูรายละเอียด', 'View details')} <ArrowRight size={16} /></button>
            </article>
          ))}
        </div>
      </section>
      <section id="about" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-12">
        <div data-rv className="card p-6"><h2 className="mb-2 text-xl font-bold">{t('เกี่ยวกับเรา', 'About us')}</h2><p>{COMPANY.name} — Grow Together</p></div>
      </section>
      {sel && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/50 p-4" onClick={() => setSel(null)}>
          <div role="dialog" aria-modal className="card fade max-h-[90vh] w-full max-w-xl overflow-auto p-6" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between gap-3"><h3 className="text-xl font-bold text-brand">{jobName(sel)}</h3><button aria-label="close" onClick={() => setSel(null)}><X /></button></div>
            <p className="text-sm text-gray-500">{sel.department} · {sel.location} · {t('จำนวน', 'Vacancies')} {sel.vacancies}</p>
            {([[t('รายละเอียดงาน', 'Description'), sel.description], [t('คุณสมบัติ', 'Qualifications'), sel.qualifications], [t('เงินเดือน', 'Salary'), sel.salary], [t('ปิดรับสมัคร', 'Closing date'), sel.closeDate]] as const)
              .filter(x => x[1]).map(([h, v]) => <div key={h} className="mt-4"><h4 className="font-semibold">{h}</h4><p className="whitespace-pre-line">{v}</p></div>)}
            <Link to={`/apply?position=${sel.id}`} className="btn mt-6 w-full">{t('สมัครงาน', 'Apply now')}</Link>
          </div>
        </div>
      )}
    </>
  );
}
