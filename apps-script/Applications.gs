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
