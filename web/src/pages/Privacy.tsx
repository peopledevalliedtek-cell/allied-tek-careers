import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { ErrorBox, useT, useLang } from '../lib/ui';
import { COMPANY } from '../config';

export type Notice = { version: string; effectiveDate: string; titleTH: string; bodyTH: string; titleEN: string; bodyEN: string; provisional: boolean };
export type Company = Record<'companyTH' | 'companyEN' | 'address' | 'phone' | 'email' | 'dpoEmail' | 'dsrChannel', string>;

export function usePrivacy() {
  const [data, set] = useState<{ notice: Notice; company: Company } | null>(null); const [error, setError] = useState('');
  useEffect(() => { api('privacy').then(set).catch(e => setError(e.message)); }, []);
  return { data, error };
}

export default function Privacy() {
  const t = useT(); const { lang } = useLang(); const { data, error } = usePrivacy();
  if (!data) return <div className="mx-auto max-w-3xl p-6">{error ? <ErrorBox msg={error} /> : <p className="animate-pulse">{t('กำลังโหลด…', 'Loading…')}</p>}</div>;
  const { notice: n, company: c } = data;
  const title = (lang === 'th' ? n.titleTH : n.titleEN) || n.titleTH, body = (lang === 'th' ? n.bodyTH : n.bodyEN) || n.bodyTH;
  const contact = [[t('บริษัท', 'Company'), (lang === 'th' ? c.companyTH : c.companyEN) || COMPANY.name], [t('ที่อยู่', 'Address'), c.address || COMPANY.address], [t('โทรศัพท์', 'Phone'), c.phone || COMPANY.phone],
    [t('อีเมล', 'Email'), c.email || COMPANY.email], [t('ผู้รับผิดชอบด้านข้อมูลส่วนบุคคล (DPO)', 'Data Protection contact (DPO)'), c.dpoEmail], [t('ช่องทางใช้สิทธิ', 'How to exercise rights'), c.dsrChannel]].filter(r => r[1]);
  return <article className="mx-auto max-w-3xl space-y-5 px-4 py-10" data-testid="privacy-page">
    <header><h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-sm text-gray-500">{t('เวอร์ชัน', 'Version')} {n.version}{n.effectiveDate && ` · ${t('มีผลตั้งแต่', 'Effective')} ${n.effectiveDate}`}</p></header>
    {n.provisional && <p role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{t('ฉบับนี้ยังไม่ได้เผยแพร่อย่างเป็นทางการ อยู่ระหว่างการตรวจสอบโดยบริษัท', 'This version has not yet been officially published and is under company review.')}</p>}
    <div className="card whitespace-pre-line p-6 leading-relaxed">{body || t('ยังไม่มีเนื้อหา', 'No content yet')}</div>
    <section className="card space-y-1 p-6 text-sm"><h2 className="mb-2 font-semibold">{t('ช่องทางติดต่อ', 'Contact')}</h2>
      {contact.map(([k, v]) => <p key={k}><span className="text-gray-500">{k}: </span>{v}</p>)}
      {!contact.length && <p className="text-gray-500">{t('บริษัทจะประกาศช่องทางติดต่อเร็ว ๆ นี้', 'Contact channels will be announced shortly.')}</p>}</section>
  </article>;
}
