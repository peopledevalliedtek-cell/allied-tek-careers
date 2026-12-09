/** ฉบับร่างประกาศความเป็นส่วนตัวเริ่มต้น (ต้องให้ DPO/ฝ่ายกฎหมายตรวจก่อนเผยแพร่) ข้อมูลที่ยังไม่ทราบใช้ [ ] ให้ HR กรอก */
var NOTICE_TH_ = [
'1. ผู้ควบคุมข้อมูลส่วนบุคคล\nบริษัท อัลลายด์-เทค (ประเทศไทย) จำกัด (Allied-Tek (Thailand) Co., Ltd.) ช่องทางติดต่อปรากฏด้านล่างของหน้านี้',
'2. วัตถุประสงค์ในการเก็บรวบรวมข้อมูล\n(ก) พิจารณาคุณสมบัติ ติดต่อ นัดสัมภาษณ์ และประเมินผู้สมัครสำหรับตำแหน่งที่สมัคร\n(ข) เตรียมการเข้าทำสัญญาจ้างและเอกสารที่เกี่ยวข้องในกรณีที่ผู้สมัครผ่านการคัดเลือก\n(ค) ปฏิบัติตามกฎหมายที่เกี่ยวข้อง และใช้ก่อ ใช้ หรือป้องกันสิทธิเรียกร้องทางกฎหมาย\n(ง) (ไม่บังคับ) เก็บข้อมูลไว้พิจารณาตำแหน่งงานอื่นที่เหมาะสมในอนาคต เฉพาะผู้ที่ให้ความยินยอมเพิ่มเติม',
'3. ประเภทข้อมูลที่เก็บรวบรวม\nข้อมูลระบุตัวตนและติดต่อ ประวัติการศึกษา การอบรม ประวัติการทำงาน ทักษะ ข้อมูลครอบครัวและบุคคลอ้างอิง รูปถ่าย ลายมือชื่อ Resume และเอกสารแนบ รวมถึงข้อมูลอ่อนไหว ได้แก่ เชื้อชาติ ศาสนา ข้อมูลสุขภาพ และประวัติอาชญากรรม ตามที่ปรากฏในแบบฟอร์มใบสมัคร F-PM-01',
'4. แหล่งที่มาของข้อมูล\nข้อมูลทั้งหมดได้จากผู้สมัครโดยตรงผ่านแบบฟอร์มสมัครงานออนไลน์ และข้อมูลที่เกิดจากกระบวนการคัดเลือก เช่น ผลการสัมภาษณ์',
'5. ฐานกฎหมายในการประมวลผล\n- ข้อมูลทั่วไปเพื่อพิจารณาและดำเนินการสมัครงาน: การดำเนินการตามคำขอของเจ้าของข้อมูลก่อนเข้าทำสัญญา และประโยชน์โดยชอบด้วยกฎหมายของบริษัทในการคัดเลือกบุคลากร\n- ข้อมูลอ่อนไหว: ความยินยอมโดยชัดแจ้ง และ/หรือฐานอื่นตามที่กฎหมายกำหนด (ให้ DPO ยืนยัน)\n- การเก็บรักษาเพื่อปฏิบัติตามกฎหมายและก่อ/ใช้/ป้องกันสิทธิเรียกร้อง: หน้าที่ตามกฎหมายและประโยชน์โดยชอบด้วยกฎหมาย\n- การเก็บข้อมูลเพื่อพิจารณาตำแหน่งในอนาคต: ความยินยอม (ให้หรือไม่ให้ก็ได้ และไม่กระทบการสมัครตำแหน่งปัจจุบัน)',
'6. ผู้ที่อาจได้รับข้อมูล\nเจ้าหน้าที่ฝ่ายบุคคลและผู้บริหาร/ผู้สัมภาษณ์ของหน่วยงานที่รับสมัคร ที่ได้รับอนุญาตเท่านั้น และผู้ให้บริการระบบจัดเก็บข้อมูลของบริษัท (Google Workspace) [DPO ตรวจสอบรายชื่อผู้ให้บริการอื่น ๆ]',
'7. การส่งหรือโอนข้อมูลไปต่างประเทศ\nระบบจัดเก็บข้อมูลบนบริการคลาวด์ของ Google ซึ่งอาจมีเซิร์ฟเวอร์ในต่างประเทศ [DPO ตรวจสอบมาตรการคุ้มครองที่เหมาะสม]',
'8. ระยะเวลาการเก็บรักษา\nตามนโยบายการเก็บรักษาข้อมูลที่บริษัทกำหนด [ระบุระยะเวลาแยกตามประเภทผู้สมัครในหน้าตั้งค่า]  เมื่อครบกำหนดบริษัทจะลบหรือทำให้ไม่สามารถระบุตัวบุคคลได้ เว้นแต่มีหน้าที่ตามกฎหมายต้องเก็บต่อ',
'9. มาตรการรักษาความปลอดภัย\nจำกัดสิทธิ์การเข้าถึงตามบทบาท แยกการจัดเก็บข้อมูลอ่อนไหว เข้ารหัสการส่งข้อมูล (HTTPS) บันทึกประวัติการเข้าถึงและแก้ไข และตรวจสอบเป็นระยะ',
'10. สิทธิของเจ้าของข้อมูล\nท่านมีสิทธิขอเข้าถึงและขอรับสำเนา ขอแก้ไข ขอให้ลบหรือทำลาย ขอระงับการใช้ คัดค้านการประมวลผล ขอถอนความยินยอม และร้องเรียนต่อสำนักงานคณะกรรมการคุ้มครองข้อมูลส่วนบุคคล ทั้งนี้เป็นไปตามเงื่อนไขของกฎหมาย การถอนความยินยอมไม่กระทบการประมวลผลที่ได้ทำไปแล้วก่อนถอน',
'11. วิธีการใช้สิทธิ\nติดต่อบริษัทตามช่องทางด้านล่าง ระบุเลขที่ใบสมัครและอีเมลที่ใช้สมัคร บริษัทจะตรวจสอบตัวตนก่อนดำเนินการ'].join('\n\n');
var NOTICE_EN_ = [
'1. Data controller\nAllied-Tek (Thailand) Co., Ltd. Contact details appear at the bottom of this page.',
'2. Purposes\n(a) Assess qualifications, contact, interview and evaluate you for the position applied for.\n(b) Prepare an employment contract and related documents if you are selected.\n(c) Comply with applicable laws and establish, exercise or defend legal claims.\n(d) (Optional) Retain your data to consider you for other suitable positions in the future, only if you give separate consent.',
'3. Data we collect\nIdentity and contact data, education, training, work history, skills, family and reference contacts, photo, signature, resume and attachments, and sensitive data (race, religion, health, criminal record) as requested in application form F-PM-01.',
'4. Source\nYou provide the data directly through the online application form; additional data arises from the selection process, such as interview results.',
'5. Legal bases\n- General data to process your application: steps at your request before entering a contract, and the company\'s legitimate interest in recruitment.\n- Sensitive data: explicit consent and/or other bases permitted by law (to be confirmed by the DPO).\n- Retention required by law and to establish/exercise/defend legal claims: legal obligation and legitimate interest.\n- Retention for future positions: consent (optional, and it does not affect your current application).',
'6. Recipients\nAuthorised HR staff, and executives/interviewers of the hiring department, and the company\'s storage provider (Google Workspace). [DPO to confirm any other providers]',
'7. Cross-border transfer\nData is stored on Google cloud services which may use servers outside Thailand. [DPO to confirm safeguards]',
'8. Retention\nAccording to the retention policy set by the company [periods per applicant type are configured in settings]. When due, data is deleted or anonymised unless the law requires further retention.',
'9. Security measures\nRole-based access, separate storage for sensitive data, encryption in transit (HTTPS), access and change logs, and periodic review.',
'10. Your rights\nYou may request access and a copy, rectification, erasure, restriction, object to processing, withdraw consent, and complain to the Personal Data Protection Committee Office, subject to legal conditions. Withdrawal does not affect processing done before withdrawal.',
'11. How to exercise your rights\nContact us via the channels below with your application number and the email used to apply. We will verify your identity before acting.'].join('\n\n');
/** ชื่อสังกัดเริ่มต้น (ใส่เฉพาะเมื่อยังว่าง; HR แก้ได้ในหน้า PDPA → ตั้งค่า) */
var DEFAULT_COMPANIES_={company1:'Allied-Tek (ATT)',company2:'Allied-Tek Engineering (ATE)',company3:'Allied-Tek Therm'};
function seedPdpa_(){
  var have={}; readAll_('PdpaSettings').forEach(function(r){have[r.Key]=true;});
  Object.keys(DEFAULT_COMPANIES_).forEach(function(k){ if(!have[k]) insert_('PdpaSettings',[{Key:k,Value:DEFAULT_COMPANIES_[k],UpdatedBy:'system',UpdatedAt:now_()}]); });
  if(!readAll_('PrivacyNotices').length)
    insert_('PrivacyNotices',[{Version:'1.0',Status:'Draft',EffectiveDate:'',TitleTH:'ประกาศความเป็นส่วนตัวสำหรับผู้สมัครงาน',BodyTH:NOTICE_TH_,TitleEN:'Privacy Notice for Job Applicants',BodyEN:NOTICE_EN_,CreatedBy:'system',CreatedAt:now_(),UpdatedAt:now_()}]);
}
/** ผู้ใช้ระบบเดิม: รันครั้งเดียวหลังอัปเดตโค้ด เพื่อเพิ่มชีต PDPA และฉบับร่างประกาศ (ไม่แตะข้อมูลเดิม) */
function upgradePdpa(){
  var ss=SpreadsheetApp.openById(prop_('SPREADSHEET_ID'));
  ['PrivacyNotices','PrivacyAcks','ConsentLedger','PdpaSettings'].forEach(function(name){
    if(ss.getSheetByName(name)) return;
    var sh=ss.insertSheet(name), c=MAIN_SHEETS[name];
    sh.getRange(1,1,1,c.length).setValues([c]).setFontWeight('bold').setBackground('#C8102E').setFontColor('#FFFFFF'); sh.setFrozenRows(1);
  });
  var jp=ss.getSheetByName('JobPositions'), cols=MAIN_SHEETS.JobPositions;
  if(jp && !String(jp.getRange(1,cols.length).getValue())){
    if(jp.getMaxColumns()<cols.length) jp.insertColumnsAfter(jp.getMaxColumns(),cols.length-jp.getMaxColumns());
    jp.getRange(1,cols.length).setValue('Company').setFontWeight('bold').setBackground('#C8102E').setFontColor('#FFFFFF');
  }
  seedPdpa_(); log_('system','UPGRADE_PDPA','');
}
