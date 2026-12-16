/* One audio owner for the workshop and its lacquer iframe. */
window.craftSound=(()=>{
 const root='sounds/'
 let ctx,noise,stem,filter,env,stage='',finished=false,home=false,last=0,lastSpeed=0,release,sleep=false
 const cues=new Set(),nodes=new Set(),timers=new Set()

 const enabled=()=>!sleep&&!document.hidden
 function start(){
  if(!enabled())return
  if(!ctx&&window.AudioContext){
   ctx=new AudioContext()
   noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
   const a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  }
  if(ctx?.state==='suspended')ctx.resume().catch(()=>{})
 }
 function wait(ms,f){const id=setTimeout(()=>{timers.delete(id);if(enabled())f()},ms);timers.add(id)}
 function sample(name,volume,duration=0,rate=1){
  if(!enabled())return
  const a=new Audio(root+name+'.wav');a.volume=volume;a.playbackRate=rate
  cues.add(a);a.onended=()=>cues.delete(a)
  a.play().catch(()=>cues.delete(a))
  if(duration)wait(duration,()=>{a.pause();cues.delete(a)})
 }
 function voice(src,gain,time){
  src.connect(gain);gain.connect(ctx.destination);nodes.add(src);src.onended=()=>nodes.delete(src)
  src.start();if(time)src.stop(ctx.currentTime+time)
 }
 function tone(freq,amp=.045,d=.45,end=freq){
  if(!enabled()||!ctx)return
  let t=ctx.currentTime,s=ctx.createOscillator(),g=ctx.createGain()
  s.frequency.setValueAtTime(freq,t);s.frequency.exponentialRampToValueAtTime(end,t+d*.42)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.007);g.gain.exponentialRampToValueAtTime(.0001,t+d)
  voice(s,g,d+.02)
 }
 function rub(freq,q,amp,d){
  if(!enabled()||!ctx)return
  let t=ctx.currentTime,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain()
  s.buffer=noise;s.loop=true;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;s.connect(f);f.connect(g);g.connect(ctx.destination)
  g.gain.value=0;nodes.add(s);s.onended=()=>nodes.delete(s);s.start(0,Math.random())
  if(d){g.gain.linearRampToValueAtTime(amp,t+Math.min(.08,d*.18));g.gain.exponentialRampToValueAtTime(.0001,t+d);s.stop(t+d+.02)}
  else{stem=s;filter=f;env=g.gain}
 }
 function stop(){
  clearTimeout(release)
  if(stem){env.setTargetAtTime(0,ctx.currentTime,.019);stem.stop(ctx.currentTime+.12);stem=null}
  last=0
 }
 function clear(all=false){
  stop();timers.forEach(clearTimeout);timers.clear()
  for(const a of cues){if(!all&&a.src.endsWith('soft-tap.wav'))continue;a.pause();cues.delete(a)}
  nodes.forEach(n=>{try{n.stop()}catch{}});nodes.clear()
 }
 const profiles={盘筑:[340,.9,.29],抹缝:[510,.6,.2],塑模:[265,1,.32],翻范:[440,1.2,.27],拉坯:[310,1.6,.32],修坯:[1950,1.5,.13],磨光:[3250,3,.15],绘青花:[1120,.55,.075],施釉:[460,.55,.146],磨底:[1050,1.4,.18],研磨:[1750,1.6,.115],初髹:[580,.9,.18],复髹:[840,.9,.14],彩绘:[1290,.64,.066]}
 function move(len=5){
  const profile=profiles[stage];if(!profile||!enabled()||!ctx||home||len<=0)return
  let [hz,q,gain]=profile,now=performance.now(),speed=Math.min(1,len/Math.max(9,now-last)*1.6)
  lastSpeed=last?.7*lastSpeed+.3*speed:.36;last=now
  if(!stem){rub(hz,q,gain);if(['盘筑','塑模','拉坯'].includes(stage))tone(148,.057,.21,86)
   if(stage==='拉坯')tone(84,.032,.37,110)
   if(stage==='修坯')rub(2840,2,.085,.14)
   if(stage==='施釉')rub(320,.64,.115,.23)
   if(stage==='绘青花'||stage==='彩绘')rub(1850,.85,.049,.16)
   if(stage==='磨光')tone(1340,.016,.24,1320)
   if(stage==='磨底')tone(195,.043,.13,124)}
  filter.frequency.setTargetAtTime(hz*(.74+.68*lastSpeed),ctx.currentTime,.045)
  env.setTargetAtTime(gain*(.38+.62*lastSpeed),ctx.currentTime,.025)
  clearTimeout(release);release=setTimeout(stop,100)
 }
 function hit(kind){
  if(!enabled())return
  const r=.93+Math.random()*.14
  switch(kind){
   case '拍印':tone(188*r,.13,.19,90);tone(391*r,.052,.12);rub(890,1,.28,.12);break
   case '花印':rub(1400,.8,.16,.13);rub(410,2,.19,.12);break
   case '合范':sample('clay-bowl-place',.43,950,.87);tone(137,.095,.22,76);break
   case '脱范':for(let i=0;i<6;i++)wait(i*43,()=>{rub(900+Math.random()*1900,1,.23,.13);tone(260+Math.random()*370,.05,.11)});break
   case '浇铸':tone(270,.052,.9);wait(640,()=>{rub(470,.52,.38,3.7);rub(3400,1,.087,3.5);for(let i=0;i<17;i++)wait(i*154,()=>tone(112+Math.random()*115,.032,.22,94))});break
   case '晾坯':sample('clay-bowl-place',.42);rub(830,.7,.052,2.75);break
   case '烧成':sample('hearth-fire',.48,2950);rub(220,.6,.27,2.8);break
   case '阴干':sample('wooden-slide',.24,1500);wait(340,()=>sample('bowl-place',.22,1100,.86));break
   case '蘸漆':rub(290,1,.17,.14);rub(590,1,.15,.2);break
  }
 }
 function step(label){clear();stage=label;finished=false}
 function done(ok){
  if(!ok||finished||stage==='成器'||!stage)return
  if(stage==='阴干')sample('wooden-slide',.18,650,1.07)
  finished=true;stop();rub(390,5,.52,.19);rub(820,2,.15,.086);rub(195,.9,.22,.14)
 }
 function ending(key){
  clear();home=true;start()
  sample(key==='pottery'?'clay-bowl-place':'bowl-place',.23)
  wait(5600,()=>sample('bowl-handle',.14))
 }
 function back(){clear();home=false;start()}
 function tap(){sample('soft-tap',.28)}
 function bind(doc){
  doc.addEventListener('pointerdown',e=>{
   start()
   const tool=e.target.closest('.tray button')
   if(tool){if(['3','4'].includes(tool.dataset.i))hit('蘸漆');else tap()}
  },true);doc.addEventListener('keydown',start,true)
  for(const e of ['pointerup','pointercancel'])doc.addEventListener(e,stop,true)
  doc.addEventListener('click',e=>{
   const el=e.target.closest('button,a');if(!e.isTrusted||!el)return
   if(el.closest('.tray')&&e.detail)return; if(el.closest('#verseGuide'))sample('page-turn',.28)
   else tap()
   if(el.id==='go'&&stage==='成器')wait(120,()=>sample('page-turn',.22))
   if(el.closest('#views')||el.id==='flip')sample('bowl-handle',.13,550)
  },true)
 }
 function pause(){clear(true);ctx?.suspend().catch(()=>{})}
 document.addEventListener('visibilitychange',()=>document.hidden?pause():start())
 addEventListener('pagehide',()=>{sleep=true;pause()})
 addEventListener('pageshow',()=>{sleep=false;start()})
 addEventListener('blur',stop)
 bind(document)
 document.addEventListener('DOMContentLoaded',()=>{
  const guide=document.querySelector('#verseGuide')
  if(guide.open)sample('scroll-unfold',.24)
  document.getElementById('tgExit').onclick=()=>{sleep=true;setTimeout(()=>location.href='./corridor.html?skipTutorial=1',430)}
  const dialog=document.getElementById('reunion')
  new MutationObserver(()=>{if(!dialog.open&&home)back()}).observe(dialog,{attributes:true,attributeFilter:['open']})
  start()
 })
 return {move,stop,hit,step,done,ending,back,bind,reset(){step('');home=false;start()}}
})()
