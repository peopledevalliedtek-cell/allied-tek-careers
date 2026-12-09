import sys, base64, re
from playwright.sync_api import sync_playwright, expect
B='http://localhost:4173'; import os; os.makedirs('out',exist_ok=True)
from PIL import Image, ImageDraw
im=Image.new('RGB',(300,400),(90,120,160)); ImageDraw.Draw(im).ellipse((80,60,220,220),fill=(240,200,170)); im.save('out/photo.jpg')
open('out/resume.pdf','wb').write(b'%PDF-1.4 test')
errors=[]
def watch(p): p.on('pageerror',lambda e:errors.append(str(e))); p.on('console',lambda m: m.type=='error' and errors.append(m.text)); p.on('dialog',lambda d:d.accept())
FILL='''() => { const set=(el,v)=>{const proto=Object.getPrototypeOf(el); Object.getOwnPropertyDescriptor(proto,'value').set.call(el,v); el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))};
 document.querySelectorAll('details').forEach(d=>d.open=true);
 for(const el of document.querySelectorAll('form input, form select, form textarea')){
  if(el.type==='file'||el.getAttribute('aria-hidden'))continue;
  const l=el.closest('label')?.innerText||'';
  if(el.type==='checkbox'){ if(!el.checked) el.click(); continue;}
  if(el.tagName==='SELECT'){ set(el, el.options[Math.min(1,el.options.length-1)].value); continue;}
  let v= el.type==='number'?'12' : el.type==='date'?'1995-03-15' : el.type==='month'?'2020-05' : el.type==='email'?'a@example.com' : l.includes('บัตรประจำตัว')||l.includes('บัตรประชาชน')?'1101700230708' : l.includes('มือถือ')?'0812345678' : l.includes('English')?'Somchai' : 'ทดสอบข้อมูล';
  set(el,v);
 }}'''
