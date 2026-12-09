// ===== Schema.gs =====
/** โครงสร้างฐานข้อมูล: ชื่อชีต -> คอลัมน์ */
var MAIN_SHEETS = {
  Applicants: ['ApplicantID','ApplicationDate','PositionID','PositionName','FirstName','LastName','Phone','Email','ExpectedSalary','AvailableDate','ApplicationStatus','ResumeURL','PhotoURL','PDFURL','CreatedAt','UpdatedAt','Source','Department','FolderID','RequestID'],
  PersonalInformation: ['ApplicantID','Prefix','FirstName','LastName','PrefixEN','FirstNameEN','LastNameEN','Nickname','Age','BirthDate','AddrNo','Moo','Village','Soi','Road','Subdistrict','District','Province','Postcode','Mobile','HomePhone','Email','Facebook','LineID','Military','MilitaryReason'],
  EmergencyContacts: ['ApplicantID','Name','Occupation','Relation','Phone'],
  Education: ['ApplicantID','EducationLevel','Institution','Degree','Major','GraduationYear','GPA'],
  Training: ['ApplicantID','CourseName','Institution','Certificate','Duration','Year'],
  WorkExperience: ['ApplicantID','CompanyName','BusinessType','Phone','DistrictProvince','Position','Responsibilities','Salary','StartDate','EndDate','ResignationReason','Benefits'],
  Skills: ['ApplicantID','LanguageSkills','ComputerSkills','DrivingSkills','OtherSkills'],
  Family: ['ApplicantID','FamilyInformation'],
  Additional: ['ApplicantID','AdditionalInformation'],
  JobPositions: ['PositionID','PositionNameTH','PositionNameEN','Department','JobDescription','Qualifications','Vacancies','OpenDate','CloseDate','Status','Location','SalaryRange','ShowSalary','CreatedAt','UpdatedAt','Company'],
  Interview: ['ApplicantID','InterviewType','Interviewer','InterviewDate','InterviewComments','CompetencyAssessment','Result','UpdatedBy','UpdatedAt'],
  Probation: ['ApplicantID','Data','UpdatedBy','UpdatedAt'],
  Consents: ['ApplicantID','ConsentVersion','Application','SensitiveData','ThirdParty','Declaration','ConsentedAt'],
  StatusHistory: ['ApplicantID','Status','Note','User','Timestamp'],
  Users: ['Username','DisplayName','Role','Salt','PasswordHash','Active','MustChange'],
  SystemLogs: ['LogID','User','Action','RecordID','Timestamp'],
  PrivacyNotices: ['Version','Status','EffectiveDate','TitleTH','BodyTH','TitleEN','BodyEN','CreatedBy','CreatedAt','UpdatedAt'],
  PrivacyAcks: ['ApplicantID','NoticeVersion','AckAt','Channel'],
  ConsentLedger: ['RecordID','ApplicantID','ConsentType','Action','NoticeVersion','Channel','At','By'],
  PdpaSettings: ['Key','Value','UpdatedBy','UpdatedAt']
};
/** ข้อมูลอ่อนไหว: แยกเป็นอีกไฟล์ */
var SENSITIVE_SHEETS = { SensitiveData: ['ApplicantID','Identity','Health','LegalHistory'] };
var STATUSES = ['New Application','Under Review','Shortlisted','Interview Scheduled','Interviewed','Passed','Rejected','Hired'];
var CONSENT_VERSION = '2026-12-v1';

// ===== Db.gs =====
function props_(){ return PropertiesService.getScriptProperties(); }
function prop_(k){ return props_().getProperty(k); }
function book_(name){
  var id = prop_(SENSITIVE_SHEETS[name] ? 'SENSITIVE_SPREADSHEET_ID' : 'SPREADSHEET_ID');
  if(!id) throw new Error('ระบบยังไม่ได้ติดตั้ง (รัน setup ก่อน)');
  return SpreadsheetApp.openById(id);
}
function sheet_(name){ return book_(name).getSheetByName(name); }
function cols_(name){ return MAIN_SHEETS[name] || SENSITIVE_SHEETS[name]; }
/** ป้องกัน formula injection และจำกัดความยาวตามขีดจำกัดของเซลล์ */
function cell_(v){
  if(v===null||v===undefined) return '';
  var s = typeof v==='object' ? JSON.stringify(v) : String(v);
  s = s.slice(0,45000);
  return /^[=+\-@\t\r]/.test(s) ? "'"+s : s;
}
function readAll_(name){
  var sh=sheet_(name), n=sh.getLastRow(), c=cols_(name);
  if(n<2) return [];
  return sh.getRange(2,1,n-1,c.length).getDisplayValues().map(function(r,i){
    var o={_row:i+2}; c.forEach(function(k,j){o[k]=r[j];}); return o;
  });
}
function insert_(name, objs){
  if(!objs.length) return;
  var sh=sheet_(name), c=cols_(name);
  var rows=objs.map(function(o){return c.map(function(k){return cell_(o[k]);});});
  var r=sh.getRange(sh.getLastRow()+1,1,rows.length,c.length);
  r.setNumberFormat('@'); r.setValues(rows);
}
function update_(name,row,obj){
  var c=cols_(name), r=sheet_(name).getRange(row,1,1,c.length);
  r.setNumberFormat('@'); r.setValues([c.map(function(k){return cell_(obj[k]);})]);
}
function deleteWhere_(name,key,val){
  var rows=readAll_(name).filter(function(o){return o[key]===val;}), sh=sheet_(name);
  for(var i=rows.length-1;i>=0;i--) sh.deleteRow(rows[i]._row);
}
function find_(name,key,val){ return readAll_(name).filter(function(o){return o[key]===val;}); }
function now_(){ return Utilities.formatDate(new Date(),'Asia/Bangkok',"yyyy-MM-dd HH:mm:ss"); }
function today_(){ return now_().slice(0,10); }
function log_(user,action,recordId){
  insert_('SystemLogs',[{LogID:Utilities.getUuid(),User:user,Action:action,RecordID:recordId||'',Timestamp:now_()}]);
}
function withLock_(fn){
  var l=LockService.getScriptLock(); l.waitLock(30000);
  try{ var r=fn(); SpreadsheetApp.flush(); return r; } finally{ l.releaseLock(); }
}
function json_(s,d){ try{ return JSON.parse(s); }catch(e){ return d; } }

