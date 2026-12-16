// 酒窖音量表，0 静音，1 原音量。合成音另经 effects 总线。
const cellarFX=(()=>{
 const volume={stone:.85,music:.25,voice:.85,duck:.08,tap:.22,air:.17,fire:.095,guests:.075,
   place:.28,jue:.31,shake:.52,pull:.16,fly:.085,hit:.36,miss:.28,wrong:.25,cheer:.29,effects:.72,bronze:.17,water:.14,drum:.23,turn:.036};
 const files={stone:'xiezi.mp3',tap:'soft-tap',air:'hall-glide',place:'cellar-effects/rest',jue:'cellar-effects/jue-bronze',shake:'chouqian.mp3',
   pull:'cellar-effects/slide-dry',fly:'cellar-effects/pass',hit:'cellar-effects/inside',miss:'cellar-effects/outside',
   fire:'hearth-fire',guests:'room-voices',wrong:'wrong-wood-tap',cheer:'cellar-cheer.mp3'};
 let ctx,noise,bus,floor=-1,enabled=false,away=false,talking=false,ambience=0;
 const clips={},fades=new WeakMap(),last=new Map();
 const music=()=>document.getElementById('cellarMusic');
 function clip(id){
  if(!clips[id]){
   const file=files[id];
   const a=clips[id]=new Audio('sounds/'+file+(file.includes('.')?'':'.wav'));
   a.loop=id==='guests'||id==='fire';
  }
  return clips[id];
 }
 function fade(a,v,ms=350){
  cancelAnimationFrame(fades.get(a));
  const start=performance.now(),from=a.volume;
  function frame(t){
   const k=Math.max(0,Math.min(1,(t-start)/ms));
   a.volume=Math.min(1,Math.max(0,from+(v-from)*k));
   if(k<1)fades.set(a,requestAnimationFrame(frame));else if(v===0)a.pause();
  }
  fades.set(a,requestAnimationFrame(frame));
 }
 function loop(id,v){
  if(!v&&!clips[id])return;
  const a=clip(id);
  if(v&&a.paused){a.volume=0;a.play().catch(()=>{});}
  fade(a,v,450);
 }
 function mix(){
  if(!enabled||document.hidden||away)return;
  const level=Number(document.getElementById('lamp-level').value)/100;
  loop('fire',floor<0?0:volume.fire*(.15+.85*level)*(talking?.32:1));
  loop('guests',floor===2?volume.guests*(talking?.16:1):0);
 }
 function unlock(){
  if(away||document.hidden)return;
  if(!ctx&&window.AudioContext)try{
   ctx=new AudioContext();
   bus=ctx.createGain();bus.gain.value=volume.effects;bus.connect(ctx.destination);
   const echo=ctx.createDelay(),reverb=ctx.createGain();
   echo.delayTime.value=.117;reverb.gain.value=.14;
   bus.connect(echo).connect(reverb).connect(ctx.destination);reverb.connect(echo);
   noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
   const samples=noise.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }catch{ctx=null}
  if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
  if(!enabled){enabled=true;if(carving)chisel(true);clip('tap');mix();ambient()}
 }
 function sample(id,rate=1,amount=1){
  const a=clip(id);a.volume=volume[id]*amount;a.playbackRate=rate;a.currentTime=0;a.play().catch(()=>{});
 }
 function env(src,delay,duration,peak,attack){
  const t=ctx.currentTime+delay,g=ctx.createGain();
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+attack);
  g.gain.exponentialRampToValueAtTime(.00001,t+duration);
  src.connect(g).connect(bus);
  src.start(t);
  src.stop(t+duration+.01);
 }
 function note(f,d,v,delay=0,target=f,a=.004){
  const o=ctx.createOscillator(),t=ctx.currentTime+delay;
  o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(target,t+d*.52);
  env(o,delay,d,v,a);
 }
 function breath(f,d,v,delay=0,attack=.018,q=.9){
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain(),t=ctx.currentTime+delay;
  src.buffer=noise;src.loop=true;filter.type='bandpass';filter.frequency.value=f;filter.Q.value=q;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+attack);
  g.gain.linearRampToValueAtTime(v*.65,t+d*.67);g.gain.linearRampToValueAtTime(0,t+d);
  src.connect(filter).connect(g).connect(bus);src.start(t,Math.random());src.stop(t+d+.01);
 }
 function bell(f,d,v,t=0,a=.004){
  [1,2.06,2.76,4.14].forEach((k,i)=>note(f*k,d/(1+i*.44),v*[1,.36,.18,.085][i],t,f*k*.999,a));
 }

 function sound(id,i=0){
  if(!enabled||away||document.hidden)return;
  const now=performance.now();
  if(now-(last.get(id)??-Infinity)<({turn:88,lamp:115,carve:175,metal:90,tap:55}[id]||30))return;
  last.set(id,now);
  if(id==='shake'){
   const a=clip('shake');
   if(!a.paused)return;
   cancelAnimationFrame(fades.get(a));a.volume=volume.shake;a.currentTime=.11;
   a.play().catch(()=>{});return;
  }
  if(id==='pull'&&clips.shake&&!clips.shake.paused)fade(clips.shake,0,130);
  if(id==='metal'&&i===3)return sample('jue');
  if(files[id])return sample(id,1,i&&['fly','hit','miss'].includes(id)?.58:1);
  if(!ctx||ctx.state==='closed')return;
  if(ctx.state!=='running'&&!navigator.userActivation?.isActive)return;
  const v=volume;
  switch(id){
   case 'drop':note(735,.15,.036,0,1250);note(1150,.45,.012,.04);break;
   case 'lamp':breath(1230,.22,.035+i*.07);break;
   case 'travel':sample('air');breath(285,1.22,.15,0,.29);bell(122,1.37,.043,.08,.11);break;
   case 'turn':breath(445,.14,v.turn);note(174,.14,.009,0,159,.03);break;
   case 'metal':bell([196,329.63,246.94,493.88][i], [1.8,1.35,2.2,1][i],v.bronze);break;
   case 'cup':bell(845,.5,.053);bell(1130,.35,.03,.036);break;
   case 'shelf':bell(618,.63,.081);break;
   case 'touch':breath(1340,.28,.05);bell(408,.42,.039);break;
   case 'pour':case 'scoop':{
    const pour=id==='pour',d=pour?1.45:.43;
    breath(pour?1320:650,d,v.water*.76,0,.095);
    breath(3200,d*.88,v.water*.25,.08,.09);
    for(let k=0;k<d*36;k++){
     const t=k/36,f=(300+500*Math.random())*(1+.48*t/d);
     note(f,.077,.016+Math.random()*.027,t+.08,f*1.34);
    }break;
   }
   case 'drum':note(138,.64,v.drum*(1-i*.10),0,61);breath(540,.085,.14,0,.002);break;
   case 'win':sample('cheer');for(let k=0;k<18;k++)breath(1280,.085,.077,k*.055+Math.random()*.045,.003);break;
   case 'lose':bell(147,1.56,.12);break;
   case 'correct':bell(523,.87,.105);bell(784,1.22,.116,.165);break;
  }
 }
 function ambient(){
  clearTimeout(ambience);
  if(!enabled||away||document.hidden)return;
  ambience=setTimeout(()=>{if(!talking&&floor!==1)sound(floor===2?'cup':'drop');ambient()},5000+Math.random()*8100);
 }
 function scene(i){
  if(i===floor)return;
  if(i!==1)clips.shake?.pause();
  floor=i;mix();ambient();
  if(i===1)for(const id of ['shake','pull','hit','miss','fly'])clip(id);
  if(i===3)sound('metal',2);
 }
 function speech(on){
  talking=on;mix();fade(music(),on?volume.duck:volume.music,on?95:490);
 }
 let carving=false;
 function chisel(on){
  carving=on;
  if(!on){if(clips.stone)clips.stone.pause();return}
  const a=clip('stone');
  a.loop=false;a.volume=volume.stone;if(a.currentTime<.2)a.currentTime=.2;
  if(enabled&&!away&&!document.hidden&&a.paused)a.play().catch(()=>{});
 }
 function enter(){
  chisel(false);

  music().volume=Math.min(.085,music().volume);
  fade(music(),volume.music,1000);
  sound('travel');
 }
 function quiet(){
  clearTimeout(ambience);
  for(const a of Object.values(clips)){cancelAnimationFrame(fades.get(a));a.pause()}
  ctx?.suspend().catch(()=>{});
 }
 for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,unlock,true);
 document.addEventListener('click',e=>{
  if(!e.isTrusted||e.target.closest('.ritual-tower'))return;
  if(e.target.closest('.ritual-tier,.rite-pick,.poet-seat,.scoop,.shelf,.quiz-submit,.display-vessel'))return;
  if(e.target.closest('button,#invitation'))sound('tap');
 },true);
 document.addEventListener('input',e=>{if(e.target.id==='lamp-level'){mix();sound('lamp',e.target.value/100)}});
 document.addEventListener('pointermove',e=>{if(e.buttons&&e.target.closest('.ritual-tower.turning'))sound('turn')});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)quiet();else if(enabled&&!away){unlock();mix();ambient()}});
 window.addEventListener('pagehide',()=>{away=true;quiet()});
 window.addEventListener('pageshow',()=>{if(away){away=false;if(enabled){unlock();mix();ambient()}}});
 function leave(){
  away=true;clearTimeout(ambience);
  for(const [id,a] of Object.entries(clips))if(id!=='tap')a.pause();
  ctx?.suspend().catch(()=>{});
 }
 return {sound,scene,speech,volume,enter,unlock,leave,chisel};
})();
