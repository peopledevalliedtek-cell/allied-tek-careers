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
