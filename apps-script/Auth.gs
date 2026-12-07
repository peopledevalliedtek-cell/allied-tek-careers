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
