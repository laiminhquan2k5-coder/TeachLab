import { clay as g, doll, mountDefs, place, portrait as head } from './dolls.js';

const P=[
 {n:'Ngọc Lan',skin:'#f4c9a4',hair:'#5a3220',long:true,lash:true,skirt:true,scarf:true,pose:'raise'},
 {n:'Hoài Nam',skin:'#e9b48a',hair:'#2a1b14',scarf:true,pose:'phone',mood:'worried',look:-3},
 {n:'Gia Huy',skin:'#f0c098',hair:'#3d2418',scarf:true,look:-5},
 {n:'Nhật Minh',skin:'#e2ae86',hair:'#24170f',scarf:true},
 {n:'Phương Thảo',skin:'#f5cfae',hair:'#6b3a22',long:true,lash:true,skirt:true,scarf:true},
 {n:'Đăng Khoa',skin:'#d9a47c',hair:'#1a120c',scarf:true,bottom:'#33476f'}];
const T2={skin:'#e9b48a',hair:'#22160f',top:'#dbe8fb',bottom:'#24365e',shoe:'#3a2a20',tie:true,glasses:true,pose:'',look:4};
const T={skin:'#f3c7a2',hair:'#3b2116',bun:true,lash:true,aodai:true,top:'#8fbaf5',pose:'book',earring:true};
document.getElementById('cast').innerHTML=place(T,130,520,1.02,'bob',0)+place(P[2],548,520,.74,'bob',.9)+place(P[1],440,520,.74,'bob',.4)+place(P[0],330,520,.74,'bob',1.3);
document.getElementById('cast2').innerHTML=place({...T2,pose:'book',look:3},130,520,1.02,'bob',.5)+place({...P[5],mood:'worried',look:-5},574,520,.74,'bob',1.1)+place(P[4],446,520,.74,'bob',.2)+place({...P[3],pose:'raise'},330,520,.74,'bob',.8);
{const BL='M150 50 C300 -6 560 34 730 18 C870 6 912 130 896 270 C884 390 906 500 800 560 C680 626 430 584 270 592 C120 600 14 542 22 404 C28 300 -16 140 150 50 Z';
 let w=`<defs><clipPath id="blobc"><path d="${BL}"/></clipPath><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f1ff"/><stop offset="1" stop-color="#c9dcff"/></linearGradient><linearGradient id="desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dcb2"/><stop offset="1" stop-color="#d9ab6c"/></linearGradient></defs>`;
 w+=`<path d="${BL}" transform="translate(450 300) scale(1.05) translate(-450 -300)" fill="#ffffff" opacity=".14"/>`;
 w+=`<g clip-path="url(#blobc)"><rect width="900" height="600" fill="url(#wall)"/>`;
 w+=`<rect x="150" y="40" width="760" height="290" rx="22" fill="url(#frame)"/><rect x="164" y="54" width="732" height="262" rx="14" fill="url(#board)"/>`;
 w+=`<g stroke="#f1fbf5" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".85"><circle cx="250" cy="120" r="26"/><path d="M240 146 v14 h20 v-14 M238 172 h24 M244 112 q6 -8 12 0"/><path d="M212 84 l-12 -12 M250 76 v-16 M288 84 l12 -12 M200 122 h-16 M300 122 h16"/></g>`;
 w+=`<g stroke="#f1fbf5" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round" opacity=".85"><path d="M780 90 l90 -30 -40 86 -14 -36z M816 110 l54 -50"/><path d="M770 120 q-40 30 -80 20" stroke-dasharray="10 12"/></g>`;
 w+=`<path d="M840 220 l6 14 14 6 -14 6 -6 14 -6 -14 -14 -6 14 -6z" fill="#f1fbf5" opacity=".8"/>`;
 w+=`<text x="380" y="120" fill="#f1fbf5" font-family="Nunito" font-weight="800" font-size="30" opacity=".9">Lớp 7A</text>`;
 w+=place({...P[3],pose:'raise'},310,452,.8,'bob',.2)+place({...P[4],pose:'raise'},585,452,.8,'bob',.9)+place({...P[5],pose:''},800,452,.8,'bob',.5);
 w+=`<rect x="0" y="420" width="900" height="34" rx="10" fill="url(#desk)"/><rect x="0" y="452" width="900" height="160" fill="#b98a52" opacity=".35"/>`;
 w+=`<g><rect x="260" y="404" width="90" height="16" rx="3" fill="#2F6FE0"/><rect x="266" y="392" width="80" height="14" rx="3" fill="#F2A623"/><rect x="620" y="406" width="100" height="14" rx="3" fill="#ffffff"/><rect x="628" y="394" width="86" height="14" rx="3" fill="#E0473C"/></g>`;
 w+=place({...P[0],pose:'raise'},165,628,.98,'bob',0)+place({...P[1],pose:'raise',mood:'calm',look:2},445,640,1.02,'bob',.6)+place({...P[2],pose:'raise',look:-2},720,628,.98,'bob',1.1);
 w+=`<rect x="0" y="560" width="900" height="40" fill="url(#desk)"/></g>`;
 w+=`<path d="${BL}" fill="none" stroke="#F2A623" stroke-width="9" stroke-linecap="round" stroke-dasharray="760 520 520 1400" stroke-dashoffset="-1500"/>`;
 document.getElementById('welcome').innerHTML=w;}
