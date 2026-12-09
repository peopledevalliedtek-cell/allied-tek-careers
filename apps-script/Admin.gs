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
