/* 千竹来袭 | 固定步长的战斗规则。无 DOM，可用同一套逻辑做整局模拟。 */
'use strict';
const QZ = (() => {
  const valley=typeof module!=='undefined'?require('./terrain.js'):Valley;
  const shared=typeof module!=='undefined'?require('./inherited.js'):Inherited;
  const PI = Math.PI, TAU = PI * 2, cos = Math.cos, sin = Math.sin, hypot = Math.hypot;
  // 七分钟一局。5:45 首领出场、大阵崩溃。首领半血（最迟 6:35）发狂，把韩立打到残血即进雷击结局；7:00 为兜底上限。
  const dt = 1 / 60, field = 1080, radius = 300, shieldRadius = 325, end = 420, bossAt = 345, frenzyBy = 395, ritualFrom = 120;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi,v));
  const d2 = (a,b) => (a.x-b.x)**2+(a.y-b.y)**2;
  const angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
  const point = (o,a,r) => ({ x:o.x+cos(a)*r, y:o.y+sin(a)*r });
  const elements = [
    ['金','metal','#ffda73','飞剑齐射','朝四方射出飞剑，贯穿沿途傀儡。'],
    ['水','water','#73ceff','凝霜','寒波减速敌群，阵法成熟后冻结。'],
    ['木','wood','#8bea9c','逢春','恢复气血，阵法成熟后缠住周围傀儡。'],
    ['火','fire','#ff8956','地火','点燃敌群脚下的地面，持续灼烧。'],
    ['土','earth','#dfae84','石垒','震退近敌，阵法成熟后石柱拦截敌群。']
  ].map(([name,id,color,title,text],i)=>({name,id,color,title,text,...point({x:0,y:0},i*TAU/5-PI/2,radius)}));
  const arts = [
    ['青元剑芒','icon_edge','剑气自动斩向近敌','剑气更宽，追加连斩','青元剑域','周身每隔片刻迸发剑气，连斩八方。',0],
    shared.definition(1),
    ['乌龙夺','jade_claw','双爪专袭精英与强敌','双爪重击，伤害提高','双龙绞杀','巨爪反复夹击强敌，每第三击震荡周围。',2],
    shared.definition(3),
    ['青红珠','icon_dual','在身后留下腐蚀雾气','雾气范围与持续增加','幻影毒踪','残影引诱傀儡聚拢，在雾中持续受损。',3],
    shared.definition(5),
    shared.definition(6),
    shared.definition(7),
    ['青元剑诀','icon_qingyuan','减伤 6%，受击时剑气震敌','减伤再增 6%，震敌更强'],
    ['控物术','icon_control','法器冷却缩短 6%','法器冷却再减 6%'],
    ['天眼术','icon_sight','会心几率增加 8%','会心几率再加 8%'],
    ['罗烟步','boots','移动速度提高 8%','移动速度再增 8%'],
    ['御风诀','icon_wind','攻击范围扩大 7%','攻击范围再增 7%'],
    ['长春功','icon_spring','每 5 秒回复 1.5 点气血','每 5 秒多回 1.5 点气血'],
    ['神识','icon_sense','吸取灵气更远，经验增加 8%','吸取更远，经验再增 8%'],
    ['护盾符','talisman','气血上限提高 22 并回复','气血上限再加 22 并回复'],
    ['混元珠','bead','投射物 +1','投射物再加 1'],
    ['培元丹','cultivation_pill','气血上限 +20','气血上限再加 20'],
    // 12.16 用户定：金光砖、天雷子从第一部带回来，排在功法后面以免改动旧编号。
    shared.definition(18),
    shared.definition(19)
  ].map((item,id)=>{
    if(!Array.isArray(item))return item;
    const [name,icon,first,up,evo,effect,pair]=item;
    // 12.16 用户定：被动不多于武器。控物术、御风诀、护盾符停用（保留编号，不进三选一），剩 7 门对 8 件武器。
    return {id,name,icon,first,up,evo,effect,max:id===shared.pairs.beads?2:5,pair:pair==null?null:pair+8,off:[9,12,15].includes(id)};
  });
  const healId=arts.length,isW=id=>arts[id]?.evo!=null;
  // 五行阵化（12.20，见 WUXING_PLAN.md）：阵旗发动后 20 秒内，同属性武器出招变形；合阵期间全部阵化。先做三件。
  arts[1].el='metal';arts[6].el='fire';arts[18].el='earth';
  const surging=(g,id)=>{const el=arts[id]?.el;return !!el&&((g.surge[el]||0)>g.t||g.ritual>0)};
  const kinds = {
    beast: [14,35,10,7,1], swift:[10,53,8,6,1], archer:[28,29,10,9,2],
    bomb:[17,43,9,15,2], guard:[92,26,14,14,3], elite:[390,32,18,18,10],
    mantis:[34,41,11,12,2], kite:[18,36,10,8,2], drill:[44,32,12,14,3],
    crab:[345,29,22,18,10], weaver:[290,31,18,16,10], sentinel:[420,34,20,20,10],
    boss:[140000,75,29,26,0]
  };
  // 《血色禁地》同一张经验表。守阵没有纵向探索，改由敌群批次提供高阶灵气。
  const XPT=[12,18,24,30,36,44,54,64,75,95,120,150,230,240,250,260,270,280];
  const xpCost = l => XPT[l-1] ?? (l<=30?300+(l-18)*30:l<=38?330:900);
  function newGame(seed=Date.now(), silent=false) {
    let n = seed>>>0;
    const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
    const g={rnd,silent,tick:0,t:0,mode:'play',p:{x:0,y:shieldRadius+1,face:1,hp:100,max:100,hurt:0,move:0,phase:0},
      kills:0,level:1,xp:0,need:xpCost(1),ranks:Array(arts.length).fill(0),evolved:Array(arts.length).fill(false),
      slots:[0],passives:[],cd:Array(arts.length).fill(.3),eyes:elements.map(e=>({...e,ready:0,used:0,lit:false,broken:false,shell:100,pressed:-9})),
      enemies:[],shots:[],zones:[],drops:[],fx:[],events:[],choices:[],viewW:390,viewH:844,enemyId:0,numberCount:0,
      spawnIn:.3,eliteAt:40,eliteN:0,eliteKills:0,reinforceAt:0,links:[],hazards:[],aura:null,linkUntil:0,chainCount:0,ward:0,wardUntil:0,haste:0,packAt:35,packN:0,down:0,ritual:0,combos:0,barrier:null,surge:{},pillars:[],streak:0,streakUntil:0,
      boss:null,bossDamage:0,firstEvo:null,death:null,guards:0,mercy:0,aim:0,pending:0,
      siege:null,siegeAt:52,sieges:0,saved:0,brokeAt:-99};
    g.ranks[0]=1;
    g.inherited=shared.create(g,hit,event,{
      zone:(x,y,r,life,damage)=>zone(g,'fire',{x,y},r,life,damage),
      pillar:(x,y,r,life)=>{g.pillars.push({x,y,r,until:g.t+life,max:life});if(g.pillars.length>4)g.pillars.shift();fx(g,'pillar',{x,y},.46,{r:r+8})}
    });
    for(let i=0;i<5;i++) spawn(g,'beast',i*TAU/5+.3,109+i*18);
    return g;
  }
  function event(g,type,a,b){if(!g.silent)g.events.push({type,a,b})}
  function fx(g,type,p,life,props={}){
    if(g.silent)return;
    // 先让碎屑和火星让位，保留受击、招式和首领动作。普通数字有独立的合并窗口。
    if(type==='num'&&g.numberCount>=50){
      const j=g.fx.findIndex(f=>f.type==='num'&&!f.crit);
      const i=j<0?g.fx.findIndex(f=>f.type==='num'):j;
      if(i>=0){g.fx[i].life=0;g.fx.splice(i,1);g.numberCount--}
    }
    if((type==='burst'||type==='spark')&&g.fx.length>=132)return;
    if(type==='num')g.numberCount++;
    const item={type,x:p.x,y:p.y,life,max:life,...props};
    g.fx.push(item);return item;
  }
  function center(o,r=field){let d=hypot(o.x,o.y);if(d>r){o.x*=r/d;o.y*=r/d}return o}
  // 五面阵幕各守 72°。只准由相应缺口穿入，阵外的挤压与击退也须经过这一步。
  function sector(x,y){
    return (Math.round((Math.atan2(y,x)+PI/2)*5/TAU)+5)%5;
  }
  function wall(g,e){
    if(g.down===5||e.boss)return;
    const d=hypot(e.x,e.y),edge=shieldRadius+e.r+7;
    if(d>=edge){e.entered=false;return}
    if(e.entered)return;
    const i=sector(e.x,e.y);
    if(g.eyes[i].broken){e.entered=true;return}
    // 玩家在阵里待满 4 秒，挤在完好阵幕上的傀儡就会磨损这一段（普通 0.45/秒，精英 1.2/秒）。
    // 专治躲阵：在阵外跑、路过阵眼不受影响。
    const eye=g.eyes[i];
    if(!(g.inside>4)||e.siege)return push(g,e,edge); // 攻阵傀儡已在砸阵眼气血，不重复算
    eye.shell-=(e.elite?1.2:.45)*dt;eye.pressed=g.t;
    if(eye.shell<60&&!g.strained){g.strained=true;event(g,'strain',eye)}
    if(eye.shell<=0){breach(g,i);e.entered=true;return}
    push(g,e,edge);
  }
  function push(g,e,edge){
    if(e.pack)e.pack.broken=true;
    if(e.state==='rush'){e.state='rest';e.next=g.t+.19}
    const a=Math.atan2(e.y,e.x);
    e.x=cos(a)*(edge+.01);e.y=sin(a)*(edge+.01);
  }
  // 山谷流场处理地形，接近阵幕时优先绕过五段圆弧。用线段与圆的首交点精确测视线。
  function route(g,e,p,aim){
    if(e.entered||e.boss||g.down===5)return aim;
    const edge=shieldRadius+e.r+7, dist=hypot(e.x,e.y);
    if(e.scanAt==null||g.t>=e.scanAt||e.stage!==g.down){
      e.scanAt=g.t+.15;e.stage=g.down;
      const vx=p.x-e.x,vy=p.y-e.y,L=Math.max(1,hypot(vx,vy));
      const dot=-(vx*e.x+vy*e.y)/L,disc=edge**2-(dist**2-dot*dot);
      const s=disc>0?Math.max(0,dot-Math.sqrt(disc)):Infinity;
      const blocked=dot>0&&s<L&&!g.eyes[sector(e.x+vx*s/L,e.y+vy*s/L)].broken;
      let dir=0;
      if(blocked){
        if(e.pack)e.pack.broken=true;
        if(hypot(p.x,p.y)>edge+3)dir=Math.sign(e.x*p.y-e.y*p.x)||1;
        else if(g.down){
          let best=Infinity;
          for(let i=0;i<5;i++)if(g.eyes[i].broken){
            const a=TAU*i/5-PI/2-Math.atan2(e.y,e.x);
            const delta=Math.atan2(sin(a),cos(a));
            if(Math.abs(delta)<best){best=Math.abs(delta);dir=Math.sign(delta)}
          }
        }
      }
      if((e.detour||0)!==dir&&(!e.holdUntil||g.t>=e.holdUntil)){
        e.detour=dir;e.holdUntil=g.t+.3;
      }
    }
    if(!e.detour||dist>edge+104)return aim;
    const radial=Math.atan2(e.y,e.x);
    if(g.eyes[sector(e.x,e.y)].broken&&hypot(p.x,p.y)<edge)return aim;
    return radial+e.detour*(PI/2+clamp((dist-edge-3)/64,-.13,1.2));
  }
  function spawn(g,kind,a,r=265+g.rnd()*86){
    let q=point(g.p,a,r);
    if(hypot(q.x,q.y)>field+45) q=point(g.p,Math.atan2(-g.p.y,-g.p.x)+(g.rnd()-.5)*2.65,r);
    const [base,v,size,power,xp]=kinds[kind],boss=kind==='boss',elite=['elite','crab','weaver','sentinel'].includes(kind);
    if(!boss&&hypot(q.x,q.y)<shieldRadius+54){
      // 从阵外调入。避免把出生点简单推到正在守边的玩家脚边。
      const a0=Math.atan2(q.y,q.x);
      q=point({x:0,y:0},a0,shieldRadius+54);
      if(d2(q,g.p)<Math.min(r,185)**2){
        const side=sin(a-Math.atan2(g.p.y,g.p.x))<0?-1:1;
        q=point({x:0,y:0},Math.atan2(g.p.y,g.p.x)+side*(.58+g.rnd()*.28),shieldRadius+58);
      }
    }
    valley.settle(center(q,field-size));
    const scale=g.t/400; // 七分钟版：血量曲线按 400 秒压缩（原按 540 秒）
    const hp=boss?base:Math.round(base*((elite?1.1:.8)+scale*2.6+scale*scale*(elite?7.5:9.2)+Math.max(0,scale-.43)*3.4));
    let e={...q,kind,id:g.enemyId++,v:v*(boss?1:1.08+.22*g.rnd()+scale*.58),r:size,
      power:power*.72*(1+.67*Math.min(1,g.t/bossAt)),hp,max:hp,xp:Math.round(xp*(1+Math.min(1.2,Math.max(0,g.t-46)/160))),face:q.x>g.p.x?-1:1,flash:0,attackAt:g.t+.9+g.rnd()*1.7,
      stop:0,slow:0,state:'move',next:0,pattern:0,age:0,kx:0,ky:0,ax:0,ay:0,step:0,boss,elite};
    g.enemies.push(e);
    return e;
  }
  function waves(g){
    const t=g.t,u=Math.min(1,t/bossAt),roll=g.rnd;
    // 每次破阵后让缺口先释放积压的傀儡，稍后再补充成队敌人。
    const breathing=g.down>0&&g.down<5&&t-g.brokeAt<9;
    if(t>=bossAt&&!g.boss){
      // 首领出场：大阵崩溃，所有傀儡退散（不给经验）。首领战只有它一个。
      for(let i=0;i<5;i++)if(!g.eyes[i].broken)breach(g,i,true);
      g.siege=null;
      for(const e of g.enemies){fx(g,'burst',e,.34,{r:e.r,color:'#c9b38a'});e.hp=0}
      g.shots=g.shots.filter(s=>!s.enemy);
      g.boss=spawn(g,'boss',-PI/2,250);g.boss.attackAt=t+3.5;g.boss.openUntil=0;
      g.hazards=[];g.aura=null;g.links=[];g.ward=0;
      event(g,'boss');
    }
    g.spawnIn-=dt;
    if(g.spawnIn<=0){
      const phase=t%50, pulse=phase<38?.55+.45*phase/38:phase<42?1.35:.3;
      const cap=Math.min(140,Math.ceil((10+t*.47)*pulse)); // 同第一部 8+0.4t+深度项
      g.spawnIn=1/((t<25?1.32:3+t/20)*(g.boss?.32:1)); // 同第一部 3+t/20
      if(!breathing&&!g.boss&&g.enemies.length<cap){
        let x=roll();
        const kind=t>210&&x<.065?'drill':t>132&&x<.14?'kite':t>72&&x<.24?'mantis':
          t>112&&x<.31?'archer':t>125&&x<.39?'bomb':t>175&&x<.49?'guard':t>40&&x<.63?'swift':'beast';
        spawn(g,kind,roll()*TAU);
      }
    }
    if(!g.boss&&t>=g.eliteAt){
      g.eliteAt+=32+roll()*5-9*u;
      const lineup=['elite','crab','weaver','sentinel'],a=roll()*TAU;
      spawn(g,lineup[g.eliteN++%4],a,192);
      if(t>=290&&g.eliteN%3===0)spawn(g,lineup[(g.eliteN+1)%4],a+PI*.89,221);
      event(g,'elite');
    }
    if(t>=g.packAt&&!g.boss&&!breathing){
      g.packAt+=(26+roll()*12)*(1-.29*u);
      const a=roll()*TAU,n=Math.min(130-g.enemies.length,17+Math.floor(23*u));
      const line=g.packN++%3,pack={broken:false};
      for(let i=0;i<n;i++){
        const kind=t>210&&i%13===7?'drill':t>132&&i%12===9?'kite':t>72&&i%9===4?'mantis':t>175&&i%8===3?'guard':t>112&&i%9===2?'archer':t>125&&i%10===5?'bomb':
          (i%5===0&&t<112?'guard':roll()<(line===1?.64:.27)?'swift':'beast');
        const az=a+(line===0?(i+roll()*.82)/n*TAU:(i%6-2.5+roll()*.78)*.146);
        const r=192+roll()*78+(line?Math.floor(i/6)*25:0);
        const e=spawn(g,kind,az,r);e.pack=pack;
        if(line===1){e.rush=angle(e,g.p);e.rushEnd=t+4.7}
      }
    }
  }
  function candidates(g){
    const pool=arts.filter(({id,max,off})=>!off&&g.ranks[id]<max&&(g.ranks[id]||(isW(id)?g.slots:g.passives).length<5)).map(a=>a.id);
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(g.rnd()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];
    }
    const choices=pool.slice(0,3),owned=g.slots.filter(i=>g.ranks[i]<5);
    if(owned.length&&!choices.some(i=>owned.includes(i)))choices[2]=owned[Math.floor(g.rnd()*owned.length)];
    return choices.length?choices:[healId]; // 满配后沿用前作的回气丹选项
  }
  function heal(g,n){
    const p=g.p,h=Math.min(n,p.max-p.hp);p.hp+=h;
    if(h>=1)fx(g,'num',p,.8,{text:'+'+Math.ceil(h),color:'#8cffae',rise:44});
  }
  function upgrade(g,id){
    if(!g.ranks[id])(isW(id)?g.slots:g.passives).push(id);
    g.ranks[id]++;
    if(id===15){g.p.max+=22;heal(g,22)}
    if(id===shared.pairs.pill){g.p.max+=20;heal(g,20)}
    if(isW(id)&&!shared.names[id])g.cd[id]=.06;
    if(shared.names[id]&&g.ranks[id]===1)g.cd[id]=.4;
  }
  function canEvolve(g,id){return g.ranks[id]>=5 && g.ranks[arts[id].pair]>0 && !g.evolved[id]}
  function level(g){
    if(g.mode!=='play'||g.xp<g.need)return;
    g.xp-=g.need;g.level++;g.need=xpCost(g.level);
    heal(g,g.p.max*.08);
    g.choices=candidates(g);
    if(g.choices.length){g.mode='choose';event(g,'level')}
  }
  function choose(g,index){
    if(g.mode!=='choose'||!Number.isInteger(index)||g.choices[index]==null)return false;
    let id=g.choices[index];if(id===healId)heal(g,30);else upgrade(g,id);g.choices=[];g.mode='play';event(g,'pick',id);return true;
  }
  function cache(g){
    const evo=g.slots.find(i=>canEvolve(g,i)),rolled=[],roll=g.rnd();
    const total=roll<.8?1:roll<.95?3:5;
    if(evo!=null){
      g.evolved[evo]=true;g.firstEvo??=g.t;g.cd[evo]=0;rolled.push({id:evo,evo:true});
      event(g,'evolve',evo);fx(g,'ring',g.p,1,{color:'#ffd166',r:110});
    }
    while(rolled.length<total){
      const a=[...g.slots,...g.passives].filter(i=>g.ranks[i]<arts[i].max);
      if(!a.length)break;
      const id=a[Math.floor(a.length*g.rnd())];upgrade(g,id);rolled.push({id,rank:g.ranks[id]});
    }
    if(!rolled.length){heal(g,30);g.xp+=10;rolled.push({heal:true})}
    event(g,'chest',rolled);
  }
  function drops(g){
    let p=g.p,t=g.t;
    for(let i=g.drops.length-1;i>=0;i--){
      let o=g.drops[i],r=hypot(p.x-o.x,p.y-o.y);
      if(r<14){
        g.drops.splice(i,1);
        if(o.bag)cache(g);
        else if(o.pill)heal(g,25);
        else {g.xp+=(o.xp===1&&o.t>30?1.6:o.xp)*(1+g.ranks[14]*.08);event(g,'gem')}
      } else if(!o.bag&&!o.pill&&(r<40.56*(1+.25*g.ranks[14])||t-o.t>4||o.fly)){
        o.fly=true;
        o.speed=Math.min((o.speed||0)+1092*dt,624);
        let k=Math.min(1,dt*o.speed/r);
        o.x+=(p.x-o.x)*k;o.y+=(p.y-o.y)*k;
      }
    }
    level(g);
  }

  function hit(g,e,n,knock=0,from=g.p){
    if(!e||e.hp<=0)return;
    if(e.state==='leap'&&e.lift>16||e.state==='dig')return;
    const crit=g.rnd()<.06+g.ranks[10]*.08;
    const exposed=e.boss&&e.openUntil>g.t;
    const factor=e.boss?(exposed?2.15:d2(e,g.p)<103*103?1.12:.68):1;
    const dmg=Math.min(Math.ceil(e.hp),Math.round(n*(crit?2:1)*factor)); // 地火等小数伤害会留下小数血，飘字要整数
    e.hp-=dmg;
    if(!e.boss||!(e.flashAfter>g.t)){e.flash=e.boss?.045:.075;e.flashAfter=g.t+.24}
    if(e.boss)g.bossDamage+=dmg;
    if(knock&&!e.boss){
      let k=knock*(e.elite?.2:1)/(hypot(e.x-from.x,e.y-from.y)||1);
      e.x+=(e.x-from.x)*k;e.y+=(e.y-from.y)*k;
    }
    if(!g.silent){
      if(!crit&&e.num?.life>0&&g.tick-e.num.start<15)e.num.text+=dmg;
      else{
        const num=fx(g,'num',e,.57,{text:dmg,color:crit?'#ffdb55':e.boss?'#ffcca0':'#f8fff2',
          rise:(e.boss?63:e.elite?44:22)+(crit?13:0),crit,start:g.tick});
        if(crit)num.x+=(e.id%2?1:-1)*(8+(g.tick%3)*4);
        else e.num=num;
      }
      if(!e.sparkAt||g.t>=e.sparkAt||crit){
        fx(g,'spark',e,.225,{r:crit?25:e.boss?21:14,a:e.id*2.4+g.t,crit});
        e.sparkAt=g.t+.12;
      }
      if(!g.lastHit||g.t>g.lastHit+.13){g.lastHit=g.t;event(g,'hit')}
    }
    if(e.hp<=0&&!e.boss){
      g.kills++;event(g,'kill');g.streak=g.t<g.streakUntil?g.streak+1:1;g.streakUntil=g.t+2.75;
      g.drops.push(valley.settle(center({x:e.x,y:e.y,t:g.t,xp:e.xp},field-6)));
      if(e.elite||g.rnd()<1/220)g.drops.push(valley.settle(center({x:e.x+8,y:e.y+5,t:g.t,bag:e.elite,pill:!e.elite},field-6)));
      fx(g,'burst',e,.34,{r:e.r,color:e.elite?'#ffe083':'#f3ab69'});
      if(e.elite){g.eliteKills++;event(g,'break')}
    }
  }
  function aoe(g,o,r,damage,knock=0,bossMultiplier=1){
    for(const e of g.enemies)if(e.hp>0&&d2(e,o)<(r+e.r)**2)hit(g,e,damage*(e.boss?bossMultiplier:1),knock,o);
  }
  function hurt(g,n,source,raw=false){
    const p=g.p;if(p.hurt>0||p.hp<=0||g.doom)return;
    if(g.ward&&g.t<g.wardUntil){g.ward=0;p.hurt=.5;p.blockedUntil=g.t+.5;fx(g,'parry',p,.28,{r:33});event(g,'ward');return}
    if(!raw&&source==='boss'&&g.boss&&g.boss.enraged)n*=1.5;
    let damage=raw?n:n*(1-.06*g.ranks[8])*(p.hp<p.max*.25?.7:1);
    const before=p.hp;p.hp-=Math.ceil(damage);p.hurt=.5;
    if(p.hp<=0&&before>p.max*.1&&g.t>=g.mercy){g.mercy=g.t+45;p.hp=1;p.hurt=1.4;event(g,'mercy')}
    fx(g,'hurt',p,.27);event(g,'hurt');
    if(g.boss&&g.boss.enraged&&p.hp<=p.max*.15){doom(g);return}
    if(g.ranks[8]){
      aoe(g,p,51,10+6*g.ranks[8],8);
      fx(g,'recoil',p,.24,{r:51});
    }
    if(p.hp<=0){p.hp=0;g.mode='dead';g.death=source;event(g,'dead')}
  }
  // 濒死：韩立被打残跪地，残血留一线；巨傀逼近举爪，1.8 秒后雷落进结局。
  function doom(g){
    if(g.doom)return;
    const p=g.p,b=g.boss;
    p.hp=Math.max(p.hp,Math.ceil(p.max*.06));p.hurt=0;p.down=true;p.move=0;
    g.doom=g.t+1.8;b.state='rest';b.lift=0;b.stop=0;
    // 可能在弹幕或地刺的循环里被调用：不能在这里换数组，留到下一帧开头清。
    fx(g,'quake',p,.6,{r:80});event(g,'doom');
  }
  function nearest(g,p,max=260,focus=false,skip=null){
    let best=null,score=Infinity;
    for(const e of g.enemies){
      if(e.hp<=0||e===skip)continue;
      let d=d2(p,e);
      if(d>max*max)continue;
      if(focus)d-=e.boss?1e6:e.elite?5e5:e.max*48;
      if(d<score){score=d;best=e}
    }
    return best;
  }
  function shoot(g,kind,o,a,v,damage,life,r=4,extra={}){
    g.shots.push({kind,x:o.x,y:o.y,a,v,damage,life,r,...extra});
  }
  function zone(g,type,o,r,life,damage,extra={}){
    g.zones.push({type,x:o.x,y:o.y,r,life,max:life,damage,next:0,...extra});
  }
  function cast(g,id,l,evo,m){
    const p=g.p,t=g.t,near=nearest(g,p),a=near?angle(p,near):g.aim;
    let cd=1;
    if(!near&&id!==4)return .12;
    switch(id){
      case 0:{
        const r=(61+5*l)*m;
        if(d2(near,p)>(r+near.r)**2&&!evo)return .075;
        const count=evo?8:l>=5?3:l>=3?2:1;
        for(let i=0;i<count;i++){
          const b=a+i*TAU/count;
          if(!evo)fx(g,'cut',p,.34,{a:b,r});
          for(const e of g.enemies){
            if(e.hp<=0||d2(e,p)>(r+e.r)**2)continue;
            const diff=Math.cos(angle(p,e)-b);
            if(diff>(evo?.912:count===3?.45:count===2?-.03:.32))
              hit(g,e,(evo?65:[0,12,17,22,27,33][l]),4);
          }
        }
        if(evo){aoe(g,p,54*m,20);fx(g,'domain',p,.43,{a,r})}
        cd=evo?.46:1.05-.05*l;break;
      }
      case 2:{
        const q=nearest(g,p,360,true)||near;
        const n=evo?3:1;
        for(let j=0;j<n;j++)zone(g,'claw',q,24*m,.4+j*.16,35+l*22,{target:q,next:.09+j*.16,last:evo&&j===2});
        cd=evo?1.05:1.75-.105*l;break;
      }
      case 4:{
        const q=point(p,g.aim+PI,16);
        zone(g,'mist',q,(26+4*l)*m,2.3+l*.28,5+l*2,{bait:evo});
        cd=evo?.7:1.55-l*.114;break;
      }
    }
    event(g,'cast',id);
    return cd*(1-.06*g.ranks[9]);
  }
  function segment(o,a,b){
    const x=b.x-a.x,y=b.y-a.y;
    const k=clamp(((o.x-a.x)*x+(o.y-a.y)*y)/(x*x+y*y||1),0,1);
    return (o.x-a.x-k*x)**2+(o.y-a.y-k*y)**2;
  }
  function combat(g){
    const m=1+g.ranks[12]*.07;
    for(const id of g.slots){
      if(shared.names[id])continue;
      g.cd[id]-=dt;
      if(g.cd[id]<=0)g.cd[id]=cast(g,id,g.ranks[id],g.evolved[id],m);
    }
    g.inherited.step(dt);
  }
  function zones(g){
    g.bait=null;
    for(let i=g.zones.length-1;i>=0;i--){
      const z=g.zones[i];z.life-=dt;
      if(z.life<=0){g.zones.splice(i,1);continue}
      if(z.bait&&!g.bait)g.bait=z;
      z.next-=dt;
      if(z.next>0)continue;
      z.next=.325;
      if(z.type==='claw'){
        let q=z.target.hp>0?z.target:nearest(g,z,128,true);
        if(q){hit(g,q,z.damage*(q.boss?.79:1));if(z.last)aoe(g,q,49,z.damage*.45,7)}
        fx(g,'claw',q||z,z.last?.49:.33,{r:z.r,last:z.last});z.life=0;
      } else if(z.type==='mist'||z.type==='fire'){
        aoe(g,z,z.r,z.damage,0,z.type==='mist'?1.6:1);
      }
    }
  }
  function projectiles(g){
    for(let i=g.shots.length-1;i>=0;i--){
      const s=g.shots[i];
      if(s.enemy&&s.high==null)s.high=valley.level(s);
      s.life-=dt;
      if(s.life<=0){g.shots.splice(i,1);continue}
      if(!g.silent){
        if(!s.tail)s.tail=[];
        if(g.tick%2===0){s.tail.push({x:s.x,y:s.y,a:s.a});if(s.tail.length>5)s.tail.shift()}
      }
      s.x+=cos(s.a)*s.v*dt;s.y+=sin(s.a)*s.v*dt;
      if(s.enemy){
        if(g.ritual>0||g.links.some(l=>segment(s,l.from,l.to)<12**2)){s.enemy=false;s.a+=PI;s.damage=50;continue}
        if(!s.high&&!s.sky&&(valley.level(s)||valley.face[valley.cell(s.x,s.y)])){
          s.life=0;fx(g,'burst',s,.16,{r:5});continue;
        }
        if(g.barrier&&d2(s,g.barrier)<g.barrier.r**2||g.pillars.some(q=>d2(s,q)<q.r**2)){
          s.life=0;fx(g,'burst',s,.2,{r:5,color:'#ffce74'});continue;
        }
        if(d2(g.p,s)<(s.r+7)**2){hurt(g,s.damage,'shot');s.life=0}
      }else{
        for(const e of g.enemies){
          if(e.hp<=0||s.prev===e||d2(s,e)>(s.r+e.r)**2)continue;
          hit(g,e,s.damage,2);s.prev=e;
          if(!s.left||--s.left===0){s.life=0;break}
        }
      }
    }
  }

  // 连旗后，走相邻阵眼借势护身，越过一个阵眼则向强敌引爆。保留五旗全亮的合阵。
  function join(g,e,power){
    const t=g.t,p=g.p,start=g.lastEye,idx=g.eyes.indexOf(e);
    if(start&&start!==e&&!start.broken&&t<g.linkUntil){
      const delta=Math.abs(idx-g.eyes.indexOf(start)),birth=delta===1||delta===4;
      g.links.push({from:start,to:e,until:t+7,next:t,birth});
      g.chainCount++;g.aura={id:e.id,until:t+8,next:t,birth};
      if(birth){
        g.haste=t+7;g.ward=1;g.wardUntil=t+8;event(g,'flow');
      }else{
        event(g,'sever');
        const mark=nearest(g,p,435,true);
        const q=mark||p;
        fx(g,'sundering',q,.62,{r:92});
        aoe(g,q,92,42+power*72,16);
        if(mark&&mark.hp>0){hit(g,mark,90+g.level*15);mark.stop=t+1.4}
      }
    }
    if(!g.aura||g.aura.until<=t)g.aura={id:e.id,until:t+4,next:t+.8,birth:false};
    g.lastEye=e;g.linkUntil=t+13;
  }
  function currents(g){
    const t=g.t,p=g.p;
    if(t>=g.wardUntil)g.ward=0;
    if(g.lastEye&&(t>=g.linkUntil||g.lastEye.broken))g.lastEye=null;
    for(let i=g.links.length-1;i>=0;i--){
      const l=g.links[i];
      if(t>=l.until||l.from.broken||l.to.broken){g.links.splice(i,1);continue}
      if(l.next<=t){
        l.next=t+.47;
        for(const e of g.enemies)if(e.hp>0&&segment(e,l.from,l.to)<(e.r+13)**2){
          hit(g,e,(l.birth?10:17)+g.level*1.3);
          if(l.birth)e.slow=t+.62;
        }
      }
    }
    const aura=g.aura;
    if(!aura)return;
    if(t>=aura.until){g.aura=null;return}
    if(t<aura.next)return;
    aura.next=t+1.35;
    const target=nearest(g,p,246,true);
    if(!target)return;
    const a=angle(p,target);
    if(aura.id==='metal'){
      for(let k=-1;k<=1;k++)shoot(g,'gold',p,a+.19*k,225,17+g.level*1.5,1.2,5,{left:4});
    }else if(aura.id==='fire'){
      zone(g,'fire',target,34,1.65,7+.7*g.level);fx(g,'pillar',target,.46,{r:40});
    }else if(aura.id==='earth'){
      fx(g,'element',p,.47,{key:'earth',r:50});aoe(g,p,72,10+g.level,24);
    }else{
      fx(g,'bind',target,.69,{key:aura.id,r:40});
      aoe(g,target,58,12+g.level);
      for(const e of g.enemies)if(d2(target,e)<58**2&&!e.boss){
        if(aura.id==='wood')e.stop=t+.69;else e.slow=t+1.3;
      }
    }
  }
  // 地刺先标出独立落点。连续爆发和首领后续动作可以交叠。
  function mark(g,q,r,delay,damage,from){
    g.hazards.push({kind:'spike',x:q.x,y:q.y,r,at:g.t+delay,delay,damage,from});
  }
  function fissures(g,e,n,r,delay){
    const a=angle(e,g.p)+PI/2,base={x:e.tx,y:e.ty};
    for(let i=0;i<n;i++){
      const j=i%2?-(i+1)/2:i/2;
      mark(g,point(base,a,j*2*r),r,delay+Math.abs(j)*.16,e.boss?27:e.power,e.kind);
    }
  }
  function wave(g,e,gap){
    // 留一段完整缺口。金色缺口标记与碰撞使用同一个夹角。
    g.hazards.push({kind:'wave',x:e.x,y:e.y,at:g.t+.55,delay:.55,gap,half:.57,
      max:264,speed:e.enraged?158:134,damage:26,from:e.kind,r:16});
    event(g,'danger');
  }
  function hazards(g){
    for(let i=g.hazards.length-1;i>=0;i--){
      const h=g.hazards[i],age=g.t-h.at;
      if(age<0)continue;
      if(h.kind==='wave'){
        h.r=16+h.speed*age;
        if(h.r>h.max){g.hazards.splice(i,1);continue}
        if(!h.hit&&Math.abs(Math.sqrt(d2(h,g.p))-h.r)<10&&cos(angle(h,g.p)-h.gap)<cos(h.half)){
          h.hit=true;hurt(g,h.damage,h.from);
        }
      }else{
        if(d2(h,g.p)<h.r*h.r)hurt(g,h.damage,h.from);
        fx(g,'fault',h,.45,{r:h.r});event(g,'impact');g.hazards.splice(i,1);
      }
    }
  }
  function exhaust(g,e,seconds){
    if(e.boss&&e.enraged)seconds*=.35;
    e.state='rest';e.next=g.t+seconds;e.attackAt=e.next+(e.enraged?.12:.34);
    e.openUntil=e.next;event(g,'vent');
    fx(g,'spark',e,.32,{r:29,a:g.t});
  }
  function leap(g,e){
    const a=angle(e,g.p),q=valley.settle(center(point(g.p,a,8),field-e.r));
    e.state='leap';e.from={x:e.x,y:e.y};e.tx=q.x;e.ty=q.y;
    e.dir=a;e.next=g.t+.91;e.orig=.91;e.size=58;e.lift=0;event(g,'danger');
  }
  function lion(g,e,d){
    const t=g.t;
    // 远离也会被追跳。起手锁定方向，落地或连续招式结束才露出机核。
    const deck=e.enraged?['rush','quake','leap','sweep','aim','clap']:['beam','rush','clap','leap','aim','quake','sweep'];
    let what=deck[e.pattern++%deck.length];
    if(d>230||(!valley.clear(e.x,e.y,g.p.x,g.p.y)&&d>68))what='leap';
    if(what==='leap'){leap(g,e);return}
    if(what==='clap'&&d>113)what='rush';
    e.repeatRush=e.enraged&&what==='rush';e.aftershock=e.enraged&&what==='quake';
    if(e.enraged){
      // 发狂：每招同时在脚下和身边落三处地刺，再向四周放一圈弹幕。
      mark(g,g.p,40,.62,22,'boss');
      for(let k=0;k<2;k++)mark(g,{x:g.p.x+(g.rnd()-.5)*110,y:g.p.y+(g.rnd()-.5)*110},38,.75+k*.12,22,'boss');
      for(let k=0;k<12;k++)shoot(g,'bolt',e,k*TAU/12+e.pattern*.26,150,24,3.2,5,{enemy:true,sky:true});
    }
    const delay={clap:.8,rush:.69,quake:.93,sweep:1.12,aim:.77,beam:.83}[what]*(e.enraged?.6:1);
    const size={clap:116,rush:35,quake:55,sweep:13,aim:4,beam:15}[what];
    pre(g,e,what,delay,size);
    if(what==='sweep'){e.arc=e.enraged?2.35:1.88;e.start=e.dir-e.arc*.5}
    if(what==='quake')fissures(g,e,5,25,1.13);
  }
  function special(g,e){
    const p=g.p,t=g.t;
    if(e.state==='leap'){
      const k=clamp(1-(e.next-t)/e.orig,0,1);
      e.lift=sin(k*PI)*96;e.x=e.from.x+(e.tx-e.from.x)*k;e.y=e.from.y+(e.ty-e.from.y)*k;
      if(k>=1){
        e.lift=0;
        if(d2(p,e)<e.size**2)hurt(g,31,e.kind);
        fx(g,'quake',e,.57,{r:e.size});event(g,'bomb');
        wave(g,e,angle(e,p)+(e.enraged?.72:0));exhaust(g,e,1.17);
      }
      return true;
    }
    if(e.state==='sweep'){
      const k=clamp(1-(e.next-t)/e.duration,0,1);
      e.dir=e.start+e.arc*k;
      const end=point(e.origin,e.dir,396);
      if(segment(p,e.origin,end)<e.size**2)hurt(g,23,'boss');
      if(k>=1)exhaust(g,e,1.12);
      return true;
    }
    if(e.state==='dig'){
      if(t>=e.next){
        e.state='rest';e.next=t+.6;e.attackAt=t+4;
        fx(g,'fault',e,.38,{r:29});
        if(d2(e,p)<32*32)hurt(g,e.power,e.kind);
      }else{
        const a=angle(e,{x:e.tx,y:e.ty}),v=Math.min(120*dt,hypot(e.x-e.tx,e.y-e.ty));
        e.x+=cos(a)*v;e.y+=sin(a)*v;
      }
      return true;
    }
    return false;
  }
  // 阵眼告急：每隔一阵有一队傀儡专攻某个阵眼（离玩家远的优先）。赶过去打光它们就守住，
  // 守住的阵眼变强并回馈灵气；拖太久阵眼气血归零就断，缺口从此放傀儡进来。
  function breach(g,i,quiet=false){
    const e=g.eyes[i];if(e.broken)return;
    e.broken=true;g.down=g.eyes.filter(x=>x.broken).length;g.brokeAt=g.t;
    g.eyes.forEach(x=>x.lit=false);
    if(!quiet){fx(g,'burst',e,.65,{r:40,color:e.color});event(g,'crack',e)}
  }
  function siege(g){
    const t=g.t,u=Math.min(1,t/bossAt);
    const s=g.siege;
    if(s){
      const foes=g.enemies.filter(e=>e.siege===s&&e.hp>0);
      let press=0;
      for(const e of foes)if(e.atPost)press+=e.elite?3:1;
      s.press=press;s.hp-=press*.6*dt;
      // 散兵卡在地形里时不拖住整场告急：连续 5 秒没人砸阵旗就算守住。
      s.quiet=press||t<s.at+8?0:(s.quiet||0)+dt;
      if(s.hp<=0){
        for(const e of foes){e.siege=null;e.atPost=false}
        breach(g,g.eyes.indexOf(s.eye));g.siege=null;g.siegeAt=t+24-6*u;
      }else if((!foes.length&&t>s.at+3)||s.quiet>5){
        for(const e of foes){e.siege=null;e.atPost=false}
        const e=s.eye;e.saved=(e.saved||0)+1;e.shell=100;e.ready=Math.min(e.ready,t);g.saved++;g.siege=null;g.siegeAt=t+24-6*u;
        for(let k=0;k<6;k++)g.drops.push(valley.settle(center({...point(e,k*TAU/6,18),t,xp:3+Math.round(4*u)},field-6)));
        fx(g,'ring',e,.8,{color:e.color,r:70});event(g,'saved',e);
      }
      return;
    }
    if(t<g.siegeAt||t>=bossAt-16||g.boss)return;
    const open=g.eyes.filter(e=>!e.broken);
    if(!open.length)return;
    open.sort((a,b)=>d2(b,g.p)-d2(a,g.p));
    const eye=open[open.length>1&&g.rnd()<.35?1:0],a0=Math.atan2(eye.y,eye.x);
    const n=8+Math.round(9*u);
    g.siege={eye,hp:100,max:100,at:t,press:0};g.sieges++;
    for(let i=0;i<n;i++){
      const kind=i===0&&t>150?['elite','crab','weaver','sentinel'][g.sieges%4]:i%4===1&&t>100?'guard':g.rnd()<.4?'swift':'beast';
      const e=spawn(g,kind,0,0),edge=point({x:0,y:0},a0,shieldRadius+e.r+9);
      // 出生点要和阵幕外沿直线相通，免得被台地隔开。
      let q;
      for(let k=0;k<8;k++){
        q=valley.settle(center(point({x:0,y:0},a0+(g.rnd()-.5)*.62,shieldRadius+70+g.rnd()*80),field-e.r));
        if(valley.clear(q.x,q.y,edge.x,edge.y))break;
      }
      e.x=q.x;e.y=q.y;e.siege=g.siege;e.post=edge;
    }
    event(g,'siege',eye);
  }
  function arrays(g){
    const p=g.p,t=g.t;
    currents(g);siege(g);
    if(!g.formed&&t>=ritualFrom){g.formed=true;event(g,'formed')}
    // 首领半血（最迟 6:35）发狂：出招间隔 0.5 秒、前摇六成、伤害 ×1.5、每招追加脚下地刺。
    // 发狂后把韩立打到 15% 以下就进雷击结局；7 秒还没打残就用躲不开的绝招兜底。
    const b=g.boss;
    if(b&&b.hp>0&&!b.enraged&&(b.hp<=b.max*.5||t>=frenzyBy)){
      b.enraged=true;b.frenzyAt=t;b.pattern=0;b.state='rest';b.next=t+.6;b.attackAt=t+.6;
      g.hazards=[];event(g,'fury');fx(g,'quake',b,.7,{r:90});fx(g,'union',b,.8,{r:120});
    }
    if(b&&b.enraged&&g.mode==='play'&&!g.doom&&t>=b.frenzyAt+7){
      fx(g,'quake',p,.7,{r:110});fx(g,'beam',b,.5,{to:{x:p.x,y:p.y}});
      p.hurt=0;hurt(g,Math.max(0,p.hp-Math.max(1,Math.floor(p.max*.1))),'boss',true);
    }
    for(const e of g.eyes)if(!e.broken&&t-e.pressed>3)e.shell=Math.min(100,e.shell+.5*dt);
    // 首领前兆：出场前 12 秒起，剩下的阵旗每 2.4 秒断一面，地动加剧。
    if(!g.boss&&t>=bossAt-12&&t>=(g.collapseAt||0)){
      const i=g.eyes.findIndex(e=>!e.broken);
      if(i>=0){if(!g.omen){g.omen=true;event(g,'omen')}breach(g,i);g.collapseAt=t+2.4}
    }
    if(g.ritual>0){
      if(g.tick%21===0){
        const q=nearest(g,p,390,true);
        if(q){
          fx(g,'bind',q,.38,{key:g.eyes[Math.floor(g.tick/21)%5].id,r:31});
          aoe(g,q,55,13+2*g.level,8);
        }
      }
      g.ritual=Math.max(0,g.ritual-dt);
      if(g.ritual===0){aoe(g,{x:0,y:0},field+128,22+g.potency*100,7);event(g,'pulse');fx(g,'union',p,.85,{r:175})}
    }
    if(g.barrier&&g.barrier.until<=t){aoe(g,g.barrier,89,38,6);g.barrier=null}
    for(let i=g.pillars.length-1;i>=0;i--)if(g.pillars[i].until<=t){fx(g,'burst',g.pillars[i],.3,{r:g.pillars[i].r,color:'#d9b27a'});g.pillars.splice(i,1)}
    for(const e of g.eyes){
      if(e.broken||e.ready>t||d2(e,p)>25*25)continue;
      const power=clamp(e.used*.34+(t/350)*.63+(e.saved||0)*.2,0,1);
      e.ready=t+43;e.used++;e.lit=!g.down;e.litUntil=t+25;join(g,e,power);
      g.surge[e.id]=t+20;if(g.slots.some(i=>arts[i].el===e.id))event(g,'surge',e);
      fx(g,'element',e,.85,{key:e.id,r:e.id==='wood'||e.id==='water'?132+power*76:110});
      event(g,'eye',e);
      switch(e.id){
        case 'metal':{
          const count=8+Math.round(power*24);
          for(let j=0;j<count;j++)shoot(g,'gold',e,TAU*j/count,184,28+power*56,1.52,6,{left:6});
          break;
        }
        case 'water':case 'wood':
          if(e.id==='wood')heal(g,p.max*(.05+power*.1));
          for(const u of g.enemies)if(d2(u,e)<(132+power*76)**2&&!u.boss){
            if(e.id==='water')u.slow=t+2+2*power;
            if(e.id==='water'||power>.32)fx(g,'bind',u,.71,{key:e.id,r:u.r+8});
            if(power>.32)u.stop=t+power*(e.id==='wood'?2.4:4);
          }
          break;
        case 'fire':{
          let n=3+Math.floor(power*5);
          for(let i=0;i<n;i++){
            let q=point(p,i*TAU/n,46+power*14);
            zone(g,'fire',q,29+power*12,2+power*6,8+power*11);
            fx(g,'pillar',q,.46,{r:32});
          }break;
        }
        case 'earth':
          aoe(g,e,110,14+power*21,60);
          if(power>.32)g.barrier={x:e.x,y:e.y,r:55,until:t+3+4*power};break;
      }
      if(t>=ritualFrom&&g.eyes.every(x=>x.lit&&x.litUntil>t)){
        g.potency=Math.min(1,t/315);g.ritual=5;g.combos++;fx(g,'union',p,.96,{r:114});
        g.eyes.forEach(x=>x.lit=false);
        for(const u of g.enemies)if(!u.boss)u.stop=t+1+g.potency;
        event(g,'pulse');
      }
    }
  }
  function fireAt(g,e,count,speed,spread){
    for(let j=0;j<count;j++)shoot(g,'bolt',e.origin||e,e.dir+(j-(count-1)/2)*spread,speed,e.power,.1+440/speed,5,
      {enemy:true,sky:e.boss||e.kind==='kite',high:valley.level(e)});
  }
  function pre(g,e,what,seconds,r=0){
    e.state='wind';e.what=what;e.orig=seconds;e.next=g.t+seconds;e.dir=angle(e,g.p);
    e.tx=g.p.x;e.ty=g.p.y;e.size=r;
    if(Math.abs(g.p.x-e.x)>2)e.face=Math.sign(g.p.x-e.x);
    const mouth=e.boss&&(what==='beam'||what==='aim'||what==='sweep');
    e.origin=mouth?{x:e.x+e.face*34,y:e.y-10}:null;
    e.dir=angle(e.origin||e,g.p);
    if(e.elite||e.boss)event(g,'danger');
  }
  function attack(g,e){
    const t=g.t,p=g.p,k=e.kind;
    e.state='rest';e.next=t+.44;e.attackAt=t+(e.boss?(e.enraged?.5:1.6):e.elite?3.1:k==='archer'?4.35:2.7);
    switch(e.what){
      case 'clap':{
        const reach=e.size,half=e.boss?1.23:1;
        if(d2(p,e)<reach**2&&cos(angle(e,p)-e.dir)>cos(half))hurt(g,e.boss?34:e.power,k);
        for(let i=-2;i<=2;i++)fx(g,'fault',point(e,e.dir+i*half*.42,reach*.72),.44,{r:reach*.32});
        if(e.boss){wave(g,e,e.dir+PI);exhaust(g,e,1.15)}
        event(g,'bomb');break;
      }
      case 'weave':
        for(let j=0;j<6;j++){const a=TAU*j/6+e.dir;mark(g,point(e,a,61),23,.57,e.power,k)}
        fireAt(g,e,5,91,.38);break;
      case 'spikes':fissures(g,e,5,23,.49);break;
      case 'sweep':e.state='sweep';e.duration=e.enraged?1.3:1.46;e.next=t+e.duration;e.dir=e.start;event(g,'bomb');break;
      case 'rush':
        e.state='rush';e.next=t+(e.boss?.59:k==='mantis'?.31:.48);fx(g,'dash',e,.45,{a:e.dir,r:e.r});break;
      case 'blast':
        if(d2(e,p)<e.size**2)hurt(g,e.power,k);
        fx(g,'quake',e,.44,{r:e.size});
        if(k==='bomb'){e.hp=0;event(g,'bomb')}break;
      case 'aim':fireAt(g,e,e.boss?9:k==='kite'?3:1,e.boss?147:102,.235);
        if(e.boss){wave(g,e,e.dir);exhaust(g,e,.81)}break;
      case 'quake':{
        const q={x:e.tx,y:e.ty};
        if(d2(p,q)<e.size**2)hurt(g,29,k);
        fx(g,'quake',q,.5,{r:e.size});event(g,'bomb');
        if(e.aftershock){e.aftershock=false;pre(g,e,'quake',.58,42)}else if(e.boss)exhaust(g,e,1.04);
        break;
      }
      case 'beam':{
        const src=e.origin||e,end=point(src,e.dir,410);
        if(segment(p,src,end)<15*15)hurt(g,28,k);
        if(e.boss)exhaust(g,e,.87);fx(g,'beam',src,.4,{to:end});event(g,'bomb');break;
      }
    }
  }
  function ai(g,e){
    const p=g.p,t=g.t;
    e.flash-=dt;e.age+=dt;
    if(e.stop>t){if(e.state==='wind')e.next+=dt;return}
    const k=e.kind,dx=p.x-e.x,dy=p.y-e.y,d=hypot(dx,dy);
    if(special(g,e))return;
    if(e.state==='wind'){
      if(t>=e.next)attack(g,e);
      return;
    }
    if(e.state==='rush'&&t>=e.next){
      if(e.repeatRush){e.repeatRush=false;pre(g,e,'rush',.53,35);return}
      if(e.boss)exhaust(g,e,1.05);
      else{e.state='rest';e.next=t+.53;e.attackAt=Math.max(e.attackAt,t+1.07)}
    }
    if(e.state==='rest'){
      if(t<e.next)return;
      e.state='move';
    }
    let a=Math.atan2(dy,dx),v=e.v;
    if(e.siege&&e.siege!==g.siege){e.siege=null;e.atPost=false}
    const raid=e.siege&&d>78?e.post:null;
    if(e.state==='rush'){
      a=e.dir;v=e.boss?(e.enraged?423:378):k==='mantis'?305:207;
      if(g.tick%5===0)fx(g,'dash',e,.25,{a:e.dir+PI,r:e.r*.54});
    }
    else{
      if(e.boss&&t>=e.attackAt){lion(g,e,d);return}
      if(t>=e.attackAt){
        if(k==='elite'&&d<164){pre(g,e,'rush',.79,24);return}
        if(k==='mantis'&&d<94){pre(g,e,'rush',.53,17);return}
        if(k==='crab'&&d<92){pre(g,e,'clap',.83,99);return}
        if(k==='weaver'&&d<177){pre(g,e,'weave',1,6);return}
        if(k==='sentinel'&&d<192){pre(g,e,'spikes',.68,23);return}
        if(k==='kite'&&d<166){pre(g,e,'aim',.77,4);return}
        if(k==='drill'&&d<117){
          e.state='dig';e.next=t+1.04;e.tx=p.x;e.ty=p.y;
          fx(g,'dash',e,.25,{a,r:e.r});return;
        }
      }
      if(k==='archer'&&t>=e.attackAt&&d<(hypot(p.x,p.y)<radius?365:173)){pre(g,e,'aim',.7,4);return}
      if(k==='bomb'&&d<41){pre(g,e,'blast',.83,48);return}
      if(k==='guard'&&d<39&&t>=e.attackAt){pre(g,e,'blast',.72,46);return}
      if(k==='archer'){if(d<85)v*=-.48;else if(d<123)v=0}
      if(k==='kite'){a+=(e.id%2?1:-1)*(d<126?1.66:.67);v*=.9}
      if(k==='mantis'&&d>96&&d<165)a+=(e.id%2?1:-1)*.71;
      if(k==='weaver'&&d<117){a+=1.6;v*=.77}
      if(e.boss){if(d<65)a+=1.16;else v*=d>120?1.85:1.16}
      if(e.rushEnd>t&&!e.pack.broken)a=e.rush;
      else if(g.bait&&!e.elite&&!e.boss&&d2(e,g.bait)<105**2)a=angle(e,g.bait);
      if(!e.boss&&d>195)v*=1.33;
      if(raid){
        // 冲着阵眼去，被阵幕挡在外沿；离阵眼 90 以内就开始砸阵旗。
        const eye=e.siege.eye,dd=hypot(eye.x-e.x,eye.y-e.y);
        e.atPost=dd<90;a=Math.atan2(eye.y-e.y,eye.x-e.x);
        if(e.atPost&&dd<shieldRadius-radius+e.r+16)v=0;
      }else e.atPost=false;
      if(!e.boss&&!raid&&(!e.rushEnd||e.rushEnd<=t||e.pack.broken))a=route(g,e,p,a);
      if(k!=='kite'&&!e.boss&&!(e.rushEnd>t&&!e.pack.broken)){
        const edge=shieldRadius+e.r+7;
        if(!(e.detour&&hypot(e.x,e.y)<edge+104&&g.down<5))a=valley.steer(g,e,a);
      }
      if(e.slow>t)v*=.32;
    }
    e.vx=(e.vx||0)*.85+cos(a)*v*.15;
    if(t>=(e.faceLock||0)){
      const dir=d<e.r+17?dx:e.vx;
      if(Math.abs(dir)>(d<e.r+17?4:10)&&Math.sign(dir)!==e.face){
        e.face=Math.sign(dir);e.faceLock=t+.30;
      }
    }
    e.x+=cos(a)*v*dt;e.y+=sin(a)*v*dt;e.step+=dt*Math.abs(v)/36;
    if(g.barrier&&!e.boss&&d2(e,g.barrier)<(e.r+g.barrier.r)**2){
      const q=point(g.barrier,angle(g.barrier,e),e.r+g.barrier.r);
      e.x=q.x;e.y=q.y;
    }
    if(!e.boss)for(const q of g.pillars)if(d2(e,q)<(e.r+q.r)**2){const o=point(q,angle(q,e),e.r+q.r);e.x=o.x;e.y=o.y}
    center(e,field-e.r);
    if(d<e.r+6&&k!=='bomb'&&(e.boss||k==='kite'||valley.clear(e.x,e.y,p.x,p.y)))hurt(g,e.power,k);
  }
  function enemies(g){
    const list=g.enemies;
    for(let i=list.length-1;i>=0;i--){
      const e=list[i];
      if(e.hp<=0&&!e.boss){list.splice(i,1);continue}
      if(e.hp<=0)continue;
      if(e.kx||e.ky){
        e.x+=e.kx*dt;e.y+=e.ky*dt;
        e.kx=Math.abs(e.kx)<.05?0:e.kx*.84;e.ky=Math.abs(e.ky)<.05?0:e.ky*.84;
      }
      ai(g,e);
      if(g.mode!=='play')break;
      if(g.tick%3||e.boss||e.state==='dig')continue;
      for(let j=0;j<i;j++){
        const b=list[j],dx=e.x-b.x,dy=e.y-b.y,r=(e.r+b.r)*.82;
        if(b.state==='dig'||Math.abs(dx)>r||Math.abs(dy)>r)continue;
        let n=hypot(dx,dy);
        if(n>=r||n===0)continue;
        const push=(r-n)*.41/n;
        e.x+=dx*push;e.y+=dy*push;
        if(!b.boss){b.x-=dx*push;b.y-=dy*push}
      }
    }
    for(const e of list){
      center(e,field-e.r);
      if(e.kind!=='kite'&&!e.boss&&e.px!=null&&valley.move(e,e.px,e.py)){
        e.stuck=true;
        if(e.pack)e.pack.broken=true;
        if(e.state==='rush'){e.state='rest';e.next=g.t+.25}
      }
      if(e.boss&&e.state!=='leap')valley.settle(e);
      wall(g,e);
    }
  }
  function tick(g,x=0,y=0){
    if(g.mode!=='play')return;
    g.t=++g.tick/60;
    if(g.tick===end*60){
      g.lastHp=g.boss.hp;
      g.mode='outro';event(g,'finish');return;
    }
    if(!g.silent)for(let i=g.fx.length-1;i>=0;i--)if((g.fx[i].life-=dt)<=0){
      if(g.fx[i].type==='num')g.numberCount--;
      g.fx.splice(i,1);
    }
    const p=g.p;
    p.hurt=Math.max(0,p.hurt-dt);
    if(g.doom){
      g.hazards=[];g.shots=[];
      const b=g.boss,dx=p.x-b.x,dy=p.y-b.y,d=hypot(dx,dy);
      // 头 0.4 秒韩立被这一击掀飞，之后巨傀缓步逼近、举爪。
      if(g.t<g.doom-1.4&&d<130&&d>0){const px=p.x,py=p.y;p.x+=dx/d*240*dt;p.y+=dy/d*240*dt;center(p);valley.move(p,px,py)}
      else if(d>72){b.x+=dx/d*60*dt;b.y+=dy/d*60*dt}
      if(Math.abs(dx)>2)b.face=Math.sign(dx);
      b.state='rest';b.raise=g.t>=g.doom-1;
      if(g.t>=g.doom){g.lastHp=b.hp;g.mode='outro';event(g,'finish')}
      return;
    }
    g.inside=hypot(p.x,p.y)<shieldRadius?(g.inside||0)+dt:0;
    if(g.tick%300===0&&g.ranks[13])heal(g,g.ranks[13]*1.5);
    let d=hypot(x,y);
    if(d>.05){
      g.aim=Math.atan2(y,x);if(Math.abs(x)>.08)p.face=Math.sign(x);
      let speed=93.6*(1+.08*g.ranks[11]);
      p.move=1;p.phase+=dt*7.2;
      const px=p.x,py=p.y;
      speed*=g.t<g.haste?1.22:1;
      p.x+=x/Math.max(1,d)*speed*dt;p.y+=y/Math.max(1,d)*speed*dt;center(p);
      valley.move(p,px,py);
    }else p.move=0;
    waves(g);
    for(const e of g.enemies){e.px=e.x;e.py=e.y}
    arrays(g);combat(g);zones(g);projectiles(g);
    if(g.mode==='play')hazards(g);
    if(g.mode==='play')enemies(g);
    if(g.mode==='play')drops(g);
    // 玩家在雷落之前就把巨傀打爆：提前进结局，雷万鹤照样出手收拾叶师兄。
    if(g.mode==='play'&&g.boss&&g.boss.hp<=0){g.lastHp=0;g.mode='outro';event(g,'finish')}
  }
  // 结局清场独立处理，不触发伤害、经验、装备与击杀奖励。
  function strike(g){
    if(g.mode!=='outro'||g.struck)return;
    g.struck=true;g.inherited=null;g.pillars=[];g.hazards=[];g.links=[];g.aura=null;g.numberCount=0;g.boss.hp=0;g.shots=[];g.zones=[];g.enemies=[];g.fx=[];g.drops=[];
  }
  return {valley,healId,weapon:isW,surging,shieldRadius,sector,strike,xpCost,newGame,tick,choose,canEvolve,field,dt,radius,arts,kinds,elements,end,bossAt,frenzyBy,ritualFrom,breach};
})();
if(typeof module!=='undefined')module.exports=QZ;
