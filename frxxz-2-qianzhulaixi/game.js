'use strict';
const $=s=>document.querySelector(s),show=(id,on)=>$(id).hidden=!on;
const saveKey='jjbond.qianzhulaixi.v1';
let save={runs:0,best:0,kills:0,win:0,damage:0,sound:true,seen:false};
try{Object.assign(save,JSON.parse(localStorage.getItem(saveKey)||'{}'))}catch{}
function persist(){try{localStorage.setItem(saveKey,JSON.stringify(save))}catch{}}
const clock=s=>[Math.floor(s/60),Math.floor(s%60)].map(v=>String(v).padStart(2,'0')).join(':');
const pct=n=>(100*n).toFixed(1)+'%';
const story={
  intro:[
    [0,'神风舟','韩立试舟时，救下了被追杀的吴师兄。'],
    [2.85,'吴师兄','叶师兄私通魔道……快去禀告掌门！'],
    [5.6,'韩立','前面就是我的洞府。师兄，容我片刻布阵！'],
    [8.25,'吴师兄','我去拦住它们。快！'],
    [10.25,'韩立','吴师兄！'],
    [11.65,'韩立','阵起！']
  ],
  outro:[
    [0,'',''],
    [1.34,'韩立','好厉害的雷法……是雷师伯！'],
    [4.05,'雷万鹤','千竹教的余孽，竟敢在此行凶。今日之事，切莫声张。'],
    [8.25,'韩立','这是叶师兄的储物袋……'],
    [9.65,'韩立','《大衍诀》？原来他是靠此功驱使这么多傀儡。'],
    [12.85,'山中','葬好吴师兄，韩立独自回了洞府。']
  ]
};
const keys=new Set(),cards=$('#cards'),art=QZ.arts;
let g=null,screen='loading',overlay='',sceneTime=0,choiceAt=0,last=0,acc=0,stick=null,sayEnd=0,hitstop=0;
const panels={choose:'#levelup',pause:'#pause',book:'#codex',help:'#how',chest:'#chest',result:'#over'};
function set(id,txt){const d=$(id);if(d.textContent!==txt)d.textContent=txt}
function visible(mode){
  screen=mode;
  show('#title',mode==='home');show('#motes',mode==='home');
  show('#hud',mode==='play'||mode==='outro'&&sceneTime<1.4);
  show('#story',mode==='intro'||mode==='outro');
  $('#story').classList.toggle('ending',mode==='outro');
  if(mode!=='play')show('#say',false);
  last=performance.now();acc=0;
}
function release(){keys.clear();stick=null}
function closePanel(){
  if(overlay)show(panels[overlay],false);
  overlay='';release();show('#say',false);last=performance.now();acc=0;
}
function openPanel(k){
  closePanel();overlay=k;show(panels[k],true);
  choiceAt=performance.now();
}
function soundLabel(){
  document.querySelectorAll('.sound-btn').forEach(b=>{
    b.textContent='声音：'+(save.sound?'开':'关');
    b.setAttribute('aria-pressed',String(save.sound));
  });
  Sound.setEnabled(save.sound);
}
function home(){
  closePanel();g=null;sceneTime=0;visible('home');soundLabel();Sound.stopMusic();
  set('#record',save.runs?'最佳 '+clock(save.best)+' · 斩 '+save.kills+(save.win?' · 守住 '+save.win+' 次':''):'尚未开启洞府大阵');
  $('#startBtn').disabled=false;
}
function syncView(){
  if(!g)return;
  const unit=Math.min(innerWidth,innerHeight)/390;
  g.viewW=innerWidth/unit;g.viewH=innerHeight/unit;
}
function start(replay=false,seed){
  if(save.sound){Sound.unlock();Sound.blip()}closePanel();
  g=QZ.newGame(seed);syncView();g.bags=[];g.thoughts=new Set();g.lastThought=-30;sayEnd=0;sceneTime=0;hitstop=0;
  if(save.sound)Sound.startMusic();
  if(replay||!save.seen){visible('intro');scene(0)}
  else begin();
}
function begin(){
  save.seen=true;persist();release();visible('play');refreshSlots();hud();View.battle(g,null);
}
function scene(dt){
  sceneTime+=dt;
  const intro=screen==='intro';
  if(sceneTime>=(intro?14.9:15.8)){if(intro)begin();else settle(true);return}
  if(intro)View.intro(g,sceneTime);
  else{
    if(sceneTime>=.34&&!g.struck)QZ.strike(g);
    View.ending(g,sceneTime);
    show('#hud',sceneTime<1.4);if(sceneTime<1.4)hud();
  }
  let lines=story[screen],i=0;
  while(lines[i+1]&&lines[i+1][0]<=sceneTime)i++;
  const [,name,text]=lines[i];show('#story .dlg',!!text);
  if($('#line').textContent!==text){
    set('#who',name);set('#line',text);
    const key=name==='韩立'?'portrait_han':name==='吴师兄'?'yanyue_m':null;
    $('#story .dlg').classList.toggle('narr',!key);show('#portrait',!!key);
    if(key)View.portrait($('#portrait'),key);
  }
}
function skip(){
  if(screen==='intro')begin();
  else if(screen==='outro'){QZ.strike(g);settle(true)}
}
// 只在第一次遇到某种情况时说一句。
function think(key,line){
  if(g.thoughts.has(key)||g.t<g.lastThought+12)return;
  g.thoughts.add(key);g.lastThought=g.t;
  set('#say p',line);show('#say',true);sayEnd=g.t+3;
}
function iconEl(id,size=44){return View.icon(art[id].icon,size)}
// 等级格：from 级以内实心，from+1～lv 这几格是这次新升的（金色）
function pipsEl(lv, max, from = lv - 1) {
  const el = document.createElement('span'); el.className = 'pips';
  for (let k = 1; k <= max; k++) { const i = document.createElement('i'); if (k <= from) i.className = 'on'; else if (k <= lv) i.className = 'new'; el.append(i); }
  return el;
}

