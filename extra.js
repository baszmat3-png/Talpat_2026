/* ============ ميزات إضافية: السجل، الجملة (ZIP)، محرر النماذج، الاستخراج من صورة، PWA ============ */
(function(){
'use strict';
const AI_FALLBACK_BASES=['https://talpat-production.up.railway.app'];
const el=id=>document.getElementById(id);

/* ---------- إشعار ---------- */
window.toast=function(t,ok){
  const e=el('toast');e.textContent=t;e.className=ok?'ok':'';e.style.display='block';
  clearTimeout(window._tt);window._tt=setTimeout(()=>{e.style.display='none'},3200);
};

/* ---------- إعدادات محفوظة ---------- */
(function initSettings(){
  el('docNo').value=store.get('docNo','');
  ['docAuto','hijri','fixH'].forEach(id=>{el(id).checked=store.get(id,'')==='1';el(id).addEventListener('change',()=>store.set(id,el(id).checked?'1':''))});
  el('docNo').addEventListener('input',()=>store.set('docNo',el('docNo').value));
  el('fixH').addEventListener('change',()=>refresh());
  el('docAuto').addEventListener('change',()=>{if(el('docAuto').checked&&!el('docNo').value.trim()){el('docNo').value='1';store.set('docNo','1');refreshFooter()}});
})();
const toEn=s=>String(s).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
function bumpDocNo(){
  const v=el('docNo').value.trim(),m=v.match(/^(.*?)([0-9٠-٩]+)$/);
  if(!m)return;
  const n=parseInt(toEn(m[2]),10)+1,ns=/[٠-٩]/.test(m[2])?toAr(String(n)):String(n);
  el('docNo').value=m[1]+ns;store.set('docNo',el('docNo').value);refreshFooter();
}

/* ---------- السجل ---------- */
const HK='hist';
const hist=()=>{try{const a=JSON.parse(store.get(HK,'[]'));return Array.isArray(a)?a:[]}catch(e){return[]}};
function snap(over){
  const t=cur(),ex={};
  t.f.forEach(f=>{const e=el('f_'+f.k);if(e)ex[f.k]=e.value});
  return Object.assign({ts:Date.now(),tid:t.id,title:t.ps||t.subj,name:el('name').value.trim(),fem:gender()==='f',
    ent:el('ent').value,office:getOffice(),opening:el('opening').value,ex,att:el('att').value,
    tbl:tbl.on?{on:true,cols:tbl.cols.slice(),rows:tbl.rows.map(r=>r.slice()),sep:tbl.sep,intro:tbl.intro}:null,
    docNo:el('docNo').value,date:el('date').value},over||{});
}
function saveHist(over){
  const a=hist();a.unshift(snap(over));a.splice(60);
  store.set(HK,JSON.stringify(a));renderHist();
}
window.afterOutput=function(){
  try{saveHist()}catch(e){}
  if(el('docAuto').checked)bumpDocNo();
};
function restoreHist(i){
  const h=hist()[i];if(!h)return;
  const t=T.find(x=>x.id===h.tid);
  if(!t){say('النموذج المحفوظ لم يعد موجوداً');return}
  el('tplSearch').value='';buildList('');el('tpl').value=h.tid;applyTemplate();
  el('name').value=h.name||'';(h.fem?el('gf'):el('gm')).checked=true;
  if(h.ent!=null){el('ent').value=h.ent;setOffice(h.office)}
  if(h.opening!=null&&[...el('opening').options].some(o=>o.value===h.opening))el('opening').value=h.opening;
  Object.keys(h.ex||{}).forEach(k=>{const e=el('f_'+k);if(e)e.value=h.ex[k]});
  if(t.att!==undefined)el('att').value=h.att||'';
  if(h.tbl){tbl.on=true;tbl.cols=h.tbl.cols.slice();tbl.rows=h.tbl.rows.map(r=>r.slice());tbl.sep=!!h.tbl.sep;tbl.intro=h.tbl.intro||'';
    el('tblSep').checked=tbl.sep;el('tblIntro').value=tbl.intro;normRows();renderTbl()}
  if(h.docNo!=null)el('docNo').value=h.docNo;
  if(h.date)el('date').value=h.date;
  if(h.bulk)el('bulkNames').value=h.bulk;
  refresh();say('تم فتح الكتاب من السجل — عدّل ما تشاء ثم اطبع أو نزّل',true);
  window.scrollTo({top:0,behavior:'smooth'});
}
function renderHist(){
  const a=hist(),box=el('histList');
  el('histSum').textContent='🕘 سجل الكتب السابقة'+(a.length?' ('+toAr(a.length)+')':'');
  if(!a.length){box.innerHTML='<div class="hint">لا توجد كتب محفوظة بعد. يُحفظ الكتاب تلقائياً عند الطباعة أو التنزيل أو النسخ.</div>';return}
  box.innerHTML=a.map((h,i)=>{
    const d=new Date(h.ts),when=d.toLocaleDateString('ar-IQ')+' '+d.toLocaleTimeString('ar-IQ',{hour:'2-digit',minute:'2-digit'});
    return `<div class="hitem"><div><b>${esc(h.title)}${h.name?' — '+esc(h.name):''}${h.batch?' (دفعة '+toAr(h.batch)+' كتاب)':''}</b><small>${esc(when)}${h.docNo?' · العدد '+esc(toAr(h.docNo)):''}</small></div>
      <div style="display:flex;gap:6px"><button data-o="${i}" type="button">فتح</button><button class="d" data-x="${i}" type="button">حذف</button></div></div>`;
  }).join('')+'<div class="mini"><button type="button" id="histClr">مسح السجل كله</button></div>';
}
el('histList').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.o!=null)restoreHist(+b.dataset.o);
  else if(b.dataset.x!=null){const a=hist();a.splice(+b.dataset.x,1);store.set(HK,JSON.stringify(a));renderHist()}
  else if(b.id==='histClr'){if(confirm('مسح كل السجل؟')){store.set(HK,'[]');renderHist()}}
});
renderHist();

