/* ============ مكتبة القوالب المخصصة ============
   - بناء قالب من مواصفات (spec) محفوظة في المتصفح
   - صيغة النص:  {{اسم الحقل}}  حقل متغير  |  {{الاسم}} الاسم الثلاثي
                 {المنسوب|المنسوبة} كلمة تتغير مع الجنس  |  {h} = ه/ها  |  {li} = له/لها
   - تصحيح الهمزات، تحليل نص كتاب إلى قالب، تنظيف مخرجات الذكاء الاصطناعي
*/
(function(){
const KEY='customTpl';
const TPL={KEY};
const BUILTIN=['name','الاسم','الاسم الثلاثي','sir','emp'];
TPL.BUILTIN=BUILTIN;

TPL.loadSpecs=function(){
  try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a.filter(s=>s&&s.id&&s.subj&&s.body):[]}
  catch(e){return []}
};
TPL.saveSpecs=function(a){try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}};
TPL.newId=()=>'c_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);

/* عرض النص: يستبدل الحقول وصيغ الجنس */
TPL.render=function(str,v){
  return String(str||'')
    .replace(/\{(h|li|ld)\}/g,(_,k)=>v[k]==null?'':v[k])
    .replace(/\{([^{}|]+)\|([^{}|]+)\}/g,(_,m,f)=>v.fem?f:m)
    .replace(/\{\{\s*([^{}]+?)\s*\}\}/g,(_,k)=>{
      if(k==='name'||k==='الاسم'||k==='الاسم الثلاثي')return v.n;
      if(k==='sir')return v.sir;
      if(k==='emp')return v.emp;
      const x=v[k];return(x!=null&&x!=='')?x:'……………';
    });
};

/* أسماء الحقول المستخدمة في النص (دون المدمجة) */
TPL.tokens=function(body){
  const out=[],seen=new Set();
  String(body||'').replace(/\{\{\s*([^{}]+?)\s*\}\}/g,(_,k)=>{
    k=k.trim();if(!BUILTIN.includes(k)&&!seen.has(k)){seen.add(k);out.push(k)}return _;
  });
  return out;
};

/* بناء قالب من مواصفات */
TPL.build=function(spec){
  const t={id:spec.id,g:spec.g||'نماذجي',tag:spec.tag||'مخصص',to:spec.to||'وزارة الداخلية',subj:spec.subj,
    name:spec.name||'req',custom:true,spec,
    f:(spec.fields||[]).map(f=>({k:f.k,l:f.l||f.k,d:f.d||''}))};
  if(spec.ps)t.ps=spec.ps;
  if(spec.hello)t.hello=spec.hello;
  if(spec.att!=null)t.att=spec.att;
  if(spec.tbl&&spec.tbl.cols&&spec.tbl.cols.length)t.tbl={cols:spec.tbl.cols.slice()};
  if(spec.close)t.close=v=>TPL.render(spec.close,v);
  t.b=v=>TPL.render(spec.body,v);
  return t;
};
/* النماذج المشتركة (من الخادم) — نسخة مخزّنة للعمل دون اتصال */
TPL.loadShared=function(){
  try{const a=JSON.parse(localStorage.getItem('sharedTpl')||'[]');return Array.isArray(a)?a.filter(s=>s&&s.id&&s.subj&&s.body):[]}catch(e){return []}
};
TPL.saveShared=function(a){try{localStorage.setItem('sharedTpl',JSON.stringify(a))}catch(e){}};
TPL.allSpecs=function(){
  const loc=TPL.loadSpecs(),ids=new Set(loc.map(s=>s.id));
  const names=window.ENTS?ENTS.map(e=>e.n):[];
  const sh=TPL.loadShared().map(s=>TPL.sanitizeSpec(s,names)).filter(s=>!ids.has(s.id)&&s.subj&&s.body);
  sh.forEach(s=>{s.shared=true});
  return loc.concat(sh);
};
TPL.loadCustom=()=>TPL.allSpecs().map(TPL.build);