document.querySelectorAll('.stage .wave').forEach(wv=>wv.innerHTML=Array.from({length:26},(_,i)=>`<span style="animation-delay:${(i*37%100)/100}s;animation-duration:${.7+(i*13%5)/10}s"></span>`).join(''));
/* switch between the two practice modes: every 6s, or by tab */
{const tabs=[...document.querySelectorAll('.mode')],scs=[...document.querySelectorAll('.scene')],modes=document.querySelector('.modes');let cur=0,tm=null;
 const show=k=>{cur=k;tabs.forEach((t,n)=>{t.setAttribute('aria-selected',n===k);t.tabIndex=n===k?0:-1});
  scs.forEach((sc,n)=>{sc.classList.toggle('on',n===k);if(n===k)sc.querySelectorAll('.card').forEach(c=>{c.style.animation='none';void c.offsetWidth;c.style.animation=''})})};
 const auto=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(auto)tm=setInterval(()=>show((cur+1)%2),6000);else modes.classList.add('manual');
 tabs.forEach((t,n)=>{t.addEventListener('click',()=>{clearInterval(tm);modes.classList.add('manual');show(n)});
  t.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const k=(n+1)%2;tabs[k].focus();tabs[k].click()}})});
 window.tlScene=show;}
const S=[
 ['Chuẩn bị','Chọn cấp học, một tình huống công tác giảng dạy hoặc công tác chủ nhiệm, rồi chọn cách luyện.','<rect x="30" y="14" width="110" height="74" rx="14" fill="#2F6FE0" opacity=".14"/><rect x="44" y="28" width="60" height="8" rx="4" fill="#2F6FE0"/><rect x="44" y="46" width="80" height="6" rx="3" fill="#9db7e8"/><rect x="44" y="60" width="70" height="6" rx="3" fill="#9db7e8"/><circle cx="150" cy="70" r="16" fill="#F2A623"/><path d="M143 70l5 5 9-10" stroke="#14315E" stroke-width="3" fill="none"/>'],
 ['Trong lớp học','Bạn biết nhiệm vụ nhưng chưa biết tính cách học sinh. Hãy quan sát và xử lý bằng lời nói.','<rect x="20" y="40" width="90" height="34" rx="17" fill="#2F6FE0"/>'+[6,12,8,14,10,6,12,8,4].map((h,i)=>`<rect x="${34+i*8}" y="${57-h}" width="4" height="${h*2}" rx="2" fill="#fff"/>`).join('')+'<rect x="122" y="18" width="70" height="30" rx="14" fill="#F2A623"/><rect x="134" y="30" width="44" height="6" rx="3" fill="#14315E" opacity=".5"/>'],
 ['Xem nhận xét','Bạn xem cấp độ của buổi luyện và nhận xét theo tiêu chí, kèm căn cứ.','<rect x="40" y="10" width="110" height="80" rx="12" fill="#fff" stroke="#c9d6ef" stroke-width="2"/>'+[0,1,2].map(i=>`<circle cx="60" cy="${32+i*20}" r="6" fill="${['#22a06b','#22a06b','#e0574f'][i]}"/><rect x="74" y="${29+i*20}" width="${[60,50,56][i]}" height="6" rx="3" fill="#c9d6ef"/>`).join('')],
 ['Luyện lại','Vào lại tình huống đó và xử lý những chỗ chưa tốt theo cách khác.','<rect x="20" y="58" width="170" height="8" rx="4" fill="#c9d6ef"/><rect x="20" y="58" width="96" height="8" rx="4" fill="#2F6FE0"/><circle cx="116" cy="62" r="11" fill="#F2A623" stroke="#fff" stroke-width="3"/><path d="M80 32a26 26 0 1 1 -4 18" stroke="#2F6FE0" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M70 26l6 10 10-6" stroke="#2F6FE0" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>']];
