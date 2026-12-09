import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useState } from 'react';
import '@fontsource/prompt/400.css'; import '@fontsource/prompt/500.css'; import '@fontsource/prompt/700.css';
import '@fontsource/sarabun/400.css'; import '@fontsource/sarabun/700.css';
import './index.css';
import { LangCtx, useLocation, type Lang } from './lib/ui';
import { Layout, Home } from './pages/Home';
import Apply from './pages/Apply';
import Privacy from './pages/Privacy';
const Admin = lazy(() => import('./admin/Admin'));

function App() {
  const [lang, set] = useState<Lang>(() => { try { return (localStorage.getItem('lang') as Lang) || 'th'; } catch { return 'th'; } });
  const setLang = (l: Lang) => { set(l); document.documentElement.lang = l; try { localStorage.setItem('lang', l); } catch { /* ignore */ } };
  const { path, query } = useLocation();
  return (
    <LangCtx.Provider value={{ lang, setLang }}>
      {path === '/admin' ? <Suspense fallback={<p className="p-8 text-center text-gray-500">Loading…</p>}><Admin /></Suspense> : <Layout>{path === '/apply' ? <Apply key={(query.get('position') || '') + (query.get('k') || '')} initial={query.get('position') || ''} k={query.get('k') || ''} /> : path === '/privacy' ? <Privacy /> : <Home />}</Layout>}
    </LangCtx.Provider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
