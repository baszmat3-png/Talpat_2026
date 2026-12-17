/* خادم بسيط (بدون حزم): يخدم الموقع + واجهة استخراج النموذج من صورة عبر Claude.
   متغيرات البيئة:
     ANTHROPIC_API_KEY   مفتاح الخدمة (بدونه يبقى الموقع يعمل، وتُعطَّل ميزة الذكاء الاصطناعي)
     ANTHROPIC_MODEL     اختياري (الافتراضي claude-sonnet-5-5)
     ACCESS_CODE         اختياري: رمز يُطلب من المستخدم لاستخدام الاستخراج
     RATE_LIMIT          عدد الطلبات المسموحة لكل IP في الساعة (الافتراضي 30)
     ALLOWED_ORIGINS     مواقع مسموح لها باستدعاء الواجهة من نطاق آخر (مفصولة بفاصلة) */
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||3000;
const KEY=process.env.ANTHROPIC_API_KEY||'';
const BASE=(process.env.ANTHROPIC_BASE_URL||'https://api.anthropic.com').replace(/\/$/,'');
const MODEL=process.env.ANTHROPIC_MODEL||'claude-sonnet-5-5';
const CODE=process.env.ACCESS_CODE||'';
const LIMIT=parseInt(process.env.RATE_LIMIT||'30',10);
const ORIGINS=(process.env.ALLOWED_ORIGINS||'https://talpat-2026-ivwi.onrender.com,https://talpat-2026.onrender.com,https://talpat-production.up.railway.app').split(',').map(s=>s.trim()).filter(Boolean);
const MAX_BODY=14*1024*1024;

const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'};
const STATIC=/^\/(index\.html|tpl-lib\.js|extra\.js|sw\.js|manifest\.webmanifest|icon-[\w-]+\.png)?$/;

const SYSTEM=`You convert photos or text of official Iraqi Arabic letters (مخاطبات رسمية) into a reusable letter TEMPLATE.
Return ONE JSON object and nothing else (no markdown fences).

JSON schema:
{
 "transcript": "the full text you read, line by line",
 "subj": "the subject, as written after «م /» (short, e.g. نقل، تنسيب، منحة)",
 "to": "the addressee organisation, e.g. وزارة الداخلية",
 "hello": "the greeting line, e.g. السلام عليكم ورحمة الله وبركاته.",
 "body": "the main paragraph(s) of the letter turned into a template (rules below)",
 "close": "the closing line, e.g. ولكم منا وافر الاحترام والتقدير .....",
 "att": "attachments text if the letter has a «المرفقات» section, else empty string",
 "name": "req | opt | none",
 "fields": [ {"l": "Arabic field label exactly as used in the body", "d": "generic example value"} ],
 "tbl": null or {"cols": ["الاسم الثلاثي", "..."]},
 "notes": "one short Arabic sentence about anything uncertain or unreadable"
}

Rules:
1. Read the Arabic text faithfully. Ignore the letterhead, watermark, logos, stamps, handwritten notes and phone numbers. Keep the original wording and spelling of the letter (do NOT correct «الى» to «إلى»).
2. "body" is only the main text. Exclude: the address line («السيد … المحترم»), the subject line («م /»), the greeting, the closing line, the signature block, the attachments, the «صورة منه الى» copies, date and number.
3. Replace everything that changes from one letter to another with a placeholder {{label}} where label is a short Arabic noun phrase (2-3 words), e.g. {{جهة الانتساب}}, {{النقل إلى}}, {{سبب الطلب}}, {{اسم الشهيد}}, {{التاريخ}}. Use the same label for the same value repeated. Keep fixed official boilerplate verbatim.
4. The main applicant's full name becomes {{الاسم}}. If the letter is about a list of people (names listed below the text), do NOT put names in the body: set "name":"none", mention «المدرجة اسماؤهم أدناه» style wording as in the original, and set "tbl" with suitable columns.
5. Gender: wherever a word refers to the applicant and changes with gender, write it as {masculine|feminine}, e.g. {المنسوب|المنسوبة} or {الذي|التي}. For possessive/object suffixes on nouns/verbs (ـه / ـها) write the word stem followed by {h}, e.g. نقل{h}، طلب{h}، ظروف{h}. Use {li} for له/لها.
6. "fields": list every {{label}} used in the body once, with "d" = a GENERIC example (e.g. "……" or a generic organisation/rank). NEVER put real personal names, ID numbers or phone numbers in "d".
7. "name": "req" if one named person; "opt" if the letter is from a group of citizens; "none" if names come as a list/table or there is no person.
8. If the image is not a letter, or is unreadable, return {"error": "short Arabic reason"}.`;

const hits=new Map();
function limited(ip){
  const now=Date.now(),a=(hits.get(ip)||[]).filter(t=>now-t<3600e3);
  if(a.length>=LIMIT){hits.set(ip,a);return true}
  a.push(now);hits.set(ip,a);return false;
}
setInterval(()=>{const now=Date.now();for(const[k,a]of hits){const b=a.filter(t=>now-t<3600e3);if(b.length)hits.set(k,b);else hits.delete(k)}},600e3).unref();

