# คู่มือติดตั้งและ Deploy

## 1. Backend (Gmail)
1. ใช้ Gmail ที่บริษัทควบคุมเอง (ไม่ใช่บัญชีส่วนตัวของพนักงาน) และเปิด 2-Step Verification
2. ไปที่ script.google.com > New project ตั้งชื่อ `ALLIED-TEK Recruitment API`
3. Project Settings > เปิด "Show appsscript.json" แล้ววางไฟล์ทุกไฟล์ใน `apps-script/` (สร้างไฟล์ชื่อเดียวกัน)
4. Project Settings > Script Properties เพิ่ม
   | Key | ค่า |
   |---|---|
   | ADMIN_PASSWORD | รหัสชั่วคราว 10 ตัวขึ้นไป มีตัวอักษรและตัวเลข (ระบบลบทิ้งหลังติดตั้ง) |
   | HR_EMAIL | อีเมลรับแจ้งเตือน |
   | SITE_URL | https://โดเมนของคุณ |
   | RETENTION_MONTHS | (ไม่บังคับ) จำนวนเดือนก่อนลบอัตโนมัติ เว้นว่าง = ไม่ลบ |
5. เลือกฟังก์ชัน `setup` > Run > อนุญาตสิทธิ์
   - สร้าง Drive: `ALLIED-TEK Recruitment/` มี `01 Database/`, `02 Sensitive (Restricted)/`, `03 Applicants/<เลขที่ใบสมัคร>/`
   - สร้าง Spreadsheet ฐานข้อมูลและไฟล์ข้อมูลอ่อนไหวพร้อมหัวคอลัมน์
6. Deploy > New deployment > Web app: Execute as **Me**, Who has access **Anyone** แล้วคัดลอก URL ที่ลงท้าย `/exec`
7. **ห้ามแชร์โฟลเดอร์หรือชีตแบบ "Anyone with the link"**

แก้โค้ดภายหลัง: Deploy > Manage deployments > Edit > New version (URL เดิม)

## 2. หน้าเว็บ (GitHub Pages + โดเมนเอง)
1. สร้าง repository แล้วอัปโหลดทั้งโฟลเดอร์นี้ (รวม `.github`) ที่ branch `main`
   - แนะนำ private repo (GitHub Pages จาก private repo ต้องใช้แผนแบบชำระเงิน) หากเป็น public ภาพแบบฟอร์มเปล่าใน `web/public/form/` จะเปิดเผยต่อสาธารณะ
2. Settings > Secrets and variables > Actions > **Variables** > `VITE_API_URL` = URL `/exec`
3. Settings > Pages > Source = **GitHub Actions**
4. Settings > Pages > Custom domain = `careers.allied-tek.com`
5. ให้ IT เพิ่ม DNS: `CNAME careers -> <ชื่อบัญชี GitHub>.github.io` แล้วเปิด **Enforce HTTPS**
6. Actions > Deploy to GitHub Pages > Run workflow

เว็บต้องอยู่ที่ราก (โดเมนหรือซับโดเมน) ไม่รองรับ path ย่อย `github.io/<repo>/`

แก้ข้อมูลบริษัท / ภาพ Hero / ระยะเวลาเก็บข้อมูล ที่ `web/src/config.ts`

## 3. รันในเครื่อง
`cd web && npm ci && VITE_API_URL=<URL /exec> npm run dev`

## 4. ตรวจรับก่อนเปิดใช้ (ต้องทำกับบัญชี Google จริง)
- [ ] เข้า `/admin` ด้วย `admin` และเปลี่ยนรหัส
- [ ] สร้างตำแหน่งสถานะ Open แล้วสแกน QR จากมือถือ
- [ ] ส่งใบสมัครทดสอบบน iPhone และ Android พร้อมรูป ลายเซ็น Resume
- [ ] ตรวจแถวใน Sheets ไฟล์ใน Drive และอีเมลแจ้งเตือน
- [ ] เปิด PDF และสั่งพิมพ์ A4 จริง ตรวจตำแหน่งข้อความและภาษาไทย
- [ ] บันทึกสัมภาษณ์ ส่วนที่ 4 และสร้าง PDF ใหม่
- [ ] ลองบัญชี interviewer ว่าไม่เห็นข้อมูลอ่อนไหว
- [ ] ลบข้อมูลทดสอบ