document.getElementById('steps').innerHTML=S.map(([h,p,gr],i)=>`<div class="step"><span class="n">Bước ${i+1}</span><svg viewBox="0 0 210 100" aria-hidden="true">${gr}</svg><h3>${h}</h3><p>${p}</p></div>`).join('');
const start=[['Chờ cô xử lý',''],['Lúng túng',''],['Đang ngó sang','']];
const R=[
 {t:'“Nam, nộp bài cho cô. Dùng AI là gian lận, cô trừ điểm.”',s:[['Đắc ý','warn'],['Xấu hổ, thu mình','bad'],['Giấu điện thoại','warn']],
  h:'Dừng được vi phạm, nhưng Hoài Nam không còn học được gì.',p:'Phạt công khai khiến Hoài Nam mất mặt. Quy định lớp vốn cho dùng AI để tra từ, nên gọi là “gian lận” là quy kết quá tay. Gia Huy học được một bài khác: giấu cho kỹ.',c:[1,0,0]},
 {t:'“Thôi, các em làm tiếp đi, chuyện này để cuối giờ.”',s:[['Thấy bị phớt lờ','bad'],['Tiếp tục dùng AI','warn'],['Mở chatbot theo','bad']],
  h:'Giữ được nhịp, nhưng lớp vừa học rằng làm hộ không có hệ quả.',p:'Ngọc Lan báo mà không được ghi nhận, lần sau sẽ im lặng. Gia Huy thấy Hoài Nam không sao nên bắt chước. Một lựa chọn với một em lan ra cả lớp.',c:[1,0,0]},
 {t:'“Cảm ơn Lan. Nam ơi, lớp mình cho dùng AI tra từ nhưng câu phải tự viết. Em gạch chân chỗ AI viết rồi viết lại hai câu đầu bằng tiếng Anh của em nhé.”',s:[['Yên tâm làm tiếp','good'],['Tự viết lại câu','good'],['Ghi chú dùng AI','good']],
  h:'Hoạt động tiếp tục và Hoài Nam vẫn phải tự làm phần cốt lõi.',p:'Bạn dựa vào quy định chung thay vì phán xét cá nhân, ghi nhận Ngọc Lan và giao cho Hoài Nam một việc cụ thể. Thử thêm: nói riêng với cặp của Hoài Nam thay vì trước cả lớp.',c:[1,1,1]}];