/* ---------- ZIP بسيط (بدون ضغط) ---------- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=CRC_T[(c^u8[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function makeZip(files){
  const enc=new TextEncoder(),chunks=[],cd=[];let off=0;
  const dt=new Date(),dtime=((dt.getHours()<<11)|(dt.getMinutes()<<5)|(dt.getSeconds()>>1))&0xffff,
    ddate=(((dt.getFullYear()-1980)<<9)|((dt.getMonth()+1)<<5)|dt.getDate())&0xffff;
  files.forEach(f=>{
    const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length;
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,0,true);
    lh.setUint16(10,dtime,true);lh.setUint16(12,ddate,true);lh.setUint32(14,crc,true);lh.setUint32(18,sz,true);lh.setUint32(22,sz,true);
    lh.setUint16(26,nm.length,true);lh.setUint16(28,0,true);
    chunks.push(new Uint8Array(lh.buffer),nm,f.data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);
    ch.setUint16(12,dtime,true);ch.setUint16(14,ddate,true);ch.setUint32(16,crc,true);ch.setUint32(20,sz,true);ch.setUint32(24,sz,true);
    ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
    cd.push(new Uint8Array(ch.buffer),nm);
    off+=30+nm.length+sz;
  });
  const cdSize=cd.reduce((a,b)=>a+b.length,0),end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,cdSize,true);end.setUint32(16,off,true);
  return new Blob([...chunks,...cd,new Uint8Array(end.buffer)],{type:'application/zip'});
}
window.makeZip=makeZip;

/* ---------- الجملة ---------- */
function parseBulk(){
  return el('bulkNames').value.split('\n').map(x=>x.trim()).filter(Boolean).map(l=>{
    const m=l.match(/^(.*?)\s*[|｜]\s*([فم])\s*$/);
    return m?{n:m[1].trim(),f:m[2]==='ف'}:{n:l,f:gender()==='f'};
  });
}
function bulkInfo(){
  const t=cur(),n=parseBulk().length;
  el('bulkInfo').textContent=t.name==='none'?'هذا النموذج بلا اسم (قائمة)، اختر نموذجاً يحتاج اسماً.':(n?'عدد الأسماء: '+toAr(n):'');
}
async function runBulk(kind){
  const t=cur(),list=parseBulk();
  if(t.name==='none'){say('هذا النموذج بلا اسم، اختر نموذجاً يحتاج اسماً');return}
  if(!list.length){say('اكتب اسماً واحداً على الأقل');return}
  if(list.length>150){say('الحد الأقصى ١٥٠ اسماً في المرة الواحدة');return}
  const keepName=el('name').value,keepFem=gender()==='f',keepNo=el('docNo').value;
  const files=[],secs=[],pad=n=>String(n).padStart(2,'0');
  let ok=true;
  try{
    for(let i=0;i<list.length;i++){
      const it=list[i];
      el('name').value=it.n;(it.f?el('gf'):el('gm')).checked=true;
      if(el('docAuto').checked&&i>0)bumpDocNo();
      refresh();
      if(!check()){ok=false;break}
      if(kind==='zip'){const r=await buildDocBlob();files.push({name:pad(i+1)+' - '+r.fname+'.docx',data:new Uint8Array(await r.blob.arrayBuffer())})}
      else await buildDocBlob({collect:secs});
      say('جارٍ الإنشاء '+(i+1)+' من '+list.length+'…');
      await new Promise(r=>setTimeout(r));
    }
    if(ok){
      const title=(t.ps||t.subj)+' - '+list.length+' كتاب';
      if(kind==='zip')saveBlob(makeZip(files),title.replace(/[\\/:*?"<>|]/g,' ')+'.zip');
      else saveBlob(await packSections(secs,t.ps||t.subj),title.replace(/[\\/:*?"<>|]/g,' ')+'.docx');
      say('تم إنشاء '+toAr(list.length)+' كتاب ✓',true);
      bumpUse(t.id);
    }
  }catch(e){say(e.message||'تعذر إنشاء الدفعة');ok=false}
  const lastNo=el('docNo').value;
  el('name').value=keepName;(keepFem?el('gf'):el('gm')).checked=true;
  if(ok){saveHist({name:list[0].n,batch:list.length,bulk:el('bulkNames').value,docNo:keepNo});if(el('docAuto').checked){el('docNo').value=lastNo;bumpDocNo()}}
  else el('docNo').value=keepNo;
  refresh();
}
el('bulkZip').onclick=()=>runBulk('zip');
el('bulkOne').onclick=()=>runBulk('one');
el('bulkNames').addEventListener('input',bulkInfo);
el('bulkBox').addEventListener('toggle',bulkInfo);
el('tpl').addEventListener('change',bulkInfo);

/* ---------- PDF ---------- */
function pdfAction(){say('في نافذة الطباعة اختر «حفظ بصيغة PDF» كوجهة الطباعة',true);doPrint()}
el('pdf').onclick=el('pdf2').onclick=pdfAction;

/* ---------- الذكاء الاصطناعي / OCR ---------- */
async function aiBase(){
  const bases=['',...AI_FALLBACK_BASES];
  for(const b of bases){
    try{
      const r=await fetch(b+'/api/health',{cache:'no-store'});
      if(!r.ok)continue;
      const j=await r.json();
      if(j&&j.ai)return b;
    }catch(e){}
  }
  return null;
}
async function callAI(base,payload,retried){
  const r=await fetch(base+'/api/extract',{method:'POST',headers:{'content-type':'application/json','x-access-code':store.get('acode','')},body:JSON.stringify(payload)});
  if(r.status===401&&!retried){
    const c=prompt('أدخل رمز الدخول لخدمة الاستخراج:');
    if(c){store.set('acode',c.trim());return callAI(base,payload,true)}
    throw new Error('مطلوب رمز دخول');
  }
  let j;try{j=await r.json()}catch(e){throw new Error('رد غير صالح من الخادم')}
  if(!r.ok||j.error)throw new Error(j.error||('خطأ '+r.status));
  return j;
}
function loadScript(src){
  return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('تعذر تحميل أداة القراءة الضوئية (تحتاج اتصالاً بالإنترنت)'));document.head.appendChild(s)});
}
async function ocr(imgs,onProg){
  if(!window.Tesseract)await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
  let all='';
  for(let i=0;i<imgs.length;i++){
    const r=await Tesseract.recognize(imgs[i],'ara',{logger:m=>{if(m.status==='recognizing text'&&onProg)onProg('قراءة الصورة '+(i+1)+' من '+imgs.length+': '+Math.round(m.progress*100)+'%')}});
    all+='\n'+r.data.text;
  }
  return all;
}
async function shrink(file,max){
  max=max||1700;
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('تعذر فتح الصورة'));i.src=url});
    const sc=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*sc);c.height=Math.round(img.naturalHeight*sc);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',0.86);
  }finally{URL.revokeObjectURL(url)}
}

