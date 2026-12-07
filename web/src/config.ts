/** ค่าที่เปิดเผยได้เท่านั้น ห้ามใส่ Sheet ID / Folder ID / รหัสลับในไฟล์นี้ */
export const API_URL: string = import.meta.env.VITE_API_URL || '';
export const COMPANY = {
  name: 'Allied-Tek (Thailand) Co., Ltd.',
  // TODO: ฝ่ายบุคคลกรอกข้อมูลจริง ช่องที่เว้นว่างจะไม่แสดงบนเว็บ
  address: '', phone: '', email: '', line: '',
  retention: '', // เช่น '1 ปี'
  heroImage: '', // วางไฟล์ใน public/ แล้วใส่ชื่อ เช่น 'building.jpg'
};