/* ===== تصحيح الهمزات (قائمة آمنة فقط) ===== */
TPL.fixHamza=(function(){
  const L='\\u0621-\\u064A';
  const exact={'الى':'إلى','اليكم':'إليكم','اليه':'إليه','اليها':'إليها','اعلاه':'أعلاه','ادناه':'أدناه'};
  const stems=[['اسماء','أسماء'],['اسماؤ','أسماؤ'],['اسمائ','أسمائ'],['اعلام','إعلام'],['اصولي','أصولي'],['ارهاب','إرهاب'],
    ['اجاز','إجاز'],['اجراء','إجراء'],['اعاد','إعاد'],['الغاء','إلغاء'],['اكمال','إكمال']];
  let r1,r2;
  try{
    r1=new RegExp('(?<!['+L+'])([وفبلك]?)('+Object.keys(exact).join('|')+')(?!['+L+'])','g');
    r2=new RegExp('(?<!['+L+'])([وفبلك]?)('+stems.map(s=>s[0]).join('|')+')','g');
  }catch(e){return s=>s}
  const sm=Object.fromEntries(stems);
  return function(s){
    return String(s||'').replace(r1,(_,p,w)=>p+exact[w]).replace(r2,(_,p,w)=>p+sm[w]);
  };
})();

/* ===== تنظيف المواصفات (من الذكاء الاصطناعي أو الاستيراد) ===== */
const normA=s=>String(s||'').replace(/[ً-ْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
TPL.mapTo=function(t,names){
  if(!t||!names||!names.length)return '';
  const n=normA(t);let best='',bs=0;
  for(const e of names){
    const ne=normA(e);
    if(n.includes(ne))return e;
    const core=ne.replace(/^(وزاره|محافظه|هيئه|ديوان|مؤسسه|امانه)\s*/,'');
    if(core.length>2&&n.includes(core)&&core.length>bs){best=e;bs=core.length}
  }
  return best;
};
const S=(x,n)=>String(x==null?'':x).replace(/\r/g,'').trim().slice(0,n||4000);
const LAB=x=>S(x,40).replace(/[{}|]/g,' ').replace(/\s+/g,' ').trim();
TPL.normBody=function(b){
  return S(b,6000).replace(/\{\{\s*([^{}]+?)\s*\}\}/g,(_,k)=>'{{'+(LAB(k)||'حقل')+'}}');
};
TPL.sanitizeSpec=function(raw,entNames){
  raw=raw||{};
  const body=TPL.normBody(raw.body);
  const dm=new Map();
  (Array.isArray(raw.fields)?raw.fields:[]).forEach(f=>{
    if(!f)return;const l=LAB(f.l||f.k);if(l)dm.set(l,S(f.d,200));
  });
  const fields=TPL.tokens(body).map(l=>({k:l,l:l,d:dm.get(l)||''}));
  const cols=raw.tbl&&Array.isArray(raw.tbl.cols)?raw.tbl.cols.map(c=>LAB(c)||'عمود').slice(0,5):[];
  let name=['req','opt','none'].includes(raw.name)?raw.name:'req';
  const att=S(raw.att,600);
  return {
    id:raw.id||TPL.newId(),v:1,g:'نماذجي',tag:'مخصص',
    to:TPL.mapTo(raw.to,entNames)||'',
    subj:S(raw.subj,80).replace(/^م\s*[\/\\]\s*/,'').trim(),
    hello:S(raw.hello,200),body,close:S(raw.close,300),
    att:att?att:null,name,fields,tbl:cols.length?{cols}:null
  };
};

/* ===== تحليل نص كتاب إلى مسودة قالب (بدون ذكاء اصطناعي) ===== */
const GENDER_PAIRS=[['والذي','والتي'],['الذي','التي'],['المنسوب','المنسوبة'],['المنتسب','المنتسبة'],['الموظف','الموظفة'],
  ['الشرطي','الشرطية'],['الحاصل','الحاصلة'],['المواطن','المواطنة'],['يروم','تروم'],['يرجو','ترجو'],['ويرجو','وترجو']];
TPL.parseLetter=function(text,entNames){
  const raw=String(text||'').replace(/\r/g,'');
  const lines=raw.split('\n').map(s=>s.trim()).filter(Boolean);
  let subj='',to='',hello='',close='',mode='head';
  const body=[],att=[];
  const skipHead=/^(جمهوري|مجلس|republic|baghdad|العدد|التاريخ|لجنة|ومكافحة|العقلية|موبايل|هاتف)/i;
  const footer=/^(صورة عنه|للحفظ|موبايل|اضبارة|الصادر)/;
  for(const ln of lines){
    const l=ln.replace(/[ً-ْـ]/g,'');
    let m;
    if(!subj&&(m=l.match(/^م\s*[\/\\|:]\s*(.+)$/))){subj=m[1].trim();continue}
    if(!to&&/^(السيد|سيادة|معالي|الى)/.test(normA(l))&&/المحترم[ةه]?\s*[.،]?$/.test(l)&&l.length<90){to=ln;continue}
    if(!hello&&/^السلام عليكم/.test(l)){hello=ln;mode='body';continue}
    if(footer.test(l)){mode='end';continue}
    if(/^المرفقات/.test(l)){mode='att';const rest=l.replace(/^المرفقات\s*[:\-ـ]*/,'').trim();if(rest)att.push(rest);continue}
    if(/^ولكم/.test(l)&&!close){close=ln;mode='after';continue}
    if(skipHead.test(l)&&mode==='head')continue;
    if(mode==='att'){
      if(/^[-•\u2022]/.test(ln)||/(طلب|كتاب|وثيق|مستند|هوي|قائم|صور|شهاد|امر|أمر|بطاق)/.test(l))att.push(ln.replace(/^[-•\u2022\s]+/,''));
      else mode='end';
      continue;
    }
    if(mode==='end'||mode==='after')continue;
    if(mode==='body'||mode==='head'){
      if(!to&&!hello&&!subj)continue;
      body.push(ln);
    }
  }
  let b=body.join(' ').replace(/\s+/g,' ').trim();

  /* الحقول: كل ما بين قوسين، والتواريخ */
  let n=0,nameDone=false;
  const NAME=/^[\u0621-\u064A\s]{4,60}$/;
  b=b.replace(/\(([^()]{2,90})\)/g,(m0,inner)=>{
    const words=inner.trim().split(/\s+/);
    if(!nameDone&&NAME.test(inner.trim())&&words.length>=2&&words.length<=5){nameDone=true;return '({{الاسم}})'}
    n++;return '({{حقل '+n+'}})';
  });
  b=b.replace(/(?:\d{1,4}|[٠-٩]{1,4})\s*[\/\-]\s*(?:\d{1,2}|[٠-٩]{1,2})\s*[\/\-]\s*(?:\d{1,4}|[٠-٩]{1,4})/g,()=>{n++;return '{{تاريخ '+n+'}}'});

  /* صيغ الجنس خارج الحقول */
  b=b.split(/(\{\{[^{}]+\}\})/).map(part=>{
    if(part.startsWith('{{'))return part;
    GENDER_PAIRS.forEach(([m,f])=>{
      part=part.replace(new RegExp('(^|[^\\u0621-\\u064A])'+m+'(?![\\u0621-\\u064A])','g'),(_,p)=>p+'{'+m+'|'+f+'}');
    });
    return part;
  }).join('');

  const hasList=/(ادناه|أدناه|المدرج)/.test(b);
  return {
    subj:subj||'',to:TPL.mapTo(to,entNames)||'',hello:hello||'',body:b,close:close||'',
    att:att.join('\n'),name:nameDone?'req':(hasList?'none':'req'),
    fields:[],tbl:hasList?{cols:['الاسم الثلاثي']}:null
  };
};

window.TPL=TPL;
})();