/* ---------- نافذة النماذج ---------- */
const dlg=el('dlg'),dB=el('dlgBody');
const entNames=()=>ENTS.map(e=>e.n);
function openDlg(html){dB.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function dmsg(t,cls){const m=el('dmsg');if(m){m.textContent=t||'';m.className='dmsg '+(cls||'')}}
/* ---------- النماذج المشتركة (تظهر لجميع المستخدمين) ---------- */
let SBASE;
async function sharedBase(){
  if(SBASE!==undefined)return SBASE;
  for(const b of ['',...AI_FALLBACK_BASES]){
    try{const r=await fetch(b+'/api/health',{cache:'no-store'});if(!r.ok)continue;const j=await r.json();if(j&&j.shared){SBASE=b;return b}}catch(e){}
  }
  return null;
}
function ownerTok(){let t=store.get('otok','');if(!t||t.length<16){t=Array.from(crypto.getRandomValues(new Uint8Array(18)),x=>x.toString(16).padStart(2,'0')).join('');store.set('otok',t)}return t}
const ownedIds=()=>{try{const a=JSON.parse(store.get('ownedTpl','[]'));return Array.isArray(a)?a:[]}catch(e){return[]}};
const addOwned=id=>{const a=ownedIds();if(!a.includes(id)){a.push(id);store.set('ownedTpl',JSON.stringify(a))}};
const isAdm=()=>!!store.get('adm','');
function shHeaders(extra){const h={'content-type':'application/json','x-owner-token':ownerTok(),'x-access-code':store.get('acode','')};if(isAdm())h['x-admin-code']=store.get('adm','');return Object.assign(h,extra||{})}
async function publishSpec(spec){
  const b=await sharedBase();if(b===null)return {ok:false,error:'الخادم غير متاح'};
  try{
    const r=await fetch(b+'/api/templates',{method:'POST',headers:shHeaders(),body:JSON.stringify({spec})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok||j.error)return {ok:false,status:r.status,error:j.error||('خطأ '+r.status)};
    addOwned(j.spec.id);
    return {ok:true,spec:j.spec};
  }catch(e){return {ok:false,error:'تعذر الاتصال بالخادم'}}
}
async function unpublish(id){
  const b=await sharedBase();if(b===null)return {ok:false,error:'الخادم غير متاح'};
  try{
    const r=await fetch(b+'/api/templates/'+encodeURIComponent(id),{method:'DELETE',headers:shHeaders()});
    const j=await r.json().catch(()=>({}));
    return r.ok?{ok:true}:{ok:false,status:r.status,error:j.error||('خطأ '+r.status)};
  }catch(e){return {ok:false,error:'تعذر الاتصال بالخادم'}}
}
async function syncShared(){
  const b=await sharedBase();if(b===null)return;
  try{
    const r=await fetch(b+'/api/templates',{cache:'no-store'});if(!r.ok)return;
    const j=await r.json();if(!j||!Array.isArray(j.templates))return;
    const nw=JSON.stringify(j.templates);
    if(nw===JSON.stringify(TPL.loadShared()))return;
    TPL.saveShared(j.templates);
    for(let i=T.length-1;i>=0;i--)if(T[i].custom)T.splice(i,1);
    T.push(...TPL.loadCustom());resort();buildList(el('tplSearch').value||'');
    if(!T.some(t=>t.id===el('tpl').value)){el('tpl').selectedIndex=0;applyTemplate()}
  }catch(e){}
}
syncShared();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncShared()});
setInterval(()=>{if(!document.hidden)syncShared()},300e3);

