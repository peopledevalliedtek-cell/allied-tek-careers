import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
export type Lang = 'th' | 'en';
export const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: 'th', setLang: () => {} });
export const useLang = () => useContext(LangCtx);
export const useT = () => { const { lang } = useContext(LangCtx); return (th: string, en: string) => lang === 'th' ? th : en; };
export const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
export const go = (to: string) => { history.pushState(null, '', BASE + to); dispatchEvent(new PopStateEvent('popstate')); window.scrollTo(0, 0); };
export function useLocation() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set(n => n + 1); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  return { path: location.pathname.slice(BASE.length).replace(/\/+$/, '') || '/', query: new URLSearchParams(location.search) };
}
export const Link = ({ to, children, className }: { to: string; children: ReactNode; className?: string }) =>
  <a href={BASE + to} className={className} onClick={e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(to); }}>{children}</a>;

export type Opt = string | [string, string];
type FieldProps = { label: string; value?: string; onChange: (v: string) => void; type?: string; options?: Opt[]; required?: boolean; span?: boolean; placeholder?: string; max?: number };
export function Field({ label, value = '', onChange, type = 'text', options, required, span, placeholder, max = 500 }: FieldProps) {
  const t = useT();
  const cls = 'input';
  return (
    <label className={`block ${span ? 'sm:col-span-full' : ''}`}>
      <span className="label">{label}{required && <b className="text-brand"> *</b>}</span>
      {options ? (
        <select className={cls} value={value} required={required} onChange={e => onChange(e.target.value)}>
          <option value="">{t('— เลือก —', '— Select —')}</option>
          {options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{l}</option>; })}
        </select>
      ) : type === 'textarea' ? (
        <textarea className={cls} rows={3} value={value} required={required} maxLength={max} onChange={e => onChange(e.target.value)} />
      ) : (
        <input className={cls} type={type} value={value} required={required} maxLength={max} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
      )}
    </label>
  );
}
export const Section = ({ title, children }: { title: string; children: ReactNode }) =>
  <section className="card p-4 sm:p-6"><h3 className="mb-4 border-l-4 border-brand pl-3 text-lg font-semibold">{title}</h3>{children}</section>;
export const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
export const ErrorBox = ({ msg }: { msg: string }) => msg ? <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">{msg}</div> : null;

/** เลื่อนมาถึง element ที่มี data-rv แล้วค่อยแสดง (Intersection Observer) */
export function useRevealScan(dep?: unknown) {
  useEffect(() => {
    const els = document.querySelectorAll('[data-rv]:not(.in)');
    if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, [dep]);
}
/** แถบความคืบหน้าการเลื่อนหน้าเว็บ (position: fixed ไม่กระทบ layout) */
export function ScrollBar() {
  const r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const f = () => { raf = 0; const h = document.documentElement; const m = h.scrollHeight - h.clientHeight; if (r.current) r.current.style.transform = `scaleX(${m > 0 ? Math.min(1, h.scrollTop / m) : 0})`; };
    const on = () => { if (!raf) raf = requestAnimationFrame(f); };
    addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); f();
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return <div ref={r} className="scroll-bar" aria-hidden />;
}