with sync_playwright() as pw:
    br=pw.chromium.launch()
    # HR: เปลี่ยนรหัส สร้างตำแหน่ง สร้าง QR
    hr=br.new_page(viewport={'width':1280,'height':900}); watch(hr)
    hr.goto(B+'/admin'); hr.get_by_label('ชื่อผู้ใช้').fill('admin'); hr.get_by_label('รหัสผ่าน').fill('TempPass12345'); hr.get_by_role('button',name='เข้าสู่ระบบ').click()
    hr.get_by_label('รหัสผ่านเดิม').fill('TempPass12345'); hr.get_by_label('รหัสผ่านใหม่').fill('NewPass123456'); hr.get_by_role('button',name='บันทึก').click()
    hr.get_by_role('button',name='ตำแหน่งงาน').click(); hr.get_by_role('button',name='+ เพิ่มตำแหน่งงาน').click()
    hr.get_by_label('ชื่อตำแหน่ง (ไทย)').fill('วิศวกรฝ่ายผลิต'); hr.get_by_label('แผนก').fill('ผลิต'); hr.get_by_label('สถานะ').select_option('Open'); hr.get_by_label('รายละเอียดงาน').fill('ดูแลกระบวนการผลิต')
    hr.get_by_role('button',name='บันทึก').click(); hr.get_by_role('button',name='QR Code').click(); expect(hr.get_by_alt_text('QR AT001')).to_be_visible()
    link=hr.locator('p.break-all').first.inner_text(); assert 'k=' in link; KEY=link.split('k=')[1].strip()
    # ผู้สมัครบนมือถือ
    m=br.new_page(viewport={'width':390,'height':844},has_touch=True); watch(m)
    m.goto(B+'/'); m.get_by_text('ลิงก์ที่ได้รับจากฝ่ายบุคคลเท่านั้น').wait_for(); m.screenshot(path='out/m-home.png')
    m.goto(B+'/apply?position=AT001'); expect(m.get_by_test_id('invalid-link')).to_be_visible()
    m.goto(B+'/apply?position=AT001&k=wrongwrongwrong1'); expect(m.get_by_test_id('invalid-link')).to_be_visible()
    m.goto(B+'/apply?position=AT001&k='+KEY); expect(m.get_by_label('ตำแหน่งที่ต้องการสมัคร')).to_have_value('AT001')
    nxt=lambda: m.get_by_role('button',name='ถัดไป').click()
    nxt(); expect(m.locator('form')).to_contain_text('ข้อมูลการสมัคร')  # ฟอร์มว่างต้องไม่ผ่าน
    m.evaluate(FILL); m.get_by_label('ตำแหน่งที่ต้องการสมัคร').select_option('AT001'); m.get_by_test_id('photo').set_input_files('out/photo.jpg'); m.wait_for_timeout(300)
    overflow=lambda: m.evaluate('document.documentElement.scrollWidth - innerWidth')
    assert overflow()<=0, overflow(); m.screenshot(path='out/m-step1.png'); nxt()
    expect(m.locator('form')).to_contain_text('ประวัติการศึกษา')
    for i in range(3): m.get_by_role('button',name='เพิ่มรายการ การอบรม').click()
    m.evaluate(FILL); assert overflow()<=0; nxt()
    for i in range(3): m.get_by_role('button',name='เพิ่มรายการ งาน').click()
    m.evaluate(FILL); assert overflow()<=0; nxt()
    m.get_by_role('button',name='เพิ่มรายการ พี่น้อง').click(); m.get_by_role('button',name='เพิ่มรายการ บุตร').click()
    m.evaluate(FILL); assert overflow()<=0; nxt()
    m.get_by_test_id('resume').set_input_files('out/resume.pdf')
    for k in ['application','sensitive','thirdParty','declaration','privacyAck']: m.get_by_test_id(k).check()
    m.get_by_test_id('futureConsent').uncheck()
    c=m.get_by_label('signature'); c.scroll_into_view_if_needed(); b=c.bounding_box()
    m.mouse.move(b['x']+20,b['y']+50); m.mouse.down()
    for i in range(1,12): m.mouse.move(b['x']+20+i*22,b['y']+50+(i%3)*14)
    m.mouse.up(); assert overflow()<=0
    m.get_by_role('button',name='ยืนยันการสมัคร').click(); m.get_by_test_id('appid').wait_for(timeout=60000)
    print('APPID',m.get_by_test_id('appid').inner_text()); m.screenshot(path='out/m-done.png')
    for name,fn in [('ดาวน์โหลดใบสมัคร PDF','out/form.pdf'),('ดาวน์โหลดใบแนบ','out/annex.pdf')]:
        with m.expect_download() as d: m.get_by_role('button',name=name).click()
        d.value.save_as(fn)
    # HR จัดการผู้สมัคร
    hr.get_by_role('button',name='Dashboard').click(); expect(hr.get_by_test_id('ผู้สมัครทั้งหมด')).to_have_text('1'); hr.screenshot(path='out/hr-dash.png',full_page=True)
    hr.get_by_role('button',name='PDPA',exact=True).click(); expect(hr.get_by_test_id('p-รับทราบประกาศ')).to_have_text('1'); expect(hr.get_by_test_id('p-ไม่ได้ให้ความยินยอมเพิ่มเติม')).to_have_text('1'); hr.screenshot(path='out/hr-pdpa.png',full_page=True)
    hr.get_by_role('tab',name='ประวัติรายบุคคล').click(); hr.get_by_role('cell',name=re.compile('^ATK-')).first.click(); expect(hr.get_by_text('การรับทราบประกาศ')).to_be_visible(); hr.screenshot(path='out/hr-pdpa-rec.png',full_page=True)
    hr.get_by_role('tab',name='ประกาศความเป็นส่วนตัว').click(); expect(hr.get_by_text('v1.0').first).to_be_visible()
    hr.get_by_role('button',name='ผู้สมัคร',exact=True).click(); hr.get_by_role('button',name=re.compile('ATK-')).click()
    hr.get_by_label('สถานะ').select_option('Interview Scheduled'); hr.get_by_role('button',name='บันทึกสถานะ / หมายเหตุ').click(); expect(hr.get_by_text('Interview Scheduled').first).to_be_visible()
    hr.get_by_label('ความเห็นผู้สัมภาษณ์ (ตรวจสอบประวัติ พฤติกรรมการทำงาน ฯลฯ)').fill('ประวัติการทำงานดี มาตรงเวลา ' * 5)
    hr.get_by_label('ผู้สัมภาษณ์',exact=True).first.fill('คุณเอชอาร์'); hr.get_by_label('วันที่',exact=True).first.fill('2026-12-10')
    hr.get_by_role('button',name='บันทึกผลสัมภาษณ์').first.click(); expect(hr.get_by_role('status')).to_have_text('บันทึกแล้ว')
    hr.get_by_label('วันที่เริ่มปฏิบัติงาน').fill('2027-01-04'); hr.get_by_label('ตำแหน่งงาน',exact=True).fill('วิศวกร'); hr.get_by_label('ประเภทค่าจ้าง').select_option('monthly')
    hr.get_by_role('button',name='บันทึกส่วนที่ 4').click(); expect(hr.get_by_role('status')).to_have_text('บันทึกแล้ว'); hr.wait_for_timeout(500)
    with hr.expect_download(timeout=60000) as d: hr.get_by_role('button',name='สร้าง PDF ใหม่').click()
    d.value.save_as('out/form-hr.pdf')
    with hr.expect_download() as d: hr.get_by_role('button',name='Resume').click()
    assert open(d.value.path(),'rb').read().startswith(b'%PDF')
    pv=br.new_page(viewport={'width':390,'height':844}); watch(pv); pv.goto(B+'/privacy'); expect(pv.get_by_test_id('privacy-page')).to_be_visible(); pv.screenshot(path='out/privacy.png',full_page=True)
    t=br.new_page(viewport={'width':820,'height':1180}); watch(t); t.goto(B+'/'); t.wait_for_timeout(800); t.screenshot(path='out/t-home.png')
    hr.goto(B+'/'); hr.wait_for_timeout(800); hr.screenshot(path='out/d-home.png')
    br.close()
print('ERRORS',errors)
