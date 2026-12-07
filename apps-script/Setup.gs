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