function cors(req,res){
  const o=req.headers.origin;
  if(o&&(ORIGINS.includes(o)||/^http:\/\/localhost(:\d+)?$/.test(o))){
    res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Vary','Origin');
    res.setHeader('Access-Control-Allow-Headers','content-type,x-access-code');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
  }
}
function send(res,code,obj){
  const b=JSON.stringify(obj);
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(b);
}
function readBody(req){
  return new Promise((ok,bad)=>{
    let n=0;const ch=[];
    req.on('data',c=>{n+=c.length;if(n>MAX_BODY){bad(new Error('حجم الطلب كبير جداً'));req.destroy();return}ch.push(c)});
    req.on('end',()=>ok(Buffer.concat(ch).toString('utf8')));req.on('error',bad);
  });
}
function parseJsonLoose(t){
  t=String(t||'').trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim();
  const a=t.indexOf('{'),b=t.lastIndexOf('}');
  if(a<0||b<a)throw new Error('تعذر فهم رد النموذج');
  return JSON.parse(t.slice(a,b+1));
}
async function extract(req,res){
  if(!KEY)return send(res,503,{error:'خدمة الذكاء الاصطناعي غير مفعّلة'});
  if(CODE&&req.headers['x-access-code']!==CODE)return send(res,401,{error:'رمز الدخول غير صحيح'});
  const ip=(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
  if(limited(ip))return send(res,429,{error:'تجاوزت الحد المسموح (طلبات كثيرة)، حاول بعد قليل'});
  let j;
  try{j=JSON.parse(await readBody(req))}catch(e){return send(res,400,{error:e.message||'طلب غير صالح'})}
  const content=[];
  if(Array.isArray(j.images)&&j.images.length){
    if(j.images.length>4)return send(res,400,{error:'الحد الأقصى ٤ صور'});
    for(const im of j.images){
      if(!im||!/^image\/(jpeg|png|webp)$/.test(im.mime)||typeof im.data!=='string'||im.data.length>7e6||!/^[A-Za-z0-9+/=]+$/.test(im.data))return send(res,400,{error:'صورة غير صالحة'});
      content.push({type:'image',source:{type:'base64',media_type:im.mime,data:im.data}});
    }
    content.push({type:'text',text:'حوّل هذا الكتاب الرسمي إلى قالب وفق التعليمات. أعد JSON فقط.'});
  }else if(typeof j.text==='string'&&j.text.trim().length>=20&&j.text.length<=20000){
    content.push({type:'text',text:'نص كتاب رسمي:\n\n'+j.text+'\n\nحوّله إلى قالب وفق التعليمات. أعد JSON فقط.'});
  }else return send(res,400,{error:'أرسل صورة أو نصاً'});
  const ac=new AbortController(),to=setTimeout(()=>ac.abort(),90e3);
  try{
    const r=await fetch(BASE+'/v1/messages',{method:'POST',signal:ac.signal,
      headers:{'content-type':'application/json','x-api-key':KEY,'anthropic-version':'2023-06-01'},
      body:JSON.stringify({model:MODEL,max_tokens:4000,system:SYSTEM,messages:[{role:'user',content}]})});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){console.error('upstream',r.status,JSON.stringify(d).slice(0,300));return send(res,502,{error:r.status===401?'مفتاح الخدمة غير صحيح':r.status===429?'الخدمة مشغولة، حاول بعد قليل':'تعذر الاتصال بخدمة الذكاء الاصطناعي'})}
    const txt=(d.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('');
    const spec=parseJsonLoose(txt);
    if(spec.error)return send(res,422,{error:String(spec.error).slice(0,200)});
    if(typeof spec.body!=='string'||!spec.body.trim())return send(res,422,{error:'لم أجد نص كتاب واضحاً في الصورة'});
    send(res,200,{ok:true,spec,transcript:String(spec.transcript||'').slice(0,8000),notes:String(spec.notes||'').slice(0,300)});
  }catch(e){
    console.error('extract',e.message);
    send(res,500,{error:e.name==='AbortError'?'انتهت المهلة':'تعذر تحليل الرد'});
  }finally{clearTimeout(to)}
}

http.createServer(async(req,res)=>{
  try{
    cors(req,res);
    const u=new URL(req.url,'http://x'),p=u.pathname;
    if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
    if(p==='/api/health')return send(res,200,{ok:true,ai:!!KEY,needCode:!!CODE});
    if(p==='/api/extract'&&req.method==='POST')return extract(req,res);
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end()}
    if(!STATIC.test(p)){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return res.end('404')}
    const f=path.join(__dirname,p==='/'?'index.html':p.slice(1));
    fs.readFile(f,(e,buf)=>{
      if(e){res.writeHead(404);return res.end('404')}
      res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-cache'});
      res.end(req.method==='HEAD'?undefined:buf);
    });
  }catch(e){res.writeHead(500);res.end('error')}
}).listen(PORT,()=>console.log('talpat on :'+PORT+' ai='+(KEY?'on':'off')));