function reloadCustom(selectId){
  for(let i=T.length-1;i>=0;i--)if(T[i].custom)T.splice(i,1);
  T.push(...TPL.loadCustom());resort();
  el('tplSearch').value='';buildList('');
  if(selectId&&T.some(t=>t.id===selectId)){el('tpl').value=selectId;applyTemplate()}
  else if(!T.some(t=>t.id===el('tpl').value)){el('tpl').selectedIndex=0;applyTemplate()}
}

let IMGS=[];
function showSource(){
  IMGS=[];
  openDlg(`<h3>➕ نموذج جديد</h3>
    <div class="hint">ارفع صورة كتاب سابق فيتحول إلى نموذج جاهز: يُستخرج النص وتُحدَّد الخانات المتغيرة (الاسم، الجهة، السبب…)، وتراجعه قبل الحفظ.</div>
    <div class="hint" id="aiState">جارٍ فحص خدمة الاستخراج…</div>
    <label>صورة الكتاب <small>(حتى ٤ صور لكتاب واحد)</small></label>
    <input type="file" id="imgIn" accept="image/*" multiple>
    <div class="thumbs" id="thumbs"></div>
    <div class="row"><button class="btn" id="goImg" type="button">🔍 استخراج النموذج من الصورة</button></div>
    <label>أو الصق نص الكتاب</label>
    <textarea id="txtIn" rows="5" placeholder="الصق هنا نص كتاب سابق (من واتساب أو Word)"></textarea>
    <div class="row"><button class="btn sec" id="goTxt" type="button">تحليل النص</button><button class="btn sec" id="goBlank" type="button">✍ إنشاء يدوي</button><button class="btn red" id="goClose" type="button">إغلاق</button></div>
    <div class="dmsg" id="dmsg"></div>`);
  aiBase().then(b=>{
    const s=el('aiState');if(!s)return;
    s.textContent=b!==null?'✓ الاستخراج بالذكاء الاصطناعي متاح (دقة عالية، يقرأ الكتب المصوّرة بالهاتف).'
      :'الذكاء الاصطناعي غير مفعّل حالياً على هذا الموقع، لذلك سيُستخدم التعرف الضوئي المجاني (دقة أقل، راجع النص جيداً). لتفعيله أضف مفتاح الخدمة في إعدادات الخادم.';
  });
  el('imgIn').onchange=async e=>{
    const fs=[...e.target.files].slice(0,4);IMGS=[];el('thumbs').innerHTML='';
    dmsg('جارٍ تجهيز الصور…');
    try{for(const f of fs){const u=await shrink(f);IMGS.push(u);const im=document.createElement('img');im.src=u;el('thumbs').appendChild(im)}dmsg(IMGS.length?'جاهز: '+toAr(IMGS.length)+' صورة':'','ok')}
    catch(err){dmsg(err.message,'err')}
  };
  el('goImg').onclick=()=>extract({images:IMGS});
  el('goTxt').onclick=()=>extract({text:el('txtIn').value});
  el('goBlank').onclick=()=>showEditor({subj:'',body:'',hello:'السلام عليكم ورحمة الله وبركاته.',close:'ولكم منا وافر الاحترام والتقدير ...',name:'req',fields:[]},{});
  el('goClose').onclick=()=>dlg.close();
}
async function extract(src){
  const useImg=!!src.images;
  if(useImg&&!src.images.length){dmsg('اختر صورة أولاً','err');return}
  if(!useImg&&String(src.text||'').trim().length<20){dmsg('الصق نص الكتاب أولاً','err');return}
  el('goImg').disabled=el('goTxt').disabled=true;
  dmsg('جارٍ التحليل… قد يستغرق حتى دقيقة');
  let res=null,note='';
  try{
    const base=await aiBase();
    if(base!==null){
      try{const j=await callAI(base,useImg?{images:src.images.map(d=>({mime:'image/jpeg',data:d.split(',')[1]}))}:{text:src.text});
        res={spec:TPL.sanitizeSpec(j.spec,entNames()),transcript:j.transcript||'',notes:j.notes||''};note='ai'}
      catch(e){dmsg('تعذر الاستخراج الذكي ('+e.message+') — سأحاول بالطريقة المجانية','err')}
    }
    if(!res){
      const text=useImg?await ocr(src.images,m=>dmsg(m)):src.text;
      res={spec:TPL.sanitizeSpec(TPL.parseLetter(text,entNames()),entNames()),transcript:text,notes:''};
      note=useImg?'ocr':'text';
    }
    showEditor(res.spec,{transcript:res.transcript,notes:res.notes,note});
  }catch(e){dmsg(e.message||'تعذر التحليل','err')}
  const a=el('goImg'),b=el('goTxt');if(a)a.disabled=false;if(b)b.disabled=false;
}

