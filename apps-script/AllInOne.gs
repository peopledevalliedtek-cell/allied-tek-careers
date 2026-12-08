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
  JobPositions: ['PositionID','PositionNameTH','PositionNameEN','Department','JobDescription','Qualifications','Vacancies','OpenDate','CloseDate','Status','Location','SalaryRange','ShowSalary','CreatedAt','UpdatedAt'],
  Interview: ['ApplicantID','InterviewType','Interviewer','InterviewDate','InterviewComments','CompetencyAssessment','Result','UpdatedBy','UpdatedAt'],
  Probation: ['ApplicantID','Data','UpdatedBy','UpdatedAt'],
  Consents: ['ApplicantID','ConsentVersion','Application','SensitiveData','ThirdParty','Declaration','ConsentedAt'],
  StatusHistory: ['ApplicantID','Status','Note','User','Timestamp'],
  Users: ['Username','DisplayName','Role','Salt','PasswordHash','Active','MustChange'],
  SystemLogs: ['LogID','User','Action','RecordID','Timestamp']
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

var PUBLIC_ = { listJobs:apiListJobs_, submit:apiSubmit_, login:apiLogin_ };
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
  var job=find_('JobPositions','PositionID',str_(f.positionId,20))[0];
  if(!job||!isOpen_(job)) fail_('ตำแหน่งงานนี้ปิดรับสมัครแล้ว');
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
    salary:j.SalaryRange,showSalary:j.ShowSalary==='TRUE'};
}
function jobsCacheKey_(){ return 'jobs:'+today_(); }
function apiListJobs_(){
  // แคช 5 นาที: หน้าแรกไม่ต้องอ่านชีตทุกครั้ง; ล้างแคชเมื่อ HR แก้/ลบตำแหน่ง
  var cache=CacheService.getScriptCache(), hit=cache.get(jobsCacheKey_());
  if(hit){ try{ return JSON.parse(hit); }catch(e){} }
  var out=readAll_('JobPositions').filter(isOpen_).map(function(j){ var v=jobView_(j); if(!v.showSalary) v.salary=''; return v; });
  try{ cache.put(jobsCacheKey_(),JSON.stringify(out),300); }catch(e){ /* ใหญ่เกินแคช: ข้าม */ }
  return out;
}
function apiJobs_(){ return readAll_('JobPositions').map(jobView_); }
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
function summary_(a){
  return {id:a.ApplicantID,date:a.ApplicationDate,positionId:a.PositionID,position:a.PositionName,department:a.Department,
    firstName:a.FirstName,lastName:a.LastName,phone:a.Phone,email:a.Email,status:a.ApplicationStatus,source:a.Source};
}
function apiDashboard_(){
  var apps=readAll_('Applicants'), t=today_(), by=function(key){
    var m={}; apps.forEach(function(a){ var k=key(a)||'ไม่ระบุ'; m[k]=(m[k]||0)+1; }); return m; };
  return {total:apps.length, today:apps.filter(function(a){return a.ApplicationDate===t;}).length,
    openJobs:readAll_('JobPositions').filter(isOpen_).length, status:by(function(a){return a.ApplicationStatus;}),
    monthly:by(function(a){return a.ApplicationDate.slice(0,7);}), position:by(function(a){return a.PositionName;}),
    department:by(function(a){return a.Department;}), source:by(function(a){return a.Source;})};
}
/** ผู้สัมภาษณ์เห็นเฉพาะผู้สมัครในขั้นสัมภาษณ์ */
var INTERVIEW_STAGE_=['Interview Scheduled','Interviewed'];
function apiApplicants_(d,user){
  var list=readAll_('Applicants');
  if(user.role==='interviewer') list=list.filter(function(a){return INTERVIEW_STAGE_.indexOf(a.ApplicationStatus)>=0;});
  return list.map(summary_).reverse();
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
  log_(who,'DELETE_APPLICANT',id);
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

