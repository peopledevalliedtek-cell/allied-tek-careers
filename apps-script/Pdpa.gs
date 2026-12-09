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