/* ----- المحرر ----- */
let ED=null;
function mockV(fem,defaults){
  const v={fem,n:'الاسم الثلاثي',sir:fem?'السيدة':'السيد',emp:fem?'الموظفة':'الموظف',h:fem?'ها':'ه',li:fem?'لها':'له',ld:fem?'لديها':'لديه'};
  defaults.forEach((d,k)=>{v[k]=d||'……………'});return v;
}
function edTokens(){return TPL.tokens(el('eBody').value)}
function edFields(){
  const tk=edTokens(),box=el('eFields');
  if(!tk.length){box.innerHTML='<div class="hint">لا توجد حقول متغيرة بعد. اكتب {{اسم الحقل}} في النص لكل جزء يتغير من كتاب لآخر.</div>';return}
  box.innerHTML='<label>الحقول المكتشفة <small>(القيمة الافتراضية اختيارية)</small></label>'+tk.map((k,i)=>`<div class="fieldrow"><span>${esc(k)}</span><input type="text" data-k="${i}" value="${esc(ED.defaults.get(k)||'')}" placeholder="مثال / قيمة افتراضية"></div>`).join('');
  box.querySelectorAll('input').forEach(inp=>inp.addEventListener('input',()=>{ED.defaults.set(tk[+inp.dataset.k],inp.value);edPv()}));
}
function edPv(){
  const b=el('eBody').value;
  el('ePvM').textContent=TPL.render(b,mockV(false,ED.defaults));
  el('ePvF').textContent=TPL.render(b,mockV(true,ED.defaults));
}
function insertAtCursor(txt){
  const t=el('eBody'),s=t.selectionStart,e=t.selectionEnd;
  t.value=t.value.slice(0,s)+txt+t.value.slice(e);t.focus();t.selectionStart=t.selectionEnd=s+txt.length;
  edFields();edPv();
}
function showEditor(spec,meta){
  ED={id:spec.id||null,defaults:new Map((spec.fields||[]).map(f=>[f.k,f.d||'']))};
  const exists=!!(ED.id&&TPL.allSpecs().some(s=>s.id===ED.id&&(!s.shared||ownedIds().includes(s.id)||isAdm())));
  const sel=spec.to||'وزارة الداخلية';
  const opts=entNames().map(n=>`<option value="${esc(n)}"${n===sel?' selected':''}>${esc(n)}</option>`).join('');
  const noteTxt={ai:'تم الاستخراج بالذكاء الاصطناعي — راجع النص والحقول قبل الحفظ.',ocr:'تم الاستخراج بالقراءة الضوئية المجانية (دقة أقل): راجع النص كلمة كلمة، وصحح الأسماء والحقول.',text:'تم تحليل النص: كل ما بين قوسين تحوّل إلى حقل. غيّر أسماء الحقول كما تحب.'}[meta.note]||'';
  openDlg(`<h3>${exists?'✏ تحرير النموذج':'مراجعة النموذج الجديد'}</h3>
    ${noteTxt?`<div class="hint" style="color:var(--brand);font-weight:700">${noteTxt}</div>`:''}
    ${meta.notes?`<div class="hint">ملاحظة: ${esc(meta.notes)}</div>`:''}
    <label>الموضوع <small>(يظهر بعد «م /»)</small></label><input type="text" id="eSubj">
    <label>الجهة المخاطَبة</label><select id="eTo">${opts}</select>
    <label>التحية</label><input type="text" id="eHello">
    <label>نص الكتاب</label>
    <div class="hint">اكتب <b>{{اسم الحقل}}</b> لكل جزء يتغير (جهة، سبب، تاريخ…). <b>{{الاسم}}</b> = الاسم الثلاثي. <b>{المنسوب|المنسوبة}</b> = كلمة تتغير مع الجنس. <b>{h}</b> = ه / ها.</div>
    <textarea id="eBody" rows="9"></textarea>
    <div class="chips"><button type="button" id="cName">＋ الاسم</button><button type="button" id="cField">＋ حقل جديد</button><button type="button" id="cGender">⚥ كلمة بحسب الجنس (حدد الكلمة أولاً)</button><button type="button" id="cH">＋ ه/ها</button></div>
    <div id="eFields"></div>
    <label>معاينة</label>
    <div class="pvbox" id="ePvM"></div><div class="pvbox" id="ePvF"></div>
    <label>الختام</label><input type="text" id="eClose">
    <label>نوع الاسم</label>
    <select id="eName"><option value="req">اسم واحد مطلوب</option><option value="opt">اسم اختياري (لفيف من الأهالي)</option><option value="none">بدون اسم (قائمة / جدول)</option></select>
    <div class="checks"><label><input type="checkbox" id="eAttOn"> إظهار خانة المرفقات</label></div>
    <textarea id="eAtt" rows="2" placeholder="مثال: طلب الموما إليه أعلاه."></textarea>
    <div class="checks"><label><input type="checkbox" id="eTblOn"> إضافة جدول أسماء</label></div>
    <input type="text" id="eCols" placeholder="أعمدة الجدول مفصولة بفاصلة، مثال: الاسم الثلاثي، الرتبة">
    ${meta.transcript?`<details><summary>النص المقروء من الصورة (للمقارنة)</summary><div class="pvbox" id="eTr"></div></details>`:''}
    <div class="row"><button class="btn" id="eSave" type="button">💾 حفظ النموذج</button><button class="btn sec" id="eBack" type="button">رجوع</button>${exists?'<button class="btn red" id="eDel" type="button">حذف</button>':''}</div>
    <div class="dmsg" id="dmsg"></div>`);
  el('eSubj').value=spec.subj||'';el('eHello').value=spec.hello||'';el('eBody').value=spec.body||'';
  el('eClose').value=spec.close||'';el('eName').value=spec.name||'req';
  el('eAttOn').checked=spec.att!=null;el('eAtt').value=spec.att||'';
  el('eTblOn').checked=!!(spec.tbl&&spec.tbl.cols&&spec.tbl.cols.length);el('eCols').value=spec.tbl?spec.tbl.cols.join('، '):'';
  if(meta.transcript)el('eTr').textContent=meta.transcript;
  edFields();edPv();
  el('eBody').addEventListener('input',()=>{edFields();edPv()});
  el('cName').onclick=()=>insertAtCursor('{{الاسم}}');
  el('cH').onclick=()=>insertAtCursor('{h}');
  el('cField').onclick=()=>{const n=(prompt('اسم الحقل (مثال: جهة الانتساب):')||'').replace(/[{}|]/g,' ').trim();if(n)insertAtCursor('{{'+n+'}}')};
  el('cGender').onclick=()=>{
    const t=el('eBody'),w=t.value.slice(t.selectionStart,t.selectionEnd).trim();
    if(!w){dmsg('حدد الكلمة المذكرة داخل النص أولاً (مثل: المنسوب)','err');return}
    const f=prompt('الصيغة المؤنثة لكلمة «'+w+'»:',w+'ة');if(!f)return;
    insertAtCursor('{'+w+'|'+f.trim()+'}');dmsg('');
  };
  el('eBack').onclick=showSource;
  el('eSave').onclick=saveEditor;
  if(el('eDel'))el('eDel').onclick=()=>delSpec(ED.id,()=>{dlg.close()});
}
function saveEditor(){
  const subj=el('eSubj').value.trim(),body=el('eBody').value.trim();
  if(!subj){dmsg('اكتب موضوع الكتاب','err');el('eSubj').focus();return}
  if(body.length<10){dmsg('اكتب نص الكتاب','err');el('eBody').focus();return}
  const tk=TPL.tokens(body);
  const spec=TPL.sanitizeSpec({id:ED.id||TPL.newId(),to:el('eTo').value,subj,hello:el('eHello').value,body,close:el('eClose').value,
    att:el('eAttOn').checked?(el('eAtt').value||''):'',name:el('eName').value,
    fields:tk.map(k=>({l:k,d:ED.defaults.get(k)||''})),
    tbl:el('eTblOn').checked?{cols:el('eCols').value.split(/[,،]/).map(x=>x.trim()).filter(Boolean)}:null},entNames());
  if(el('eAttOn').checked&&spec.att==null)spec.att='';
  if(el('eTblOn').checked&&!spec.tbl)spec.tbl={cols:['الاسم الثلاثي']};
  if(!spec.to)spec.to=el('eTo').value;
  if(TPL.loadShared().some(s=>s.id===spec.id)&&!ownedIds().includes(spec.id)&&!isAdm())spec.id=TPL.newId();
  const all=TPL.loadSpecs(),i=all.findIndex(s=>s.id===spec.id);
  if(i>=0)all[i]=spec;else all.push(spec);
  TPL.saveSpecs(all);reloadCustom(spec.id);dlg.close();
  say('تم حفظ النموذج «'+spec.subj+'» وتحديده في القائمة ✓',true);
  publishSpec(spec).then(r=>{
    if(r.ok){
      TPL.saveSpecs(TPL.loadSpecs().filter(s=>s.id!==r.spec.id));
      const sh=TPL.loadShared().filter(s=>s.id!==r.spec.id);sh.push(r.spec);TPL.saveShared(sh);
      reloadCustom(el('tpl').value);say('تم نشر النموذج للجميع ✓',true);
    }else say('حُفظ على جهازك فقط — تعذر النشر للجميع: '+r.error,false);
  });
}
async function delSpec(id,done){
  if(!confirm('حذف هذا النموذج نهائياً؟'+(TPL.loadShared().some(s=>s.id===id)?'\nسيُحذف من عند جميع المستخدمين.':'')))return;
  if(TPL.loadShared().some(s=>s.id===id)){
    const r=await unpublish(id);
    if(!r.ok&&r.status!==404){say('تعذر الحذف: '+r.error,false);return}
    TPL.saveShared(TPL.loadShared().filter(s=>s.id!==id));
  }
  TPL.saveSpecs(TPL.loadSpecs().filter(s=>s.id!==id));
  reloadCustom();if(done)done();say('تم حذف النموذج',true);
}

