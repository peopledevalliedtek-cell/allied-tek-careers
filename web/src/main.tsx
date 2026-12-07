import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import '@fontsource/prompt/400.css'; import '@fontsource/prompt/500.css'; import '@fontsource/prompt/700.css';
import '@fontsource/sarabun/400.css'; import '@fontsource/sarabun/700.css';
import './index.css';
import { LangCtx, useLocation, type Lang } from './lib/ui';
import { Layout, Home } from './pages/Home';
import Apply from './pages/Apply';
import Admin from './admin/Admin';

function App() {
  const [lang, set] = useState<Lang>(() => { try { return (localStorage.getItem('lang') as Lang) || 'th'; } catch { return 'th'; } });
  const setLang = (l: Lang) => { set(l); document.documentElement.lang = l; try { localStorage.setItem('lang', l); } catch { /* ignore */ } };
  const { path, query } = useLocation();
  return (
    <LangCtx.Provider value={{ lang, setLang }}>
      {path === '/admin' ? <Admin /> : <Layout>{path === '/apply' ? <Apply key={query.get('position') || ''} initial={query.get('position') || ''} /> : <Home />}</Layout>}
    </LangCtx.Provider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
