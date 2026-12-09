export type Dict = Record<string, string>;
export type Family = { status: string; otherStatus: string; father: Dict; mother: Dict; spouse: Dict; siblings: Dict[]; children: Dict[]; siblingCount: string; birthOrder: string; childCount: string };
export type Form = {
  positionId: string; applicationDate: string; expectedSalary: string; availableDate: string;
  personal: Dict; emergency: Dict[]; education: Dict[]; training: Dict[]; work: Dict[];
  skills: { language: Dict; computer: Dict; driving: Dict; activities: string };
  family: Family; health: Dict; extra: Dict;
};
export type Job = { id: string; nameTH: string; nameEN: string; department: string; description: string; qualifications: string; vacancies: string; openDate: string; closeDate: string; status: string; location: string; salary: string; showSalary: boolean; applyKey?: string; company?: string; companyName?: string };
export const EDU_LEVELS = ['ประถมศึกษา','มัธยมศึกษาตอนต้น','มัธยมศึกษาตอนปลาย / ปวช.','อนุปริญญา / ปวส.','ปริญญาตรี','สูงกว่าปริญญาตรี'];
export const DISEASES: [string,string,string][] = [
  ['hypertension','ความดันโลหิตสูง','Hypertension'],['diabetes','เบาหวาน','Diabetes'],
  ['digestive','ทางเดินอาหาร','Digestive system'],['respiratory','ทางเดินหายใจ','Respiratory system'],
  ['gout','โรคเก๊าท์ ปวดตามข้อ','Gout / joint pain'],['back','ปวดหลัง เรื้อรัง','Chronic back pain'],
  ['hepatitis','ไวรัสตับอักเสบ เอ/บี/ซี','Hepatitis A/B/C'],['tb','วัณโรค','Tuberculosis'],
  ['hiv','ไวรัส เอช.ไอ.วี (H.I.V.)','HIV'],['menstrual','ปวดท้องประจำเดือน','Menstrual pain']];
export const todayISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
export const emptyForm = (positionId = ''): Form => ({
  positionId, applicationDate: todayISO(), expectedSalary: '', availableDate: '',
  personal: {}, emergency: [{}, {}], education: EDU_LEVELS.map(level => ({ level })), training: [{}], work: [{}],
  skills: { language: {}, computer: {}, driving: {}, activities: '' },
  family: { status: '', otherStatus: '', father: {}, mother: {}, spouse: {}, siblings: [], children: [], siblingCount: '', birthOrder: '', childCount: '' },
  health: {}, extra: {},
});