// ===== Code.gs =====
/** จุดรับคำขอ: POST body เป็น JSON {action, token, data} (ส่งเป็น text/plain เพื่อเลี่ยง CORS preflight) */
function doGet(){ return out_({ok:true,data:{service:'ALLIED-TEK Recruitment API'}}); }
function doPost(e){
  try{
    var raw=e && e.postData && e.postData.contents;
    if(!raw || raw.length>28*1024*1024) fail_('คำขอไม่ถูกต้องหรือมีขนาดใหญ่เกินไป');
    var req=JSON.parse(raw);
    return out_({ok:true,data:route_(req.action,req.data||{},req.token)});
  }catch(err){
    if(!err.isUser) console.error(err && err.stack || err);
    return out_({ok:false,error: err.isUser ? err.message : 'ระบบขัดข้อง กรุณาลองใหม่ / System error',code:err.code||''});
  }
}
function out_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function fail_(msg,code){ var e=new Error(msg); e.isUser=true; e.code=code; throw e; }

var PUBLIC_ = { listJobs:apiListJobs_, submit:apiSubmit_, login:apiLogin_, privacy:apiPrivacy_, getJob:apiGetJob_ };
/** action -> [ฟังก์ชัน, บทบาทที่อนุญาต] */
function protected_(){
  var HR=['admin','hr'], ALL=['admin','hr','interviewer'];
  return {
    logout:[apiLogout_,ALL], changePassword:[apiChangePassword_,ALL],
    dashboard:[apiDashboard_,HR], applicants:[apiApplicants_,ALL], applicant:[apiApplicant_,ALL],
    setStatus:[apiSetStatus_,HR], addNote:[apiAddNote_,HR], file:[apiFile_,ALL], saveFormPdf:[apiSaveFormPdf_,HR],
    deleteApplicant:[apiDeleteApplicant_,['admin']],
    jobs:[apiJobs_,HR], saveJob:[apiSaveJob_,HR], deleteJob:[apiDeleteJob_,HR],
    saveInterview:[apiSaveInterview_,ALL], saveProbation:[apiSaveProbation_,HR],
    pdpaDashboard:[apiPdpaDashboard_,HR], pdpaRecords:[apiPdpaRecords_,HR], consentHistory:[apiConsentHistory_,HR], recordConsent:[apiRecordConsent_,HR],
    notices:[apiNotices_,HR], saveNotice:[apiSaveNotice_,HR], publishNotice:[apiPublishNotice_,HR],
    pdpaSettings:[apiPdpaSettings_,HR], savePdpaSettings:[apiSavePdpaSettings_,['admin']],
    users:[apiUsers_,['admin']], saveUser:[apiSaveUser_,['admin']], logs:[apiLogs_,['admin']]
  };
}
function route_(action,data,token){
  if(PUBLIC_.hasOwnProperty(action)) return PUBLIC_[action](data);
  var table=protected_();
  if(!table.hasOwnProperty(action)) fail_('ไม่พบคำสั่ง');
  var user=session_(token);
  if(table[action][1].indexOf(user.role)<0) fail_('คุณไม่มีสิทธิ์ใช้งานส่วนนี้','FORBIDDEN');
  if(user.mustChange && action!=='changePassword' && action!=='logout') fail_('กรุณาเปลี่ยนรหัสผ่านก่อนใช้งาน','MUST_CHANGE');
  return table[action][0](data,user,token);
}

