'use strict';
// 《血色禁地》五件原武器。原表和动作分支保留一代单位，由 create 桥接二代世界。
// checks/inherited.cjs 对照一代 dist/data.js 和 game.js 检查数据与动作，运行不依赖一代。
const Inherited = (()=>{
const WEAPONS = {
  brick: { name: '金光砖', seal: '砖', cls: 'heavy', pair: 'spring', evo: '金光砖·山岳',
    d: ['砸向妖物最密处', '伤害、范围提升', '冷却缩短', '伤害、范围提升', '伤害、范围大增'],
    evoD: '金砖胀至小山大小，压中的小妖当场毙命。' },
  seed: { name: '天雷子', seal: '雷', cls: 'heavy', pair: 'beads', evo: '混元雷珠',
    d: ['扔进妖群炸开', '伤害、范围提升', '一次 2 颗', '伤害、范围提升', '一次 3 颗'],
    evoD: '混元珠掩护连射，夹着天雷子连环爆炸。' },
  blades: { name: '金蚨子母刃', seal: '刃', cls: 'ranged', pair: 'sense', evo: '子母刃·八刃',
    d: ['子刃飞去又飞回', '子刃 3 柄', '子刃 5 柄', '子刃 6 柄', '八柄齐出，伤害大增'],
    evoD: '八柄子刃在妖群里追着穿来穿去，不再收回。' },
  thread: { name: '透明丝线', seal: '丝', cls: 'ranged', pair: 'steps', evo: '无影丝',
    d: ['细线横贯一闪', '伤害提升', '一次 2 条', '伤害提升，冷却缩短', '一次 3 条'],
    evoD: '丝线一根接一根，斩个不停。' },
  shield: { name: '玄铁盾', seal: '盾', cls: 'melee', pair: 'pill', evo: '玄铁重盾',
    d: ['飞盾绕身旋转，撞开妖物', '两面盾', '更快、更大', '三面盾', '更快、更大，伤害大增'],
    evoD: '四面重盾绕身，撞开妖群。' },
  fire: { name: '火球', seal: '火', cls: 'ranged', pair: 'beads', evo: '火弹连珠',
    d: ['射向最近的妖物', '一次 2 颗', '伤害提升', '一次 3 颗', '一次 4 颗'],
    evoD: '一次喷出一串火球。' },
  flag: { name: '青蛟旗', seal: '旗', cls: 'melee', pair: 'steps', evo: '青蛟出旗',
    d: ['绕身横扫一圈', '更长、更痛', '冷却缩短', '更长、更痛', '更长，伤害大增'],
    evoD: '旗中青蛟化形，绕身游走，碰到的妖物都会被咬伤；每隔一会儿猛地甩开一圈，把周围妖物抽飞。' },
};
const WSTAT = {
  brick: { cd: [9, 8.5, 8, 7.5, 7], r: [34, 38, 42, 46, 52], dmg: [90, 120, 150, 180, 230] },
  seed: { cd: [3, 2.9, 2.8, 2.6, 2.4], n: [1, 1, 2, 2, 3], r: [22, 24, 26, 28, 32], dmg: [36, 46, 56, 66, 80] },
  blades: { cd: [2.4, 2.4, 2.3, 2.2, 2.0], n: [2, 3, 5, 6, 8], dmg: [7, 8, 9, 10, 18] },
  thread: { cd: [2.2, 2.0, 1.9, 1.8, 1.6], n: [1, 1, 2, 2, 3], dmg: [16, 22, 26, 32, 38] },
  shield: { n: [1, 2, 2, 3, 3], R: [22, 24, 26, 28, 30], w: [2.4, 2.6, 2.9, 3.2, 3.6], s: [1.1, 1.2, 1.35, 1.5, 1.7], dmg: [12, 15, 19, 24, 32] },
  fire: { cd: [1.5, 1.5, 1.45, 1.4, 1.35], n: [1, 2, 2, 3, 4], dmg: [12, 15, 19, 23, 28] },
  flag: { cd: [2.2, 2.1, 2.0, 1.9, 1.8], len: [26, 29, 32, 35, 40], dmg: [14, 18, 22, 26, 32] },
};
const PASSIVES = {
  spring: { name: '长春功', seal: '春', max: 5, d: '每秒回血 +0.2' },
  steps: { name: '罗烟步', seal: '步', max: 5, d: '移动速度 +8%' },
  sense: { name: '神识', seal: '识', max: 5, d: '拾取范围 +25%' },
  pill: { name: '培元丹', seal: '丹', max: 5, d: '气血上限 +20' },
  beads: { name: '混元珠', seal: '珠', max: 2, d: '投射物 +1' },
};
const names={1:'blades',3:'flag',5:'thread',6:'fire',7:'shield',18:'brick',19:'seed'};
const pairs={steps:11,spring:13,sense:14,beads:16,pill:17};
const icons={blades:'blade_mother',flag:'pennant',thread:'thread',fire:'fireball',shield:'shield',brick:'brick',seed:'seed'};
const S=390/250,TAU=2*Math.PI;
function definition(id){
  const code=names[id],w=WEAPONS[code];
  return {id,code,name:w.name,icon:icons[code],first:w.d[0],up:w.d[1],levels:w.d,
    evo:w.evo,effect:w.evoD,pair:pairs[w.pair],max:5};
}
function create(state,damage,emit,hooks={}){
  // 五行阵化：阵旗发动后 20 秒或合阵期间。
  const surge=k=>(state.surge&&(state.surge[k]||0)>state.t)||state.ritual>0;
  let hitBy=null;
  const G={lv:{},evo:{},wlist:[],extra:0,t:0},P={};
  const enemies={live:[]},shots={live:[]},effects=[],mapped=new WeakMap();
  const NEAR=[],best=[],bestD=[],NS={fx_qingjiao_lash:{w:96},fx_fire_big:true};
  let VW=250,VH=844/S,stamp=0;
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const rand=(a,b)=>a+(b-a)*state.rnd(),stampNew=()=>++stamp;
  const calmPhase=()=>state.mode!=='play';
  const Sound={};
  for(const key of ['knife','shield','flag','thread','fire','brickPre','brickHit','seed'])Sound[key]=()=>emit(state,'inherited',key);
  // 火球·火雨：每次出手，目标周围再从天上落 4 颗小火球，落地留地火。
  Sound.fire=()=>{emit(state,'inherited','fire');if(surge('fire'))rain()};
  function nearby(x,y,r){
    let n=0;
    for(let i=0;i<enemies.live.length;i++){
      const e=enemies.live[i];
      if(!e.dead&&(e.x-x)**2+(e.y-y)**2<(r+e.r)**2)NEAR[n++]=i;
    }
    return n;
  }
  function newShot(kind,x,y,vx,vy,o){
    const shot={kind,x,y,vx,vy,hits:[],target:null,...o};shots.live.push(shot);return shot;
  }
  function hitEnemy(e,dmg,kx,ky,cls,id){
    if(e.dead||(id&&id===e.stamp)||calmPhase())return false;
    if(id)e.stamp=id;
    const target=e.source;
    damage(state,target,dmg);
    // 金蚨子母刃·斩：阵化时子刃命中残血（15% 以下）的普通傀儡直接斩杀。
    if((hitBy==='knife'||hitBy==='hunter')&&surge('metal')&&!target.boss&&!target.elite&&target.hp>0&&target.hp<target.max*.15){
      damage(state,target,target.hp+1);addFx('zhan',e.x,e.y-12,{life:.6,max:.6});emit(state,'zhan');
    }
    if(!target.boss){
      const scale=S/(target.elite?5:target.kind==='guard'?2:1);
      target.kx+=kx*scale;target.ky+=ky*scale;
    }
    e.dead=target.hp<=0;
    return true;
  }
  function addFx(kind,x,y,o){
    if(!state.silent||kind==='brick'||kind==='rain')effects.push({kind,x,y,...o});
  }
  function animFx(ns,x,y,life,sc){addFx('anim',x,y,{ns,sc,life,max:life})}
  function ringFx(x,y,r,col,life){addFx('ring',x,y,{r,col,life,max:life})}
  function part(x,y,vx,vy,col,life,size){addFx('part',x,y,{vx,vy,col,life,max:life,size})}
  function burst(x,y,col,n,v){
    for(let i=0;i<n;i++)part(x,y,v*Math.cos(i*TAU/n),v*Math.sin(i*TAU/n),col,.2,1);
  }
  function step(dt){
    if(calmPhase())return;
    const p=state.p;
    P.face=p.face;P.x=p.x/S;P.y=p.y/S;P.fx=Math.cos(state.aim);P.fy=Math.sin(state.aim);
    VW=state.viewW/S;VH=state.viewH/S;
    G.t=state.t;G.cdMul=1-.06*state.ranks[9];G.extra=state.ranks[pairs.beads];
    for(const id of state.slots){
      const key=names[id];if(!key)continue;
      if(!G.lv[key])G.wlist.push({id:key,t:state.cd[id]});
      G.lv[key]=state.ranks[id];G.evo[key]=state.evolved[id];
    }
    if(!G.wlist.length)return;
    enemies.live.length=0;
    for(const source of state.enemies){
      let m=mapped.get(source);
      if(!m){
        m={source,id:source.id,type:source.kind,def:{boss:!!source.boss,elite:!!source.elite},r:source.r/S,shieldCd:0,flagCd:0,bladeCd:0};
        mapped.set(source,m);
      }
      m.x=source.x/S;m.y=source.y/S;m.dead=source.hp<=0;
      m.shieldCd-=dt;m.flagCd-=dt;m.bladeCd-=dt;
      enemies.live.push(m);
    }
    for(const u of shots.live)if(u.target&&u.target.source.hp<=0)u.target.dead=true;
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i];if((f.life-=dt)<=0){if(f.kind==='brick'&&!f.done){land(f);if(state.silent)effects.splice(i,1);continue}if(f.kind==='rain')drop(f);effects.splice(i,1);continue}
      if(f.kind==='part'){f.x+=f.vx*dt;f.y+=f.vy*dt}
    }
    updateWeapons(dt);updateShots(dt);hitBy=null;
    for(let i=shots.live.length-1;i>=0;i--)if(shots.live[i].dead)shots.live.splice(i,1);
  }
  return {step,G,P,shots:shots.live,effects};

  // 取自第一部。仅将原随机函数转接至局内种子以供复测。
function aoe(x, y, r, dmg, kb, cls, stamp = stampNew()) {
  const n = nearby(x, y, r); let hit = 0;
  for (let k = 0; k < n; k++) {
    const e = enemies.live[NEAR[k]], dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
    if (hitEnemy(e, dmg, dx / d * kb, dy / d * kb, cls, stamp)) hit++;
  }
  return hit;
}
function nearestN(n, maxD) {
  for (let k = 0; k < n; k++) { best[k] = null; bestD[k] = maxD * maxD; }
  for (const e of enemies.live) {
    if (e.dead || e.inv || e.def.prop) continue;
    const d = (e.x - P.x) ** 2 + (e.y - P.y) ** 2;
    for (let k = 0; k < n; k++) if (d < bestD[k]) {
      for (let m = n - 1; m > k; m--) { best[m] = best[m - 1]; bestD[m] = bestD[m - 1]; }
      best[k] = e; bestD[k] = d; break;
    }
  }
  best.length = n; return best;
}
function densest(range) {
  let best = null, bestN = -1; const E = enemies.live;
  if (!E.length) return null;
  for (let k = 0; k < 14; k++) {
    const e = E[(state.rnd() * E.length) | 0];
    if (e.dead || e.owner || e.def.prop || Math.abs(e.x - P.x) > range || Math.abs(e.y - P.y) > range * 1.6) continue;
    const n = nearby(e.x, e.y, 30);
    if (n > bestN) { bestN = n; best = e; }
  }
  return best || nearestN(1, range * 1.5)[0];
}
function boltPts(x, y) { const p = []; let bx = x + rand(-10, 10), by = y - 70; for (let k = 0; k <= 8; k++) { const f = k / 8; p.push(bx + (x - bx) * f + (k && k < 8 ? rand(-5, 5) : 0), by + (y - by) * f); } return p; }
function lerp(a, b, t) { return a + (b - a) * t; }
// 一代 smite：小怪当场毙命，精英与首领吃整数伤害。二代用 source.hp。
function smite(x, y, r, dmg) {
  const st = stampNew(), n = nearby(x, y, r); let hit = 0;
  for (let k = 0; k < n; k++) {
    const e = enemies.live[NEAR[k]], big = e.def.boss || e.def.elite, dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
    if (hitEnemy(e, big ? dmg : e.source.hp + 1, dx / d * 160, dy / d * 160, 'heavy', st)) hit++;
  }
  return hit;
}
// 一代 updateFx 的金砖落地：顿帧、闪白换成二代的震屏。
function land(f) {
  f.done = true;
  const n = f.evo ? smite(f.x, f.y, f.r, f.dmg) : aoe(f.x, f.y, f.r, f.dmg, 140, 'heavy');
  state.shockUntil = Math.max(state.shockUntil || 0, state.t + (f.evo ? .22 : n ? .14 : .06));
  ringFx(f.x, f.y, f.r, '#ffe080', .35); burst(f.x, f.y, '#e8b840', f.evo ? 40 : 18, f.evo ? 180 : 120); burst(f.x, f.y, '#8a7a6a', 12, 80);
  addFx('flash', f.x, f.y, { r: f.r, col: '255,220,120', life: .25, max: .25 });
  if (f.evo) ringFx(f.x, f.y, f.r * 1.4, '#fff0b0', .5);
  Sound.brickHit(); animFx('fx_dust', f.x, f.y, .4, f.r / 18);
  // 金光砖·石柱：阵化时落地处立石柱，挡傀儡和弹幕 4 秒。
  if (surge('earth') && hooks.pillar) hooks.pillar(f.x * S, f.y * S, f.evo ? 30 : 20, 4);
  f.life = .25; f.max = .25; f.kind = 'brickDown';
}
function rain() {
  const tg = nearestN(1, 150)[0]; if (!tg) return;
  const i = Math.max(0, (G.lv.fire || 1) - 1), dmg = WSTAT.fire.dmg[i];
  for (let k = 0; k < 4; k++) {
    const a = k * TAU / 4 + rand(-.5, .5), r = rand(8, 24);
    addFx('rain', tg.x + Math.cos(a) * r, tg.y + Math.sin(a) * r, { life: .42 + k * .07, max: .42 + k * .07, dmg });
  }
}
function drop(f) {
  aoe(f.x, f.y, 10, f.dmg, 40, 'ranged');
  if (hooks.zone) hooks.zone(f.x * S, f.y * S, 20, 1.6, 4 + .35 * state.level);
  addFx('rainHit', f.x, f.y, { life: .22, max: .22 }); addFx('flash', f.x, f.y, { r: 10, col: '255,150,50', life: .16, max: .16 });
  if (state.rnd() < .5) emit(state, 'inherited', 'fire');
}
function inView(e) { return Math.abs(e.x - P.x) < VW / 2 && Math.abs(e.y - P.y) < VH / 2; }
function randomInView() {
  const E = enemies.live; if (!E.length) return null;
  for (let k = 0; k < 12; k++) { const e = E[(state.rnd() * E.length) | 0]; if (!e.dead && !e.inv && !e.def.prop && inView(e)) return e; }
  return nearestN(1, 400)[0];
}
function updateWeapons(dt) {
  for (const w of G.wlist) {
    const lv = G.lv[w.id], i = lv - 1, s = WSTAT[w.id], evo = !!G.evo[w.id], cd = G.cdMul;
    switch (w.id) {
      case 'blades': {
        if (evo) {
          // 子母刃·八刃：八柄子刃一直在妖群里追着穿来穿去，打中一只就换下一只，不回手（飞出太远才绕回身边）
          const n = 8 + G.extra * 2;
          w.hunters = (w.hunters || []).filter(h => h.kind === 'hunter' && !h.dead && shots.live.includes(h));
          while (w.hunters.length < n) { const a = rand(0, TAU); w.hunters.push(newShot('hunter', P.x, P.y, Math.cos(a) * 140, Math.sin(a) * 140, { life: 1e9, r: 5, pierce: 999, retarget: 0, seed: rand(0, TAU), last: 0 })); }
          for (const h of w.hunters) h.dmg = s.dmg[i] + 6;
          break;
        }
        if (w.queue > 0) {
          if ((w.qt -= dt) <= 0) {
            const tg = w.targets[(w.fired++) % Math.max(1, w.targets.length)];
            if (tg) { newShot('knife', P.x, P.y, 0, 0, { target: tg, tid: tg.id, state: 'out', life: 2.6, dmg: s.dmg[i], r: 3, pierce: 99 }); Sound.knife(); }
            w.queue--; w.qt = .07;
          }
        } else if ((w.t -= dt) <= 0) {
          const n = s.n[i] + G.extra;
          const ts = nearestN(Math.min(8, n), 130).filter(Boolean);
          if (!ts.length) { w.t = .2; break; }
          w.targets = ts.slice(); w.queue = n; w.qt = 0; w.fired = 0;
          w.t = s.cd[i] * cd;
        }
        break;
      }
      case 'brick': {
        if ((w.t -= dt) > 0) break;
        const c = densest(120); if (!c) { w.t = .3; break; }
        const r = evo ? 80 : s.r[i], dmg = evo ? s.dmg[i] * 2 : s.dmg[i];
        addFx('brick', c.x, c.y, { r, dmg, life: .45, max: .45, evo, done: false });
        Sound.brickPre();
        w.t = (evo ? 6.5 : s.cd[i]) * cd;
        break;
      }
      case 'seed': {
        if ((w.t -= dt) > 0) break;
        const n = s.n[i] + G.extra + (evo ? 1 : 0);
        let any = false;
        for (let k = 0; k < n; k++) {
          const tg = k === 0 ? densest(110) : randomInView(); if (!tg) break; any = true;
          newShot('seed', P.x, P.y, 0, 0, { tx: tg.x, ty: tg.y, dur: .55, t: -k * (evo ? .15 : .05), life: 2, dmg: s.dmg[i], rad: s.r[i], cls: 'heavy' });
        }
        if (!any) { w.t = .3; break; }
        if (evo) for (let k = 0; k < 6; k++) {
          const tg = randomInView(); if (!tg) break;
          const a = Math.atan2(tg.y - P.y, tg.x - P.x) + rand(-.3, .3);
          newShot('bead', P.x, P.y, Math.cos(a) * 120, Math.sin(a) * 120, { target: tg, tid: tg.id, life: 1.4, dmg: 10, pierce: 0, r: 3 });
        }
        w.t = (evo ? 2.2 : s.cd[i]) * cd;
        break;
      }
      case 'thread': {
        if (evo) {
          // 无影丝（改）：不停地一根接一根横斩，每根都穿过视野里一只妖物
          if ((w.t -= dt) > 0) break;
          w.t = .13 * cd;
          const tg = randomInView(); if (!tg) { w.t = .2; break; }
          const a = state.rnd() * Math.PI;
          lineHit(tg.x, tg.y, a, Math.hypot(VW, VH), s.dmg[i], stampNew(), false);
          addFx('thread', tg.x, tg.y, { a, life: .32, max: .32, evo: true });
          if ((w.snd = (w.snd || 0) + 1) % 3 === 0) Sound.thread();
          break;
        }
        if ((w.t -= dt) > 0) break;
        const n = s.n[i] + G.extra; let any = false;
        for (let k = 0; k < n; k++) {
          const tg = randomInView(); if (!tg) break; any = true;
          const a = state.rnd() * Math.PI, stamp = stampNew();
          lineHit(tg.x, tg.y, a, Math.hypot(VW, VH), s.dmg[i], stamp, false);
          addFx('thread', tg.x, tg.y, { a, life: .18, max: .18 });
        }
        if (any) Sound.thread();
        w.t = any ? s.cd[i] * cd : .3;
        break;
      }
      case 'shield': {
        const { n, R, sc, dmg } = shieldGeo(i, evo), kb = evo ? 160 : 110;
        for (let k = 0; k < n; k++) {
          const a = G.t * s.w[i] + k / n * TAU, x = P.x + Math.cos(a) * R, y = P.y + Math.sin(a) * R;
          const m = nearby(x, y, 5 * sc);
          for (let q = 0; q < m; q++) {
            const e = enemies.live[NEAR[q]], tgt = e.owner || e; if (tgt.shieldCd > 0) continue; tgt.shieldCd = .35;
            const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy) || 1;
            if (hitEnemy(e, dmg, dx / d * kb, dy / d * kb, 'melee')) Sound.shield();
          }
        }
        break;
      }
      case 'fire': {
        if ((w.t -= dt) > 0) break;
        const n = (evo ? 8 : s.n[i]) + G.extra;
        const ts = nearestN(Math.min(n, 4), 160).filter(Boolean);
        if (!ts.length) { w.t = .2; break; }
        const base = Math.atan2(ts[0].y - P.y, ts[0].x - P.x);
        for (let k = 0; k < n; k++) {
          const a = evo ? base + (k - (n - 1) / 2) * .13 : Math.atan2(ts[k % ts.length].y - P.y, ts[k % ts.length].x - P.x) + (k >= ts.length ? rand(-.2, .2) : 0);
          newShot('fire', P.x, P.y, Math.cos(a) * 110, Math.sin(a) * 110, { life: 1.5, dmg: evo ? 30 : s.dmg[i], r: 3, pierce: 0 });
        }
        Sound.fire();
        w.t = (evo ? 1.2 : s.cd[i]) * cd;
        break;
      }
      case 'flag': {
        if (evo) {
          if ((w.t -= dt) <= 0) { w.t = 2.6; w.lash = .5; w.stamp = stampNew(); Sound.flag(); if (NS.fx_qingjiao_lash) animFx('fx_qingjiao_lash', P.x, P.y, .45, Math.max(1, Math.round(74 * 2 * S / NS.fx_qingjiao_lash.w))); }
          if (w.lash > 0) w.lash -= dt;
          const R_ = flagR(w);
          for (let k = 0; k < 10; k += 2) {
            const a = G.t * 2.4 - k * .2, x = P.x + Math.cos(a) * R_, y = P.y + Math.sin(a) * R_;
            const m = nearby(x, y, k === 0 ? 9 : 7);
            for (let q = 0; q < m; q++) {
              const e = enemies.live[NEAR[q]], tgt = e.owner || e;
              if (w.lash > 0) hitEnemy(e, 36, Math.cos(a) * 150, Math.sin(a) * 150, 'melee', w.stamp);
              else if (!(tgt.flagCd > 0)) { tgt.flagCd = .4; hitEnemy(e, 20, Math.cos(a) * 60, Math.sin(a) * 60, 'melee'); }
            }
          }
          break;
        }
        if (w.sweep > 0) {
          w.sweep -= dt;
          const f = 1 - w.sweep / .45, a = w.a0 + f * TAU, len = s.len[i];
          w.cur = a;
          const n = nearby(P.x + Math.cos(a) * len / 2, P.y + Math.sin(a) * len / 2, len / 2 + 2);
          for (let q = 0; q < n; q++) {
            const e = enemies.live[NEAR[q]];
            if (segDist(e.x, e.y, P.x, P.y, P.x + Math.cos(a) * len, P.y + Math.sin(a) * len) < e.r + 3) hitEnemy(e, s.dmg[i], Math.cos(a + 1.57) * 70, Math.sin(a + 1.57) * 70, 'melee', w.stamp);
          }
          break;
        }
        if ((w.t -= dt) > 0) break;
        w.sweep = .45; w.a0 = Math.atan2(P.fy, P.fx); w.stamp = stampNew(); Sound.flag();
        w.t = s.cd[i] * cd;
        break;
      }
    }
  }
}
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - x0) * dx + (py - y0) * dy) / l2, 0, 1);
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}
// 丝线：沿一条直线命中；both=true 时以 (x,y) 为中点向两边各延伸 len
function lineHit(x, y, a, len, dmg, stamp, both) {
  const cx = Math.cos(a), cy = Math.sin(a);
  const x0 = x - cx * len, y0 = y - cy * len, x1 = x + cx * len, y1 = y + cy * len;
  for (const e of enemies.live) {
    if (e.dead || (!both && !inView(e))) continue;
    if (both && Math.hypot(e.x - x, e.y - y) > len + 10) continue;
    if (segDist(e.x, e.y, x0, y0, x1, y1) < e.r + 3) hitEnemy(e, dmg, 0, 0, 'ranged', stamp);
  }
}
function updateShots(dt) {
  for (const p of shots.live) {
    if (p.dead) continue;
    if ((p.life -= dt) <= 0) { p.dead = true; continue; }
    hitBy = p.kind;
    switch (p.kind) {
      case 'knife': {
        let tg = p.target;
        if (p.state === 'out') {
          if (!tg || tg.dead || tg.id !== p.tid) {
            const n = nearestN(1, 90)[0];
            if (n && Math.hypot(n.x - p.x, n.y - p.y) < 100) { p.target = tg = n; p.tid = n.id; } else { p.state = 'back'; p.hits.length = 0; break; }
          }
          const dx = tg.x - p.x, dy = tg.y - p.y, d = Math.hypot(dx, dy) || 1;
          p.vx = dx / d * 165; p.vy = dy / d * 165;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (d < tg.r + 3) { hitEnemy(tg, p.dmg, p.vx / d * 0 + dx / d * 40, dy / d * 40, 'ranged'); p.state = 'back'; p.hits.length = 0; p.hits.push((tg.owner || tg).id); }
        } else {
          const dx = P.x - p.x, dy = P.y - p.y, d = Math.hypot(dx, dy) || 1;
          p.vx = dx / d * 190; p.vy = dy / d * 190; p.x += p.vx * dt; p.y += p.vy * dt;
          if (d < 6) { p.dead = true; break; }
          shotHits(p, 'ranged', 30);
        }
        break;
      }
      case 'hunter': {
        const calm = calmPhase();
        if (calm) p.target = null;
        let tg = p.target;
        if (tg && (tg.dead || tg.id !== p.tid)) tg = p.target = null;
        if (!tg && !calm && (p.retarget -= dt) <= 0) {
          p.retarget = .1;
          for (let k = 0; k < 6; k++) { const e = randomInView(); if (e && e.id !== p.last && Math.hypot(e.x - P.x, e.y - P.y) < 170) { tg = p.target = e; p.tid = e.id; break; } }
        }
        let wx, wy;
        if (tg) { wx = tg.x - p.x; wy = tg.y - p.y; }
        else { const a = G.t * 2 + p.seed; wx = P.x + Math.cos(a) * 40 - p.x; wy = P.y + Math.sin(a) * 40 - p.y; }
        const cur = Math.atan2(p.vy, p.vx); let da = Math.atan2(wy, wx) - cur; da = Math.atan2(Math.sin(da), Math.cos(da));
        const na = cur + clamp(da, -10 * dt, 10 * dt), sp = tg ? 220 : 160;
        p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; p.x += p.vx * dt; p.y += p.vy * dt;
        if (Math.hypot(p.x - P.x, p.y - P.y) > 190) p.target = null;
        const m = calm ? 0 : nearby(p.x, p.y, p.r);
        for (let q = 0; q < m; q++) {
          const e = enemies.live[NEAR[q]], t = e.owner || e; if (t.bladeCd > 0) continue; t.bladeCd = .2;
          if (hitEnemy(e, p.dmg, p.vx / sp * 40, p.vy / sp * 40, 'ranged')) { if (state.rnd() < .25) Sound.knife(); if (t === tg) { p.last = t.id; p.target = null; p.retarget = .06; } }
        }
        break;
      }
      case 'seed': {
        p.t += dt; if (p.t < 0) { p.x = P.x; p.y = P.y; p.ox = P.x; p.oy = P.y; break; }
        const f = Math.min(1, p.t / p.dur);
        p.x = lerp(p.ox, p.tx, f); p.y = lerp(p.oy, p.ty, f) - Math.sin(f * Math.PI) * 18;
        if (f >= 1) {
          const n = aoe(p.tx, p.ty, p.rad, p.dmg, 90, 'heavy');
          // 不震屏、不顿帧（一次扔好几颗，连着震太晃）；靠闪光和雷光撑表现
          ringFx(p.tx, p.ty, p.rad, '#9ac0ff', .3); addFx('bolt', p.tx, p.ty, { life: .28, max: .28, pts: boltPts(p.tx, p.ty) });
          addFx('flash', p.tx, p.ty, { r: p.rad, col: '150,190,255', life: .2, max: .2 });
          burst(p.tx, p.ty, '#c0d8ff', 10, 80);
          Sound.seed(); p.dead = true;
        }
        break;
      }
      case 'bead': {
        const tg = p.target;
        if (tg && !tg.dead && tg.id === p.tid) {
          const a = Math.atan2(p.vy, p.vx), want = Math.atan2(tg.y - p.y, tg.x - p.x);
          let da = want - a; da = Math.atan2(Math.sin(da), Math.cos(da));
          const na = a + clamp(da, -6 * dt, 6 * dt), sp = Math.hypot(p.vx, p.vy);
          p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
        }
        p.x += p.vx * dt; p.y += p.vy * dt;
        shotHits(p, 'ranged', 60);
        break;
      }
      case 'fire':
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (state.rnd() < .6) part(p.x + rand(-1, 1), p.y + rand(-1, 1), -p.vx * .1, -p.vy * .1, state.rnd() < .5 ? '#ffb040' : '#ff6020', .22, 1);
        if (nearby(p.x, p.y, p.r) > 0) {
          const e = enemies.live[NEAR[0]];
          if (e.type === 'feng' && e.umb) { hitEnemy(e, 0, 0, 0, 'ranged'); p.dead = true; break; }
          aoe(p.x, p.y, 10, p.dmg, 60, 'ranged'); burst(p.x, p.y, '#f0a040', 8, 60); if (NS.fx_fire_big) animFx('fx_fire_big', p.x, p.y - 4, .32, .55); else animFx('fx_fire', p.x, p.y, .3, .85); addFx('flash', p.x, p.y, { r: 11, col: '255,150,50', life: .14, max: .14 }); ringFx(p.x, p.y, 10, '#f0a040', .2); p.dead = true;
        }
        break;
    }
  }
}
function shotHits(p, cls, kb) {
  const n = nearby(p.x, p.y, p.r);
  for (let k = 0; k < n; k++) {
    const e = enemies.live[NEAR[k]], id = (e.owner || e).id;
    if (p.hits.includes(id)) continue;
    p.hits.push(id);
    const l = Math.hypot(p.vx, p.vy) || 1;
    const blocked = (e.owner || e).type === 'feng' && (e.owner || e).umb && cls === 'ranged';
    hitEnemy(e, p.dmg, p.vx / l * kb, p.vy / l * kb, cls);
    if (blocked) { p.dead = true; break; }
    if (--p.pierce < 0) { p.dead = true; break; }
  }
}
}
function flagR(w) { return 40 + (w.lash > 0 ? Math.sin(Math.PI * (1 - w.lash / .5)) * 34 : 0); }

