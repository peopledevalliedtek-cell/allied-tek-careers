/** สร้าง PDF F-PM-01 Rev.03: ใช้หน้าต้นฉบับเป็นพื้นหลัง แล้ววางข้อมูลตามพิกัด (หน่วย point, จุดเริ่มมุมซ้ายบน) */
import { PDFDocument } from 'pdf-lib';
import { DISEASES, type Form, type Dict } from './types';

const S = 2.5; // 180 dpi
const FONT = 'Sarabun, sans-serif';
const INK = '#0b2a6f';
const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('โหลดรูปไม่สำเร็จ')); i.src = src; });
export const thDate = (iso?: string) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${+m[1] + 543}` : iso || ''; };
const monthYear = (v?: string) => { const m = /^(\d{4})-(\d\d)/.exec(v || ''); return m ? [m[2], String(+m[1] + 543)] : [v || '', '']; };

type Overflow = { label: string; value: string }[];

function wrap(c: CanvasRenderingContext2D, text: string, w: number) {
  const seg = new Intl.Segmenter('th', { granularity: 'word' });
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const { segment } of seg.segment(para)) {
      if (c.measureText(line + segment).width <= w) { line += segment; continue; }
      if (line) { out.push(line); line = ''; }
      for (const ch of Array.from(segment)) {
        if (c.measureText(line + ch).width > w && line) { out.push(line); line = ''; }
        line += ch;
      }
    }
    out.push(line);
  }
  return out;
}

class Page {
  canvas = document.createElement('canvas');
  c: CanvasRenderingContext2D;
  constructor(bg: HTMLImageElement | null, public over: Overflow) {
    this.canvas.width = bg?.width || 1488; this.canvas.height = bg?.height || 2105;
    this.c = this.canvas.getContext('2d')!;
    this.c.fillStyle = '#fff'; this.c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (bg) this.c.drawImage(bg, 0, 0);
  }
  font(size: number, bold = false) { this.c.font = `${bold ? 700 : 400} ${size * S}px ${FONT}`; this.c.fillStyle = INK; }
  /** ข้อความบรรทัดเดียว ย่อขนาดให้พอดีช่อง ถ้ายังไม่พอจะย้ายข้อความเต็มไปใบแนบ */
  t(v: string | undefined, x: number, y: number, w: number, label = '', size = 10.5) {
    if (!v) return;
    let s = size; this.font(s);
    while (s > 6.5 && this.c.measureText(v).width > w * S) this.font(s -= 0.5);
    let out = v;
    if (this.c.measureText(out).width > w * S) {
      while (out && this.c.measureText(out + '…*').width > w * S) out = out.slice(0, -1);
      out += '…*'; this.over.push({ label: label || 'ข้อมูล', value: v });
    }
    this.c.fillText(out, x * S, y * S);
  }
  /** หลายบรรทัดตามตำแหน่งเส้นบรรทัด [x, baseline, width] */
  lines(v: string | undefined, rows: [number, number, number][], label: string) {
    if (!v) return;
    this.font(10);
    let rest = v;
    for (let i = 0; i < rows.length && rest; i++) {
      const [x, y, w] = rows[i];
      const first = wrap(this.c, rest, w * S)[0];
      rest = rest.slice(first.length).replace(/^\n/, '');
      this.c.fillText(first, x * S, y * S);
    }
    if (rest) this.over.push({ label, value: v });
  }
  /** ข้อความในช่องตาราง */
  cell(v: string | undefined, x: number, top: number, w: number, h: number, label: string) {
    if (!v) return;
    for (let s = 10; s >= 6.5; s -= 0.5) {
      this.font(s);
      const ls = wrap(this.c, v, (w - 5) * S);
      if (ls.length * s * 1.1 <= h - 1) {
        const start = top + (h - ls.length * s * 1.1) / 2 + s * 0.85;
        ls.forEach((l, i) => this.c.fillText(l, (x + 3) * S, (start + i * s * 1.1) * S));
        return;
      }
    }
    this.t(v, x + 3, top + h * 0.65, w - 5, label, 7);
  }
  tick(on: boolean, x: number, bottom: number) {
    if (!on) return;
    const c = this.c; c.strokeStyle = INK; c.lineWidth = 1.5 * S; c.beginPath();
    c.moveTo((x + 1) * S, (bottom - 6) * S); c.lineTo((x + 4) * S, (bottom - 2.5) * S); c.lineTo((x + 10) * S, (bottom - 11) * S); c.stroke();
  }
  async image(src: string | undefined, x: number, y: number, w: number, h: number, cover = false) {
    if (!src) return;
    const i = await loadImg(src);
    const k = (cover ? Math.max : Math.min)(w / i.width, h / i.height);
    const dw = i.width * k, dh = i.height * k;
    this.c.save(); this.c.beginPath(); this.c.rect(x * S, y * S, w * S, h * S); this.c.clip();
    this.c.drawImage(i, (x + (w - dw) / 2) * S, (y + (h - dh) / 2) * S, dw * S, dh * S); this.c.restore();
  }
  jpeg(): Promise<ArrayBuffer> { return new Promise(ok => this.canvas.toBlob(b => ok(b!.arrayBuffer()), 'image/jpeg', 0.82)); }
}

export type CompanyPart = { hr?: Dict; dept?: Dict; probation?: Dict };
export type PdfImages = { photo?: string; signature?: string };

async function toPdf(pages: Page[]) {
  const doc = await PDFDocument.create();
  for (const p of pages) {
    const img = await doc.embedJpg(await p.jpeg());
    doc.addPage([595.32, 842.04]).drawImage(img, { x: 0, y: 0, width: 595.32, height: 842.04 });
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' });
}

export async function buildPdf(f: Form, positionName: string, images: PdfImages, company: CompanyPart = {}) {
  await Promise.all([400, 700].map(w => document.fonts.load(`${w} 20px Sarabun`, 'กขabc123')));
  const bgs = await Promise.all([1, 2, 3, 4, 5, 6].map(n => loadImg(`${import.meta.env.BASE_URL}form/p-${n}.jpg`)));
  const over: Overflow = [];
  const pages = bgs.map(b => new Page(b, over));
  const [p1, p2, p3, p4, p5, p6] = pages;
  const p = f.personal, name = `${p.firstName || ''} ${p.lastName || ''}`.trim();

  // หน้า 1
  await p1.image(images.photo, 489, 102, 76, 97, true);
  p1.t(thDate(f.applicationDate), 76, 152, 100);
  p1.t(positionName, 278, 152, 185, 'ตำแหน่งที่ต้องการสมัคร');
  p1.t(f.expectedSalary, 104, 178, 75, 'เงินเดือนที่ต้องการ');
  p1.t(thDate(f.availableDate), 254, 178, 210);
  p1.t(`${p.prefix || ''} ${p.firstName || ''}`.trim(), 118, 225, 112, 'ชื่อ');
  p1.t(p.lastName, 278, 225, 115, 'นามสกุล');
  p1.t(p.nickname, 427, 225, 54, 'ชื่อเล่น');
  p1.t(p.age, 510, 225, 45);
  p1.t(`${p.prefixEN || ''} ${p.firstNameEN || ''}`.trim(), 118, 245, 112, 'Name');
  p1.t(p.lastNameEN, 278, 245, 115, 'Surname');
  p1.t(thDate(p.birthDate), 467, 245, 92);
  const digits = (p.idCard || '').replace(/\D/g, '');
  [167, 186, 198, 210, 222, 241, 254, 266, 279, 292, 310, 323, 342].forEach((x, i) => p1.t(digits[i], x - 2.8, 263, 9));
  p1.t(thDate(p.idIssue), 397, 266, 48);
  p1.t(thDate(p.idExpiry), 516, 266, 50);
  p1.t(p.birthProvince, 92, 287, 102); p1.t(p.race, 232, 287, 46); p1.t(p.nationality, 312, 287, 50);
  p1.t(p.religion, 392, 287, 72); p1.t(p.bloodType, 502, 287, 50);
  p1.t(p.weight, 72, 307, 48); p1.t(p.height, 186, 307, 48);
  p1.t(p.addrNo, 151, 335, 55); p1.t(p.moo, 229, 335, 40); p1.t(p.village, 332, 335, 110, 'หมู่บ้าน/หอพัก'); p1.t(p.soi, 464, 335, 94, 'ซอย');
  p1.t(p.road, 62, 355, 96, 'ถนน'); p1.t(p.subdistrict, 215, 355, 138, 'แขวง/ตำบล'); p1.t(p.district, 410, 355, 148, 'เขต/อำเภอ');
  p1.t(p.province, 70, 375, 92); p1.t(p.postcode, 216, 375, 80); p1.t(p.mobile, 358, 375, 84); p1.t(p.homePhone, 498, 375, 60);
  p1.t(p.email, 71, 395, 158, 'E-mail'); p1.t(p.facebook, 277, 395, 148, 'Facebook'); p1.t(p.lineId, 459, 395, 100, 'ID Line');
  f.emergency.slice(0, 2).forEach((e, i) => {
    const y = i ? 466 : 443;
    p1.t(e.name, 77, y, 158, 'ชื่อผู้ติดต่อฉุกเฉิน'); p1.t(e.occupation, 263, y, 64, 'อาชีพผู้ติดต่อ');
    p1.t(e.relation, 383, y, 60, 'ความสัมพันธ์'); p1.t(e.phone, 479, y, 80);
  });
  if (p.emergencyConsent === 'y') p1.tick(true, 52, 493);
  p1.tick(p.military === 'passed', 136, 517); p1.tick(p.military === 'notyet', 222, 517); p1.tick(p.military === 'exempt', 221, 537);
  if (p.military) p1.t(p.militaryReason, 381, p.military === 'exempt' ? 534 : 514, 177, 'เหตุผลทางทหาร');
  const eduY = [610, 636, 661, 687, 712, 738, 762];
  f.education.slice(0, 6).forEach((e, i) => {
    const top = eduY[i], h = eduY[i + 1] - top, l = `การศึกษา ${e.level}`;
    p1.cell(e.institution, 146, top, 154, h, l); p1.cell(e.degree, 300, top, 46, h, l); p1.cell(e.major, 346, top, 107, h, l);
    p1.cell(e.year, 453, top, 49, h, l); p1.cell(e.gpa, 502, top, 65, h, l);
  });

  // หน้า 2
  f.training.slice(0, 3).forEach((e, i) => {
    const top = [164, 186, 209][i];
    ([['course', 29, 117], ['institution', 146, 132], ['certificate', 278, 135], ['duration', 413, 89], ['year', 502, 65]] as const)
      .forEach(([k, x, w]) => p2.cell(e[k], x, top, w, 22, `ฝึกอบรม ${i + 1}`));
  });
  const workX = [104, 270, 434, 569];
  const period = [[[134, 18], [165, 17], [213, 18], [245, 17]], [[299, 18], [330, 17], [378, 18], [410, 17]], [[462, 19], [487, 19], [516, 15], [536, 21]]];
  const workY = [301, 321, 342, 362, 382, 403, 423, 443, 464, 484];
  const workKeys = ['company', 'business', 'phone', 'location', 'position', 'duties', 'salary', 'reason', 'benefits'];
  f.work.slice(0, 3).forEach((w, i) => {
    [...monthYear(w.start), ...monthYear(w.end)].forEach((v, j) => p2.t(v, period[i][j][0], 294, period[i][j][1], '', 9));
    workKeys.forEach((k, r) => p2.cell(w[k], workX[i], workY[r], workX[i + 1] - workX[i], workY[r + 1] - workY[r], `งานที่ ${i + 1}`));
  });
  const L = f.skills.language, lv = ['good', 'fair', 'no'];
  const langX: [string, number[]][] = [['Speak', [155, 194, 239]], ['Read', [312, 348, 393]], ['Write', [446, 483, 527]]];
  langX.forEach(([k, xs]) => lv.forEach((v, i) => { p2.tick(L['en' + k] === v, xs[i], 569); p2.tick(L['other' + k] === v, xs[i], 592); }));
  p2.t(L.otherName, 78, 588, 70, 'ภาษาอื่น');
  const C = f.skills.computer;
  ([['word', 631, 170], ['excel', 652, 216], ['ppt', 673, 233], ['other', 694, 183]] as const).forEach(([k, y, x]) => {
    p2.tick(C[k] === 'y', 42, y); p2.t(C[k + 'Use'], x, y - 2, 556 - x, `คอมพิวเตอร์ ${k}`);
  });
  p2.lines(f.skills.activities, [[182, 722, 380], [42, 736, 520]], 'กิจกรรมที่ร่วมกับสถาบัน / บริษัท');
  const D = f.skills.driving;
  const yn = (k: string, x1: number, x2: number, y: number) => { p2.tick(D[k] === 'y', x1, y); p2.tick(D[k] === 'n', x2, y); };
  yn('car', 114, 156, 749); yn('ownCar', 290, 332, 749); yn('carLic', 472, 513, 749);
  yn('moto', 114, 156, 772); yn('ownMoto', 292, 330, 772); yn('motoLic', 472, 513, 772);
  yn('truck', 113, 154, 794); yn('trailer', 291, 330, 794); yn('truckLic', 472, 513, 794);

  // หน้า 3
  const fam = f.family;
  ['single', 'married', 'registered', 'unregistered', 'cohabit', 'other'].forEach((v, i) =>
    p3.tick(fam.status.split(',').includes(v), [150, 188, 234, 298, 382, 438][i], 164));
  p3.t(fam.otherStatus, 478, 162, 80, 'สถานภาพอื่น');
  const famY = [200, 223, 246, 270, 296, 321, 346, 370, 395, 421, 446];
  const famRow = (d: Dict | undefined, r: number, numbered: boolean) => {
    if (!d) return;
    const top = famY[r], h = famY[r + 1] - top, x = numbered ? 133 : 120;
    p3.cell(d.name, x, top, 232 - x, h, 'ครอบครัว'); p3.cell(d.age, 232, top, 32, h, 'อายุ'); p3.cell(d.job, 264, top, 98, h, 'อาชีพครอบครัว');
    p3.cell(d.work, 362, top, 115, h, 'ที่ทำงานครอบครัว'); p3.cell(d.phone, 477, top, 90, h, 'โทรศัพท์ครอบครัว');
  };
  famRow(fam.father, 0, false); famRow(fam.mother, 1, false);
  fam.siblings.slice(0, 4).forEach((d, i) => famRow(d, 2 + i, true));
  famRow(fam.spouse, 6, false);
  fam.children.slice(0, 3).forEach((d, i) => famRow(d, 7 + i, true));
  p3.t(fam.siblingCount, 74, 261, 26); p3.t(fam.birthOrder, 90, 287, 20); p3.t(fam.childCount, 70, 386, 32);
  const H = f.health;
  p3.tick(H.pregnant === 'y', 181, 499); p3.tick(H.pregnant === 'n', 386, 499); p3.t(H.pregnantMonths, 313, 496, 28);
  p3.tick(H.drug === 'n', 156, 520); p3.tick(H.drug === 'y', 217, 520); p3.t(H.drugDetail, 328, 518, 230, 'การรักษาสารเสพติด');
  p3.tick(H.illness === 'n', 368, 541); p3.tick(H.illness === 'y', 419, 541); p3.t(H.illnessDetail, 480, 539, 79, 'การเจ็บป่วย');
  p3.t(H.illnessYear, 55, 560, 60); p3.t(H.hospital, 192, 560, 366, 'สถานพยาบาล');
  DISEASES.forEach(([k], i) => {
    const y = [588, 616, 644, 673, 701][Math.floor(i / 2)], [yes, no] = i % 2 ? [427, 497] : [193, 277];
    p3.tick(H[k] === 'y', yes, y); p3.tick(H[k] === 'n', no, y);
  });
  p3.t(H.otherDisease, 160, 733, 398, 'โรคอื่น ๆ');
  p3.tick(H.chronic === 'y', 98, 762); p3.tick(H.chronic === 'n', 199, 762);
  p3.t(H.chronicTreatment, 232, 782, 326, 'วิธีรักษาพยาบาล');

  // หน้า 4
  const X = f.extra;
  ([['upcountry', 170], ['nightShift', 190], ['overtime', 211]] as const).forEach(([k, y]) => {
    p4.tick(X[k] === 'y', 238, y); p4.tick(X[k] === 'n', 297, y); p4.t(X[k + 'Reason'], 372, y - 3, 185, k);
  });
  ([['criminal', 238], ['dismissed', 264]] as const).forEach(([k, y]) => {
    p4.tick(X[k] === 'n', 238, y); p4.tick(X[k] === 'y', 297, y); p4.t(X[k + 'Reason'], 372, y - 3, 185, k);
  });
  p4.tick(X.hasRelative === 'n', 238, 290); p4.tick(X.hasRelative === 'y', 297, 290);
  p4.t(X.relativeName, 400, 288, 160, 'ชื่อญาติ'); p4.t(X.relativeDept, 338, 309, 92, 'แผนกญาติ'); p4.t(X.relativeRelation, 490, 309, 72, 'ความเกี่ยวข้อง');
  ([['Jobthai', 182], ['Facebook', 247], ['จัดหางาน', 323], ['วิทยาลัย/บูธกิจกรรม', 386]] as const).forEach(([v, x]) => p4.tick(X.source === v, x, 335));
  p4.tick(X.source === 'เพื่อนแนะนำ', 63, 356);
  p4.t(X.referrerName, 360, 354, 200, 'ผู้แนะนำ'); p4.t(X.referrerDept, 168, 375, 128, 'แผนกผู้แนะนำ'); p4.t(X.referrerRelation, 358, 375, 202, 'ความเกี่ยวข้องผู้แนะนำ');
  await p4.image(images.signature, 320, 482, 125, 28);
  p4.t(`${p.prefix || ''} ${name}`.trim(), 310, 525, 145);
  p4.t(thDate(f.applicationDate), 340, 546, 110);

  // หน้า 5 และ 6 (เว้นว่างถ้ายังไม่มีข้อมูลจากบริษัท)
  const hr = company.hr || {}, dp = company.dept || {}, pr = company.probation || {};
  p5.lines(hr.comments, [[112, 236, 450], ...[260, 282, 304, 326, 348].map(y => [30, y, 532] as [number, number, number])], 'ความเห็นแผนกบุคคล');
  const sign = (d: Dict, y: number) => {
    p5.t(d.interviewer, 270, y, 124);
    const m = thDate(d.date).split('/'); if (m.length === 3) { p5.t(m[0], 468, y, 24); p5.t(m[1], 501, y, 24); p5.t(m[2], 532, y, 30); }
  };
  sign(hr, 371);
  const two = (v: string, x: number, y: number, y2: number, label: string) => p5.lines(v, [[x, y, 562 - x], [40, y2, 522]], label);
  two(dp.knowledge, 242, 436, 460, 'Knowledge'); two(dp.skills, 262, 481, 504, 'Skills'); two(dp.attitude, 330, 544, 568, 'Attitude');
  two(dp.proud, 160, 588, 612, 'ผลงานที่ภูมิใจ'); two(dp.training, 260, 632, 654, 'อบรมสัมมนา');
  p5.t(dp.clarity, 126, 700, 436, 'ความชัดเจน'); p5.t(dp.courage, 232, 722, 330, 'ความกล้าแสดงความคิดเห็น');
  two(dp.comments, 112, 744, 768, 'ความเห็นต้นสังกัด');
  sign(dp, 786);

  p6.t(pr.position, 82, 163, 146); p6.t(pr.department, 282, 163, 160); p6.t(pr.section, 466, 163, 92);
  p6.tick(pr.wageType === 'daily', 91, 190); p6.tick(pr.wageType === 'monthly', 271, 190); p6.tick(pr.wageType === 'other', 461, 190);
  p6.t(pr.dailyWage, 172, 189, 66); p6.t(pr.monthlyWage, 362, 189, 56); p6.t(pr.otherWage, 495, 189, 65);
  p6.t(thDate(pr.startDate), 102, 215, 120); p6.t(thDate(pr.noticeDate), 332, 215, 100); p6.t(thDate(pr.endDate), 150, 241, 116);
  p6.tick(pr.confirmType === 'monthly', 298, 265); p6.tick(pr.confirmType === 'daily', 364, 265); p6.tick(pr.confirmType === 'later', 420, 265);
  p6.lines(pr.jobDescription, [314, 336, 357, 379, 400, 427, 452, 478, 503, 529].map(y => [30, y, 532]), 'Job Description');

  const form = await toPdf(pages);
  const annex = await buildAnnex(f, name, over);
  return { form, annex, pages };
}

/** ใบแนบ: รายการที่เกินจำนวนช่อง และข้อความที่ยาวเกินช่อง */
async function buildAnnex(f: Form, name: string, over: Overflow) {
  const items: string[] = [];
  const add = (title: string, rows: Dict[], max: number, keys: [string, string][]) => rows.slice(max)
    .filter(r => Object.values(r).some(Boolean))
    .forEach((r, i) => items.push(`${title} รายการที่ ${max + i + 1}\n` + keys.map(([k, l]) => `${l}: ${r[k] || '-'}`).join('  |  ')));
  add('ประวัติการฝึกอบรม', f.training, 3, [['course', 'หลักสูตร'], ['institution', 'สถาบัน'], ['certificate', 'วุฒิ'], ['duration', 'ระยะเวลา'], ['year', 'ปี']]);
  add('ประวัติการทำงาน', f.work, 3, [['start', 'เริ่ม'], ['end', 'สิ้นสุด'], ['company', 'บริษัท'], ['business', 'ธุรกิจ'], ['phone', 'โทรศัพท์'], ['location', 'อำเภอ/จังหวัด'], ['position', 'ตำแหน่ง'], ['duties', 'ความรับผิดชอบ'], ['salary', 'ค่าจ้าง'], ['reason', 'สาเหตุที่ลาออก'], ['benefits', 'สวัสดิการ']]);
  const fam: [string, string][] = [['name', 'ชื่อ'], ['age', 'อายุ'], ['job', 'อาชีพ'], ['work', 'ที่ทำงาน'], ['phone', 'โทรศัพท์']];
  add('พี่น้อง', f.family.siblings, 4, fam); add('บุตร', f.family.children, 3, fam);
  over.forEach(o => items.push(`${o.label}\n${o.value}`));
  if (!items.length) return null;
  const pages: Page[] = [];
  let pg!: Page, y = 900;
  const next = () => {
    pg = new Page(null, []); pages.push(pg); pg.font(13, true);
    pg.c.fillText(`ใบแนบใบสมัครงาน F - PM - 01 (แก้ไขครั้งที่ 03) : ${name}`, 30 * S, 45 * S); y = 75;
  };
  next();
  for (const item of items) {
    pg.font(10.5);
    for (const line of [...wrap(pg.c, item, 535 * S), '']) {
      if (y > 810) next();
      pg.font(10.5); pg.c.fillText(line, 30 * S, y * S); y += 15;
    }
  }
  return toPdf(pages);
}
