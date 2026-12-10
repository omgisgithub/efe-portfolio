(function(){
'use strict';
var ROOT=document.documentElement;
var BASE=ROOT.dataset.base||'';
function url(p){return BASE+p;}
var I=window.EFE_I18N||{};
var KLAR=window.KLAR||{par:0,t:null};
var MEDIA={
sky:{
768:{av1:'img/himmel/opt/sky-768.av1.63d3d94d.mp4',hevc:'img/himmel/opt/sky-768.hevc.0bdde524.mp4',h264:'img/himmel/opt/sky-768.h264.36de3a6d.mp4'},
960:{hevc:'img/himmel/opt/sky-960.hevc.61b3b737.mp4',vp9:'img/himmel/opt/sky-960.vp9.7268d3f8.webm',h264:'img/himmel/opt/sky-960.h264.5d16f344.mp4'},
1280:{hevc:'img/himmel/opt/sky-1280.hevc.926c706f.mp4',vp9:'img/himmel/opt/sky-1280.vp9.2665c681.webm',h264:'img/himmel/opt/sky-1280.h264.01d0d904.mp4'},
1920:{hevc:'img/himmel/opt/sky-1920.hevc.0d15e088.mp4',vp9:'img/himmel/opt/sky-1920.vp9.a1303bf8.webm',h264:'img/himmel/opt/sky-1920.h264.e10286c1.mp4'},
2560:{hevc:'img/himmel/opt/sky-2560.hevc.a32cc187.mp4',vp9:'img/himmel/opt/sky-2560.vp9.924832b4.webm',h264:'img/himmel/opt/sky-1920.h264.e10286c1.mp4'}
},
skyPacked:{1280:'img/himmel/opt/sky-packed-1280.682f21e7.webp',1920:'img/himmel/opt/sky-packed-1920.96fc1adc.webp',2560:'img/himmel/opt/sky-packed-2560.f274cc2b.webp'},
varnish:{960:'img/p4/firnis-1600.af57e31d.webp',1600:'img/firnis.8dd7ffd3.webp'},
films:{
uslovie:{
1600:{av1:'img/opt/films/uslovie-1600.av1.5c3e13f9.mp4',hevc:'img/opt/films/uslovie-1600.hevc.bdd9aeb6.mp4',h264:'img/opt/films/uslovie-1600.h264.bcada73a.mp4'},
960:{av1:'img/opt/films/uslovie-960.av1.0db24953.mp4',hevc:'img/opt/films/uslovie-960.hevc.f73d690f.mp4',h264:'img/opt/films/uslovie-960.h264.84231356.mp4'},
640:{av1:'img/opt/films/uslovie-640.av1.2092e8d2.mp4',h264:'img/opt/films/uslovie-640.h264.9514614e.mp4'}
},
pitchside:{
1120:{av1:'img/opt/films/pitchside-paper-1120.av1.ce2e2cd9.mp4',h264:'img/opt/films/pitchside-paper-1120.h264.b75b886d.mp4'},
640:{av1:'img/opt/films/pitchside-paper-640.av1.897b07f3.mp4',hevc:'img/opt/films/pitchside-paper-640.hevc.a6482812.mp4',h264:'img/opt/films/pitchside-paper-640.h264.7b86717d.mp4'}
},
demo:{
1440:{av1:'img/opt/films/pitchside-demo-1440.av1.ccc8c13e.mp4',hevc:'img/opt/films/pitchside-demo-1440.hevc.835b19c8.mp4',h264:'img/opt/films/pitchside-demo-1440.h264.608b4d98.mp4'},
960:{av1:'img/opt/films/pitchside-demo-960.av1.2001294a.mp4',hevc:'img/opt/films/pitchside-demo-960.hevc.4ad50642.mp4',h264:'img/opt/films/pitchside-demo-960.h264.946ec299.mp4'}
},
aruaq:{
960:{av1:'img/opt/films/aruaq-960.av1.2e7acdb0.mp4',h264:'img/opt/films/aruaq-960.h264.22c874a6.mp4'},
640:{av1:'img/opt/films/aruaq-640.av1.4caa4cd5.mp4',hevc:'img/opt/films/aruaq-640.hevc.159f30ef.mp4',h264:'img/opt/films/aruaq-640.h264.31f918e9.mp4'}
}
}
};
var FILM_TIERS={uslovie:[1600,960,640],pitchside:[1120,640,640],aruaq:[960,640,640],demo:[1440,960,960]};
var $=function(id){return document.getElementById(id);};
var clamp=function(v,a,b){a=a||0;b=b===undefined?1:b;return v<a?a:v>b?b:v;};
var smooth=function(a,b,v){v=clamp((v-a)/(b-a));return v*v*(3-2*v);};
var still=matchMedia('(prefers-reduced-motion: reduce)').matches;
var dpr=window.devicePixelRatio||1;
var hasIO='IntersectionObserver'in window;
var idle=function(fn,ms){if(window.requestIdleCallback)requestIdleCallback(fn,{timeout:ms||1500});else setTimeout(fn,300);};
var onLoad=function(fn){if(document.readyState==='complete')fn();else addEventListener('load',fn,{once:true});};
function conn(){return navigator.connection||{};}
function isConstrained(){
var c=conn();
return still||!!c.saveData||['slow-2g','2g','3g'].indexOf(c.effectiveType)>=0||(c.downlink>0&&c.downlink<1.5)||
!!(navigator.deviceMemory&&navigator.deviceMemory<=2)||!!(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=2);
}
var lean=!still&&isConstrained();
var CODEC_MIME={av1:'video/mp4; codecs="av01.0.08M.08"',hevc:'video/mp4; codecs="hvc1.1.6.L120.90"',vp9:'video/webm; codecs="vp09.00.50.08"'};
var probeEl=document.createElement('video'),picked={},probes={};
function decodable(codec,w,h,fps,br){
var type=CODEC_MIME[codec],mc=navigator.mediaCapabilities;
if(!type||!probeEl.canPlayType||!probeEl.canPlayType(type)||!mc||!mc.decodingInfo)return Promise.resolve(null);
try{return mc.decodingInfo({type:'file',video:{contentType:type,width:w,height:h,bitrate:br,framerate:fps}}).catch(function(){return null;});}
catch(e){return Promise.resolve(null);}
}
function pickCodec(w,h,fps,br){
var key=w+'x'+h+'@'+fps;
if(!probes[key])probes[key]=Promise.all([decodable('av1',w,h,fps,br),decodable('hevc',w,h,fps,br)]).then(function(r){
var a=r[0],v=r[1];
if(a&&a.supported&&(a.powerEfficient||(w<=960&&conn().effectiveType==='3g')))return'av1';
if(v&&v.supported&&v.powerEfficient)return'hevc';
return'h264';
},function(){return'h264';}).then(function(c){picked[key]=c;return c;});
return probes[key];
}
function pickSkyCodec(w,h,fps,br){
if(w<=768){
return Promise.all([decodable('av1',w,h,fps,br),decodable('hevc',w,h,fps,br)]).then(function(r){
var a=r[0],v=r[1];
if(a&&a.supported)return'av1';
if(v&&v.supported&&v.powerEfficient)return'hevc';
return'h264';
},function(){return'h264';});
}
return Promise.all([decodable('hevc',w,h,fps,br),decodable('vp9',w,h,fps,br)]).then(function(r){
var v=r[0],p=r[1];
if(v&&v.supported&&v.powerEfficient)return'hevc';
if(p&&p.supported&&p.powerEfficient)return'vp9';
return'h264';
},function(){return'h264';});
}
function filmGeom(w){return[w,Math.round(w*10/16)];}
function filmBr(w){return w>=1400?3e6:w>=1100?2e6:w>=900?1.4e6:7e5;}
function filmCodec(w){var g=filmGeom(w);return picked[g[0]+'x'+g[1]+'@30']||'h264';}
Object.keys(FILM_TIERS).forEach(function(k){FILM_TIERS[k].forEach(function(w){var g=filmGeom(w);pickCodec(g[0],g[1],30,filmBr(w));});});
function setFilm(v,key,w,onFallback){
var set=MEDIA.films[key][w],c=filmCodec(w);if(!set[c])c='h264';
v.dataset.tier=w;v.dataset.codec=c;v.dataset.key=key;v.src=url(set[c]);
if(!v.dataset.guard){
v.dataset.guard='1';
v.addEventListener('error',function(){
if(!v.getAttribute('src')||v.dataset.codec==='h264')return;
var t=v.currentTime||0,s=MEDIA.films[v.dataset.key][v.dataset.tier];
v.dataset.codec='h264';v.src=url(s.h264);
if(t)v.addEventListener('loadedmetadata',function(){v.currentTime=t;},{once:true});
if(v._fallback)v._fallback();
});
}
v._fallback=onFallback||null;
}
var soloCur=null;
function solo(v){var c=soloCur;if(c&&c!==v&&!c.paused)c.pause();soloCur=v;}
var video=$('skysrc'),poster=null,source=null,started=false,heroLive=false,bauAwake=false;
var hero=$('hero'),herosky=$('herosky'),land=$('landing'),bau=$('technik'),world=$('world'),top=$('top'),city=$('city'),room=$('aruaq'),kontakt=$('kontakt');
var h1=hero.querySelector('h1'),tall=false;
var seen={hero:false,land:false,bau:false};
function srcW(){return source?(source.videoWidth||source.naturalWidth||0):0;}
function region(mask){
var W=source.videoWidth||source.naturalWidth,H=source.videoHeight||source.naturalHeight;
return mask?[0,H*2/3+1,W/2,H/3-1]:[0,0,W,H*2/3-1];
}
var targets=[].map.call(document.querySelectorAll('canvas[data-sky]'),function(c){
c.width=0;c.height=0;
return{c:c,ctx:c.getContext('2d',{alpha:false}),mask:c.dataset.sky==='mask',ax:.5,axp:c.dataset.axp?+c.dataset.axp:.5,ay:c.dataset.ay?+c.dataset.ay:1,
host:c.closest('.world,[data-scene]'),on:false,drawn:false,city:!!(c.parentNode&&c.parentNode.id==='city'),
ref:c.dataset.ref?document.getElementById(c.dataset.ref):null};
});
function undraw(t){if(t.drawn){t.drawn=false;t.c.classList.remove('drawn');}}
function release(t){undraw(t);t.c.width=0;t.c.height=0;}
function fitBatch(list){
var active=[],m=[];
for(var i=0;i<list.length;i++){
var t=list[i];if(!t.on)continue;
var w0=t.c.offsetWidth,h0=t.c.offsetHeight;
if(!w0||!h0)continue;
var rec={t:t,w0:w0,h0:h0};
if(t.ref){rec.rb=t.ref.getBoundingClientRect();rec.cb=t.c.getBoundingClientRect();}
active.push(rec);
}
for(var j=0;j<active.length;j++){
var a=active[j],t=a.t,w0=a.w0,h0=a.h0;
var w=t.city?240:t.mask?Math.min(Math.round(w0),960):Math.min(Math.round(w0*Math.min(dpr,2)),srcW()||2560);
var h=Math.max(2,Math.round(w*h0/w0));
if(a.rb){t.rw=a.rb.width;t.rh=a.rb.height;t.ox=a.cb.left-a.rb.left;t.oy=a.cb.top-a.rb.top;t.ow=w0;t.oh=h0;}
if(t.c.width!==w||t.c.height!==h){t.c.width=w;t.c.height=h;if(!t.mask&&!t.city)t.ctx.imageSmoothingQuality='high';undraw(t);}
if(!t.drawn&&source)paint(t);
}
}
function fit(t){fitBatch([t]);}
function paint(t){
if(!source||!t.c.width)return;
var r=region(t.mask);if(!r[2])return;
var ctx=t.ctx,cw=t.c.width,ch=t.c.height;
var ca=t.ref?t.rw/t.rh:cw/ch,sw=r[2],sh=r[3];
if(ca>sw/sh)sh=sw/ca;else sw=sh*ca;
var x0=r[0]+(r[2]-sw)*t.ax,y0=r[1]+(r[3]-sh)*t.ay;
if(t.ref){var k=sw/t.rw;ctx.drawImage(source,x0+t.ox*k,y0+t.oy*k,t.ow*k,t.oh*k,0,0,cw,ch);}
else ctx.drawImage(source,x0,y0,sw,sh,0,0,cw,ch);
if(t.city){
ctx.globalCompositeOperation='difference';ctx.fillStyle='#fff';ctx.fillRect(0,0,cw,ch);ctx.globalCompositeOperation='source-over';
}
if(!t.drawn){t.drawn=true;t.c.classList.add('drawn');}
}
function setOn(t,on){
if(t.on===on)return;
t.on=on;
if(on)fit(t);
else release(t);
}
var tick=0;
function frame(){
if(!source)return;
var odd=(tick++&1)===1,moving=source===video&&!video.paused;
for(var i=0;i<targets.length;i++){
var t=targets[i];
if(!t.on)continue;
if(t.city&&odd&&moving&&t.drawn)continue;
paint(t);
}
if(!heroLive&&source===video&&targets.some(function(t){return t.host===hero&&t.drawn;})){heroLive=true;herosky.classList.add('live');}
}
var looping=false;
function loop(){
if(video.paused){looping=false;return;}
looping=true;frame();
if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(loop);else requestAnimationFrame(loop);
}
function refit(){
tall=innerWidth<innerHeight;
targets.forEach(function(t){t.ax=tall?t.axp:.5;undraw(t);});
fitBatch(targets);
}
function ensurePoster(){
if(poster||source===video)return;
poster=new Image();poster.decoding='async';
poster.onload=function(){if(source!==video){source=poster;refit();}};
var px=innerWidth*Math.min(dpr,2);
poster.src=url(px>=2200?MEDIA.skyPacked[2560]:px>1400?MEDIA.skyPacked[1920]:MEDIA.skyPacked[1280]);
}
function skyTier(){var px=Math.round(innerWidth*Math.min(dpr,2));return innerWidth<=450&&px<=820?768:px<=960?960:px<=1440?1280:px<1800?1920:2560;}
var SKY_H={768:648,960:816,1280:1080,1920:1608,2560:2160},SKY_BR={768:4.5e5,960:1.2e6,1280:2e6,1920:3.5e6,2560:5.5e6};
function start(){
if(started||still)return;started=true;
var tier=skyTier(),set=MEDIA.sky[tier];
pickSkyCodec(tier,SKY_H[tier],30,SKY_BR[tier]).then(function(c){
if(!set[c])c='h264';
if(KLAR.t!==null)video.addEventListener('loadedmetadata',function(){video.currentTime=KLAR.t;},{once:true});
video.addEventListener('playing',function(){
if(source!==video){source=video;refit();}
if(!looping)loop();
if(KLAR.t!==null&&!KLAR.held){KLAR.held=1;calms[0].click();}
});
video.addEventListener('error',function(){
if(!video.getAttribute('src')||video.dataset.codec==='h264')return;
video.dataset.codec='h264';video.src=url(set.h264);sky();
});
video.dataset.codec=c;video.src=url(set[c]);
sky();
});
}
var calms=[].slice.call(document.querySelectorAll('[data-calm]')),stopped=lean;
function sky(){
if(still||!video.getAttribute('src'))return;
var live=seen.hero||seen.land||(seen.bau&&bauAwake);
if(!stopped&&live&&!document.hidden)video.play().catch(function(){});else video.pause();
}
function calmLabels(){
calms.forEach(function(c){var say=stopped?I.moveClouds:I.stopClouds;c.classList.toggle('off',stopped);if(c.id==='calm')c.setAttribute('aria-label',say);else c.textContent=say;});
}
document.addEventListener('visibilitychange',sky);
calms.forEach(function(b){b.addEventListener('click',function(){
stopped=!stopped;calmLabels();
hero.classList.toggle('calmed',stopped);
if(!stopped)start();
sky();
});});
if(still)calms.forEach(function(b){b.hidden=true;});
else if(lean)calmLabels();
if(hasIO){
var io=new IntersectionObserver(function(list){
list.forEach(function(en){
var el=en.target,on=en.isIntersecting;
if(el===hero)seen.hero=on;else if(el===land)seen.land=on;else if(el===world)seen.bau=on;
targets.forEach(function(t){if(t.host===el)setOn(t,on);});
});
if(!source&&targets.some(function(t){return t.on&&t.host!==hero;}))ensurePoster();
sky();
},{rootMargin:'40px'});
[hero,land,world].forEach(function(h){if(h)io.observe(h);});
var wien=city&&city.querySelector('img');
var near=new IntersectionObserver(function(list){
list.forEach(function(en){
if(!en.isIntersecting)return;near.unobserve(en.target);
ensurePoster();
if(en.target===land){land.classList.add('near');if(wien&&wien.decode)wien.decode().catch(function(){});}
});
},{rootMargin:'800px 0px'});
[land,bau].forEach(function(h){if(h)near.observe(h);});
}else{
seen.hero=seen.land=seen.bau=true;if(land)land.classList.add('near');
targets.forEach(function(t){t.on=true;});ensurePoster();
}
onLoad(function(){
if(!lean)idle(function(){
var vi=new Image(),src=url(matchMedia('(max-width:760px), (max-width:1700px) and (max-height:960px) and (max-resolution:1.1dppx)').matches?MEDIA.varnish[960]:MEDIA.varnish[1600]);
vi.onload=vi.onerror=function(){ROOT.classList.add('varnish-on');};
vi.src=src;
},1000);
if(!still&&!lean)idle(start,1500);
});
var th=64,hh=1,h1Rest=0,h1Fs=0,prev={};
var hintEl=hero.querySelector('.hint'),calmEl=$('calm');
var geom={heroTop:0,heroBottom:1,landTop:1e9,roomTop:1e9,roomBottom:-1,kBottom:0,kFirstTop:0};
function measure(){
var sy=scrollY;
var hr=hero.getBoundingClientRect(),lr=land.getBoundingClientRect();
var rr=room?room.getBoundingClientRect():null;
var kr=kontakt?kontakt.getBoundingClientRect():null;
var kt=kontakt&&kontakt.firstElementChild?kontakt.firstElementChild.getBoundingClientRect().top:0;
th=top.offsetHeight;hh=hr.height||hero.offsetHeight||1;
h1Fs=parseFloat(getComputedStyle(h1).fontSize);h1Rest=h1.offsetTop+.08*h1Fs;
geom.heroTop=hr.top+sy;geom.heroBottom=hr.bottom+sy;
geom.landTop=lr.top+sy;
geom.roomTop=rr?rr.top+sy:1e9;geom.roomBottom=rr?rr.bottom+sy:-1;
geom.kBottom=kr?kr.bottom+sy:0;geom.kFirstTop=kt+sy;
var foot=$('foot');if(foot)land.style.setProperty('--foot',foot.offsetHeight+'px');
}
function put(el,key,name,val){if(el&&prev[key]!==val){prev[key]=val;el.style.setProperty(name,val);}}
function flag(el,key,cls,on){if(prev[key]!==on){prev[key]=on;el.classList.toggle(cls,on);}}
function onScroll(){
var y=scrollY,vh=innerHeight,g=clamp(y/hh);
var edge=geom.heroBottom-y,lrTop=geom.landTop-y,onland=lrTop<=0;
var under=onland&&(geom.kFirstTop-y)<th+8&&(geom.kBottom-y)>0;
var dark=(geom.roomTop-y)<=th+4&&(geom.roomBottom-y)>th;
var solid=under||(!onland&&edge<=th);
flag(top,'solid','solid',solid);flag(top,'past','past',!onland&&edge<=th);flag(top,'dark','dark',dark);
var cutVal=solid||onland?0:clamp(th+56-edge,0,th+56);
put(top,'cut','--cut',cutVal.toFixed(1)+'px');
var sy=!still&&KLAR.par?g*hh*KLAR.par:0;
if(KLAR.par&&!still)put(herosky,'sy','--sy',sy.toFixed(1));
var cap=(geom.heroTop-y)+sy+h1Rest,F=Math.max(24,Math.min(.7*h1Fs,h1Rest-th-4));
var gs=g.toFixed(3);
put(hintEl,'g','--g',gs);put(calmEl,'gc','--g',gs);
put(h1,'hf','--hf',(1-smooth(th+4,th+4+F,cap)).toFixed(3));
flag(hero,'scrolled','scrolled',g>.25);
if(lrTop<vh&&!still&&city){
var q=clamp((vh-lrTop)/(vh*.9));
var tx='translate3d(0,'+((1-q)*28).toFixed(2)+'px,0)';
if(prev.cityTx!==tx){prev.cityTx=tx;city.style.transform=tx;}
}
}
var queued=0;
addEventListener('scroll',function(){if(!queued)queued=requestAnimationFrame(function(){queued=0;onScroll();});},{passive:true});
var lastW=innerWidth,coarse=matchMedia('(pointer:coarse)').matches;
addEventListener('resize',function(){
if(!coarse||innerWidth!==lastW){lastW=innerWidth;measure();refit();}
onScroll();
});
measure();refit();onScroll();
onLoad(function(){measure();refit();onScroll();});
var appCssLink=document.querySelector('link[href*="app."]');
if(appCssLink)appCssLink.addEventListener('load',function(){measure();refit();onScroll();});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){measure();refit();onScroll();});
(function(){
var cp=$('copy'),say=$('copy-say'),ADDR='hallo@efe.works',kb=false;
if(!cp)return;
function told(ok){
say.textContent=(ok?I.copied:I.copyFail)+ADDR;
if(ok){cp.classList.add('done');clearTimeout(cp.t);cp.t=setTimeout(function(){cp.classList.remove('done');say.textContent='';},2600);}
}
function fallback(){
var t=document.createElement('textarea');t.value=ADDR;t.setAttribute('readonly','');t.style.cssText='position:fixed;left:-99px;top:0;opacity:0';
document.body.appendChild(t);t.select();var ok=false;try{ok=document.execCommand('copy');}catch(e){}
t.remove();if(kb)cp.focus();told(ok);
}
cp.addEventListener('click',function(e){
kb=e.detail===0;
if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(ADDR).then(function(){told(true);},fallback);else fallback();
});
})();
(function(){
var lazy=[].slice.call(document.querySelectorAll('img[data-src],img[data-srcset]'));
function wake(im){
if(im.dataset.srcset){im.srcset=im.dataset.srcset;im.removeAttribute('data-srcset');}
if(im.dataset.src){im.src=im.dataset.src;im.removeAttribute('data-src');}
}
if(!hasIO){lazy.forEach(wake);return;}
var groups=new Map();
lazy.forEach(function(im){var g=im.closest('.dirs-row,.takes-frame')||im;if(!groups.has(g))groups.set(g,[]);groups.get(g).push(im);});
var lio=new IntersectionObserver(function(list){list.forEach(function(en){if(en.isIntersecting){lio.unobserve(en.target);groups.get(en.target).forEach(wake);}});},{rootMargin:'600px 0px'});
groups.forEach(function(v,g){lio.observe(g);});
})();
(function(){
var stack=$('stack'),btn=$('bautoggle'),lines=$('lines');
if(!bau||!world)return;
var tags=[].slice.call(world.querySelectorAll('.tag')),items=[].slice.call(bau.querySelectorAll('.legend li')),names=items.map(function(li){return li.querySelector('.pick');});
var paths=[].slice.call(document.querySelectorAll('#lines path')),explain=bau.querySelector('.explain'),e=0,anim=0,open=null,shown=null;
function leaders(){
if(!lines||getComputedStyle(lines).display==='none')return;
var was=world.style.getPropertyValue('--e');
world.style.setProperty('--e','1');
var base=bau.getBoundingClientRect(),ex=explain.getBoundingClientRect().right+26-base.left;
var ds=tags.map(function(t,i){
var a=names[i].getBoundingClientRect(),sp=items[i].querySelector('span').getBoundingClientRect(),b=t.getBoundingClientRect();
var x1=Math.max(a.right,sp.right)+12-base.left,y1=a.top+a.height/2-base.top,x2=b.left-base.left,y2=b.top-base.top;
var bend=Math.min(ex+(2-i)*18,x2-14);
return'M'+x1.toFixed(1)+' '+y1.toFixed(1)+' H'+bend.toFixed(1)+' L'+x2.toFixed(1)+' '+y2.toFixed(1);
});
for(var i=0;i<ds.length;i++)paths[i].setAttribute('d',ds[i]);
if(was)world.style.setProperty('--e',was);else world.style.removeProperty('--e');
}
function set(v){
e=v;var k=Math.max(0,Math.min(1,(e-.72)/.28)),ks=k.toFixed(4);
world.style.setProperty('--e',e.toFixed(4));world.style.setProperty('--k',ks);bau.style.setProperty('--k',ks);
var o=e>.5;if(o!==open){open=o;btn.textContent=o?I.assemble:I.takeApart;}
stack.classList.toggle('settled',e>=.99);
show();
}
function go(to,ms){
cancelAnimationFrame(anim);
if(to>.72)leaders();
if(still){set(to);return;}
var from=e,t0=performance.now();
anim=requestAnimationFrame(function step(t){
var k=Math.min(1,(t-t0)/ms);k=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
set(from+(to-from)*k);if(k<1)anim=requestAnimationFrame(step);
});
}
btn.addEventListener('click',function(){
if(e>.5){pinned='';items.forEach(function(x){x.querySelector('.pick').setAttribute('aria-pressed','false');});lift('');}
go(e>.5?0:1,1300);
});
var pinned='',want='';
function lift(l){want=l||'';show();}
function show(){
var f=want&&e>.2?want:'',s=want+'|'+f;if(s===shown)return;shown=s;
if(f)stack.dataset.focus=f;else delete stack.dataset.focus;
items.forEach(function(li){li.classList.toggle('on',li.dataset.l===want);});
}
items.forEach(function(li){
var b=li.querySelector('.pick'),l=li.dataset.l;
li.addEventListener('mouseenter',function(){lift(l);});li.addEventListener('mouseleave',function(){lift(pinned);});
b.addEventListener('focus',function(){lift(l);});b.addEventListener('blur',function(){lift(pinned);});
b.addEventListener('click',function(){
pinned=pinned===l?'':l;
items.forEach(function(x){x.querySelector('.pick').setAttribute('aria-pressed',x.dataset.l===pinned);});
shown=null;lift(pinned);if(e<.5)go(1,1100);
});
});
addEventListener('resize',function(){if(e>.72)leaders();});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){if(e>.72)leaders();});
set(0);
function wake(){if(!bauAwake){bauAwake=true;sky();}}
btn.addEventListener('click',wake);names.forEach(function(b){b.addEventListener('click',wake);});
if(still||!hasIO){leaders();set(1);return;}
var bio=new IntersectionObserver(function(l){if(l[l.length-1].isIntersecting){bio.disconnect();go(1,1100);}},{threshold:.35});
bio.observe(world);
})();
(function(){
var fig=$('takes'),scrub=$('scrub');if(!fig||!scrub)return;
var imgs=[].slice.call(fig.querySelectorAll('img')),input=scrub.querySelector('input');
var btns=[].slice.call(scrub.querySelectorAll('.steps button')),copy=[].slice.call(document.querySelectorAll('.takes .tk'));
var N=imgs.length,v=0,cur=-1,anim=0,used=false,aim=-1,say=$('takes-say'),vs=null;
var lead=new RegExp('^('+String(I.version).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\d|'+String(I.today).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')');
function name(n){return n===N-1?I.today:I.version+(n+1);}
function set(x){
v=Math.max(0,Math.min(N-1,x));
var k=Math.floor(v),f=v-k;
imgs.forEach(function(im,i){if(i)im.style.setProperty('--o',i<=k?1:i===k+1?f.toFixed(3):0);});
var s=v.toFixed(3);if(s!==vs){vs=s;scrub.style.setProperty('--v',s);}
var n=aim>=0?aim:Math.round(v);
if(n!==cur){cur=n;input.value=n;
btns.forEach(function(b,i){b.classList.toggle('on',i===n);b.setAttribute('aria-pressed',i===n);});
copy.forEach(function(c,i){c.classList.toggle('on',i===n);c.setAttribute('aria-hidden',i!==n);});
imgs.forEach(function(im,i){im.setAttribute('aria-hidden',i!==n);});
input.setAttribute('aria-valuetext',name(n));
}
}
function announce(n){if(used)say.textContent=name(n)+'. '+copy[n].textContent.replace(lead,'');}
function go(to,ms){
cancelAnimationFrame(anim);
aim=-1;
if(still||!ms){set(to);return;}
var from=v,t0=performance.now();aim=Math.round(to);
anim=requestAnimationFrame(function step(t){
var k=Math.min(1,(t-t0)/ms);k=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
if(k>=1)aim=-1;
set(from+(to-from)*k);if(k<1)anim=requestAnimationFrame(step);
});
}
function stop(){used=true;aim=-1;cancelAnimationFrame(anim);}
input.addEventListener('input',function(){stop();var n=+input.value;go(n,Math.abs(n-v)*200+220);announce(n);});
btns.forEach(function(b,i){b.addEventListener('click',function(){stop();go(i,Math.abs(i-v)*240+260);announce(i);});});
var drag=null;
function at(e){var r=fig.getBoundingClientRect();set((e.clientX-r.left)/r.width*(N-1));}
fig.addEventListener('pointerdown',function(e){drag={id:e.pointerId,x:e.clientX,on:e.pointerType!=='touch'};if(drag.on){stop();fig.setPointerCapture(e.pointerId);at(e);}});
fig.addEventListener('pointermove',function(e){
if(!drag||drag.id!==e.pointerId)return;
if(!drag.on&&Math.abs(e.clientX-drag.x)>8){drag.on=true;stop();fig.setPointerCapture(e.pointerId);}
if(drag.on)at(e);
});
['pointerup','pointercancel'].forEach(function(n){fig.addEventListener(n,function(){if(drag&&drag.on){go(Math.round(v),260);announce(Math.round(v));}drag=null;});});
set(still?N-1:0);
if(still||!hasIO)return;
var tio=new IntersectionObserver(function(list){
if(!list[0].isIntersecting)return;tio.disconnect();
var i=0;
(function next(){if(used||i>=N-1)return;setTimeout(function(){if(used)return;i++;go(i,700);setTimeout(next,700);},i===0?900:1900);})();
},{threshold:.6});
tio.observe(fig);
})();
var filmRec=[];
(function(){
[].forEach.call(document.querySelectorAll('[data-film]'),function(box){
var v=box.querySelector('video'),pp=box.querySelector('.pp'),bar=box.parentNode.querySelector('.chapters');
var key=v.dataset.media,T=FILM_TIERS[key];
var marks=bar?[].slice.call(bar.querySelectorAll('button')):[],prog=bar&&bar.querySelector('.prog'),cur=-1,seen=false,held=still||lean;
var note=bar&&$('chap-say'),seekSeq=0,pendingSeek=null,prevP='';
var times=marks.map(function(b){return+b.dataset.t;});
var rec={v:v,box:box,key:key,T:T};filmRec.push(rec);v._film=rec;
if(v.dataset.poster){var setp=function(){v.poster=v.dataset.poster;};
if(hasIO){var po=new IntersectionObserver(function(l){if(l[l.length-1].isIntersecting){po.disconnect();setp();}},{rootMargin:'1200px 0px'});po.observe(box);}else setp();}
function load(){
if(v.getAttribute('src'))return;
var w=lean?T[2]:box.clientWidth*Math.min(dpr,2)>1100?T[0]:T[1];
setFilm(v,key,w,run);
var r=+v.dataset.resume;
if(r>0)v.addEventListener('loadedmetadata',function(){v.currentTime=r;},{once:true});
delete v.dataset.resume;
}
rec.load=load;
function show(){var off=v.paused;pp.classList.toggle('off',off);pp.setAttribute('aria-label',(off?I.playFilm:I.pauseFilm).replace('{n}',pp.dataset.name));}
function run(){if(seen&&!held){load();solo(v);v.play().catch(function(){});}else v.pause();}
function scale(){
var d=v.duration||(bar&&+bar.dataset.d);if(!d||!bar)return;
if(matchMedia('(max-width:960px)').matches){marks.forEach(function(b){b.style.removeProperty('--f');});return;}
marks.forEach(function(b,i){b.style.setProperty('--f',Math.max(.085,((times[i+1]||d)-times[i])/d).toFixed(4));});
}
function setP(p){var s=p.toFixed(4);if(s!==prevP){prevP=s;prog.style.setProperty('--p',s);}}
function update(){
var d=v.duration||(bar&&+bar.dataset.d)||1,t=v.currentTime,i=0;
if(prog)setP(t/d);
while(i<times.length-1&&t>=times[i+1]-.05)i++;
if(i!==cur&&marks.length){cur=i;marks.forEach(function(b,k){b.classList.toggle('on',k===i);if(k===i)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');});
if(note){note.textContent='';var nb=document.createElement('b');nb.textContent=marks[i].textContent+'.';note.appendChild(nb);note.appendChild(document.createTextNode(' '+marks[i].dataset.say));}
if(bar.scrollWidth>bar.clientWidth+1)bar.scrollTo({left:Math.max(0,marks[i].offsetLeft-24),behavior:still?'auto':'smooth'});}
}
var ticking=false,tickId=0,vfc=!!v.requestVideoFrameCallback;
function schedule(){ticking=true;tickId=vfc?v.requestVideoFrameCallback(tickFn):requestAnimationFrame(tickFn);}
function unschedule(){if(!ticking)return;ticking=false;if(vfc)v.cancelVideoFrameCallback(tickId);else cancelAnimationFrame(tickId);}
function tickFn(){ticking=false;update();if(seen&&!v.paused)schedule();}
update();show();
if(bar){scale();addEventListener('resize',scale);v.addEventListener('loadedmetadata',scale);}
if(bar){
v.addEventListener('playing',function(){if(!ticking)schedule();});
v.addEventListener('pause',function(){unschedule();update();});
v.addEventListener('seeked',function(){if(!ticking)update();});
v.addEventListener('emptied',unschedule);
}
v.addEventListener('play',show);v.addEventListener('pause',show);
pp.addEventListener('click',function(){if(v.paused){held=false;seen=true;load();solo(v);v.play().catch(function(){});}else{held=true;v.pause();}});
marks.forEach(function(b,i){b.addEventListener('click',function(){
load();held=false;seen=true;
var to=(b.dataset.seek?+b.dataset.seek:times[i])+.02;
if(prog)setP(to/(v.duration||+bar.dataset.d));
var seq=++seekSeq;
function seek(){if(seq!==seekSeq)return;pendingSeek=null;v.currentTime=to;}
if(v.readyState>0)seek();else{v.preload='auto';if(pendingSeek)v.removeEventListener('loadedmetadata',pendingSeek);pendingSeek=seek;v.addEventListener('loadedmetadata',seek,{once:true});}
solo(v);v.play().catch(function(){});
});});
if(!hasIO){if(!lean)load();return;}
if(!lean)new IntersectionObserver(function(l){if(l[l.length-1].isIntersecting)load();},{rootMargin:'200px 0px'}).observe(box);
new IntersectionObserver(function(l){seen=l[l.length-1].isIntersecting;run();},{threshold:.35}).observe(box);
new IntersectionObserver(function(l){
if(l[l.length-1].isIntersecting||!v.getAttribute('src')||!v.paused)return;
v.dataset.resume=v.currentTime||0;v.removeAttribute('src');v.load();
},{rootMargin:'150% 0px'}).observe(box);
});
})();
(function(){
var duo=$('ps-duo'),app=$('app'),head=top;
if(!duo||!app)return;
var EASE='cubic-bezier(.65,0,.25,1)',GLIDE=780,busy=false;
function calm(){return matchMedia('(prefers-reduced-motion: reduce)').matches||!app.animate;}
function phone(){return getComputedStyle(duo).display==='contents';}
function fade(el,out,o){
if(calm()||!el)return null;o=o||{};
var k=[{opacity:1,transform:'none'},{opacity:0,transform:o.t||'none'}];if(!out)k.reverse();
return el.animate(k,{duration:o.d||300,delay:o.delay||0,easing:o.e||(out?'ease-in':'cubic-bezier(.2,.7,.2,1)'),fill:out?'forwards':'backwards'});
}
function beat(anims,then){anims=anims.filter(Boolean);if(!anims.length)return then();Promise.all(anims.map(function(a){return a.finished;})).then(then,then);}
function unfade(els){els.forEach(function(el){el.getAnimations().forEach(function(a){a.cancel();});});}
function boxes(el,out){if(getComputedStyle(el).display==='contents')[].forEach.call(el.children,function(c){boxes(c,out);});else out.push(el);return out;}
function morph(P,change,settle){
if(calm()){change();settle();return;}
var art=duo.parentElement,ms=[P.cap];
[].forEach.call(art.children,function(c){boxes(c,[]).forEach(function(b){if(!b.contains(P.win))ms.push(b);});});
if(art.nextElementSibling)ms.push(art.nextElementSibling);
var a0=P.win.getBoundingClientRect(),m0=ms.map(function(m){return m.getBoundingClientRect();});
change();settle();
var a1=P.win.getBoundingClientRect();
P.win.animate([{transformOrigin:'0 0',transform:'translate('+(a0.left-a1.left)+'px,'+(a0.top-a1.top)+'px) scale('+(a0.width/a1.width)+')'},{transformOrigin:'0 0',transform:'none'}],{duration:GLIDE,easing:EASE});
ms.forEach(function(m,i){
var r=m.getBoundingClientRect();if(!r.height||!m0[i].height)return;
var dx=m0[i].left-r.left,dy=m0[i].top-r.top;
if(Math.abs(dx)>.5||Math.abs(dy)>.5)m.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:GLIDE,easing:EASE});
});
}
function mmss(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+('0'+t%60).slice(-2);}
function panel(fig,win,triggers,getV,start,stop,reset){
var bar=fig.querySelector('.demo-bar'),pp=bar.querySelector('.dp'),track=bar.querySelector('.dtrack'),range=track.querySelector('input'),time=bar.querySelector('.dtime');
var P={fig:fig,win:win,bar:bar,pp:pp,cap:fig.querySelector('figcaption'),triggers:triggers,chrome:[].slice.call(win.querySelectorAll('.pp,.grow,.demo'))};
function upd(){
var v=getV();if(!v)return;var d=v.duration||+range.max,t=v.currentTime;
track.style.setProperty('--d',(t/d).toFixed(4));range.max=d.toFixed(1);range.value=t.toFixed(1);
range.setAttribute('aria-valuetext',mmss(t)+' '+bar.dataset.of+' '+mmss(d));time.textContent=mmss(t)+' / '+mmss(d);
}
function show(){var v=getV();if(!v)return;pp.classList.toggle('off',v.paused);pp.setAttribute('aria-label',v.paused?bar.dataset.off:bar.dataset.on);}
function toggle(){var v=getV();if(v.paused){solo(v);v.play().catch(function(){});}else v.pause();}
P.hook=function(v){
v.addEventListener('timeupdate',upd);v.addEventListener('loadedmetadata',upd);v.addEventListener('play',show);v.addEventListener('pause',show);
v.addEventListener('click',function(){if(fig.classList.contains('big'))toggle();});
};
pp.addEventListener('click',toggle);
range.addEventListener('input',function(){getV().currentTime=+range.value;upd();});
bar.querySelector('.dclose').addEventListener('click',function(){shut(P);});
triggers.forEach(function(t){if(t)t.addEventListener('click',function(){grow(P);});});
P.start=function(){start();show();upd();};P.stop=stop;P.reset=reset||function(){};
return P;
}
var figs=duo.children,film=figs[0].querySelector('.film'),fv=film.querySelector('video');
var F=panel(figs[0],film,[film.querySelector('.grow')],function(){return fv;},function(){
var T=FILM_TIERS.pitchside;
if(!lean&&+fv.dataset.tier!==T[0]&&film.clientWidth*Math.min(dpr,2)>1100){
var t=fv.currentTime||+fv.dataset.resume||0;delete fv.dataset.resume;
setFilm(fv,'pitchside',T[0],function(){solo(fv);fv.play().catch(function(){});});
if(t)fv.addEventListener('loadedmetadata',function(){fv.currentTime=t;},{once:true});
}else if(fv._film&&fv._film.load)fv._film.load();
solo(fv);fv.play().catch(function(){});
},function(){});
F.hook(fv);
var av=null,A=panel(figs[1],app,[$('demo'),app.querySelector('.grow')],function(){return av;},function(){
if(!av){
av=document.createElement('video');av.muted=true;av.loop=true;av.playsInline=true;av.preload='auto';
av.setAttribute('aria-label',app.dataset.label);
setFilm(av,'demo',lean||innerWidth<=760?960:1440,function(){if(app.classList.contains('playing')){solo(av);av.play().catch(function(){});}});
app.appendChild(av);A.hook(av);
av.addEventListener('playing',function(){if(app.classList.contains('playing'))app.classList.add('live');});
if(hasIO)new IntersectionObserver(function(l){if(!l[l.length-1].isIntersecting&&!av.paused)av.pause();},{threshold:.2}).observe(app);
}
app.classList.add('playing');solo(av);av.play().catch(function(){});
},function(){if(av)av.pause();},function(){app.classList.remove('playing','live');});
function other(P){return P===F?A:F;}
function grow(P){
if(busy||duo.classList.contains('wide'))return;busy=true;
var O=other(P),stack=phone();
beat([stack?null:fade(O.fig,true,{d:280,t:'translateY(10px) scale(.985)',e:'cubic-bezier(.4,0,1,1)'})].concat(P.chrome.map(function(c){return fade(c,true,{d:200});})),function(){
morph(P,function(){duo.classList.add('wide');P.fig.classList.add('big');P.bar.hidden=false;P.start();measure();},function(){
var r=P.win.getBoundingClientRect(),bb=P.bar.getBoundingClientRect(),h=head.offsetHeight;
if(r.top<h+8||bb.bottom>innerHeight)scrollTo({top:scrollY+r.top-h-12,behavior:calm()?'auto':'smooth'});
});
unfade([O.fig].concat(P.chrome));
fade(P.bar,false,{d:420,delay:stack?120:560,t:'translateY(8px)'});
P.pp.focus({preventScroll:true});busy=false;
});
}
function shut(P){
if(busy||!P.fig.classList.contains('big'))return;busy=true;
var O=other(P),stack=phone(),y0=scrollY;
P.stop();
beat([fade(P.bar,true,{d:200,t:'translateY(6px)'})],function(){
morph(P,function(){duo.classList.remove('wide');P.fig.classList.remove('big');P.bar.hidden=true;P.reset();measure();},function(){
if(Math.abs(scrollY-y0)>40)return;
var r=P.win.getBoundingClientRect(),h=head.offsetHeight;
if(r.top<h)scrollTo({top:scrollY+r.top-h-20});
});
unfade([P.bar]);
if(!stack)fade(O.fig,false,{d:480,delay:520,t:'translateY(10px) scale(.985)'});
P.chrome.forEach(function(c){fade(c,false,{d:300,delay:stack?200:760});});
var f=P.triggers.filter(function(t){return t&&t.offsetParent;})[0];if(f)f.focus({preventScroll:true});busy=false;
});
}
})();
(function(){
var grid=$('sl-grid'),stage=$('sl-stage'),play=$('sl-play');
var tabs=$('sl-tabs'),cap=$('sl-cap'),bar=$('sl-bar'),close=$('sl-close'),head=top;
if(!grid||!stage||!play)return;
var ORIGIN='https://slopoly.efe.works';
var views=[].slice.call(stage.querySelectorAll('[data-sl-view]'));
var btns=tabs?[].slice.call(tabs.querySelectorAll('button')):[];
var frame=null,away=false,calm=function(){return matchMedia('(prefers-reduced-motion: reduce)').matches||!stage.animate;};
function pick(idx){
views.forEach(function(v,i){v.hidden=i!==idx;});
btns.forEach(function(b,i){b.setAttribute('aria-selected',i===idx?'true':'false');});
if(cap&&btns[idx])cap.textContent=btns[idx].dataset.cap;
}
btns.forEach(function(b,i){b.addEventListener('click',function(){pick(i);});});
function flip(change,after){
if(calm()){change();if(after)after();return;}
var r0=stage.getBoundingClientRect();
change();
if(after)after();
var r1=stage.getBoundingClientRect();
if(!r0.width||!r1.width)return;
stage.animate([
{transformOrigin:'0 0',transform:'translate('+(r0.left-r1.left)+'px,'+(r0.top-r1.top)+'px) scale('+(r0.width/r1.width)+','+(r0.height/r1.height)+')'},
{transformOrigin:'0 0',transform:'none'}
],{duration:520,easing:'cubic-bezier(.65,0,.25,1)'});
}
function tell(type){if(frame&&frame.contentWindow){try{frame.contentWindow.postMessage({type:type},ORIGIN);}catch(e){}}}
function openGame(){
if(frame)return;
solo(null);
flip(function(){
grid.classList.add('playing');
stage.classList.add('playing');
if(tabs)tabs.hidden=true;
if(cap)cap.hidden=true;
if(bar)bar.hidden=false;
measure();
},function(){
var r=stage.getBoundingClientRect(),b=bar?bar.getBoundingClientRect():r,h=head?head.offsetHeight:64;
if(r.top<h+12||b.bottom>innerHeight)scrollTo({top:scrollY+r.top-h-14,behavior:calm()?'auto':'smooth'});
});
frame=document.createElement('iframe');
frame.src=stage.dataset.src;
frame.title=stage.dataset.title||'SLOPOLY';
frame.allow='fullscreen; clipboard-write';
frame.addEventListener('load',function(){if(frame)stage.classList.add('live');},{once:true});
stage.appendChild(frame);away=false;
if(close)close.focus({preventScroll:true});
}
function closeGame(){
if(!frame)return;
frame.remove();frame=null;
flip(function(){
stage.classList.remove('playing','live');
grid.classList.remove('playing');
if(tabs)tabs.hidden=false;
if(cap)cap.hidden=false;
if(bar)bar.hidden=true;
measure();
},function(){
var r=stage.getBoundingClientRect(),h=head?head.offsetHeight:64;
if(r.top<h)scrollTo({top:scrollY+r.top-h-20});
});
play.focus({preventScroll:true});
}
play.addEventListener('click',function(e){e.stopPropagation();openGame();});
stage.addEventListener('click',function(){if(!frame)openGame();});
if(close)close.addEventListener('click',closeGame);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&frame)closeGame();});
if(hasIO)new IntersectionObserver(function(l){
var out=!l[l.length-1].isIntersecting;
if(!frame||out===away)return;away=out;tell(out?'slopoly:pause':'slopoly:resume');
},{rootMargin:'150% 0px'}).observe(stage);
})();
})();
