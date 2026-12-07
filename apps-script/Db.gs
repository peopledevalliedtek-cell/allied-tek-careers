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