const crit=['Hoạt động Luyện tập tiếp tục','Mọi học sinh vẫn được học','Dựa vào quy định chung của lớp'];
const k3=document.getElementById('kids3'),opts=document.getElementById('opts'),fbk=document.getElementById('fbk');
const draw=(s,mood)=>k3.innerHTML=s.map(([l,c],i)=>`<div>${head({...P[i],mood:c==='bad'?'worried':(c==='good'?'calm':P[i].mood)})}<b style="font-size:14px">${P[i].n}</b><br><span class="st ${c}">${l}</span></div>`).join('');
draw(start);
opts.innerHTML=R.map((r,i)=>`<button class="opt" aria-pressed="false" data-i="${i}"><em>${'ABC'[i]}</em><span>${r.t}</span></button>`).join('');
const feedback=r=>`<h3>${r.h}</h3><p>${r.p}</p><ul class="crit">${crit.map((c,k)=>`<li><b style="background:${r.c[k]?'var(--good)':'var(--bad)'}">${r.c[k]?'✓':'✕'}</b>${c}</li>`).join('')}</ul>`;
opts.addEventListener('click',e=>{const b=e.target.closest('.opt');if(!b)return;const r=R[+b.dataset.i];
 opts.querySelectorAll('.opt').forEach(o=>o.setAttribute('aria-pressed',o===b));draw(r.s);
 fbk.innerHTML=feedback(r);
 const slide=fbk.closest('.slide'),below=fbk.getBoundingClientRect().bottom-slide.getBoundingClientRect().bottom;if(below>0)slide.scrollBy({top:below+90})});
/* chừa sẵn chỗ cho nhận xét dài nhất, để ba câu không nhảy khi bấm */
const reserve=()=>{const shown=fbk.innerHTML;fbk.style.minHeight='';
 const tallest=Math.max(...R.map(r=>{fbk.innerHTML=feedback(r);return fbk.offsetHeight}));fbk.innerHTML=shown;fbk.style.minHeight=tallest+'px'};
document.fonts.ready.then(reserve);addEventListener('resize',reserve);
mountDefs();
/* falling dust and letters behind the hero, plus a word-by-word headline reveal */
{const fx=document.getElementById('fx'),L='ABC?ABC?';let h='';
 for(let i=0;i<24;i++){const ch=i%4===3,x=(i*41+7)%100,dur=16+(i*7%12),del=-(i*53%dur),sw=3+(i%4);
  h+=ch?`<span class="ch" style="left:${x}%;font-size:${16+(i*5%12)}px;opacity:${.2+(i%3)*.05};animation-duration:${dur}s,${sw}s;animation-delay:${del}s,${-i}s">${L[i%L.length]}</span>`
       :`<span class="star" style="left:${x}%;width:${18+(i%4)*5}px;height:${18+(i%4)*5}px;opacity:${.75+(i%3)*.1};animation-duration:${dur}s,${sw}s;animation-delay:${del}s,${-i}s"><svg viewBox="0 0 24 24" style="animation-duration:${5+i%5}s,${1.6+(i%4)*.5}s;animation-direction:${i%2?'reverse':'normal'},normal"><path d="M12 1.5l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.5 5.7 20.9 7 13.8 1.8 8.9l7.1-.9z" fill="url(#stg)" stroke="#fff6dc" stroke-width=".8" stroke-linejoin="round"/></svg></span>`}
 fx.innerHTML='<svg width="0" height="0" style="position:absolute"><defs><radialGradient id="stg" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#fff0b0"/><stop offset=".45" stop-color="#FFC531"/><stop offset="1" stop-color="#E8900A"/></radialGradient></defs></svg>'+h;
 const h1=document.querySelector('.hero h1');h1.setAttribute('aria-label',h1.textContent);
 h1.innerHTML=h1.textContent.split(' ').map((w,i)=>`<span class="w" aria-hidden="true" style="animation-delay:${.15+i*.06}s">${w}</span>`).join(' ');}

/* nhạc nền: có file assets/audio/until-you.mp3 thì đĩa chơi bài đó, chưa có thì chơi một điệu ngắn tạo bằng mã */
const hasSong=await fetch('assets/audio/until-you.mp3',{method:'HEAD'}).then(r=>r.ok,()=>false);
const NOTES=[523,659,784,659,880,784,659,587,523,587,659,784,659,587,523,392],NOTE_GAP=.42,NOTE_SECONDS=1.6;
function makeTune(){
 const rate=ac.sampleRate,tune=ac.createBuffer(1,Math.round(NOTES.length*NOTE_GAP*rate),rate),out=tune.getChannelData(0);
 NOTES.forEach((pitch,n)=>{const at=Math.round(n*NOTE_GAP*rate);
  for(let i=0;i<NOTE_SECONDS*rate;i++){const t=i/rate;out[(at+i)%out.length]+=.16*Math.exp(-3.2*t)*Math.min(1,t*200)*(Math.sin(2*Math.PI*pitch*t)+.35*Math.sin(4*Math.PI*pitch*t))}});
 return tune}
