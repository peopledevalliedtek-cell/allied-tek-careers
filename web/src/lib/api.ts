import { API_URL } from '../config';
export class ApiError extends Error { constructor(msg: string, public code = '') { super(msg); } }
export async function api<T = any>(action: string, data: unknown = {}, token?: string): Promise<T> {
  if (!API_URL) throw new ApiError('ยังไม่ได้ตั้งค่า VITE_API_URL / API not configured');
  let json: any;
  try {
    // text/plain = "simple request" จึงไม่เกิด CORS preflight กับ Apps Script
    const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, data, token }) });
    json = await r.json();
  } catch { throw new ApiError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่ / Cannot reach server'); }
  if (!json.ok) throw new ApiError(json.error, json.code);
  return json.data as T;
}
export type Upload = { type: string; data: string };
export const blobToUpload = (b: Blob) => new Promise<Upload>((ok, no) => {
  const r = new FileReader(); r.onerror = no;
  r.onload = () => ok({ type: b.type, data: String(r.result).split(',')[1] }); r.readAsDataURL(b);
});
export function downloadBase64(f: { name: string; type: string; data: string }) {
  const bytes = Uint8Array.from(atob(f.data), c => c.charCodeAt(0));
  saveBlob(new Blob([bytes], { type: f.type }), f.name);
}
export function saveBlob(b: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
