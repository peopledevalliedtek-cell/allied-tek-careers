import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { copyFileSync, mkdirSync } from 'node:fs';
// GitHub Pages ไม่รู้จัก route ของ SPA จึงคัดลอก index.html ไปตาม path
const spa = { name: 'spa-pages', closeBundle() { for (const d of ['apply', 'admin', 'privacy']) { mkdirSync(`dist/${d}`, { recursive: true }); copyFileSync('dist/index.html', `dist/${d}/index.html`); } copyFileSync('dist/index.html', 'dist/404.html'); } };
export default defineConfig({ plugins: [react(), tailwind(), spa], base: process.env.VITE_BASE || '/' });
