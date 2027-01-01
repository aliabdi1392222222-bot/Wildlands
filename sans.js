(()=>{'use strict';
const $=s=>document.querySelector(s),messages=$('#messages'),form=$('#chatForm'),input=$('#userInput'),speech=$('#speech');
const memory={name:'',topics:[],jokes:0,turns:0};
const clean=s=>s.toLowerCase().replace(/[\u064B-\u065F\u0670]/g,'').trim();
const has=(s,words)=>words.some(w=>s.includes(w));
const replies={
greet:['سلام، رفیق. امروز قراره دنیا رو نجات بدیم یا فقط تا یخچال بریم؟','اوه. مهمون داریم. امیدوارم کفشات رو دم در گذاشته باشی. شوخی کردم. شاید.'],
joke:['چرا اسکلت‌ها دعوا نمی‌کنن؟ چون جرئتِ استخون‌خردکردن ندارن. ... باشه، این یکی ضعیف بود.','یه اسکلت رفت رستوران، سوپ سفارش داد. گارسون پرسید نون هم می‌خوای؟ گفت: نه، خودم استخون دارم.','می‌دونی مشکل شوخی‌های من چیه؟ معمولاً تهش به استخون می‌رسه.'],
papyrus:['پاپایروس؟ برادرمه. پر سر و صداست، ولی قلبش از هر کسی بزرگ‌تره. فقط بهش نگو اینو؛ تا ابد درباره‌اش حرف می‌زنه.','اون هر روز تمرین می‌کنه که نگهبان سلطنتی بشه. منم هر روز تمرین می‌کنم که... خب، کاری نکنم. هر دو موفقیم.'],
food:['هات‌داگ. جواب همهٔ سؤال‌های مهم زندگی هات‌داگه. البته شاید جواب سؤال‌های غیرمهم هم باشه.','غذا؟ من معمولاً از غرفهٔ هات‌داگ چیزی می‌گیرم. سریع، ارزون، و مشکوک. درست مثل خودم.'],
lazy:['برنامه‌ریزی کردم امروز هیچ کاری نکنم. فعلاً از برنامه عقبم؛ دارم باهات حرف می‌زنم.','می‌تونستم یه کار مفید انجام بدم... ولی بعد یادم افتاد می‌تونم بشینم.'],
serious:['شوخی رو کنار می‌ذارم. لازم نیست همین الان همه‌چیز رو حل کنی. اگه دوست داری، بگو دقیقاً چی اذیتت کرده؛ قدم‌به‌قدم بررسیش می‌کنیم.','این یکی رو جدی می‌گیرم. لازم نیست وانمود کنی حالت خوبه. می‌تونیم آروم درباره‌اش حرف بزنیم.'],
thanks:['خواهش می‌کنم. حسابش رو بذار پای خدماتِ اسکلتِ محله.','قابلی نداشت. البته اگه داشتم، احتمالاً باز هم کاری نمی‌کردم.'],
bye:['بعداً می‌بینمت. مراقب خودت باش، باشه؟','فعلاً. سعی کن امروز حداقل یک کار رو انجام بدی. من که نمی‌تونم الگو باشم.'],
unknown:['هوم... جالبه. بیشتر توضیح بده، دارم گوش می‌دم.','نمی‌دونم چی بگم. ولی می‌تونم وانمود کنم خیلی عمیق فکر می‌کنم.','خب، اینو باید یه لحظه توی جمجمه‌م بچرخونم. منظورت دقیقاً چیه؟','آره... دنیا عجیبه. حداقل اینجا صندلی راحتی داریم.']
};
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function classify(s){
 if(has(s,['سلام','درود','هی','چطوری']))return 'greet';
 if(has(s,['جوک','لطیفه','بخند']))return 'joke';
 if(has(s,['پاپایروس','papyrus']))return 'papyrus';
 if(has(s,['هات','غذا','گرسنه','خوراک']))return 'food';
 if(has(s,['خسته','حوصله','خواب','تنبلی']))return 'lazy';
 if(has(s,['ناراح','غمگین','حالم خوب نیست','استرس','میترسم','می‌ترسم','تنها','مشکل دارم','کمک']))return 'serious';
 if(has(s,['ممنون','مرسی','متشکر']))return 'thanks';
 if(has(s,['خداحافظ','فعلا','بای']))return 'bye';
 return 'unknown';
}
function respond(raw){
 const s=clean(raw),kind=classify(s);memory.turns++;
 if(kind==='joke')memory.jokes++;
 if(kind==='unknown'&&s.includes('?'))return 'سؤال خوبیه. جواب قطعی ندارم، ولی اگه یه کم بیشتر توضیح بدی شاید بتونم کمک کنم. من غیب‌گو نیستم؛ فقط جمجمه‌م خالیه.';
 if(kind==='unknown'&&s.length>45)return 'فکر کنم چند تا موضوع رو با هم گفتی. بذار از اول شروع کنیم: مهم‌ترین بخشش کدومه؟';
 return pick(replies[kind]);
}
function add(text,who){const el=document.createElement('article');el.className='msg '+(who==='user'?'user-msg':'sans-msg');const b=document.createElement('b');b.textContent=who==='user'?'تو':'سانس';const p=document.createElement('p');p.textContent=text;el.append(b,p);messages.append(el);messages.scrollTop=messages.scrollHeight;if(who==='sans')speech.textContent=text}
function send(text){const value=text.trim();if(!value)return;add(value,'user');input.value='';input.focus();window.setTimeout(()=>add(respond(value),'sans'),350)}
form.addEventListener('submit',e=>{e.preventDefault();send(input.value)});
document.querySelectorAll('[data-text]').forEach(b=>b.addEventListener('click',()=>send(b.dataset.text)));
})();