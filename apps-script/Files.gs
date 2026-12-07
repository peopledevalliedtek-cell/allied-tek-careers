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