const ui=document.getElementById('music'),bp=document.getElementById('mplay'),vol=document.getElementById('mvol'),ic=document.getElementById('micon');
const ON='<rect x="5" y="4" width="3.5" height="12" rx="1" fill="currentColor"/><rect x="11.5" y="4" width="3.5" height="12" rx="1" fill="currentColor"/>',OFF='<path d="M6 4l10 6-10 6z" fill="currentColor"/>';
const SONG='assets/audio/until-you.mp3';let el=null,ac=null,gain=null,buf=null,src=null,loading=null,playing=false,offset=0,startedAt=0;
const memory=JSON.parse(localStorage.getItem('teachlab-music')??'{}');let wanted=!memory.isOff;if(memory.volume!==undefined)vol.value=memory.volume;
const keep=()=>localStorage.setItem('teachlab-music',JSON.stringify({isOff:!wanted,volume:+vol.value}));
function ensure(){
 if(ac)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC){bp.disabled=true;return}
 ac=new AC();gain=ac.createGain();gain.gain.value=+vol.value;gain.connect(ac.destination);
 if(!hasSong){buf=makeTune();return}
 loading=fetch(SONG).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(ab=>new Promise((ok,no)=>ac.decodeAudioData(ab,ok,no))).then(b=>{buf=b})
  .catch(()=>{el=new Audio(SONG);el.loop=true;el.volume=+vol.value;if(playing)el.play().catch(()=>{})});window.tlMusic={get ac(){return ac},get buf(){return buf},get playing(){return playing}}}
async function startMusic(){
 ensure();if(!ac)return;
 /* trình duyệt chặn tiếng thì resume chờ tới lần bấm đầu tiên, đĩa chỉ quay khi nhạc thật sự chạy */
 await ac.resume();await loading;if(!wanted)return;
 playing=true;ui.classList.add('on');bp.setAttribute('aria-label','Tắt nhạc');ic.innerHTML=ON;
 if(el){el.play().catch(()=>{});return}if(src)return;
 src=ac.createBufferSource();src.buffer=buf;src.loop=true;src.connect(gain);
 const at=offset%buf.duration;src.start(0,at);startedAt=ac.currentTime-at}
function stopMusic(){playing=false;ui.classList.remove('on');bp.setAttribute('aria-label','Bật nhạc');ic.innerHTML=OFF;
 if(el)el.pause();if(src){offset=ac.currentTime-startedAt;try{src.stop()}catch(e){}src=null}}
bp.addEventListener('click',()=>{wanted=!playing;keep();wanted?startMusic():stopMusic()});
vol.addEventListener('input',()=>{if(gain)gain.gain.value=+vol.value;if(el)el.volume=+vol.value;keep()});
/* starts when the page opens; where the browser blocks sound, it starts on the first tap, click or key press */
if(hasSong&&wanted){startMusic();
 const events=['pointerdown','keydown','touchstart'],unlock=e=>{events.forEach(t=>removeEventListener(t,unlock,true));
  if(!playing&&!e.target.closest?.('#mplay'))startMusic()};
 events.forEach(t=>addEventListener(t,unlock,true))}