// 在二代画布中恢复首部的世界缩放、原帧条与像素线条。
function shieldGeo(i, evo) { const s = WSTAT.shield; return evo ? { n: 4, R: 34, sc: 2.2, dmg: 48 } : { n: s.n[i], R: s.R[i], sc: s.s[i], dmg: s.dmg[i] }; }
function draw(state,g,sprite){
  const old=state.inherited;
  if(!old||!old.G.wlist.length||state.mode==='outro'||state.mode==='dead')return;
  const {G,P}=old,NS=ATLAS.frames,ax=P.x,ay=P.y,VW=state.viewW/S,VH=state.viewH/S;
  const calmPhase=()=>false;
  function drawNSc(name,frame,x,y,a=0,flip=false,white=false,sc=1){
    g.save();g.translate(x,y);g.rotate(a);g.scale(1/S,1/S);
    sprite(name,0,0,sc,frame,flip?-1:1,.5,white);g.restore();
  }
  function sprRot(name,x,y,a,sc=1){drawNSc(name,0,x,y,a,false,false,sc)}
  // 金光砖：宽度约为砸击半径的 1.1 倍，大成时压成小山。
  function brick(f,x,y,mul){if(f.evo)glow(x,y,f.r*.5,'255,200,90');drawNSc('brick',0,x,y,0,false,false,f.r*1.1*S/NS.brick.w*mul)}
  function sprScaled(name,x,y,sc){sprRot(name,x,y,0,sc*8*S/NS[name].w)}
  function rotRect(x,y,a,len,w,col){
    g.save();g.translate(x,y);g.rotate(a);g.fillStyle=col;g.fillRect(0,-w/2,len,w);g.restore();
  }
  function glow(x, y, r, rgb) {
  g.globalCompositeOperation = 'lighter';
  discPx(x, y, r, `rgba(${rgb},.18)`); discPx(x, y, r * .55, `rgba(${rgb},.35)`);
  g.globalCompositeOperation = 'source-over';
}

function ringPx(cx, cy, r, col) {
  g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  let x = r, y = 0, e = 1 - r;
  while (x >= y) {
    g.fillRect(cx + x, cy + y, 1, 1); g.fillRect(cx + y, cy + x, 1, 1); g.fillRect(cx - y, cy + x, 1, 1); g.fillRect(cx - x, cy + y, 1, 1);
    g.fillRect(cx - x, cy - y, 1, 1); g.fillRect(cx - y, cy - x, 1, 1); g.fillRect(cx + y, cy - x, 1, 1); g.fillRect(cx + x, cy - y, 1, 1);
    y++; if (e < 0) e += 2 * y + 1; else { x--; e += 2 * (y - x) + 1; }
  }
}
function discPx(cx, cy, r, col) { g.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r); for (let y = -r; y <= r; y++) { const w = Math.round(Math.sqrt(r * r - y * y)); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } }
function linePx(x0, y0, x1, y1, col) {
  g.fillStyle = col; const dx = x1 - x0, dy = y1 - y0, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
  for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; g.fillRect(Math.round(x0 + dx * t), Math.round(y0 + dy * t), 1, 1); }
}

  g.save();g.scale(S,S);
  if(G.evo.flag)sprite('qingjiao_flag',ax-P.face*5,ay-1,1/S,G.t*6.67,P.face,1);
  for(const p of old.shots){
    const {x,y}=p;
    switch (p.kind) {
      case 'hunter': { const a = Math.atan2(p.vy, p.vx), l = Math.hypot(p.vx, p.vy) || 1; for (let j = 2; j >= 1; j--) { g.globalAlpha = .3 / j; sprRot('knife', x - p.vx / l * 7 * j, y - p.vy / l * 7 * j, a, 1.7); } g.globalAlpha = 1; glow(x, y, 6, '80,230,140'); sprRot('knife', x, y, a, 1.7); break; }
      case 'knife': { const a = Math.atan2(p.vy, p.vx), l = Math.hypot(p.vx, p.vy) || 1; g.globalAlpha = .35; sprRot('knife', x - p.vx / l * 7, y - p.vy / l * 7, a, 1.4); g.globalAlpha = 1; glow(x, y, 4, '80,230,140'); sprRot('knife', x, y, a, 1.4); break; }
      case 'fire': glow(x, y, 7, '255,140,40'); sprRot('fireball', x, y, Math.atan2(p.vy, p.vx)); break;
      case 'bead': glow(x, y, 5, '255,230,140'); sprRot('bead', x, y, 0); break;
      case 'seed': if (p.t >= 0) { const f = Math.min(1, p.t / p.dur); discPx(p.ox + (p.tx - p.ox) * f, p.oy + (p.ty - p.oy) * f + 2, 3, 'rgba(0,0,0,.3)'); glow(x, y, 5, '140,180,255'); sprRot('seed', x, y, 0); } break;
    }
  }
  const sl = G.lv.shield;
  if (sl && !calmPhase() && !P.hidden) {
    const s = WSTAT.shield, i = sl - 1, { n, R, sc } = shieldGeo(i, G.evo.shield);
    for (let k = 0; k < n; k++) { const a = G.t * s.w[i] + k / n * TAU, x = ax + Math.cos(a) * R, y = ay + Math.sin(a) * R; glow(x, y, 5 * sc, '170,190,230'); sprScaled('shield', x, y, sc); }
  }
  const fw = G.wlist.find(w => w.id === 'flag');
  if (fw && !calmPhase() && !P.hidden) {
    if (G.evo.flag) {
      // 青蛟虚影：十节身子从尾到头，外侧一排背鳍，头上两根角一只眼；甩开时外圈亮一下
      const R_ = flagR(fw);
      ringPx(ax, ay, R_, fw.lash > 0 ? `rgba(150,255,215,${.25 + fw.lash * 1.4})` : 'rgba(90,224,176,.12)');
      if (NS.qingjiao_head && NS.qingjiao_body) {
        const fr = Math.floor(G.t / .16);
        g.globalAlpha = .9;
        for (let k = 9; k >= 1; k--) {
          const a = G.t * 2.4 - k * .2, x = ax + Math.cos(a) * R_, y = ay + Math.sin(a) * R_;
          glow(x, y, 7 - k * .3, '90,224,176');
          drawNSc(k === 9 && NS.qingjiao_tail ? 'qingjiao_tail' : 'qingjiao_body', fr + k, x, y, a + Math.PI / 2);
        }
        const a0 = G.t * 2.4; glow(ax + Math.cos(a0) * R_, ay + Math.sin(a0) * R_, 9, '120,255,200');
        drawNSc('qingjiao_head', fw.lash > 0 ? 1 : 0, ax + Math.cos(a0) * R_, ay + Math.sin(a0) * R_, a0 + Math.PI / 2);
        g.globalAlpha = 1;
      }
    }
    else if (fw.sweep > 0) { const len = WSTAT.flag.len[G.lv.flag - 1], a = fw.cur || 0; linePx(ax, ay, ax + Math.cos(a) * len, ay + Math.sin(a) * len, '#c8b89a'); sprRot('pennant', ax + Math.cos(a) * (len - 3), ay + Math.sin(a) * (len - 3), a); }
  }
  for(const f of old.effects){
    const k=Math.max(0,f.life/f.max);
    switch(f.kind){
      case 'thread': {
        const L = Math.hypot(VW, VH), c = Math.cos(f.a), s = Math.sin(f.a);
        if (f.evo) { g.globalCompositeOperation = 'lighter'; rotRect(f.x - c * L, f.y - s * L, f.a, L * 2, 3, `rgba(120,180,255,${k * .35})`); g.globalCompositeOperation = 'source-over'; }
        linePx(f.x - c * L, f.y - s * L, f.x + c * L, f.y + s * L, `rgba(235,245,255,${f.evo ? Math.min(1, k * 1.6) : k})`);
        if (f.evo && k > .7) { discPx(f.x, f.y, 3, 'rgba(255,255,255,.9)'); }
        break;
      }
      case 'ring': ringPx(f.x, f.y, f.r * (1.15 - k * .5), f.col); break;
      case 'anim': drawNSc(f.ns, Math.min(NS[f.ns].n - 1, ((1 - k) * NS[f.ns].n) | 0), f.x, f.y, 0, false, false, f.sc || 1); break;
      case 'flash': g.globalCompositeOperation = 'lighter'; discPx(f.x, f.y, f.r * (1.1 - k * .3), `rgba(${f.col},${k * .45})`); discPx(f.x, f.y, f.r * .45, `rgba(255,255,255,${k * .5})`); g.globalCompositeOperation = 'source-over'; break;
      case 'brick': { const fall = f.life / f.max; ringPx(f.x, f.y, f.r, `rgba(255,220,120,${.35 + (1 - k) * .5})`); discPx(f.x, f.y, Math.round(f.r * .35 * (1.3 - k)), 'rgba(0,0,0,.3)'); brick(f, f.x, f.y - fall * (f.evo ? 140 : 90), 1); break; }
      case 'brickDown': brick(f, f.x, f.y, 1 + (1 - k) * .1); break;
      case 'bolt': drawNSc('fx_thunder', Math.min(NS.fx_thunder.n - 1, ((1 - k) * NS.fx_thunder.n) | 0), f.x, f.y - 6, 0, false, false, .8); break;
      case 'rain': {
        // 天降火球：Codex 的 fire_rain 帧到位前，用 fireball 加火尾顶替。
        const q = 1 - k, h = (1 - q) * 70;
        if (NS.fire_rain) drawNSc('fire_rain', Math.min(3, (q * 4) | 0), f.x, f.y - 64 * .42 / S, 0, false, false, 1);
        else { for (let j = 3; j >= 1; j--) { g.globalAlpha = .25 / j; sprRot('fireball', f.x, f.y - h - j * 6, Math.PI / 2, .9); } g.globalAlpha = 1; glow(f.x, f.y - h, 6, '255,140,40'); sprRot('fireball', f.x, f.y - h, Math.PI / 2, .9); }
        discPx(f.x, f.y, Math.round(2 + q * 3), 'rgba(0,0,0,.25)'); break;
      }
      case 'zhan': {
        if (NS.zhan) { drawNSc('zhan', Math.min(3, ((1 - k) * 4) | 0), f.x, f.y - (1 - k) * 4, 0, false, false, 1); break; }
        g.save(); g.globalAlpha = Math.min(1, k * 2); g.font = 'bold 15px "KaiTi","STKaiti",serif'; g.textAlign = 'center';
        g.fillStyle = '#5a3300'; g.fillText('斩', f.x + .7, f.y - (1 - k) * 6 + .7); g.fillStyle = '#ffd860'; g.fillText('斩', f.x, f.y - (1 - k) * 6); g.restore(); break;
      }
      case 'rainHit': if (NS.fire_rain) drawNSc('fire_rain', k > .5 ? 4 : 5, f.x, f.y - 64 * .42 / S, 0, false, false, 1); break;
      case 'part':g.fillStyle=f.col;g.fillRect(Math.round(f.x),Math.round(f.y),f.size,f.size);break;
    }
  }
  g.restore();
}
return {S,names,pairs,definition,create,draw,WEAPONS,WSTAT,PASSIVES};
})();
if(typeof module!=='undefined')module.exports=Inherited;
