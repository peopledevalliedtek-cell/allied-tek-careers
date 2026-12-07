import { useRef } from 'react';
import { useT } from '../lib/ui';
export default function Signature({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null); const drawing = useRef(false); const t = useT();
  const pos = (e: React.PointerEvent) => { const c = ref.current!, r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height] as const; };
  const init = (c: HTMLCanvasElement | null) => {
    (ref as any).current = c;
    if (c && value && !c.dataset.loaded) { c.dataset.loaded = '1'; const i = new Image(); i.onload = () => c.getContext('2d')!.drawImage(i, 0, 0); i.src = value; }
  };
  return (
    <div>
      <canvas ref={init} width={600} height={160} aria-label="signature" className="w-full max-w-xl touch-none rounded-xl border-2 border-dashed border-gray-300 bg-white"
        onPointerDown={e => { drawing.current = true; ref.current!.dataset.loaded = '1'; e.currentTarget.setPointerCapture(e.pointerId); const g = ref.current!.getContext('2d')!; g.lineWidth = 3; g.lineCap = 'round'; g.strokeStyle = '#0b2a6f'; g.beginPath(); g.moveTo(...pos(e)); }}
        onPointerMove={e => { if (!drawing.current) return; const g = ref.current!.getContext('2d')!; g.lineTo(...pos(e)); g.stroke(); }}
        onPointerUp={() => { drawing.current = false; onChange(ref.current!.toDataURL('image/png')); }} />
      <button type="button" className="btn-o mt-2" onClick={() => { ref.current!.getContext('2d')!.clearRect(0, 0, 600, 160); onChange(''); }}>{t('ล้างลายเซ็น', 'Clear')}</button>
    </div>
  );
}