function slotEl(id,lv,cls){
  const d=document.createElement('span');d.className='slot '+cls;
  d.append(iconEl(id,22));d.title=g.evolved[id]?art[id].evo:art[id].name;
  if(lv){const b=document.createElement('b');b.textContent=lv;d.append(b)}
  return d;
}
function refreshSlots(){
  surgeKey='';
  const bw=$('#slotsW'),bp=$('#slotsP');bw.textContent='';bp.textContent='';
  for(const id of g.slots)bw.append(slotEl(id,g.ranks[id],g.evolved[id]?'evo':''));
  for(const id of g.passives)bp.append(slotEl(id,g.ranks[id],'passive'));
}
let surgeKey='';
function hud(){
  // 五行阵化：武器栏描该行颜色的边。
  const sk=g.slots.map(i=>QZ.surging(g,i)?1:0).join('');
  if(sk!==surgeKey){surgeKey=sk;[...$('#slotsW').children].forEach((el,k)=>{const id=g.slots[k],on=QZ.surging(g,id);
    el.classList.toggle('surge',on);if(on)el.style.setProperty('--el',QZ.elements.find(e=>e.id===art[id].el).color)})}
  $('#xpfill').style.width=Math.min(100,g.xp/g.need*100).toFixed(1)+'%';
  set('#realm','筑基初期 · '+g.level+' 级');set('#clock',clock(g.t));set('#kills','斩 '+g.kills);
  set('#streak',g.streak>=20&&g.streakUntil>=g.t?'连斩 ×'+g.streak:'');
  const b=g.boss;show('#bossbar',!!b);show('#map',g.down<5);
  if(b){
    const open=b.openUntil>g.t;
    $('#bossfill').style.background=open?'#36c6ad':b.enraged?'#f04d2b':'#c8323c';
    $('#bossname').style.color=open?'#93ffe4':b.enraged?'#ff9962':'';
    $('#bossfill').style.width=pct(b.hp/b.max);set('#bossNum',b.hp.toLocaleString()+' / '+b.max.toLocaleString())}
  if(g.t>=sayEnd)show('#say',false);
  if(g.t>6&&g.t<7&&!g.eyes.some(e=>e.used)&&!save.runs)think('flags','阵旗还有灵光，过去看看。');
}
function evoHint(id){
  const w=art[id];
  if(w.evo)return g.evolved[id]?'已进化':'满级 + '+art[w.pair].name+' → '+w.evo;
  const ws=art.filter(x=>x.pair===id).map(x=>x.name);
  return ws.length?'可助 '+ws.join('、')+' 进化':'';
}
function evoTalk(id){
  const k=QZ.weapon(id)?id:g.slots.find(i=>art[i].pair===id&&QZ.canEvolve(g,i));
  if(k!=null&&QZ.canEvolve(g,k))think('evo','万事俱备，就差一个储物袋了。');
}
// 选法建议随本次候选计算，不与战斗中的自语共用冷却或去重。
function advise(){
  const hints=[];
  g.choices.forEach((id,i)=>{
    if(id===QZ.healId)return;
    const weapon=QZ.weapon(id);
    if(!weapon&&g.ranks[id])return;
    const matches=weapon?(g.ranks[art[id].pair]?[id]:[]):g.slots.filter(w=>art[w].pair===id&&!g.evolved[w]);
    if(!matches.length)return;
    matches.sort((a,b)=>g.ranks[b]-g.ranks[a]);
    const w=matches[0],rank=g.ranks[w]+(weapon?1:0),ready=rank===5;
    const note=document.createElement('span');note.className='evo-hint';
    note.textContent=ready?'开袋可进化':'配 '+(weapon?art[art[w].pair].name:art[w].name);
    const card=cards.children[i];card.classList.add(ready?'ready':'pair');card.append(note);
    hints.push({weapon,w,rank,ready,matches,score:(ready?20:0)+(!weapon?7:0)+rank});
  });
  show('#evoSpeech',hints.length>0);
  if(!hints.length)return;
  const {weapon,w,ready,matches}=hints.sort((a,b)=>b.score-a.score)[0],a=art[w],p=art[a.pair].name;
  const line=weapon?'有了'+p+'，正好再练练'+a.name+'。':
    matches.length>1?p+'能配上我的'+matches.map(k=>art[k].name).join('、')+'。':
    p+'……正合我的'+a.name+'。';
  set('#evoSpeech p',line);
  set('#evoSpeech small',(ready?'再开个储物袋，就能练成':'等'+a.name+'练满，再开储物袋便能练成')+'「'+a.evo+'」。');
}
function choosePanel(){
  openPanel('choose');cards.textContent='';
  g.choices.forEach((id,k)=>{
    const b=document.createElement('button');b.className='card';b.type='button';
    const a=art[id]||{name:'回气丹',first:'回复 30 气血'},lv=(g.ranks[id]||0)+1;
    const nm=document.createElement('strong');nm.textContent=a.name;
    const ds=document.createElement('span');ds.className='desc';ds.textContent=a.levels?.[lv-1]??(lv===1?a.first:a.up);
    b.append(id===QZ.healId?View.icon('pill'):iconEl(id),nm);
    if(lv===1&&id!==QZ.healId){const t=document.createElement('em');t.className='new-tag';t.textContent='新';b.append(t)}
    else if(id!==QZ.healId)b.append(pipsEl(lv,a.max));
    b.append(ds);b.title=id===QZ.healId?'':evoHint(id);b.addEventListener('click',()=>select(k));cards.append(b);
  });
  advise();
}
function select(k){
  if(overlay!=='choose'||performance.now()-choiceAt<225)return;
  const id=g.choices[k];if(!QZ.choose(g,k))return;
  closePanel();refreshSlots();events();evoTalk(id);
}
function chest(){
  openPanel('chest');const list=$('#chestList');list.textContent='';
  const rows=new Map();
  for(const r of g.bags.shift()){
    let obj=rows.get(r.id);
    if(obj)obj.rank=r.rank;else rows.set(r.id,{...r,from:r.rank-1});
  }
  for(const r of rows.values()){
    const li=document.createElement('li');li.style.animationDelay=(list.children.length*.06)+'s';
    if(r.heal)li.append(View.icon('pill',32),'回气丹 · 回复 30 气血');
    else{
      li.append(iconEl(r.id,32),r.evo?art[r.id].evo:art[r.id].name);
      if(r.evo){li.className='evo';const s=document.createElement('small');s.textContent='进化';li.append(s)}
      else li.append(pipsEl(r.rank,art[r.id].max,r.from));
    }
    list.append(li);
  }
  Sound.chestTick();refreshSlots();
}
function take(){if(overlay==='chest'&&performance.now()-choiceAt>=350){closePanel();Sound.blip()}}
function stats(target,entries,grid=false){
  const el=$(target);el.textContent='';
  for(const [k,v] of entries){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=k;dd.textContent=v;
    if(grid){const row=document.createElement('div');row.append(dt,dd);el.append(row)}
    else el.append(dt,dd);
  }
}
function pause(){
  if(screen!=='play'||overlay||g.mode!=='play')return;
  openPanel('pause');
  stats('#pauseStats',[['气血',Math.ceil(g.p.hp)+' / '+g.p.max],['坚守',clock(g.t)],['击破',g.kills],['境界','筑基初期'],['连阵',g.chainCount+' 次'],['精英',g.eliteKills+' 具']],true);
  for(let i=0;i<2;i++){
    const ids=i?g.passives:g.slots,id=i?'#techP':'#techW',ul=$(id);ul.textContent='';
    set(id+'H',(i?'功法':'武器')+'　'+ids.length+'/5');
    for(const k of ids){
      const a=art[k],li=document.createElement('li'),box=document.createElement('div'),nm=document.createElement('b');
      nm.textContent=g.evolved[k]?a.evo:a.name;box.append(nm,pipsEl(g.ranks[k],a.max,g.ranks[k]));
      if(!i){
        const hint=document.createElement('span');hint.textContent=g.evolved[k]?a.effect:evoHint(k);
        if(g.ranks[a.pair])hint.className='ok';
        if(g.evolved[k])li.className='evo';box.append(hint);
      }
      li.append(iconEl(k,32),box);ul.append(li);
    }
    if(!ids.length){const li=document.createElement('li');li.className='empty';li.textContent='尚未习得';ul.append(li)}
  }
}
const touch=matchMedia('(pointer:coarse)').matches;
function guides(){
  if(!touch)set('#keysHint','方向键或 WASD 移动，1、2、3 选卡，Esc 暂停。');
  for(const a of [...art.filter(x=>!x.off),...QZ.elements]){
    const eye=typeof a.id==='string',li=document.createElement('li'),text=document.createElement('div');
    const head=document.createElement('b'),line=document.createElement('span');
    head.textContent=eye?a.name+'阵 · '+a.title:a.name;line.textContent=eye?a.text:a.first;
    text.append(head,line);
    if(a.evo){
      const more=document.createElement('span');more.className='evo';
      more.textContent='配 '+art[a.pair].name+' → '+a.evo+'　'+a.effect;text.append(more);
    }
    li.append(eye?View.icon('eye_'+a.id+'_ready',36):iconEl(a.id,36),text);
    $(eye?'#eyesHelp':a.evo?'#codexW':'#codexP').append(li);
  }
  View.portrait($('#sayPortrait'),'portrait_han');View.portrait($('#evoPortrait'),'portrait_han');View.title();
}
function settle(win){
  if(!g||g.settled)return;
  g.settled=true;release();visible('result');Sound.stopMusic();
  save.runs++;save.best=Math.max(save.best,Math.floor(g.t));save.kills=Math.max(save.kills,g.kills);
  if(win){save.win++;save.damage=Math.max(save.damage,g.bossDamage)}
  persist();
  set('#overTitle',win?'守住洞府':'道消身殒');
  set('#overNote',win?'从叶师兄的储物袋中得到了《大衍诀》。':g.boss?'狮形巨傀势不可挡。':'傀儡已逼入洞府。');
  const rows=[['坚守',clock(g.t)],['击破',g.kills+' 具傀儡'],['境界','筑基初期 · '+g.level+' 级'],['击破精英',g.eliteKills+' 具'],['五行合阵',g.combos+' 次'],['超武',g.slots.filter(i=>g.evolved[i]).map(i=>art[i].evo).join('、')||'无']];
  if(g.boss)rows.push(['对敌伤害',g.bossDamage.toLocaleString()+' · '+pct(g.bossDamage/g.boss.max)]);
  stats('#stats',rows);openPanel('result');
}
function events(){
  for(const {type,a,b} of g.events){
    switch(type){
      case 'mercy':think('mercy','得先找个地方缓口气。');break;
      case 'chest':g.bags.push(a);break;
      case 'evolve':Sound.evolve();break;
      case 'pick':Sound.blip();break;
      case 'level':Sound.levelUp();break;
      case 'gem':g.pickStep=g.t-g.pickT<.6?g.pickStep+1:0;g.pickT=g.t;Sound.pickup(g.pickStep);break;
      case 'kill':Sound.kill();break;
      case 'hit':Sound.hit(false);break;
      case 'inherited':Sound[a]();break;
      case 'cast':[Sound.slash,Sound.knife,Sound.brickHit,Sound.flag,Sound.ring,Sound.thread,Sound.fire][a]();break;
      case 'hurt':Sound.hurt();break;
      case 'dead':Sound.heart();break;
      case 'surge':{const w=g.slots.find(i=>art[i].el===a.id);if(w!=null)think('surge_'+a.id,{metal:'金旗一亮，子刃也锋利了，残敌一斩即断。',fire:'火旗一亮，火球竟引来天火。',earth:'土旗一亮，金砖落地便生石柱。'}[a.id]);break}
      case 'zhan':Sound.knife();break;
      case 'doom':Sound.slam();Sound.heart();hitstop=.22;g.lastThought=-99;think('doom','……难道今日便要葬身于此？');break;
      case 'pulse':Sound.giant();break;
      case 'eye':Sound.ring();break;
      case 'elite':Sound.gateBuzz();break;
      case 'flow':Sound.heart();think('flow','阵旗相生，脚下都轻了。');break;
      case 'sever':Sound.seed();think('sever','隔位相克，正好破它重甲！');break;
      case 'ward':Sound.shield();break;
      case 'vent':Sound.deflect();think('vent','机核露出来了！');break;
      case 'impact':Sound.brickHit();break;
      case 'break':hitstop=.034;Sound.slam();break;
      case 'danger':Sound.telegraph();break;
      case 'crack':hitstop=.08;Sound.rumble();if(g.down===1)think('gap','糟了，那边的阵旗断了！');break;
      case 'siege':Sound.gateBuzz();think('siege',a.name+'位阵眼告急，须速去援手！');break;
      case 'strain':Sound.rumble();think('strain','阵幕将破……龟缩阵中终非长久之计。');break;
      case 'omen':Sound.rumble();think('omen','阵旗接连崩断……来者绝非寻常傀儡。');break;
      case 'formed':think('formed','阵法已成，五旗齐亮便可合阵。');break;
      case 'saved':Sound.ring();think('saved','阵眼保住了，灵力反倒更盛。');break;
      case 'bomb':g.shockUntil=g.t+.16;Sound.seed();break;
      case 'fury':Sound.molt();Sound.roar();hitstop=.12;think('fury','傀儡狂性大发，此番凶多吉少。');break;
      case 'boss':Sound.roar();if(save.sound)Sound.startMusic('boss');break;
    }
  }
  g.events.length=0;
}
function advance(dt){
  if(overlay||document.hidden)return;
  if(screen==='home'){View.home(performance.now()*.001);return}
  if(screen==='intro'||screen==='outro'){scene(dt);return}
  if(screen!=='play')return;
  let x=stick?.dx||0,y=stick?.dy||0;
  for(const k of keys){
    if(k==='ArrowLeft'||k==='KeyA')x--;
    if(k==='ArrowRight'||k==='KeyD')x++;
    if(k==='ArrowUp'||k==='KeyW')y--;
    if(k==='ArrowDown'||k==='KeyS')y++;
  }
  if(hitstop>0&&dt){hitstop-=dt;return}
  acc+=dt;
  while(acc>=QZ.dt&&g.mode==='play'){acc-=QZ.dt;QZ.tick(g,x,y)}
  events();hud();View.battle(g,stick);
  if(g.mode==='choose')choosePanel();
  else if(g.mode==='play'&&g.bags.length)chest();
  if(g.mode==='dead')settle(false);
  if(g.mode==='outro'){
    release();sceneTime=0;visible('outro');Sound.stopMusic();Sound.molt();Sound.seed();Sound.slam();scene(0);
  }
}
function frame(now){
  const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;
  advance(dt);if(screen==='play'&&!overlay&&g.p.hp<g.p.max*.25)Sound.heartbeat();
  requestAnimationFrame(frame);
}
const field=$('#field');
function move(e){
  if(stick?.id!==e.pointerId)return;
  const x=e.clientX-stick.x,y=e.clientY-stick.y,r=Math.max(33,Math.hypot(x,y));
  stick.dx=x/r;stick.dy=y/r;
}
field.addEventListener('pointerdown',e=>{
  if(screen!=='play'||overlay||stick||e.button!==0)return;
  field.setPointerCapture(e.pointerId);
  stick={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
});
field.addEventListener('pointermove',move);
for(const name of ['lostpointercapture','pointercancel','pointerup'])field.addEventListener(name,e=>{if(e.pointerId===stick?.id)stick=null});

$('#startBtn').onclick=()=>start();
$('#pauseBtn').onclick=pause;
$('#resumeBtn').onclick=closePanel;
$('#story').onclick=e=>{
  if(e.target.id==='skipBtn'){skip();return}
  const next=story[screen]?.find(row=>row[0]>sceneTime+.05);
  if(next)scene(next[0]-sceneTime);else skip();
};
$('#chest').onclick=take;
$('#codexBtn').onclick=()=>openPanel('book');
$('#howBtn').onclick=()=>openPanel('help');
$('#introBtn').onclick=()=>start(true);
$('#againBtn').onclick=$('#restartBtn').onclick=()=>start();
for(const b of document.querySelectorAll('.home-btn'))b.onclick=home;
for(const b of document.querySelectorAll('.back'))b.onclick=closePanel;
for(const b of document.querySelectorAll('.sound-btn'))b.onclick=()=>{
  save.sound=!save.sound;persist();soundLabel();
  if(save.sound){Sound.unlock();Sound.blip();if(screen==='play')Sound.startMusic(g.boss?'boss':'roam')}
  else Sound.stopMusic();
};
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const k=e.code;
  if(e.repeat&&!(k.startsWith('Arrow')||/^Key[WASD]$/.test(k)))return;
  if(['intro','outro'].includes(screen)&&['Escape','Space','Enter'].includes(k)){e.preventDefault();skip();return}
  if(overlay==='chest'&&['Space','Enter'].includes(k)){e.preventDefault();take();return}
  if(k==='Escape'||k==='KeyP'){
    e.preventDefault();
    if(['book','help','pause'].includes(overlay))closePanel();
    else pause();
    return;
  }
  if(overlay==='choose'&&/^(Digit|Numpad)[123]$/.test(k)){select(Number(k.slice(-1))-1);return}
  if(screen==='play'&&!overlay&&(k.startsWith('Arrow')||/^Key[WASD]$/.test(k))){keys.add(k);e.preventDefault()}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{release();pause()});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){release();pause();Sound.suspend()}
  else if(save.sound&&g)Sound.unlock();
  last=performance.now();acc=0;
});
window.addEventListener('resize',()=>{
  View.resize();syncView();
  if(g&&(screen==='play'||screen==='result'))View.battle(g,null);
});
View.init().then(()=>{
  set('.home-foot .ver','第二部 · 千竹来袭　版本 '+window.BUILD);
  set('.pause-ver','版本 '+window.BUILD);
  guides();home();window.ready=true;requestAnimationFrame(frame);
}).catch(e=>{set('#startBtn','图集加载失败，请重新打开');console.error(e)});
