import { useContext, useEffect, useRef, useState } from 'react';
import { Check, Plus, Trash2, User } from 'lucide-react';
import { api, blobToUpload, saveBlob, type Upload } from '../lib/api';
import { COMPANY } from '../config';
import { BASE, ErrorBox, Field, Grid, LangCtx, Link, Section, useT, type Opt } from '../lib/ui';
import { DISEASES, EDU_LEVELS, emptyForm, todayISO, type Dict, type Form } from '../lib/types';
import { useApplyJobs } from './Home';
import Signature from './Signature';

const validId = (id: string) => /^\d{13}$/.test(id) && (11 - [...id.slice(0, 12)].reduce((s, d, i) => s + +d * (13 - i), 0) % 11) % 10 === +id[12];
const ageFrom = (d: string) => { if (!d) return ''; const [y, m, day] = d.split('-').map(Number), [ty, tm, td] = todayISO().split('-').map(Number); return String(ty - y - (tm < m || (tm === m && td < day) ? 1 : 0)); };

async function shrinkPhoto(file: File) {
  const bmp = await createImageBitmap(file); const k = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = bmp.width * k; c.height = bmp.height * k;
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.85);
}

export default function Apply({ initial, k }: { initial: string; k: string }) {
  const t = useT(); const { lang } = useContext(LangCtx); const { jobs, error: jobError } = useApplyJobs(initial, k);
  const [f, setF] = useState<Form>(() => emptyForm(initial));
  const [step, setStep] = useState(0);
  const [photo, setPhoto] = useState(''); const [signature, setSignature] = useState('');
  const [resume, setResume] = useState<File | null>(null); const [docs, setDocs] = useState<File[]>([]);
  const [consent, setConsent] = useState({ application: false, sensitive: false, thirdParty: false, declaration: false, privacyAck: false });
  const [future, setFuture] = useState(false);
  const [error, setError] = useState(''); const [busy, setBusy] = useState(''); const [website, setWebsite] = useState('');
  const [done, setDone] = useState<{ applicantId: string; submittedAt: string; pdf?: Blob; annex?: Blob | null } | null>(null);
  const requestId = useRef(crypto.randomUUID());
  const formRef = useRef<HTMLFormElement>(null);
  const dirty = !done && !!f.personal.firstName;
  useEffect(() => { const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); }; addEventListener('beforeunload', h); return () => removeEventListener('beforeunload', h); }, [dirty]);

  const job = jobs?.find(j => j.id === f.positionId);
  const patch = (p: Partial<Form>) => setF(x => ({ ...x, ...p }));
  const obj = (key: 'personal' | 'health' | 'extra') => (k: string) => ({ value: f[key][k], onChange: (v: string) => setF(x => ({ ...x, [key]: { ...x[key], [k]: v } })) });
  const P = obj('personal'), H = obj('health'), X = obj('extra');
  const sk = (g: 'language' | 'computer' | 'driving', k: string) => ({ value: f.skills[g][k], onChange: (v: string) => setF(x => ({ ...x, skills: { ...x.skills, [g]: { ...x.skills[g], [k]: v } } })) });
  const fam = (k: 'father' | 'mother' | 'spouse', field: string) => ({ value: f.family[k][field], onChange: (v: string) => setF(x => ({ ...x, family: { ...x.family, [k]: { ...x.family[k], [field]: v } } })) });
  const famVal = (k: 'status' | 'otherStatus' | 'siblingCount' | 'birthOrder' | 'childCount') => ({ value: f.family[k], onChange: (v: string) => setF(x => ({ ...x, family: { ...x.family, [k]: v } })) });

  const yesNo: Opt[] = [['y', t('ได้', 'Yes')], ['n', t('ไม่ได้', 'No')]];
  const has: Opt[] = [['y', t('มี', 'Yes')], ['n', t('ไม่มี', 'No')]];
  const ever: Opt[] = [['n', t('ไม่เคย', 'Never')], ['y', t('เคย', 'Yes')]];
  const level: Opt[] = [['good', t('ดี', 'Good')], ['fair', t('พอใช้', 'Fair')], ['no', t('ไม่ได้', 'None')]];
  const prefixes: Opt[] = ['นาย', 'นาง', 'นางสาว'];
  const personCols: [string, string][] = [['name', t('ชื่อ - สกุล', 'Full name')], ['age', t('อายุ', 'Age')], ['job', t('อาชีพ', 'Occupation')], ['work', t('สถานที่ทำงาน', 'Workplace')], ['phone', t('โทรศัพท์', 'Phone')]];

  const rows = (list: Dict[], set: (l: Dict[]) => void, cols: [string, string, string?][], title: string, max = 20) => (
    <div className="space-y-3">
      {list.map((r, i) => (
        <div key={i} className="rounded-xl bg-soft p-3">
          <div className="mb-2 flex items-center justify-between"><b className="text-sm">{title} {i + 1}</b>
            <button type="button" aria-label="remove" className="p-1 text-brand" onClick={() => set(list.filter((_, j) => j !== i))}><Trash2 size={18} /></button></div>
          <Grid>{cols.map(([k, l, type]) => <Field key={k} label={l} type={type} value={r[k]} onChange={v => set(list.map((x, j) => j === i ? { ...x, [k]: v } : x))} />)}</Grid>
        </div>
      ))}
      {list.length < max && <button type="button" className="btn-o" onClick={() => set([...list, {}])}><Plus size={16} />{t('เพิ่มรายการ', 'Add')} {title}</button>}
    </div>
  );

  const upload = (file: File | undefined, maxMB: number, set: (f: File) => void) => {
    if (!file) return;
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > maxMB * 1048576) return setError(t(`รองรับ PDF/JPG/PNG ไม่เกิน ${maxMB} MB`, `PDF/JPG/PNG up to ${maxMB} MB`));
    setError(''); set(file);
  };

  function check() {
    if (!formRef.current!.reportValidity()) return false;
    if (step === 0) {
      if (!photo) return setError(t('กรุณาแนบรูปถ่าย', 'Please attach a photo')), false;
      if (!validId((f.personal.idCard || '').replace(/\D/g, ''))) return setError(t('เลขบัตรประจำตัวประชาชนไม่ถูกต้อง', 'Invalid national ID number')), false;
      if (!/^0\d{8,9}$/.test((f.personal.mobile || '').replace(/[\s-]/g, ''))) return setError(t('เบอร์โทรศัพท์มือถือไม่ถูกต้อง', 'Invalid mobile number')), false;
      if (f.emergency.some(e => e.name) && f.personal.emergencyConsent !== 'y') return setError(t('กรุณายืนยันว่าได้รับความยินยอมจากบุคคลที่อ้างอิงแล้ว', 'Please confirm your emergency contacts consented')), false;
    }
    setError(''); return true;
  }
  const move = (n: number) => { setStep(n); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  async function submit() {
    if (!signature) return setError(t('กรุณาลงลายมือชื่อ', 'Please sign'));
    if (!Object.values(consent).every(Boolean)) return setError(t('กรุณาให้ความยินยอมให้ครบทุกข้อ', 'Please accept all consent items'));
    setError('');
    try {
      setBusy(t('กำลังสร้าง PDF ใบสมัคร…', 'Creating your PDF…'));
      const pdf = await (await import('../lib/pdf')).buildPdf(f, job!.nameTH, { photo, signature });
      setBusy(t('กำลังส่งข้อมูล กรุณาอย่าปิดหน้านี้…', 'Submitting — please keep this page open…'));
      const dataUrl = (u: string): Upload => ({ type: u.slice(5, u.indexOf(';')), data: u.split(',')[1] });
      const files = {
        photo: dataUrl(photo), signature: dataUrl(signature), formPdf: await blobToUpload(pdf.form),
        annexPdf: pdf.annex ? await blobToUpload(pdf.annex) : undefined,
        resume: resume ? await blobToUpload(resume) : undefined,
        documents: await Promise.all(docs.map(blobToUpload)),
      };
      const r = await api('submit', { requestId: requestId.current, form: f, consent: { ...consent, futureConsent: future }, key: k, files, website });
      setDone({ ...r, pdf: pdf.form, annex: pdf.annex }); window.scrollTo(0, 0);
    } catch (e: any) { setError(e.message); } finally { setBusy(''); }
  }

  if (done) return (
    <div className="mx-auto max-w-xl px-4 py-12"><div className="card fade space-y-4 p-8 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-green-700"><Check size={34} /></span>
      <h1 className="text-2xl font-bold">{t('ส่งใบสมัครสำเร็จ', 'Application submitted')}</h1>
      <p>{t('เลขที่ใบสมัคร', 'Reference number')}<br /><b data-testid="appid" className="text-3xl text-brand">{done.applicantId}</b></p>
      <p className="text-sm text-gray-500">{done.submittedAt}</p>
      <p>{t('ฝ่ายบุคคลจะติดต่อกลับตามข้อมูลที่ให้ไว้', 'Our HR team will contact you using the details you provided')}
        {[COMPANY.phone, COMPANY.email, COMPANY.line].filter(Boolean).map(c => <span key={c} className="block font-medium">{c}</span>)}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {done.pdf && <button className="btn" onClick={() => saveBlob(done.pdf!, `${done.applicantId}.pdf`)}>{t('ดาวน์โหลดใบสมัคร PDF', 'Download PDF')}</button>}
        {done.annex && <button className="btn-o" onClick={() => saveBlob(done.annex!, `${done.applicantId}-annex.pdf`)}>{t('ดาวน์โหลดใบแนบ', 'Download annex')}</button>}
        <Link to="/" className="btn-o">{t('กลับหน้าแรก', 'Home')}</Link>
      </div>
    </div></div>
  );

  if (jobs && !jobs.length) return <div className="mx-auto max-w-xl px-4 py-12"><div className="card space-y-3 p-8 text-center" data-testid="invalid-link"><p>{jobError || t('ใบสมัครเปิดให้เฉพาะผู้ที่ได้รับลิงก์จากฝ่ายบุคคล กรุณาติดต่อฝ่ายบุคคลเพื่อขอลิงก์', 'This application is open only to people who received a link from HR. Please contact HR for a link.')}</p><Link to="/" className="btn-o">{t('กลับหน้าแรก', 'Home')}</Link></div></div>;

  const steps = [t('ข้อมูลทั่วไป', 'General'), t('การศึกษา', 'Education'), t('ประสบการณ์', 'Experience'), t('ความสามารถ', 'Skills'), t('ตรวจสอบและส่ง', 'Review')];

  return (
    <div className="mx-auto max-w-5xl px-3 py-6">
      <ol className="mb-6 grid grid-cols-5 text-center text-xs sm:text-sm">
        {steps.map((s, i) => <li key={s}><button type="button" disabled={i > step || !!busy} onClick={() => move(i)} className="w-full">
          <span className={`mx-auto mb-1 grid h-9 w-9 place-items-center rounded-full font-bold text-white transition ${i <= step ? 'bg-brand' : 'bg-gray-400'}`}>{i + 1}</span>{s}</button></li>)}
      </ol>
      <ErrorBox msg={jobError} />
      <form ref={formRef} noValidate onSubmit={e => e.preventDefault()} className="fade space-y-4" key={step}>
        <input aria-hidden tabIndex={-1} autoComplete="off" className="hidden" value={website} onChange={e => setWebsite(e.target.value)} />
        {step === 0 && <>
          <Section title={t('ข้อมูลการสมัคร', 'Application')}><Grid>
            <Field label={t('วันที่สมัคร', 'Application date')} type="date" value={f.applicationDate} onChange={v => patch({ applicationDate: v })} required />
            <Field label={t('ตำแหน่งที่ต้องการสมัคร', 'Position')} required value={job ? f.positionId : ''} onChange={v => patch({ positionId: v })}
              options={(jobs || []).map(j => [j.id, lang === 'en' && j.nameEN ? j.nameEN : j.nameTH] as [string, string])} />
            <Field label={t('เงินเดือนที่ต้องการ (บาท)', 'Expected salary (THB)')} type="number" required value={f.expectedSalary} onChange={v => patch({ expectedSalary: v })} />
            <Field label={t('วันที่พร้อมเริ่มงาน', 'Available from')} type="date" required value={f.availableDate} onChange={v => patch({ availableDate: v })} />
          </Grid>
          <div className="mt-4 flex items-center gap-4">
            <span className="grid h-28 w-24 place-items-center overflow-hidden rounded-xl border-2 border-dashed bg-soft">{photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <User className="text-gray-400" size={40} />}</span>
            <label className="label">{t('รูปถ่าย 1 นิ้ว', '1-inch photo')} <b className="text-brand">*</b>
              <input data-testid="photo" type="file" accept="image/jpeg,image/png" className="mt-1 block w-full text-sm" onChange={async e => {
                const file = e.target.files?.[0]; if (!file) return;
                try { if (!/^image\/(jpeg|png)$/.test(file.type) || file.size > 10 * 1048576) throw 0; setPhoto(await shrinkPhoto(file)); setError(''); }
                catch { setError(t('กรุณาเลือกรูป JPG/PNG ไม่เกิน 10 MB', 'Choose a JPG/PNG up to 10 MB')); } }} /></label>
          </div></Section>
          <Section title={t('1.1 ประวัติส่วนตัว', '1.1 Personal details')}><Grid>
            <Field label={t('คำนำหน้า', 'Title (Thai)')} options={prefixes} required {...P('prefix')} />
            <Field label={t('ชื่อ', 'First name (Thai)')} required {...P('firstName')} />
            <Field label={t('นามสกุล', 'Last name (Thai)')} required {...P('lastName')} />
            <Field label="Mr./Mrs./Miss" options={['Mr.', 'Mrs.', 'Miss']} {...P('prefixEN')} />
            <Field label="Name (English)" {...P('firstNameEN')} />
            <Field label="Surname (English)" {...P('lastNameEN')} />
            <Field label={t('ชื่อเล่น', 'Nickname')} {...P('nickname')} />
            <Field label={t('วันเดือนปีเกิด', 'Date of birth')} type="date" required value={f.personal.birthDate} onChange={v => patch({ personal: { ...f.personal, birthDate: v, age: ageFrom(v) } })} />
            <Field label={t('อายุ (คำนวณอัตโนมัติ)', 'Age (auto)')} value={f.personal.age} onChange={() => {}} />
            <Field label={t('เลขบัตรประจำตัวประชาชน', 'National ID number')} required max={17} {...P('idCard')} />
            <Field label={t('วันออกบัตร', 'ID issue date')} type="date" {...P('idIssue')} />
            <Field label={t('บัตรหมดอายุวันที่', 'ID expiry date')} type="date" {...P('idExpiry')} />
            <Field label={t('จังหวัดที่เกิด', 'Province of birth')} {...P('birthProvince')} />
            <Field label={t('เชื้อชาติ', 'Race')} {...P('race')} />
            <Field label={t('สัญชาติ', 'Nationality')} {...P('nationality')} />
            <Field label={t('ศาสนา', 'Religion')} {...P('religion')} />
            <Field label={t('กรุ๊ปเลือด', 'Blood group')} options={['A', 'B', 'AB', 'O']} {...P('bloodType')} />
            <Field label={t('น้ำหนัก (กก.)', 'Weight (kg)')} type="number" {...P('weight')} />
            <Field label={t('ส่วนสูง (ซม.)', 'Height (cm)')} type="number" {...P('height')} />
          </Grid></Section>
          <Section title={t('1.2 ที่อยู่ปัจจุบันติดต่อได้', '1.2 Current address & contact')}><Grid>
            {([['addrNo', 'เลขที่', 'House no.'], ['moo', 'หมู่ที่', 'Moo'], ['village', 'หมู่บ้าน/หอพัก', 'Village / dorm'], ['soi', 'ซอย', 'Soi'], ['road', 'ถนน', 'Road'], ['subdistrict', 'แขวง/ตำบล', 'Subdistrict'], ['district', 'เขต/อำเภอ', 'District'], ['province', 'จังหวัด', 'Province'], ['postcode', 'รหัสไปรษณีย์', 'Postcode']] as const)
              .map(([k, th, en]) => <Field key={k} label={t(th, en)} {...P(k)} />)}
            <Field label={t('โทรศัพท์มือถือ', 'Mobile')} type="tel" required {...P('mobile')} />
            <Field label={t('โทรศัพท์บ้าน', 'Home phone')} type="tel" {...P('homePhone')} />
            <Field label="E-mail" type="email" {...P('email')} />
            <Field label="Facebook" {...P('facebook')} />
            <Field label="LINE ID" {...P('lineId')} />
          </Grid></Section>
          <Section title={t('1.3 บุคคลติดต่อกรณีฉุกเฉิน (ไม่ใช่บิดา มารดา สามี ภรรยา บุตร)', '1.3 Emergency contacts (not parents, spouse or children)')}>
            {f.emergency.map((e, i) => <div key={i} className="mb-3"><Grid>{([['name', t('ชื่อ', 'Name')], ['occupation', t('อาชีพ', 'Occupation')], ['relation', t('ความสัมพันธ์', 'Relationship')], ['phone', t('โทรศัพท์', 'Phone')]] as const)
              .map(([k, l]) => <Field key={k} label={`${i + 1}. ${l}`} value={e[k]} onChange={v => patch({ emergency: f.emergency.map((x, j) => j === i ? { ...x, [k]: v } : x) })} />)}</Grid></div>)}
            <label className="flex gap-2 text-sm text-brand"><input type="checkbox" checked={f.personal.emergencyConsent === 'y'} onChange={e => P('emergencyConsent').onChange(e.target.checked ? 'y' : '')} />ข้าพเจ้าได้แจ้งและได้รับความยินยอมจากเจ้าของข้อมูลส่วนบุคคลที่อ้างอิงแล้ว</label>
          </Section>
          <Section title={t('1.4 สถานภาพทางทหาร', '1.4 Military status')}><Grid>
            <Field label={t('สถานภาพ', 'Status')} options={[['passed', t('ผ่านการเกณฑ์', 'Completed')], ['notyet', t('ยังไม่ได้เกณฑ์ทหาร', 'Not yet drafted')], ['exempt', t('ได้รับการยกเว้น', 'Exempted')]]} {...P('military')} />
            <Field label={t('เหตุผล', 'Reason')} {...P('militaryReason')} />
          </Grid></Section>
        </>}
        {step === 1 && <>
          <Section title={t('2. ประวัติการศึกษา (กรอกเฉพาะระดับที่เรียน)', '2. Education (fill the levels you attended)')}>
            {f.education.map((e, i) => <details key={i} open={i >= 2 && i <= 4} className="mb-2 rounded-xl bg-soft p-3"><summary className="cursor-pointer font-medium">{EDU_LEVELS[i]}</summary>
              <Grid>{([['institution', t('สถาบันการศึกษา / จังหวัด', 'Institution / province')], ['degree', t('วุฒิการศึกษา', 'Degree')], ['major', t('วิชาเอก / สาขา', 'Major')], ['year', t('ปีที่จบ (พ.ศ.)', 'Year (B.E.)')], ['gpa', t('คะแนนเฉลี่ย', 'GPA')]] as const)
                .map(([k, l]) => <Field key={k} label={l} value={e[k]} onChange={v => patch({ education: f.education.map((x, j) => j === i ? { ...x, [k]: v } : x) })} />)}</Grid></details>)}
          </Section>
          <Section title={t('3. ประวัติการฝึกอบรม / ฝึกงาน', '3. Training / internship')}>
            {rows(f.training, l => patch({ training: l }), [['course', t('ชื่อหลักสูตร', 'Course')], ['institution', t('สถาบัน', 'Institution')], ['certificate', t('วุฒิที่ได้รับ', 'Certificate')], ['duration', t('ระยะเวลา', 'Duration')], ['year', t('ปี', 'Year')]], t('การอบรม', 'Training'))}
          </Section>
        </>}
        {step === 2 && <Section title={t('4. ประวัติการทำงาน (เรียงจากปัจจุบันไปหาอดีต)', '4. Work experience (most recent first)')}>
          {rows(f.work, l => patch({ work: l }), [['start', t('เริ่ม (เดือน/ปี)', 'From'), 'month'], ['end', t('ถึง (เดือน/ปี) เว้นว่างถ้ายังทำอยู่', 'To (blank if current)'), 'month'], ['company', t('ชื่อบริษัท', 'Company')], ['business', t('ประกอบธุรกิจ', 'Business type')], ['phone', t('โทรศัพท์', 'Phone')], ['location', t('อำเภอ/จังหวัด', 'District / province')], ['position', t('ตำแหน่ง', 'Position')], ['duties', t('ความรับผิดชอบ', 'Responsibilities'), 'textarea'], ['salary', t('ค่าจ้างต่อเดือน', 'Monthly pay')], ['reason', t('สาเหตุที่ลาออก', 'Reason for leaving')], ['benefits', t('สวัสดิการที่ชอบ', 'Benefits you liked')]], t('งาน', 'Job'))}
        </Section>}
        {step === 3 && <>
          <Section title={t('5. ความสามารถพิเศษ', '5. Skills')}>
            <Grid>
              {([['en', t('อังกฤษ', 'English')], ['other', t('ภาษาอื่น', 'Other language')]] as const).flatMap(([g, name]) =>
                ([['Speak', t('พูด', 'speaking')], ['Read', t('อ่าน', 'reading')], ['Write', t('เขียน', 'writing')]] as const).map(([k, l]) => <Field key={g + k} label={`${name} - ${l}`} options={level} {...sk('language', g + k)} />))}
              <Field label={t('ชื่อภาษาอื่น', 'Other language name')} {...sk('language', 'otherName')} />
            </Grid>
            <div className="mt-4 space-y-2">{([['word', 'Word', t('ลักษณะงานที่ทำ', 'Type of work')], ['excel', 'Excel', t('ลักษณะงานที่ทำและสูตรที่ใช้', 'Work and formulas used')], ['ppt', 'PowerPoint', t('ลักษณะการนำเสนอผลงาน', 'Presentations made')], ['other', t('โปรแกรมอื่นหรือ Application', 'Other software'), t('ระบุ', 'Specify')]] as const).map(([k, n, hint]) =>
              <div key={k} className="grid gap-2 sm:grid-cols-[12rem_1fr] sm:items-end">
                <label className="flex gap-2 py-2 font-medium"><input type="checkbox" checked={f.skills.computer[k] === 'y'} onChange={e => sk('computer', k).onChange(e.target.checked ? 'y' : '')} />{n}</label>
                <Field label={hint} {...sk('computer', k + 'Use')} /></div>)}</div>
            <div className="mt-3"><Field label={t('กิจกรรมที่ร่วมกับสถาบัน / บริษัท', 'Activities')} type="textarea" value={f.skills.activities} onChange={v => patch({ skills: { ...f.skills, activities: v } })} /></div>
            <div className="mt-3"><Grid>
              {([['car', 'ขับรถยนต์', 'Can drive a car', yesNo], ['ownCar', 'รถยนต์ส่วนตัว', 'Own a car', has], ['carLic', 'ใบขับขี่รถยนต์', 'Car licence', has], ['moto', 'ขับรถจักรยานยนต์', 'Can ride a motorcycle', yesNo], ['ownMoto', 'รถจักรยานยนต์', 'Own a motorcycle', has], ['motoLic', 'ใบขับขี่จักรยานยนต์', 'Motorcycle licence', has], ['truck', 'ขับรถบรรทุก 6 ล้อ', '6-wheel truck', yesNo], ['trailer', 'ขับรถเทลเลอร์', 'Trailer', yesNo], ['truckLic', 'ใบขับขี่รถบรรทุก', 'Truck licence', has]] as const)
                .map(([k, th, en, o]) => <Field key={k} label={t(th, en)} options={o} {...sk('driving', k)} />)}
            </Grid></div>
          </Section>
          <Section title={t('6. รายละเอียดครอบครัว', '6. Family')}>
            <div className="flex flex-wrap gap-3">{([['single', 'โสด', 'Single'], ['married', 'สมรส', 'Married'], ['registered', 'จดทะเบียน', 'Registered'], ['unregistered', 'ไม่ได้จดทะเบียน', 'Not registered'], ['cohabit', 'อยู่ด้วยกัน', 'Living together'], ['other', 'อื่นๆ', 'Other']] as const).map(([v, th, en]) => {
              const cur = f.family.status.split(',').filter(Boolean);
              return <label key={v} className="flex gap-1"><input type="checkbox" checked={cur.includes(v)} onChange={e => famVal('status').onChange((e.target.checked ? [...cur, v] : cur.filter(x => x !== v)).join(','))} />{t(th, en)}</label>; })}</div>
            <Grid><Field label={t('สถานภาพอื่นๆ', 'Other status')} {...famVal('otherStatus')} /><Field label={t('จำนวนพี่น้อง', 'Number of siblings')} type="number" {...famVal('siblingCount')} /><Field label={t('ท่านเป็นคนที่', 'Your birth order')} type="number" {...famVal('birthOrder')} /><Field label={t('จำนวนบุตร', 'Number of children')} type="number" {...famVal('childCount')} /></Grid>
            {([['father', 'บิดา', 'Father'], ['mother', 'มารดา', 'Mother'], ['spouse', 'คู่สมรส', 'Spouse']] as const).map(([k, th, en]) => <div key={k} className="mt-3 rounded-xl bg-soft p-3"><b>{t(th, en)}</b><Grid>{personCols.map(([c, l]) => <Field key={c} label={l} {...fam(k, c)} />)}</Grid></div>)}
            <div className="mt-3 space-y-3">
              {rows(f.family.siblings, l => patch({ family: { ...f.family, siblings: l } }), personCols, t('พี่น้อง', 'Sibling'))}
              {rows(f.family.children, l => patch({ family: { ...f.family, children: l } }), personCols, t('บุตร', 'Child'))}
            </div>
          </Section>
          <Section title={t('7. ข้อมูลสุขภาพ (ข้อมูลอ่อนไหว)', '7. Health (sensitive data)')}><Grid>
            {f.personal.prefix !== 'นาย' && <><Field label={t('อยู่ระหว่างตั้งครรภ์หรือไม่', 'Pregnant?')} options={[['y', t('ตั้งครรภ์', 'Yes')], ['n', t('ไม่ได้ตั้งครรภ์', 'No')]]} {...H('pregnant')} /><Field label={t('ตั้งครรภ์ (เดือน)', 'Months')} type="number" {...H('pregnantMonths')} /></>}
            <Field label={t('เคยได้รับสารเสพติดหรือไม่', 'Ever used addictive substances?')} options={ever} {...H('drug')} /><Field label={t('ระบุวิธีรักษา', 'Treatment')} {...H('drugDetail')} />
            <Field label={t('ป่วย/อุบัติเหตุ/โรคติดต่อร้ายแรงใน 5 ปี', 'Serious illness/accident in 5 years')} options={has} {...H('illness')} /><Field label={t('ระบุ', 'Details')} {...H('illnessDetail')} />
            <Field label={t('พ.ศ.', 'Year (B.E.)')} {...H('illnessYear')} /><Field label={t('สถานพยาบาล', 'Hospital')} {...H('hospital')} />
            {DISEASES.map(([k, th, en]) => <Field key={k} label={t(th, en)} options={[['y', t('เป็น', 'Yes')], ['n', t('ไม่เป็น', 'No')]]} {...H(k)} />)}
            <Field label={t('โรคอื่นๆ (ระบุ)', 'Other conditions')} {...H('otherDisease')} />
            <Field label={t('โรคประจำตัว', 'Chronic condition')} options={[['y', t('มีโรคประจำตัว', 'Yes')], ['n', t('ไม่มีโรคประจำตัว', 'No')]]} {...H('chronic')} /><Field label={t('หากมี ระบุวิธีรักษาพยาบาล', 'Treatment, if any')} {...H('chronicTreatment')} />
          </Grid></Section>
          <Section title={t('8. ข้อมูลทั่วไป', '8. Other information')}><Grid>
            {([['upcountry', 'ปฏิบัติงานต่างจังหวัดได้', 'Can work upcountry', yesNo], ['nightShift', 'ทำงานเข้ากะกลางคืนได้', 'Can work night shifts', yesNo], ['overtime', 'ทำงานล่วงเวลาตามคำสั่งได้', 'Can work overtime', yesNo], ['criminal', 'เคยถูกจำคุกหรือต้องโทษทางอาญา', 'Ever imprisoned or criminally convicted', ever], ['dismissed', 'เคยถูกให้ออกจากงานหรือเลิกจ้าง', 'Ever dismissed from a job', ever]] as const)
              .flatMap(([k, th, en, o]) => [<Field key={k} label={t(th, en)} options={o} {...X(k)} />, <Field key={k + 'r'} label={t('เหตุผล', 'Reason')} {...X(k + 'Reason')} />])}
            <Field label={t('มีเพื่อน/ญาติทำงานที่บริษัทนี้', 'Friends/relatives working here')} options={has} {...X('hasRelative')} />
            <Field label={t('ชื่อ-นามสกุล', 'Their name')} {...X('relativeName')} /><Field label={t('อยู่แผนก', 'Department')} {...X('relativeDept')} /><Field label={t('เกี่ยวข้องเป็น', 'Relationship')} {...X('relativeRelation')} />
            <Field label={t('ทราบข่าวการสมัครงานจาก', 'How did you hear about us?')} required options={['Jobthai', 'Facebook', 'จัดหางาน', 'วิทยาลัย/บูธกิจกรรม', 'เพื่อนแนะนำ']} {...X('source')} />
            <Field label={t('ผู้แนะนำ (ชื่อ-นามสกุล)', 'Referrer name')} {...X('referrerName')} /><Field label={t('ตำแหน่ง/แผนกผู้แนะนำ', 'Referrer position')} {...X('referrerDept')} /><Field label={t('เกี่ยวข้องเป็น', 'Relationship')} {...X('referrerRelation')} />
          </Grid></Section>
        </>}
        {step === 4 && <>
          <Section title={t('ตรวจสอบข้อมูล', 'Review')}><Review f={f} jobName={job?.nameTH || ''} />
            <div className="mt-3 flex flex-wrap gap-2">{steps.slice(0, 4).map((s, i) => <button key={s} type="button" className="btn-o" onClick={() => move(i)}>{t('แก้ไข', 'Edit')}: {s}</button>)}</div></Section>
          <Section title={t('เอกสารแนบ', 'Attachments')}>
            <label className="label block">Resume (PDF/JPG/PNG ≤ 5 MB)<input data-testid="resume" type="file" accept=".pdf,.jpg,.jpeg,.png" className="mt-1 block w-full text-sm" onChange={e => upload(e.target.files?.[0], 5, setResume)} /></label>{resume && <p className="text-sm text-green-700">{resume.name}</p>}
            <label className="label mt-3 block">{t('เอกสารประกอบ สูงสุด 3 ไฟล์ ไฟล์ละ ≤ 3 MB', 'Up to 3 other documents, 3 MB each')}<input type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={docs.length >= 3} className="mt-1 block w-full text-sm" onChange={e => { upload(e.target.files?.[0], 3, x => setDocs(d => [...d, x])); e.target.value = ''; }} /></label>
            {docs.map((d, i) => <p key={i} className="flex items-center gap-2 text-sm">{d.name}<button type="button" aria-label="remove" onClick={() => setDocs(docs.filter((_, j) => j !== i))}><Trash2 size={14} /></button></p>)}
          </Section>
          <Section title={t('ประกาศความเป็นส่วนตัวและความยินยอม', 'Privacy notice & consent')}>
            <div className="max-h-56 space-y-2 overflow-auto rounded-xl bg-soft p-4 text-sm">
              <p><b>{COMPANY.name}</b> {t('เก็บรวบรวม ใช้ และเปิดเผยข้อมูลในใบสมัครเพื่อพิจารณาคัดเลือก ติดต่อ สัมภาษณ์ และจัดทำสัญญาจ้าง ตาม พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562', 'collects, uses and discloses the data in this application to assess, contact, interview and hire applicants under the PDPA B.E. 2562.')}</p>
              <p>{t('ข้อมูลอ่อนไหว (เชื้อชาติ ศาสนา กรุ๊ปเลือด สุขภาพ ประวัติอาชญากรรม) จำกัดการเข้าถึงเฉพาะเจ้าหน้าที่ที่ได้รับอนุญาต', 'Sensitive data (race, religion, blood group, health, criminal history) is restricted to authorised staff.')}</p>
              <p>{t('ระยะเวลาเก็บรักษา: ', 'Retention: ')}{COMPANY.retention || t('ตามนโยบายของบริษัท', 'per company policy')}</p>
              <p>{t('ท่านมีสิทธิขอเข้าถึง แก้ไข ลบ หรือถอนความยินยอม โดยติดต่อฝ่ายบุคคล', 'You may request access, correction, deletion or withdraw consent by contacting HR.')} {COMPANY.email}</p>
            </div>
            <p className="mt-2 text-sm"><a href={BASE + '/privacy'} target="_blank" rel="noreferrer" className="font-medium text-brand underline" data-testid="privacy-link">{t('อ่านประกาศความเป็นส่วนตัวฉบับเต็ม', 'Read the full Privacy Notice')}</a></p>
            <label className="mt-3 flex gap-2 rounded-xl border p-3 text-sm"><input data-testid="privacyAck" type="checkbox" checked={consent.privacyAck} onChange={e => setConsent({ ...consent, privacyAck: e.target.checked })} />{t('ข้าพเจ้าได้รับทราบประกาศความเป็นส่วนตัวสำหรับผู้สมัครงานของบริษัท Allied-Tek (Thailand) Co., Ltd. แล้ว', 'I have read and acknowledge the Privacy Notice for job applicants of Allied-Tek (Thailand) Co., Ltd.')}</label>
            <div className="mt-3 space-y-2 text-sm">{([['application', 'ยินยอมให้บริษัทเก็บรวบรวมและใช้ข้อมูลเพื่อการสมัครงาน', 'I consent to the use of my data for this application'], ['sensitive', 'ยินยอมโดยชัดแจ้งให้เก็บและใช้ข้อมูลอ่อนไหว', 'I explicitly consent to processing of my sensitive data'], ['thirdParty', 'ข้าพเจ้าได้รับความยินยอมจากบุคคลอื่นที่อ้างถึงในใบสมัครแล้ว', 'I have the consent of other people named in this application']] as const)
              .map(([k, th, en]) => <label key={k} className="flex gap-2"><input data-testid={k} type="checkbox" checked={consent[k]} onChange={e => setConsent({ ...consent, [k]: e.target.checked })} />{t(th, en)}</label>)}
              <label className="flex gap-2 rounded-xl border p-3"><input data-testid="declaration" type="checkbox" checked={consent.declaration} onChange={e => setConsent({ ...consent, declaration: e.target.checked })} />
                <span>ข้าพเจ้าขอรับรองว่าเอกสารหลักฐานต่างๆที่ได้มอบให้กับบริษัท และการกรอกข้อมูลในใบสมัครงาน ถูกต้องครบถ้วนตามความเป็นจริงทุกประการ และยินยอมให้บริษัท เก็บรวบรวม ใช้ หรือเปิดเผยตามพรบ.คุ้มครองข้อมูลส่วนบุคคล พ.ศ.2562 หากภายหลังเข้าทำงานแล้วปรากฏว่า มีการปกปิดความจริง หรือข้อความตอนหนึ่งตอนใดเป็นเท็จ บริษัทจะถือว่าการ กระทำเช่นนั้นเป็นการกระทำความผิดอันเป็นกรณีร้ายแรง และเลิกจ้างได้ทันทีโดยมิต้องบอกกล่าวล่วงหน้า และ/หรือจ่ายเงินใดๆทั้งสิ้น</span></label></div>
            <label className="mt-3 flex gap-2 rounded-xl border border-dashed p-3 text-sm"><input data-testid="futureConsent" type="checkbox" checked={future} onChange={e => setFuture(e.target.checked)} /><span>{t('(ไม่บังคับ) ข้าพเจ้ายินยอมให้บริษัทจัดเก็บข้อมูลการสมัครงานเพิ่มเติม เพื่อใช้พิจารณาตำแหน่งงานอื่นที่เหมาะสมในอนาคต', '(Optional) I consent to the company retaining my application data to consider me for other suitable positions in the future.')} <i className="block text-xs text-gray-500">{t('การเลือกหรือไม่เลือกข้อนี้ไม่กระทบการสมัครตำแหน่งปัจจุบัน และท่านถอนความยินยอมได้ภายหลัง', 'Choosing or not choosing this does not affect your current application, and you may withdraw at any time.')}</i></span></label>
            <p className="label mb-1 mt-4">{t('ลงลายมือชื่อผู้สมัคร', 'Applicant signature')} <b className="text-brand">*</b></p>
            <Signature value={signature} onChange={setSignature} />
          </Section>
        </>}
      </form>
      <div className="mt-4 space-y-3">
        <ErrorBox msg={error} />
        {busy && <p role="status" className="animate-pulse text-center">{busy}</p>}
        <div className="flex justify-between gap-3">
          <button type="button" className="btn-o" disabled={!step || !!busy} onClick={() => move(step - 1)}>{t('ย้อนกลับ', 'Back')}</button>
          {step < 4 ? <button type="button" className="btn" onClick={() => check() && move(step + 1)}>{t('ถัดไป', 'Next')} →</button>
            : <button type="button" className="btn" disabled={!!busy || !job} onClick={submit}>{t('ยืนยันการสมัคร', 'Submit application')}</button>}
        </div>
      </div>
    </div>
  );
}

