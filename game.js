(()=> {
"use strict";
const canvas=document.getElementById("world"),ctx=canvas.getContext("2d");
const $=id=>document.getElementById(id);
const ui={level:$("level"),xp:$("xp"),xpbar:$("xpbar"),water:$("water"),hint:$("hint"),levelup:$("levelup"),evolution:$("evolution"),toast:$("toast")};
let W=0,H=0,dpr=1,last=0,elapsed=0,toastTimer=0,started=false,paused=false;
const MAP={w:3000,h:2200};
const cam={x:0,y:0};
const rand=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const names=["موش دشتی","خرگوش","روباه","گوزن","گرگ","شیر","اژدهای کوچک"];
const colors=["#bca77b","#d8c39a","#d77b4f","#c48b51","#8c9291","#d7a342","#9b76d9"];
const player={x:MAP.w/2,y:MAP.h/2,r:17,angle:0,speed:175,level:1,xp:0,next:20,water:100,boost:0,alive:true};
let foods=[],animals=[],decor=[],ponds=[];
let input={x:0,y:0},keys={};
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=canvas.clientWidth;H=canvas.clientHeight;canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener("resize",resize);resize();
function makeWorld(){
 foods=[];animals=[];decor=[];ponds=[];
 for(let i=0;i<70;i++)ponds.push({x:rand(100,MAP.w-100),y:rand(100,MAP.h-100),r:rand(55,125)});
 for(let i=0;i<320;i++)decor.push({x:rand(0,MAP.w),y:rand(0,MAP.h),type:Math.random()<.58?"tree":"bush",s:rand(.65,1.5),tone:rand(-12,12)});
 for(let i=0;i<150;i++)spawnFood();
 for(let i=0;i<32;i++)spawnAnimal();
}
function nearPond(x,y){return ponds.find(p=>Math.hypot(x-p.x,y-p.y)<p.r*.8)}
function spawnFood(){
 let x=rand(35,MAP.w-35),y=rand(35,MAP.h-35);if(nearPond(x,y)){x=rand(35,MAP.w-35);y=rand(35,MAP.h-35)}
 const types=["berry","mushroom","grass","fruit"],type=types[Math.floor(Math.random()*types.length)];
 foods.push({x,y,r:type==="fruit"?10:7,type,value:type==="fruit"?7:4});
}
function spawnAnimal(){
 const level=Math.random()<.55?1:Math.floor(rand(1,Math.min(5,player.level+2)));
 let x=rand(80,MAP.w-80),y=rand(80,MAP.h-80);
 animals.push({x,y,r:11+level*2.2,level,hp:1,angle:rand(0,Math.PI*2),turn:rand(.5,2),speed:rand(35,65),kind:Math.random()<.62?"grazer":"hunter",cool:0});
}
function biome(x,y){let v=Math.sin(x*.0014)+Math.cos(y*.0017);return v>1?"sand":v<-.65?"cold":"grass"}
function toast(t){ui.toast.textContent=t;ui.toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>ui.toast.classList.remove("show"),1500)}
function levelName(){return names[Math.min(player.level-1,names.length-1)]}
function updateHud(){ui.level.textContent=player.level.toLocaleString("fa-IR");ui.xp.textContent=player.xp.toLocaleString("fa-IR")+" / "+player.next.toLocaleString("fa-IR");ui.xpbar.style.width=(player.xp/player.next*100)+"%";ui.water.textContent=Math.round(player.water).toLocaleString("fa-IR")+"٪"}
function gainXP(n){player.xp+=n;if(player.xp>=player.next){player.xp-=player.next;player.level++;player.next=Math.round(player.next*1.48+12);player.r+=2.5;player.speed=Math.max(105,player.speed-5);ui.evolution.textContent="حالا "+levelName()+" هستی! اندازه و توانایی‌ات بیشتر شد.";ui.levelup.style.display="flex";paused=true;updateHud()}}
function isInWater(x,y){return ponds.some(p=>Math.hypot(x-p.x,y-p.y)<p.r*.83)}
function update(dt){
 if(paused||!started)return;
 elapsed+=dt;player.water=Math.max(0,player.water-dt*.72);
 const kx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),ky=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);
 let ix=input.x+kx,iy=input.y+ky,len=Math.hypot(ix,iy);if(len>1){ix/=len;iy/=len}
 const boosting=player.boost>0&&len>.1&&player.water>2;player.boost=Math.max(0,player.boost-dt);
 const speed=player.speed*(boosting?1.55:1)*(player.water<15?.78:1);
 if(len>.05){player.angle=Math.atan2(iy,ix);player.x+=ix*speed*dt;player.y+=iy*speed*dt}
 player.x=clamp(player.x,player.r,MAP.w-player.r);player.y=clamp(player.y,player.r,MAP.h-player.r);
 if(isInWater(player.x,player.y))player.water=Math.min(100,player.water+dt*13);
 for(const a of animals){
  a.cool-=dt;a.turn-=dt;
  const d=dist(a,player),pred=a.kind==="hunter"&&a.level>=player.level;
  if(d<330&&pred){a.angle=Math.atan2(player.y-a.y,player.x-a.x)}
  else if(d<240&&!pred){a.angle=Math.atan2(a.y-player.y,a.x-player.x)}
  else if(a.turn<=0){a.angle+=rand(-1.5,1.5);a.turn=rand(.7,2.4)}
  const v=a.speed*(pred&&d<330?1.3:1);
  a.x=clamp(a.x+Math.cos(a.angle)*v*dt,20,MAP.w-20);a.y=clamp(a.y+Math.sin(a.angle)*v*dt,20,MAP.h-20);
  if(d<a.r+player.r*.78&&a.cool<=0){
   if(a.level<player.level){a.hp=0;gainXP(8+a.level*3);toast("یک حیوان شکار شد!")}
   else if(pred){player.water=Math.max(0,player.water-8);player.x-=Math.cos(a.angle)*18;player.y-=Math.sin(a.angle)*18;toast("مراقب شکارچی‌ها باش!")}
   a.cool=.8;
  }
 }
 animals=animals.filter(a=>a.hp>0);
 for(let i=foods.length-1;i>=0;i--){const f=foods[i];if(Math.hypot(f.x-player.x,f.y-player.y)<player.r+f.r+2){foods.splice(i,1);gainXP(f.value);player.water=Math.min(100,player.water+1.5)}}
 while(foods.length<150)spawnFood();while(animals.length<32)spawnAnimal();
 cam.x=clamp(player.x-W/2,0,MAP.w-W);cam.y=clamp(player.y-H/2,0,MAP.h-H);
 updateHud();
}
function draw(){
 ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(-cam.x,-cam.y);
 const grd=ctx.createLinearGradient(0,0,MAP.w,MAP.h);grd.addColorStop(0,"#58834a");grd.addColorStop(.5,"#497b43");grd.addColorStop(1,"#71834c");ctx.fillStyle=grd;ctx.fillRect(0,0,MAP.w,MAP.h);
 // subtle ground pattern
 for(let x=Math.floor(cam.x/100)*100;x<cam.x+W+100;x+=100)for(let y=Math.floor(cam.y/100)*100;y<cam.y+H+100;y+=100){ctx.fillStyle=((x/100+y/100)%2===0)?"#ffffff05":"#102c1707";ctx.fillRect(x,y,100,100)}
 for(const p of ponds){ctx.beginPath();ctx.ellipse(p.x,p.y,p.r,p.r*.72,0,0,Math.PI*2);ctx.fillStyle="#287fa0";ctx.fill();ctx.strokeStyle="#8bc9c0";ctx.lineWidth=5;ctx.stroke();ctx.beginPath();ctx.ellipse(p.x-p.r*.2,p.y-p.r*.2,p.r*.35,p.r*.12,-.3,0,Math.PI*2);ctx.fillStyle="#ffffff24";ctx.fill()}
 for(const d of decor){if(d.x<cam.x-50||d.x>cam.x+W+50||d.y<cam.y-50||d.y>cam.y+H+50)continue;ctx.save();ctx.translate(d.x,d.y);ctx.scale(d.s,d.s);if(d.type==="tree"){ctx.fillStyle="#5b432d";ctx.fillRect(-4,0,8,18);ctx.beginPath();ctx.arc(0,-5,18,0,Math.PI*2);ctx.fillStyle="#285d36";ctx.fill();ctx.beginPath();ctx.arc(-7,-12,10,0,Math.PI*2);ctx.fillStyle="#397447";ctx.fill()}else{ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.fillStyle="#72964b";ctx.fill();ctx.beginPath();ctx.arc(-5,-4,5,0,Math.PI*2);ctx.fillStyle="#91b65a";ctx.fill()}ctx.restore()}
 for(const f of foods){ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);ctx.fillStyle=f.type==="berry"?"#d94b67":f.type==="mushroom"?"#e8c66b":f.type==="fruit"?"#ed8c3d":"#a8ce65";ctx.fill();ctx.strokeStyle="#ffffff70";ctx.lineWidth=2;ctx.stroke();if(f.type==="mushroom"){ctx.fillStyle="#fff0c7";ctx.fillRect(f.x-2,f.y,4,5)}}
 for(const a of animals)drawCreature(a.x,a.y,a.r,a.level,a.angle,a.kind,false);
 drawCreature(player.x,player.y,player.r,player.level,player.angle,"player",true);
 ctx.restore();
 // minimap
 const mw=105,mh=77,mx=W-mw-12,my=H-mh-18;ctx.fillStyle="#10251dbb";ctx.fillRect(mx,my,mw,mh);ctx.strokeStyle="#ffffff77";ctx.strokeRect(mx,my,mw,mh);for(const p of ponds){ctx.fillStyle="#3c9bc0";ctx.beginPath();ctx.arc(mx+p.x/MAP.w*mw,my+p.y/MAP.h*mh,Math.max(1,p.r/MAP.w*mw),0,Math.PI*2);ctx.fill()}ctx.fillStyle="#f5ffb2";ctx.beginPath();ctx.arc(mx+player.x/MAP.w*mw,my+player.y/MAP.h*mh,3,0,Math.PI*2);ctx.fill();
}
function drawCreature(x,y,r,level,angle,kind,isPlayer){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 ctx.fillStyle="#10231855";ctx.beginPath();ctx.ellipse(0,r*.65,r*1.05,r*.5,0,0,Math.PI*2);ctx.fill();
 const color=isPlayer?"#d9b879":colors[Math.min(level-1,colors.length-1)];
 ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(0,0,r*1.15,r*.82,0,0,Math.PI*2);ctx.fill();
 ctx.fillStyle=isPlayer?"#9b7952":"#ffffff55";ctx.beginPath();ctx.arc(-r*.25,-r*.22,r*.42,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(r*.55,-r*.2,r*.18,0,Math.PI*2);ctx.fill();ctx.fillStyle="#17231c";ctx.beginPath();ctx.arc(r*.61,-r*.2,r*.09,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#513d2d";ctx.beginPath();ctx.arc(r*1.02,r*.15,r*.12,0,Math.PI*2);ctx.fill();
 if(isPlayer){ctx.strokeStyle="#f3f5cb";ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r*1.35,0,Math.PI*2);ctx.stroke()}
 ctx.restore();
 if(!isPlayer&&level>player.level){ctx.fillStyle="#ffdddd";ctx.font="10px Tahoma";ctx.textAlign="center";ctx.fillText("!",x,y-r-8)}
}
function frame(t){const dt=Math.min((t-last)/1000||0,.04);last=t;update(dt);draw();requestAnimationFrame(frame)}
// joystick
const joy=$("joystick"),stick=$("stick");let joyId=null;
function joyMove(e){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy,l=Math.hypot(dx,dy),max=35;if(l>max){dx=dx/l*max;dy=dy/l*max}input.x=dx/max;input.y=dy/max;stick.style.transform="translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px))"}
joy.addEventListener("pointerdown",e=>{joyId=e.pointerId;joy.setPointerCapture(joyId);joyMove(e)});joy.addEventListener("pointermove",e=>{if(e.pointerId===joyId)joyMove(e)});function joyEnd(e){if(e.pointerId===joyId){joyId=null;input.x=0;input.y=0;stick.style.transform="translate(-50%,-50%)"}}joy.addEventListener("pointerup",joyEnd);joy.addEventListener("pointercancel",joyEnd);
$("boost").addEventListener("pointerdown",e=>{e.preventDefault();player.boost=.65});$("drink").addEventListener("pointerdown",e=>{e.preventDefault();if(isInWater(player.x,player.y)){player.water=100;toast("آب نوشیدی؛ تشنگی برطرف شد.")}else toast("برای نوشیدن کنار آب برو.")});
addEventListener("keydown",e=>{keys[e.key]=true;if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault()});addEventListener("keyup",e=>keys[e.key]=false);
$("play").onclick=()=>{$("start").style.display="none";started=true;toast("بقا را شروع کن!")};
$("continue").onclick=()=>{ui.levelup.style.display="none";paused=false};
makeWorld();updateHud();requestAnimationFrame(frame);
})();