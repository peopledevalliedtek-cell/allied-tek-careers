/**
 * รันครั้งเดียวจาก editor: สร้างโฟลเดอร์ ฐานข้อมูล และบัญชี admin
 * ก่อนรัน ตั้ง Script Property: ADMIN_PASSWORD (รหัสชั่วคราว), HR_EMAIL, SITE_URL
 */
function setup(){
  if(prop_('SPREADSHEET_ID')) throw new Error('ติดตั้งแล้ว');
  var pw=prop_('ADMIN_PASSWORD'); checkNewPassword_(pw);
  var root=DriveApp.createFolder('ALLIED-TEK Recruitment');
  var db=root.createFolder('01 Database'), sens=root.createFolder('02 Sensitive (Restricted)'), apps=root.createFolder('03 Applicants');
  createBook_('ALLIED-TEK Recruitment DB',MAIN_SHEETS,db,'SPREADSHEET_ID');
  createBook_('ALLIED-TEK Sensitive Data',SENSITIVE_SHEETS,sens,'SENSITIVE_SPREADSHEET_ID');
  props_().setProperty('APPLICANTS_FOLDER_ID',apps.getId());
  props_().setProperty('PEPPER',Utilities.getUuid()+Utilities.getUuid());
  var salt=Utilities.getUuid();
  insert_('Users',[{Username:'admin',DisplayName:'Administrator',Role:'admin',Salt:salt,PasswordHash:hashPassword_(pw,salt),Active:'TRUE',MustChange:'TRUE'}]);
  props_().deleteProperty('ADMIN_PASSWORD');
  ScriptApp.newTrigger('purgeExpired').timeBased().everyDays(1).atHour(2).create();
  seedPdpa_();
  log_('system','SETUP','');
}
function createBook_(title,sheets,folder,propName){
  var ss=SpreadsheetApp.create(title);
  Object.keys(sheets).forEach(function(name,i){
    var sh=i===0?ss.getSheets()[0].setName(name):ss.insertSheet(name);
    sh.getRange(1,1,1,sheets[name].length).setValues([sheets[name]]).setFontWeight('bold').setBackground('#C8102E').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  });
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  props_().setProperty(propName,ss.getId());
}

/**
 * ลืมรหัสผ่านผู้ดูแลระบบ: ตั้ง Script Property ชื่อ NEW_ADMIN_PASSWORD แล้วรันฟังก์ชันนี้จาก editor
 * ระบบจะตั้งรหัสใหม่ให้ผู้ใช้ admin (บังคับเปลี่ยนตอนเข้าครั้งถัดไป) ปลดล็อกการล็อกอิน และลบค่า property ทิ้ง
 */
function resetAdminPassword(){
  var pw=prop_('NEW_ADMIN_PASSWORD'); checkNewPassword_(pw);
  withLock_(function(){
    var salt=Utilities.getUuid(), hash=hashPassword_(pw,salt), u=find_('Users','Username','admin')[0];
    if(u){ u.Salt=salt; u.PasswordHash=hash; u.Active='TRUE'; u.Role='admin'; u.MustChange='TRUE'; update_('Users',u._row,u); }
    else insert_('Users',[{Username:'admin',DisplayName:'Administrator',Role:'admin',Salt:salt,PasswordHash:hash,Active:'TRUE',MustChange:'TRUE'}]);
    log_('system','RESET_ADMIN_PASSWORD','');
  });
  CacheService.getScriptCache().remove('fail:admin');
  props_().deleteProperty('NEW_ADMIN_PASSWORD');
}
/** ปลดล็อกการล็อกอินของผู้ใช้ (กรณีกรอกผิดครบ 5 ครั้ง): ใส่ชื่อผู้ใช้ในตัวแปร name แล้วรัน */
function unlockLogin(){ CacheService.getScriptCache().remove('fail:'+'admin'); }