/* ---------- horizontal slides: arrows, dots, keyboard, wheel, swipe ---------- */
{const hero=document.querySelector('header.hero'),main=document.querySelector('main'),foot=document.querySelector('body>footer');
 const deck=document.createElement('div');deck.className='deck';hero.before(deck);
 const slides=[hero,...main.querySelectorAll(':scope>section')];
 slides.forEach(el=>{el.classList.add('slide');deck.append(el)});
 if(foot)slides[slides.length-1].append(foot);main.remove();
 const nav=hero.querySelector('nav'),bar=document.createElement('div');bar.className='topbar';bar.append(nav);document.body.prepend(bar);
 const setNavH=()=>document.documentElement.style.setProperty('--navh',bar.offsetHeight+'px');setNavH();
 const navLinks=[...nav.querySelectorAll('.links a')];
 const names=['Trang chủ','Thử 30 giây','Cách luyện','Vì sao cần','Bắt đầu'];
 const pg=document.createElement('nav');pg.className='pager';pg.setAttribute('aria-label','Chuyển trang');
 const arr=d=>`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d?'M6 3l5 5-5 5':'M10 3L5 8l5 5'}" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
 pg.innerHTML=`<button class="ar" data-d="-1" aria-label="Trang trước">${arr(0)}</button><span class="dots">${slides.map((_,i)=>`<button aria-label="${names[i]||'Trang '+(i+1)}"></button>`).join('')}</span><button class="ar" data-d="1" aria-label="Trang sau">${arr(1)}</button>`;
 document.body.append(pg);
 const dots=[...pg.querySelectorAll('.dots button')],[prev,next]=pg.querySelectorAll('.ar');let cur=0,lock=0;
 const go=k=>{k=Math.max(0,Math.min(slides.length-1,k));cur=k;deck.style.transform=`translateX(${-100*k}%)`;
  dots.forEach((d,i)=>d.setAttribute('aria-current',i===k));prev.disabled=k===0;next.disabled=k===slides.length-1;
  slides.forEach((s,i)=>{s.inert=i!==k});navLinks.forEach(a=>a.setAttribute('aria-current',a.getAttribute('href')==='#'+slides[k].id));lock=Date.now()};
 window.tlGo=go;
 prev.onclick=()=>go(cur-1);next.onclick=()=>go(cur+1);dots.forEach((d,i)=>d.onclick=()=>go(i));
 addEventListener('keydown',e=>{if(e.defaultPrevented||e.target.closest('input,select,textarea,.modes'))return;
  if(e.key===' '&&e.target.closest('button,a'))return;
  if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();go(cur+1)}
  else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(cur-1)}
  else if(e.key==='Home'){go(0)}else if(e.key==='End'){go(slides.length-1)}});
 /* trang còn phần chưa thấy thì cuộn trong trang đã, một lần vuốt dài chỉ sang một trang */
 let lastWheel=0;
 addEventListener('wheel',e=>{if(e.ctrlKey)return;const now=Date.now(),isNewSwipe=now-lastWheel>150,s=slides[cur];lastWheel=now;
  const left=e.deltaY>0?s.scrollHeight-s.clientHeight-s.scrollTop:s.scrollTop;
  if(left>2&&getComputedStyle(s).overflowY!=='hidden')return;
  e.preventDefault();if(isNewSwipe&&now-lock>700&&Math.abs(e.deltaY)>15)go(cur+Math.sign(e.deltaY))},{passive:false});
 let tx=0,ty=0;
 addEventListener('touchstart',e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
 addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;
  if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.3)go(cur+(dx<0?1:-1))},{passive:true});
 document.querySelectorAll('a[href^="#"]').forEach(a=>{const id=a.getAttribute('href').slice(1);const i=slides.findIndex(s=>s.id===id);
  if(i>=0||id==='')a.addEventListener('click',e=>{e.preventDefault();go(i>=0?i:0)})});
 const jump=k=>{deck.style.transition='none';go(k);void deck.offsetWidth;deck.style.transition=''};
 addEventListener('resize',()=>{setNavH();jump(cur)});
 /* trang khác dẫn tới đúng phần, ví dụ index.html#thu */
 jump(slides.findIndex(s=>'#'+s.id===location.hash));}

/* đã đăng nhập thì các nút dẫn thẳng vào phòng luyện */
{const {user}=await fetch('/api/account/me',{method:'POST'}).then(r=>r.json(),()=>({}));
 if(user){document.getElementById('auth').innerHTML='<a class="login reg" href="phong.html">Vào phòng luyện</a>';
  document.querySelectorAll('[data-start]').forEach(a=>{a.href='phong.html'})}}