/* ----- نماذجي ----- */
function showMine(){
  const a=TPL.allSpecs(),own=ownedIds(),adm=isAdm(),sharedIds=new Set(TPL.loadShared().map(s=>s.id));
  const canEdit=s=>!s.shared||own.includes(s.id)||adm;
  openDlg(`<h3>⚙ نماذجي</h3>
    <div class="hint">أي نموذج تنشئه يظهر لجميع مستخدمي الموقع. تحرير النموذج أو حذفه متاح لمن أنشأه فقط (أو للمشرف).</div>
    <div id="mineList">${a.length?a.map(s=>`<div class="hitem"><div><b>${esc(s.subj)}</b><small>${esc(s.to||'')}${sharedIds.has(s.id)?'':' · على جهازك فقط'}</small></div><div style="display:flex;gap:6px"><button data-u="${esc(s.id)}" type="button">استخدام</button>${canEdit(s)?`<button data-e="${esc(s.id)}" type="button">تحرير</button><button class="d" data-d="${esc(s.id)}" type="button">حذف</button>`:''}</div></div>`).join(''):'<div class="hint">لا توجد نماذج مخصصة بعد.</div>'}</div>
    <div class="row"><button class="btn sec" id="mExp" type="button">⬇ نسخة احتياطية</button><button class="btn sec" id="mImp" type="button">⬆ استيراد</button><button class="btn" id="mNew" type="button">➕ جديد</button></div>
    <div class="row"><button class="btn sec" id="mAdm" type="button">${adm?'🔓 إلغاء وضع المشرف':'🔑 وضع المشرف'}</button></div>
    <input type="file" id="mFile" accept="application/json,.json" style="display:none">
    <div class="row"><button class="btn red" id="mClose" type="button">إغلاق</button></div>
    <div class="dmsg" id="dmsg"></div>`);
  el('mineList').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.u){dlg.close();el('tplSearch').value='';buildList('');el('tpl').value=b.dataset.u;applyTemplate()}
    else if(b.dataset.e){const s=TPL.allSpecs().find(x=>x.id===b.dataset.e);if(s)showEditor(s,{})}
    else if(b.dataset.d)delSpec(b.dataset.d,showMine);
  };
  el('mNew').onclick=showSource;
  el('mAdm').onclick=()=>{if(adm){store.set('adm','');showMine();return}const c=prompt('رمز المشرف:');if(c){store.set('adm',c.trim());showMine()}};el('mClose').onclick=()=>dlg.close();
  el('mExp').onclick=()=>{
    const all=TPL.allSpecs();if(!all.length){dmsg('لا توجد نماذج للتصدير','err');return}
    saveBlob(new Blob([JSON.stringify({app:'talpat',v:1,templates:all},null,1)],{type:'application/json'}),'نماذج طلبات.json');
  };
  el('mImp').onclick=()=>el('mFile').click();
  el('mFile').onchange=async e=>{
    try{
      const j=JSON.parse(await e.target.files[0].text()),arr=Array.isArray(j)?j:j.templates;
      if(!Array.isArray(arr))throw new Error('ملف غير صالح');
      const all=TPL.loadSpecs();let n=0;
      arr.slice(0,200).forEach(x=>{
        const s=TPL.sanitizeSpec(x,entNames());if(!s.subj||!s.body)return;
        const i=all.findIndex(y=>y.id===s.id);if(i>=0)all[i]=s;else all.push(s);n++;
      });
      TPL.saveSpecs(all);reloadCustom();showMine();dmsg('تم استيراد '+toAr(n)+' نموذج — جارٍ نشرها للجميع…','ok');
      let pub=0;
      for(const s of all.filter(x=>arr.some(y=>y&&y.id===x.id)).slice(0,40)){
        const r=await publishSpec(s);if(!r.ok)break;pub++;
        TPL.saveSpecs(TPL.loadSpecs().filter(x=>x.id!==r.spec.id));
        const sh=TPL.loadShared().filter(x=>x.id!==r.spec.id);sh.push(r.spec);TPL.saveShared(sh);
      }
      reloadCustom();showMine();dmsg('تم استيراد '+toAr(n)+' نموذج، ونُشر منها '+toAr(pub)+' للجميع','ok');
    }catch(err){dmsg(err.message||'تعذر قراءة الملف','err')}
  };
}
el('newTplBtn').onclick=showSource;
el('mineBtn').onclick=showMine;

/* ---------- PWA ---------- */
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
}
})();