// ===== Auth.gs =====
var SESSION_SECONDS=21600; // 6 ชั่วโมง (ค่าสูงสุดของ CacheService)
function hex_(bytes){ return bytes.map(function(b){return ('0'+(b&255).toString(16)).slice(-2);}).join(''); }
function hashPassword_(pw,salt){
  var key=prop_('PEPPER'), h=salt+':'+pw;
  for(var i=0;i<1000;i++) h=hex_(Utilities.computeHmacSha256Signature(h,key));
  return h;
}
function checkNewPassword_(pw){
  if(typeof pw!=='string'||pw.length<10||!/[A-Za-z]/.test(pw)||!/\d/.test(pw)) fail_('รหัสผ่านต้องยาวอย่างน้อย 10 ตัว และมีทั้งตัวอักษรและตัวเลข');
}
function apiLogin_(d){
  var name=String(d.username||'').trim().toLowerCase(), cache=CacheService.getScriptCache();
  var tries=Number(cache.get('fail:'+name)||0);
  if(tries>=5) fail_('ลองผิดหลายครั้งเกินไป กรุณารอ 15 นาที');
  var u=find_('Users','Username',name)[0];
  if(!u || u.Active!=='TRUE' || hashPassword_(String(d.password||''),u.Salt)!==u.PasswordHash){
    cache.put('fail:'+name,String(tries+1),900);
    withLock_(function(){ log_(name.slice(0,60),'LOGIN_FAILED',''); });
    fail_('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  }
  cache.remove('fail:'+name);
  var token=Utilities.getUuid()+Utilities.getUuid();
  var s={username:name,name:u.DisplayName,role:u.Role,mustChange:u.MustChange==='TRUE'};
  cache.put('s:'+token,JSON.stringify(s),SESSION_SECONDS);
  withLock_(function(){ log_(name,'LOGIN',''); });
  return {token:token,user:s};
}
function session_(token){
  var s=token && CacheService.getScriptCache().get('s:'+token);
  if(!s) fail_('กรุณาเข้าสู่ระบบใหม่','AUTH');
  s=JSON.parse(s);
  // ตรวจสถานะบัญชีทุกคำขอ เพื่อให้การปิดบัญชีมีผลทันที
  var u=find_('Users','Username',s.username)[0];
  if(!u||u.Active!=='TRUE') fail_('บัญชีถูกปิดใช้งาน','AUTH');
  s.role=u.Role; s.mustChange=u.MustChange==='TRUE';
  return s;
}
function apiLogout_(d,user,token){ CacheService.getScriptCache().remove('s:'+token); return true; }
function apiChangePassword_(d,user){
  checkNewPassword_(d.newPassword);
  return withLock_(function(){
    var u=find_('Users','Username',user.username)[0];
    if(hashPassword_(String(d.oldPassword||''),u.Salt)!==u.PasswordHash) fail_('รหัสผ่านเดิมไม่ถูกต้อง');
    u.Salt=Utilities.getUuid(); u.PasswordHash=hashPassword_(d.newPassword,u.Salt); u.MustChange='FALSE';
    update_('Users',u._row,u); log_(user.username,'CHANGE_PASSWORD','');
    return true;
  });
}
function apiUsers_(){
  return readAll_('Users').map(function(u){return {username:u.Username,name:u.DisplayName,role:u.Role,active:u.Active==='TRUE'};});
}
function apiSaveUser_(d,user){
  var name=String(d.username||'').trim().toLowerCase();
  if(!/^[a-z0-9._-]{3,40}$/.test(name)) fail_('ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 . _ - (3-40 ตัว)');
  if(['admin','hr','interviewer'].indexOf(d.role)<0) fail_('บทบาทไม่ถูกต้อง');
  if(name===user.username && (d.role!=='admin'||!d.active)) fail_('ไม่สามารถลดสิทธิ์หรือปิดบัญชีตัวเอง');
  return withLock_(function(){
    var u=find_('Users','Username',name)[0], isNew=!u;
    if(isNew && !d.password) fail_('กรุณากำหนดรหัสผ่านชั่วคราว');
    u=u||{Username:name};
    u.DisplayName=d.name||name; u.Role=d.role; u.Active=d.active?'TRUE':'FALSE';
    if(d.password){ checkNewPassword_(d.password); u.Salt=Utilities.getUuid(); u.PasswordHash=hashPassword_(d.password,u.Salt); u.MustChange='TRUE'; }
    if(isNew) insert_('Users',[u]); else update_('Users',u._row,u);
    log_(user.username,'SAVE_USER',name); return true;
  });
}
function apiLogs_(){ return readAll_('SystemLogs').slice(-300).reverse(); }

// ===== Files.gs =====
var FILE_RULES_ = {
  photo:{max:2,types:['image/jpeg','image/png']},
  signature:{max:1,types:['image/png']},
  resume:{max:5,types:['application/pdf','image/jpeg','image/png']},
  document:{max:3,types:['application/pdf','image/jpeg','image/png']},
  form:{max:8,types:['application/pdf']}
};
var MAGIC_ = {'application/pdf':[0x25,0x50,0x44,0x46],'image/jpeg':[0xFF,0xD8,0xFF],'image/png':[0x89,0x50,0x4E,0x47]};
var EXT_ = {'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'};
/** ตรวจชนิด ขนาด และ signature ของไฟล์ ชื่อไฟล์จากผู้ใช้ไม่ถูกนำไปใช้ */
function checkFile_(f,kind,baseName){
  var rule=FILE_RULES_[kind];
  if(!f||typeof f.data!=='string'||rule.types.indexOf(f.type)<0) fail_('ชนิดไฟล์ไม่ได้รับอนุญาต ('+kind+')');
  if(f.data.length*0.75 > rule.max*1024*1024+3) fail_('ไฟล์ใหญ่เกิน '+rule.max+' MB ('+kind+')');
  var bytes=Utilities.base64Decode(f.data);
  var ok=MAGIC_[f.type].every(function(b,i){return (bytes[i]&255)===b;});
  if(!ok) fail_('เนื้อหาไฟล์ไม่ตรงกับชนิดไฟล์ ('+kind+')');
  return Utilities.newBlob(bytes,f.type,baseName+'.'+EXT_[f.type]);
}
function apiFile_(d,user){
  var a=getApplicant_(d.id);
  if(user.role==='interviewer' && ['resume','form'].indexOf(d.kind)<0) fail_('คุณไม่มีสิทธิ์เปิดไฟล์นี้','FORBIDDEN');
  var folder=DriveApp.getFolderById(a.FolderID), it=folder.getFiles(), found=null, list=[];
  while(it.hasNext()){
    var f=it.next(), n=f.getName(); list.push(n);
    if(n===d.name || (!d.name && n.indexOf(d.kind+'.')===0)) found=f;
  }
  if(d.kind==='list') return list;
  // เอกสาร PDF ใบสมัครมีข้อมูลอ่อนไหว จำกัดเฉพาะ HR/Admin
  if(user.role==='interviewer' && d.kind!=='resume') fail_('คุณไม่มีสิทธิ์เปิดไฟล์นี้','FORBIDDEN');
  if(!found || (user.role==='interviewer' && found.getName().indexOf('resume.')!==0)) fail_('ไม่พบไฟล์');
  var blob=found.getBlob();
  withLock_(function(){ log_(user.username,'VIEW_FILE:'+found.getName(),d.id); });
  return {name:d.id+'_'+found.getName(),type:blob.getContentType(),data:Utilities.base64Encode(blob.getBytes())};
}

// ===== Applications.gs =====
function str_(v,max){ return String(v===undefined||v===null?'':v).trim().slice(0,max||500); }
function validThaiId_(id){
  if(!/^\d{13}$/.test(id)) return false;
  for(var s=0,i=0;i<12;i++) s+=Number(id[i])*(13-i);
  return (11-s%11)%10===Number(id[12]);
}
function pick_(o,keys){ var r={}; keys.forEach(function(k){r[k]=str_(o&&o[k]);}); return r; }
function list_(a,max){ return Array.isArray(a)?a.slice(0,max):[]; }
function hasValue_(o){ return Object.keys(o).some(function(k){return o[k]!=='';}); }

function apiSubmit_(d){
  if(d.website) fail_('คำขอไม่ถูกต้อง'); // honeypot
  var f=d.form||{}, p=f.personal||{}, c=d.consent||{}, files=d.files||{};
  var reqId=str_(d.requestId,64); if(!/^[A-Za-z0-9-]{16,64}$/.test(reqId)) fail_('คำขอไม่ถูกต้อง');
  var need={firstName:'ชื่อ',lastName:'นามสกุล',mobile:'โทรศัพท์มือถือ',birthDate:'วันเกิด',idCard:'เลขบัตรประชาชน'};
  Object.keys(need).forEach(function(k){ if(!str_(p[k])) fail_('กรุณากรอก'+need[k]); });
  if(!validThaiId_(str_(p.idCard).replace(/\D/g,''))) fail_('เลขบัตรประชาชนไม่ถูกต้อง');
  if(!/^0\d{8,9}$/.test(str_(p.mobile).replace(/[\s-]/g,''))) fail_('เบอร์โทรศัพท์ไม่ถูกต้อง');
  if(str_(p.email) && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(str_(p.email))) fail_('อีเมลไม่ถูกต้อง');
  if(!c.application||!c.sensitive||!c.thirdParty||!c.declaration) fail_('กรุณาให้ความยินยอมและรับรองข้อมูลให้ครบ');
  if(!c.privacyAck) fail_('กรุณารับทราบประกาศความเป็นส่วนตัว');
  var job=find_('JobPositions','PositionID',str_(f.positionId,20))[0];
  if(!job||!isOpen_(job)) fail_('ตำแหน่งงานนี้ปิดรับสมัครแล้ว');
  if(inviteOnly_() && str_(d.key,40)!==applyKey_(job.PositionID)) fail_('ลิงก์สมัครงานไม่ถูกต้อง กรุณาขอลิงก์จากฝ่ายบุคคล');
  var blobs=[checkFile_(files.photo,'photo','photo'), checkFile_(files.signature,'signature','signature')];
  var resume=files.resume?checkFile_(files.resume,'resume','resume'):null; if(resume) blobs.push(resume);
  list_(files.documents,3).forEach(function(x,i){ blobs.push(checkFile_(x,'document','document'+(i+1))); });
  if(files.formPdf) blobs.push(checkFile_(files.formPdf,'form','application-form'));
  if(files.annexPdf) blobs.push(checkFile_(files.annexPdf,'form','annex'));

  var result=withLock_(function(){
    var apps=readAll_('Applicants');
    var dup=apps.filter(function(a){return a.RequestID===reqId;})[0];
    if(dup) return {id:dup.ApplicantID,duplicate:true};
    // จำกัดอัตราการส่งเพื่อลดสแปม
    var cache=CacheService.getScriptCache(), key='rate:'+now_().slice(0,13), n=Number(cache.get(key)||0);
    if(n>=60) fail_('มีการส่งใบสมัครจำนวนมาก กรุณาลองใหม่ภายหลัง');
    cache.put(key,String(n+1),3700);
    var year=today_().slice(0,4), seq=Number(prop_('SEQ_'+year)||0)+1;
    props_().setProperty('SEQ_'+year,String(seq));
    var id='ATK-'+year+'-'+('0000'+seq).slice(-5);
    var folder=DriveApp.getFolderById(prop_('APPLICANTS_FOLDER_ID')).createFolder(id);
    var urls={};
    blobs.forEach(function(b){ var file=folder.createFile(b); urls[b.getName().split('.')[0]]=file.getUrl(); });

    var work=list_(f.work,20), x=f.extra||{}, sk=f.skills||{}, t=now_();
    var per=pick_(p,['prefix','firstName','lastName','prefixEN','firstNameEN','lastNameEN','nickname','age','birthDate','addrNo','moo','village','soi','road','subdistrict','district','province','postcode','mobile','homePhone','email','facebook','lineId','military','militaryReason']);
    var row={ApplicantID:id};
    MAIN_SHEETS.PersonalInformation.slice(1).forEach(function(col){
      var k=col==='LineID'?'lineId':col.charAt(0).toLowerCase()+col.slice(1); row[col]=per[k];
    });
    insert_('PersonalInformation',[row]);
    insert_('SensitiveData',[{ApplicantID:id,
      Identity:pick_(p,['idCard','idIssue','idExpiry','birthProvince','race','nationality','religion','bloodType','weight','height']),
      Health:f.health||{}, LegalHistory:pick_(x,['criminal','criminalReason','dismissed','dismissedReason'])}]);
    insert_('EmergencyContacts',list_(f.emergency,2).map(function(e){return {ApplicantID:id,Name:str_(e.name),Occupation:str_(e.occupation),Relation:str_(e.relation),Phone:str_(e.phone)};}));
    insert_('Education',list_(f.education,6).map(function(e){return pick_(e,['level','institution','degree','major','year','gpa']);}).filter(function(e){return e.institution;})
      .map(function(e){return {ApplicantID:id,EducationLevel:e.level,Institution:e.institution,Degree:e.degree,Major:e.major,GraduationYear:e.year,GPA:e.gpa};}));
    insert_('Training',list_(f.training,20).map(function(e){return pick_(e,['course','institution','certificate','duration','year']);}).filter(hasValue_)
      .map(function(e){return {ApplicantID:id,CourseName:e.course,Institution:e.institution,Certificate:e.certificate,Duration:e.duration,Year:e.year};}));
    insert_('WorkExperience',work.map(function(e){return pick_(e,['company','business','phone','location','position','duties','salary','start','end','reason','benefits']);}).filter(hasValue_)
      .map(function(e){return {ApplicantID:id,CompanyName:e.company,BusinessType:e.business,Phone:e.phone,DistrictProvince:e.location,Position:e.position,Responsibilities:e.duties,Salary:e.salary,StartDate:e.start,EndDate:e.end,ResignationReason:e.reason,Benefits:e.benefits};}));
    insert_('Skills',[{ApplicantID:id,LanguageSkills:sk.language||{},ComputerSkills:sk.computer||{},DrivingSkills:sk.driving||{},OtherSkills:{activities:str_(sk.activities,1000)}}]);
    insert_('Family',[{ApplicantID:id,FamilyInformation:f.family||{}}]);
    insert_('Additional',[{ApplicantID:id,AdditionalInformation:pick_(x,['upcountry','upcountryReason','nightShift','nightShiftReason','overtime','overtimeReason','hasRelative','relativeName','relativeDept','relativeRelation','source','referrerName','referrerDept','referrerRelation'])}]);
    insert_('Consents',[{ApplicantID:id,ConsentVersion:CONSENT_VERSION,Application:'TRUE',SensitiveData:'TRUE',ThirdParty:'TRUE',Declaration:'TRUE',ConsentedAt:t}]);
    var nv=noticeForPublic_().version;
    insert_('PrivacyAcks',[{ApplicantID:id,NoticeVersion:nv,AckAt:t,Channel:'web-application'}]);
    if(c.futureConsent===true) insert_('ConsentLedger',[{RecordID:Utilities.getUuid(),ApplicantID:id,ConsentType:'FUTURE_POSITIONS',Action:'GIVEN',NoticeVersion:nv,Channel:'web-application',At:t,By:'applicant'}]);
    insert_('StatusHistory',[{ApplicantID:id,Status:STATUSES[0],Note:'',User:'applicant',Timestamp:t}]);
    // เขียน Applicants เป็นรายการสุดท้าย: แถวนี้คือหลักฐานว่าบันทึกครบ
    insert_('Applicants',[{ApplicantID:id,ApplicationDate:today_(),PositionID:job.PositionID,PositionName:job.PositionNameTH,FirstName:per.firstName,LastName:per.lastName,
      Phone:per.mobile,Email:per.email,ExpectedSalary:str_(f.expectedSalary,40),AvailableDate:str_(f.availableDate,20),ApplicationStatus:STATUSES[0],
      ResumeURL:urls.resume||'',PhotoURL:urls.photo||'',PDFURL:urls['application-form']||'',CreatedAt:t,UpdatedAt:t,Source:str_(x.source,60),Department:job.Department,FolderID:folder.getId(),RequestID:reqId}]);
    log_('applicant','SUBMIT_APPLICATION',id);
    return {id:id,job:job.PositionNameTH,name:per.firstName+' '+per.lastName,email:per.email,hasPdf:!!files.formPdf};
  });
  if(!result.duplicate) notify_(result);
  return {applicantId:result.id,submittedAt:now_()};
}
/** อีเมลไม่ใส่ข้อมูลอ่อนไหว และความล้มเหลวของอีเมลไม่ทำให้ใบสมัครหาย */
function notify_(r){
  try{
    var to=prop_('HR_EMAIL');
    if(to) MailApp.sendEmail(to,'[ALLIED-TEK] ใบสมัครใหม่ '+r.id,
      'เลขที่ใบสมัคร: '+r.id+'\nตำแหน่ง: '+r.job+'\nกรุณาเข้าระบบ HR เพื่อดูรายละเอียด\n'+(prop_('SITE_URL')||'')+'/admin');
    if(r.email) MailApp.sendEmail(r.email,'ALLIED-TEK ได้รับใบสมัครของคุณแล้ว ('+r.id+')',
      'เรียน คุณ'+r.name+'\n\nบริษัทได้รับใบสมัครตำแหน่ง '+r.job+' แล้ว\nเลขที่ใบสมัคร: '+r.id+'\n\nWe have received your application. Reference: '+r.id);
  }catch(e){ console.error('mail: '+e); withLock_(function(){ log_('system','EMAIL_FAILED',r.id); }); }
}

// ===== Admin.gs =====
function getApplicant_(id){
  var a=find_('Applicants','ApplicantID',String(id||''))[0];
  if(!a) fail_('ไม่พบผู้สมัคร'); return a;
}
function isOpen_(j){
  var t=today_();
  return j.Status==='Open' && (!j.OpenDate||j.OpenDate<=t) && (!j.CloseDate||j.CloseDate>=t);
}
function jobView_(j){
  return {id:j.PositionID,nameTH:j.PositionNameTH,nameEN:j.PositionNameEN,department:j.Department,description:j.JobDescription,
    qualifications:j.Qualifications,vacancies:j.Vacancies,openDate:j.OpenDate,closeDate:j.CloseDate,status:j.Status,location:j.Location,
    salary:j.SalaryRange,showSalary:j.ShowSalary==='TRUE',company:j.Company||'',companyName:companyNames_()[j.Company]||''};
}
function jobsCacheKey_(){ return 'jobs:'+today_(); }
function apiListJobs_(){
  if(inviteOnly_()) return [];
  // แคช 5 นาที: หน้าแรกไม่ต้องอ่านชีตทุกครั้ง; ล้างแคชเมื่อ HR แก้/ลบตำแหน่ง
  var cache=CacheService.getScriptCache(), hit=cache.get(jobsCacheKey_());
  if(hit){ try{ return JSON.parse(hit); }catch(e){} }
  var out=readAll_('JobPositions').filter(isOpen_).map(function(j){ var v=jobView_(j); if(!v.showSalary) v.salary=''; return v; });
  try{ cache.put(jobsCacheKey_(),JSON.stringify(out),300); }catch(e){ /* ใหญ่เกินแคช: ข้าม */ }
  return out;
}
function apiJobs_(){ return readAll_('JobPositions').map(function(j){ var v=jobView_(j); v.applyKey=applyKey_(j.PositionID); return v; }); }
function apiSaveJob_(d,user){
  if(!str_(d.nameTH)) fail_('กรุณากรอกชื่อตำแหน่ง');
  if(['Open','Closed','Draft'].indexOf(d.status)<0) fail_('สถานะไม่ถูกต้อง');
  if(d.openDate&&d.closeDate&&d.closeDate<d.openDate) fail_('วันปิดรับต้องไม่ก่อนวันเปิดรับ');
  return withLock_(function(){
    var j=d.id?find_('JobPositions','PositionID',d.id)[0]:null, isNew=!j;
    if(isNew){
      var n=Number(prop_('SEQ_JOB')||0)+1; props_().setProperty('SEQ_JOB',String(n));
      j={PositionID:'AT'+('00'+n).slice(-3),CreatedAt:now_()};
    }
    j.PositionNameTH=str_(d.nameTH,200); j.PositionNameEN=str_(d.nameEN,200); j.Department=str_(d.department,100);
    j.JobDescription=str_(d.description,5000); j.Qualifications=str_(d.qualifications,5000); j.Vacancies=String(Math.max(0,parseInt(d.vacancies,10)||0));
    j.OpenDate=str_(d.openDate,10); j.CloseDate=str_(d.closeDate,10); j.Status=d.status; j.Location=str_(d.location,100);
    if(d.company && COMPANY_CODES_.indexOf(d.company)<0) fail_('สังกัดไม่ถูกต้อง'); j.Company=str_(d.company,4);
    j.SalaryRange=str_(d.salary,100); j.ShowSalary=d.showSalary?'TRUE':'FALSE'; j.UpdatedAt=now_();
    if(isNew) insert_('JobPositions',[j]); else update_('JobPositions',j._row,j);
    CacheService.getScriptCache().remove(jobsCacheKey_());
    log_(user.username,'SAVE_JOB',j.PositionID); return jobView_(j);
  });
}
function apiDeleteJob_(d,user){
  return withLock_(function(){
    if(find_('Applicants','PositionID',d.id).length) fail_('มีผู้สมัครในตำแหน่งนี้แล้ว ให้เปลี่ยนสถานะเป็น Closed แทน');
    deleteWhere_('JobPositions','PositionID',d.id); CacheService.getScriptCache().remove(jobsCacheKey_()); log_(user.username,'DELETE_JOB',d.id); return true;
  });
}
function summary_(a,cm){
  cm=cm||companyMap_(); var nm=companyNames_();
  return {company:cm[a.PositionID]||'',companyName:nm[cm[a.PositionID]]||'',id:a.ApplicantID,date:a.ApplicationDate,positionId:a.PositionID,position:a.PositionName,department:a.Department,
    firstName:a.FirstName,lastName:a.LastName,phone:a.Phone,email:a.Email,status:a.ApplicationStatus,source:a.Source};
}
function apiDashboard_(d){
  var apps=readAll_('Applicants'), cm=companyMap_(); if(d&&d.company) apps=apps.filter(function(a){return cm[a.PositionID]===d.company;});
  var t=today_(), by=function(key){
    var m={}; apps.forEach(function(a){ var k=key(a)||'ไม่ระบุ'; m[k]=(m[k]||0)+1; }); return m; };
  return {total:apps.length, today:apps.filter(function(a){return a.ApplicationDate===t;}).length,
    openJobs:readAll_('JobPositions').filter(function(j){return isOpen_(j)&&(!d||!d.company||j.Company===d.company);}).length,
    companyBreakdown:(function(){ var nm=companyNames_(), m={}; readAll_('Applicants').forEach(function(a){ var k=nm[cm[a.PositionID]]||'ไม่ระบุสังกัด'; m[k]=(m[k]||0)+1; }); return m; })(), status:by(function(a){return a.ApplicationStatus;}),
    monthly:by(function(a){return a.ApplicationDate.slice(0,7);}), position:by(function(a){return a.PositionName;}),
    department:by(function(a){return a.Department;}), source:by(function(a){return a.Source;})};
}
/** ผู้สัมภาษณ์เห็นเฉพาะผู้สมัครในขั้นสัมภาษณ์ */
var INTERVIEW_STAGE_=['Interview Scheduled','Interviewed'];
function apiApplicants_(d,user){
  var list=readAll_('Applicants');
  if(user.role==='interviewer') list=list.filter(function(a){return INTERVIEW_STAGE_.indexOf(a.ApplicationStatus)>=0;});
  var cm=companyMap_(); return list.map(function(a){return summary_(a,cm);}).reverse();
}
function one_(name,id){ var r=find_(name,'ApplicantID',id); r.forEach(function(x){delete x._row;}); return r; }
function apiApplicant_(d,user){
  var a=getApplicant_(d.id), id=a.ApplicantID, hr=user.role!=='interviewer';
  if(!hr && INTERVIEW_STAGE_.indexOf(a.ApplicationStatus)<0) fail_('คุณไม่มีสิทธิ์ดูผู้สมัครรายนี้','FORBIDDEN');
  var res={summary:summary_(a),expectedSalary:a.ExpectedSalary,availableDate:a.AvailableDate,
    education:one_('Education',id),training:one_('Training',id),work:one_('WorkExperience',id),interviews:one_('Interview',id)};
  var sk=one_('Skills',id)[0]||{};
  res.skills={language:json_(sk.LanguageSkills,{}),computer:json_(sk.ComputerSkills,{}),driving:json_(sk.DrivingSkills,{}),activities:json_(sk.OtherSkills,{}).activities||''};
  if(hr){
    var per=one_('PersonalInformation',id)[0]||{}, s=one_('SensitiveData',id)[0]||{};
    res.personal=per; res.identity=json_(s.Identity,{}); res.health=json_(s.Health,{}); res.legal=json_(s.LegalHistory,{});
    res.emergency=one_('EmergencyContacts',id);
    res.family=json_((one_('Family',id)[0]||{}).FamilyInformation,{});
    res.extra=json_((one_('Additional',id)[0]||{}).AdditionalInformation,{});
    var pr=one_('Probation',id)[0]; res.probation=pr?json_(pr.Data,{}):{};
    res.history=one_('StatusHistory',id);
  }
  withLock_(function(){ log_(user.username,hr?'VIEW_APPLICANT_WITH_SENSITIVE':'VIEW_APPLICANT',id); });
  return res;
}
function apiSetStatus_(d,user){
  if(STATUSES.indexOf(d.status)<0) fail_('สถานะไม่ถูกต้อง');
  return withLock_(function(){
    var a=getApplicant_(d.id); a.ApplicationStatus=d.status; a.UpdatedAt=now_(); update_('Applicants',a._row,a);
    insert_('StatusHistory',[{ApplicantID:d.id,Status:d.status,Note:str_(d.note,2000),User:user.username,Timestamp:now_()}]);
    log_(user.username,'SET_STATUS:'+d.status,d.id); return true;
  });
}
function apiAddNote_(d,user){
  if(!str_(d.note)) fail_('กรุณากรอกหมายเหตุ');
  return withLock_(function(){
    var a=getApplicant_(d.id);
    insert_('StatusHistory',[{ApplicantID:d.id,Status:a.ApplicationStatus,Note:str_(d.note,2000),User:user.username,Timestamp:now_()}]);
    log_(user.username,'ADD_NOTE',d.id); return true;
  });
}
function apiSaveInterview_(d,user){
  if(['HR','Department'].indexOf(d.type)<0) fail_('ประเภทการสัมภาษณ์ไม่ถูกต้อง');
  if(user.role==='interviewer' && d.type!=='Department') fail_('คุณไม่มีสิทธิ์บันทึกส่วนนี้','FORBIDDEN');
  return withLock_(function(){
    var a=getApplicant_(d.id);
    if(user.role==='interviewer' && INTERVIEW_STAGE_.indexOf(a.ApplicationStatus)<0) fail_('คุณไม่มีสิทธิ์','FORBIDDEN');
    var row=find_('Interview','ApplicantID',d.id).filter(function(r){return r.InterviewType===d.type;})[0];
    var o={ApplicantID:d.id,InterviewType:d.type,Interviewer:str_(d.interviewer,200),InterviewDate:str_(d.date,10),InterviewComments:str_(d.comments,3000),
      CompetencyAssessment:pick_(d.competency||{},['knowledge','skills','attitude','proud','training','clarity','courage']),Result:str_(d.result,40),UpdatedBy:user.username,UpdatedAt:now_()};
    if(row) update_('Interview',row._row,o); else insert_('Interview',[o]);
    log_(user.username,'SAVE_INTERVIEW:'+d.type,d.id); return true;
  });
}
function apiSaveProbation_(d,user){
  return withLock_(function(){
    getApplicant_(d.id);
    var row=find_('Probation','ApplicantID',d.id)[0];
    var o={ApplicantID:d.id,Data:pick_(d.data||{},['position','department','section','wageType','dailyWage','monthlyWage','otherWage','startDate','noticeDate','endDate','confirmType','jobDescription']),UpdatedBy:user.username,UpdatedAt:now_()};
    if(row) update_('Probation',row._row,o); else insert_('Probation',[o]);
    log_(user.username,'SAVE_PROBATION',d.id); return true;
  });
}
/** บันทึก PDF ที่ HR สร้างใหม่ (รวมหน้า 5-6) */
function apiSaveFormPdf_(d,user){
  var a=getApplicant_(d.id), blob=checkFile_(d.file,'form','application-form');
  return withLock_(function(){
    var folder=DriveApp.getFolderById(a.FolderID), old=folder.getFilesByName('application-form.pdf');
    while(old.hasNext()) old.next().setTrashed(true);
    var row=getApplicant_(d.id); row.PDFURL=folder.createFile(blob).getUrl(); row.UpdatedAt=now_(); update_('Applicants',row._row,row);
    log_(user.username,'REGENERATE_PDF',d.id); return true;
  });
}
function removeApplicant_(id,who){
  var a=getApplicant_(id);
  DriveApp.getFolderById(a.FolderID).setTrashed(true);
  ['PersonalInformation','SensitiveData','EmergencyContacts','Education','Training','WorkExperience','Skills','Family','Additional','Interview','Probation','Consents','StatusHistory','Applicants']
    .forEach(function(s){ deleteWhere_(s,'ApplicantID',id); });
  anonymizeEvidence_(id);
  log_(who,'DELETE_APPLICANT',id);
}
/** หลักฐานการรับทราบ/ความยินยอมเก็บไว้ได้แต่ต้องไม่ระบุตัวบุคคล: แทนที่เลขใบสมัครด้วยค่าแฮชทางเดียว */
function anonymizeEvidence_(id){
  var anon='DELETED-'+hex_(Utilities.computeHmacSha256Signature(id,prop_('PEPPER'))).slice(0,12);
  ['PrivacyAcks','ConsentLedger'].forEach(function(s){
    find_(s,'ApplicantID',id).forEach(function(r){ r.ApplicantID=anon; update_(s,r._row,r); });
  });
}
function apiDeleteApplicant_(d,user){ return withLock_(function(){ removeApplicant_(d.id,user.username); return true; }); }
/** ตั้ง trigger รายวันเมื่อกำหนด RETENTION_MONTHS > 0 (ไม่ลบผู้ที่รับเข้าทำงาน) */
function purgeExpired(){
  var months=Number(prop_('RETENTION_MONTHS')||0); if(!months) return;
  var d=new Date(); d.setMonth(d.getMonth()-months);
  var limit=Utilities.formatDate(d,'Asia/Bangkok','yyyy-MM-dd');
  withLock_(function(){
    readAll_('Applicants').filter(function(a){return a.ApplicationStatus!=='Hired' && a.UpdatedAt.slice(0,10)<limit;})
      .slice(0,30).forEach(function(a){ removeApplicant_(a.ApplicantID,'retention'); });
  });
}

// ===== Pdpa.gs =====
/** ===== PDPA: Privacy Notice, Consent Ledger, Settings, Dashboard ===== */
var SETTING_KEYS_ = ['companyTH','companyEN','address','phone','email','hrEmail','dpoEmail','dsrChannel','deletionApprover',
  'retentionRejectedMonths','retentionWithdrawnMonths','retentionHiredMonths','retentionFutureConsentMonths','inviteOnly','company1','company2','company3'];
var PUBLIC_SETTING_KEYS_ = ['companyTH','companyEN','address','phone','email','dpoEmail','dsrChannel'];
/** โหมดลิงก์เชิญ: ค่าเริ่มต้นเปิด (ไม่แสดงตำแหน่งสาธารณะ ต้องมีลิงก์ที่มีรหัสจาก HR) */
function inviteOnly_(){ return settings_().inviteOnly!=='FALSE'; }
/** รหัสต่อท้ายลิงก์ของแต่ละตำแหน่ง: HMAC จากรหัสตำแหน่งกับ PEPPER เดาไม่ได้และไม่ต้องเก็บเพิ่ม */
function applyKey_(posId){ return hex_(Utilities.computeHmacSha256Signature('apply:'+posId,prop_('PEPPER'))).slice(0,16); }
function apiGetJob_(d){
  var j=find_('JobPositions','PositionID',str_(d.id,20))[0];
  if(!j||!isOpen_(j)||(inviteOnly_()&&str_(d.key,40)!==applyKey_(j.PositionID))) fail_('ลิงก์สมัครงานไม่ถูกต้องหรือปิดรับสมัครแล้ว / Invalid or closed application link');
  var v=jobView_(j); if(!v.showSalary) v.salary=''; return v;
}
/** สังกัด: C1-C3 ชื่อกำหนดใน PdpaSettings (company1-3) */
var COMPANY_CODES_=['C1','C2','C3'];
function companyNames_(){ var s=settings_(); return {C1:s.company1,C2:s.company2,C3:s.company3}; }
/** แผนที่ รหัสตำแหน่ง -> รหัสบริษัท สำหรับผู้สมัครทั้งหมด */
function companyMap_(){ var m={}; readAll_('JobPositions').forEach(function(j){ m[j.PositionID]=j.Company||''; }); return m; }
function settings_(){ var o={}; SETTING_KEYS_.forEach(function(k){o[k]='';}); readAll_('PdpaSettings').forEach(function(r){ if(o.hasOwnProperty(r.Key)) o[r.Key]=r.Value; }); return o; }
function noticeView_(n,withMeta){
  var v={version:n.Version,status:n.Status,effectiveDate:n.EffectiveDate,titleTH:n.TitleTH,bodyTH:n.BodyTH,titleEN:n.TitleEN,bodyEN:n.BodyEN};
  if(withMeta){ v.createdBy=n.CreatedBy; v.createdAt=n.CreatedAt; v.updatedAt=n.UpdatedAt; } return v;
}
/** ฉบับที่ใช้อยู่ (Active); ถ้ายังไม่เผยแพร่ ใช้ฉบับร่างล่าสุดและแจ้งว่า provisional */
function noticeForPublic_(){
  var all=readAll_('PrivacyNotices'), act=all.filter(function(n){return n.Status==='Active';}).pop();
  if(act) return Object.assign(noticeView_(act),{provisional:false});
  var d=all.pop();
  return d ? Object.assign(noticeView_(d),{version:d.Version+'-draft',provisional:true}) : {version:'NONE',provisional:true,titleTH:'',bodyTH:'',titleEN:'',bodyEN:''};
}
function apiPrivacy_(){
  var s=settings_(), pub={}; PUBLIC_SETTING_KEYS_.forEach(function(k){pub[k]=s[k];});
  return {notice:noticeForPublic_(),company:pub};
}
function apiNotices_(){ return readAll_('PrivacyNotices').map(function(n){return noticeView_(n,true);}).reverse(); }
function checkVersion_(v){ if(!/^\d{1,2}\.\d{1,2}$/.test(v)) fail_('เวอร์ชันต้องเป็นรูปแบบ 1.0'); }
/** สร้างฉบับใหม่ หรือแก้ฉบับร่างเท่านั้น (ฉบับที่เผยแพร่แล้วแก้ไม่ได้ ต้องออกเวอร์ชันใหม่) */
function apiSaveNotice_(d,user){
  var ver=str_(d.version,10); checkVersion_(ver);
  if(!str_(d.titleTH)||!str_(d.bodyTH)) fail_('กรุณากรอกหัวข้อและเนื้อหาภาษาไทย');
  return withLock_(function(){
    var n=find_('PrivacyNotices','Version',ver)[0], isNew=!n;
    if(n && n.Status!=='Draft') fail_('ประกาศที่เผยแพร่แล้วแก้ไขไม่ได้ กรุณาสร้างเวอร์ชันใหม่');
    n=n||{Version:ver,Status:'Draft',CreatedBy:user.username,CreatedAt:now_()};
    n.TitleTH=str_(d.titleTH,300); n.BodyTH=str_(d.bodyTH,30000); n.TitleEN=str_(d.titleEN,300); n.BodyEN=str_(d.bodyEN,30000);
    n.EffectiveDate=str_(d.effectiveDate,10); n.UpdatedAt=now_();
    if(isNew) insert_('PrivacyNotices',[n]); else update_('PrivacyNotices',n._row,n);
    log_(user.username,'SAVE_NOTICE',ver); return true;
  });
}
function apiPublishNotice_(d,user){
  return withLock_(function(){
    var n=find_('PrivacyNotices','Version',str_(d.version,10))[0];
    if(!n) fail_('ไม่พบประกาศ'); if(n.Status!=='Draft') fail_('เผยแพร่ได้เฉพาะฉบับร่าง');
    if(!n.BodyEN) fail_('กรุณากรอกเนื้อหาภาษาอังกฤษก่อนเผยแพร่');
    readAll_('PrivacyNotices').filter(function(x){return x.Status==='Active';}).forEach(function(x){ x.Status='Archived'; update_('PrivacyNotices',x._row,x); });
    n.Status='Active'; n.EffectiveDate=n.EffectiveDate||today_(); n.UpdatedAt=now_(); update_('PrivacyNotices',n._row,n);
    log_(user.username,'PUBLISH_NOTICE',n.Version); return true;
  });
}
function apiPdpaSettings_(){ return settings_(); }
function apiSavePdpaSettings_(d,user){
  return withLock_(function(){
    var cur=readAll_('PdpaSettings'), t=now_();
    SETTING_KEYS_.forEach(function(k){
      if(!d.hasOwnProperty(k)) return;
      var v=str_(d[k],1000);
      if(/Months$/.test(k) && v!=='' && !/^\d{1,3}$/.test(v)) fail_('ระยะเวลาเก็บต้องเป็นจำนวนเดือน (ตัวเลข)');
      var r=cur.filter(function(x){return x.Key===k;})[0];
      if(r){ if(r.Value!==v){ r.Value=v; r.UpdatedBy=user.username; r.UpdatedAt=t; update_('PdpaSettings',r._row,r); log_(user.username,'SAVE_SETTING:'+k,''); } }
      else if(v!==''){ insert_('PdpaSettings',[{Key:k,Value:v,UpdatedBy:user.username,UpdatedAt:t}]); log_(user.username,'SAVE_SETTING:'+k,''); }
    });
    return true;
  });
}
/** สถานะความยินยอมล่าสุดจาก ledger (append-only) */
function consentState_(ledger){
  var m={}; ledger.forEach(function(r){ if(r.ConsentType==='FUTURE_POSITIONS') m[r.ApplicantID]=r; }); return m;
}
function addMonths_(dateStr,m){
  var p=dateStr.slice(0,10).split('-'); var d=new Date(Number(p[0]),Number(p[1])-1+m,Number(p[2]));
  return Utilities.formatDate(d,'Asia/Bangkok','yyyy-MM-dd');
}
/** วันครบกำหนดเก็บ: ใช้เฉพาะเมื่อ HR ตั้งค่าเดือนไว้แล้ว (ไม่กำหนดค่าเอง) */
function expiry_(a,cons,s){
  var key=a.ApplicationStatus==='Hired'?'retentionHiredMonths':a.ApplicationStatus==='Rejected'?'retentionRejectedMonths':
    (cons&&cons.Action==='GIVEN')?'retentionFutureConsentMonths':'';
  if(a.ApplicationStatus==='Withdrawn') key='retentionWithdrawnMonths';
  var m=key&&s[key]; if(!m) return '';
  return addMonths_(a.UpdatedAt||a.CreatedAt,Number(m));
}
function pdpaRows_(){
  var s=settings_(), acks={}, cons=consentState_(readAll_('ConsentLedger'));
  readAll_('PrivacyAcks').forEach(function(r){acks[r.ApplicantID]=r;});
  var cm=companyMap_(), nm=companyNames_();
  return readAll_('Applicants').map(function(a){
    var k=acks[a.ApplicantID], c=cons[a.ApplicantID];
    return {companyName:nm[cm[a.PositionID]]||'',id:a.ApplicantID,name:a.FirstName+' '+a.LastName,position:a.PositionName,status:a.ApplicationStatus,
      noticeVersion:k?k.NoticeVersion:'',ackStatus:k?'Acknowledged':'Not recorded',ackAt:k?k.AckAt:'',
      consentStatus:c?(c.Action==='GIVEN'?'Given':'Withdrawn'):'Not given',consentAt:c&&c.Action==='GIVEN'?c.At:'',withdrawnAt:c&&c.Action==='WITHDRAWN'?c.At:'',
      expiry:expiry_(a,c,s)};
  });
}
function apiPdpaRecords_(d,user){
  var q=str_(d.q,80).toLowerCase(), rows=pdpaRows_();
  if(q) rows=rows.filter(function(r){return r.id.toLowerCase().indexOf(q)>=0||r.name.toLowerCase().indexOf(q)>=0;});
  withLock_(function(){ log_(user.username,'VIEW_PDPA_RECORDS',q?'search':''); });
  return rows.reverse().slice(0,300);
}
function apiPdpaDashboard_(d,user){
  var rows=pdpaRows_(), t=today_(), soon=addMonths_(t,0), in30=Utilities.formatDate(new Date(Date.now()+30*86400000),'Asia/Bangkok','yyyy-MM-dd');
  var deleted=readAll_('SystemLogs').filter(function(l){return l.Action==='DELETE_APPLICANT';}).length;
  return {total:rows.length,
    acknowledged:rows.filter(function(r){return r.ackStatus==='Acknowledged';}).length,
    consentGiven:rows.filter(function(r){return r.consentStatus==='Given';}).length,
    consentNotGiven:rows.filter(function(r){return r.consentStatus!=='Given';}).length,
    dsrPending:0, // เฟส 2
    nearExpiry:rows.filter(function(r){return r.expiry && r.expiry>t && r.expiry<=in30;}).length,
    expired:rows.filter(function(r){return r.expiry && r.expiry<=t;}).length,
    deleted:deleted, retentionConfigured:['retentionRejectedMonths','retentionWithdrawnMonths','retentionHiredMonths','retentionFutureConsentMonths'].some(function(k){return !!settings_()[k];}),
    activeNotice:noticeForPublic_().version,
    recent:rows.slice(-8).reverse()};
}
function apiConsentHistory_(d,user){
  var id=str_(d.id,30);
  var res={acks:find_('PrivacyAcks','ApplicantID',id).map(function(r){return {version:r.NoticeVersion,at:r.AckAt,channel:r.Channel};}),
    ledger:find_('ConsentLedger','ApplicantID',id).map(function(r){return {type:r.ConsentType,action:r.Action,version:r.NoticeVersion,channel:r.Channel,at:r.At,by:r.By};})};
  withLock_(function(){ log_(user.username,'VIEW_CONSENT_HISTORY',id); });
  return res;
}
/** HR บันทึกการให้/ถอนความยินยอมตามคำขอของผู้สมัคร: เพิ่มแถวใหม่เสมอ ไม่แก้ของเดิม */
function apiRecordConsent_(d,user){
  if(['GIVEN','WITHDRAWN'].indexOf(d.action)<0) fail_('การดำเนินการไม่ถูกต้อง');
  var ch=str_(d.channel,40); if(!ch) fail_('กรุณาระบุช่องทางที่ได้รับคำขอ');
  return withLock_(function(){
    getApplicant_(d.id);
    insert_('ConsentLedger',[{RecordID:Utilities.getUuid(),ApplicantID:d.id,ConsentType:'FUTURE_POSITIONS',Action:d.action,NoticeVersion:noticeForPublic_().version,Channel:'hr-'+ch,At:now_(),By:user.username}]);
    log_(user.username,'CONSENT_'+d.action,d.id); return true;
  });
}

// ===== PdpaSeed.gs =====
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

// ===== Setup.gs =====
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