/** แสดงทุกค่าที่กรอกก่อนส่ง */
function Review({ f, jobName }: { f: Form; jobName: string }) {
  const t = useT();
  const labels: Record<string, string> = { personal: 'ประวัติส่วนตัว', emergency: 'ผู้ติดต่อฉุกเฉิน', education: 'การศึกษา', training: 'การฝึกอบรม', work: 'การทำงาน', skills: 'ความสามารถ', family: 'ครอบครัว', health: 'สุขภาพ', extra: 'ข้อมูลทั่วไป' };
  return <div className="space-y-2 text-sm">
    <p><b>{t('ตำแหน่ง', 'Position')}:</b> {jobName} · <b>{t('เงินเดือน', 'Salary')}:</b> {f.expectedSalary} · <b>{t('เริ่มงาน', 'Start')}:</b> {f.availableDate}</p>
    {Object.entries(labels).map(([k, l]) => { const lines = flatten((f as any)[k]); return !!lines.length &&
      <details key={k} open={k === 'personal'} className="rounded-lg bg-soft p-3"><summary className="cursor-pointer font-medium">{l} ({lines.length})</summary>
        <dl className="mt-2 grid gap-x-4 sm:grid-cols-2">{lines.map(([key, v]) => <div key={key} className="flex gap-2 break-all"><dt className="text-gray-500">{key}:</dt><dd>{v}</dd></div>)}</dl></details>; })}
  </div>;
}
export const FIELD_TH: Record<string, string> = Object.fromEntries('prefix:คำนำหน้า,firstName:ชื่อ,lastName:นามสกุล,prefixEN:Title,firstNameEN:Name,lastNameEN:Surname,nickname:ชื่อเล่น,birthDate:วันเกิด,age:อายุ,idCard:เลขบัตรประชาชน,idIssue:วันออกบัตร,idExpiry:วันหมดอายุ,birthProvince:จังหวัดที่เกิด,race:เชื้อชาติ,nationality:สัญชาติ,religion:ศาสนา,bloodType:กรุ๊ปเลือด,weight:น้ำหนัก,height:ส่วนสูง,addrNo:เลขที่,moo:หมู่,village:หมู่บ้าน,soi:ซอย,road:ถนน,subdistrict:ตำบล,district:อำเภอ,province:จังหวัด,postcode:รหัสไปรษณีย์,mobile:มือถือ,homePhone:โทรศัพท์บ้าน,email:อีเมล,facebook:Facebook,lineId:LINE,military:สถานภาพทหาร,militaryReason:เหตุผล,emergencyConsent:ยืนยันความยินยอม,name:ชื่อ,occupation:อาชีพ,relation:ความสัมพันธ์,phone:โทรศัพท์,level:ระดับ,institution:สถาบัน,degree:วุฒิ,major:สาขา,year:ปี,gpa:เกรดเฉลี่ย,course:หลักสูตร,certificate:วุฒิที่ได้รับ,duration:ระยะเวลา,company:บริษัท,business:ธุรกิจ,location:ที่ตั้ง,position:ตำแหน่ง,duties:ความรับผิดชอบ,salary:ค่าจ้าง,start:เริ่ม,end:สิ้นสุด,reason:สาเหตุที่ลาออก,benefits:สวัสดิการ,language:ภาษา,computer:คอมพิวเตอร์,driving:การขับขี่,activities:กิจกรรม,status:สถานภาพ,father:บิดา,mother:มารดา,spouse:คู่สมรส,siblings:พี่น้อง,children:บุตร,job:อาชีพ,work:ที่ทำงาน'.split(',').map(x => x.split(':')));
const VALUE_TH: Dict = { y: 'ใช่/มี/ได้', n: 'ไม่', good: 'ดี', fair: 'พอใช้', no: 'ไม่ได้', passed: 'ผ่านการเกณฑ์', notyet: 'ยังไม่เกณฑ์', exempt: 'ยกเว้น' };
export function flatten(v: any, path: string[] = []): [string, string][] {
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => flatten(x, [...path, /^\d+$/.test(k) ? `#${+k + 1}` : FIELD_TH[k] || k]));
  // ระดับการศึกษาที่ไม่ได้กรอกไม่ต้องแสดง
  if (!v || EDU_LEVELS.includes(v)) return [];
  return [[path.join(' · '), VALUE_TH[v] || String(v)]];
}
