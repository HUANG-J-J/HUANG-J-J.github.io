/* 千竹来袭 | 固定步长的战斗规则。无 DOM，可用同一套逻辑做整局模拟。 */
'use strict';
const QZ = (() => {
  const PI = Math.PI, TAU = PI * 2, cos = Math.cos, sin = Math.sin, hypot = Math.hypot;
  const dt = 1 / 60, field = 1080, radius = 300, shieldRadius = 325, end = 600, bossAt = 540;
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
    ['青元剑芒','icon_qingyuan','剑气自动斩向近敌','剑气更宽，追加连斩','青元剑域','周身每隔片刻迸发剑气，连斩八方。',0],
    ['金蚨子母刃','blade_mother','子刃追击，贯穿敌阵','子刃增多，出手更快','八刃归宗','八刃穿梭索敌，不再回手。',1],
    ['乌龙夺','jade_claw','双爪专袭精英与强敌','双爪重击，伤害提高','双龙绞杀','巨爪反复夹击强敌，每第三击震荡周围。',2],
    ['青蛟旗','pennant','青蛟绕身，扫开近敌','蛟影更大，横扫更快','青蛟出海','青蛟不断游走，周期性向外甩尾。',1],
    ['青红珠','bead','在身后留下腐蚀雾气','雾气范围与持续增加','幻影毒踪','残影引诱傀儡聚拢，在雾中持续受损。',3],
    ['透明丝线','thread','在走过的路上布下丝线','丝线留存更久，伤害提高','天罗地网','交织丝线割伤并拖慢穿行的敌人。',3],
    ['火弹术','fireball','向密集处发出爆裂火弹','增加火弹数量和爆炸范围','焚天火雨','火弹成串落下，爆炸后留下火海。',4],
    ['玄铁飞天盾','shield','旋盾护身，推开傀儡','增加盾面和撞击威力','玄铁重围','四面铁盾震开敌群，挡下普通飞弹。',0],
    ['青元剑诀','ring','受到的伤害降低 6%','受到的伤害再降 6%'],
    ['控物术','icon_sense','法器冷却缩短 6%','法器冷却再减 6%'],
    ['天眼术','mirror','会心几率增加 8%','会心几率再加 8%'],
    ['罗烟步','boots','移动速度提高 8%','移动速度再增 8%'],
    ['御风诀','icon_blink','攻击范围扩大 7%','攻击范围再增 7%'],
    ['长春功','icon_spring','每 5 秒回复 1.5 点气血','每 5 秒多回 1.5 点气血'],
    ['神识','bottle','吸取灵气更远，经验增加 8%','吸取更远，经验再增 8%'],
    ['护盾符','talisman','气血上限提高 22 并回复','气血上限再加 22 并回复']
  ].map(([name,icon,first,up,evo,effect,pair],id)=>({id,name,icon,first,up,evo,effect,pair:pair==null?null:pair+8}));
  const kinds = {
    beast: [14,35,10,7,1], swift:[10,53,8,6,1], archer:[28,29,10,9,2],
    bomb:[17,43,9,15,2], guard:[92,26,14,14,3], elite:[390,32,18,18,10],
    boss:[258000,42,29,23,0]
  };
  // 《血色禁地》同一张经验表。守阵没有纵向探索，改由敌群批次提供高阶灵气。
  const XPT=[12,18,24,30,36,44,54,64,75,95,120,150,230,240,250,260,270,280];
  const xpCost = l => XPT[l-1] ?? (l<=30?300+(l-18)*30:l<=38?330:900);
  function newGame(seed=Date.now(), silent=false) {
    let n = seed>>>0;
    const rnd=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
    const g={rnd,silent,tick:0,t:0,mode:'play',p:{x:0,y:shieldRadius+1,face:1,hp:100,max:100,hurt:0,move:0,phase:0},
      kills:0,level:1,xp:0,need:xpCost(1),ranks:Array(16).fill(0),evolved:Array(8).fill(false),
      slots:[0],passives:[],cd:Array(8).fill(.3),eyes:elements.map(e=>({...e,ready:0,used:0,lit:false,broken:false})),
      enemies:[],shots:[],zones:[],drops:[],fx:[],events:[],choices:[],trail:[],enemyId:0,numberCount:0,
      spawnIn:.3,eliteAt:50,packAt:35,packN:0,down:0,ritual:0,combos:0,barrier:null,streak:0,streakUntil:0,
      boss:null,bossDamage:0,firstEvo:null,death:null,guards:0,mercy:0,aim:0,pending:0,trailAt:0};
    g.ranks[0]=1;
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
    if(e.pack)e.pack.broken=true;
    if(e.state==='rush'){e.state='rest';e.next=g.t+.19}
    const a=Math.atan2(e.y,e.x);
    e.x=cos(a)*(edge+.01);e.y=sin(a)*(edge+.01);
  }
  // 地形可穿行，唯一的阻挡是五段同心圆弧。用线段与圆的首交点精确测视线。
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
    const [base,v,size,power,xp]=kinds[kind],boss=kind==='boss',elite=kind==='elite';
    if(!boss&&hypot(q.x,q.y)<shieldRadius+54){
      // 从阵外调入。避免把出生点简单推到正在守边的玩家脚边。
      const a0=Math.atan2(q.y,q.x);
      q=point({x:0,y:0},a0,shieldRadius+54);
      if(d2(q,g.p)<Math.min(r,185)**2){
        const side=sin(a-Math.atan2(g.p.y,g.p.x))<0?-1:1;
        q=point({x:0,y:0},Math.atan2(g.p.y,g.p.x)+side*(.58+g.rnd()*.28),shieldRadius+58);
      }
    }
    center(q,field-size);
    const scale=g.t/540;
    const hp=boss?base:Math.round(base*((elite?1.1:.8)+scale*2.6+scale*scale*(elite?7.5:9.2)+Math.max(0,scale-.43)*3.4));
    let e={...q,kind,id:g.enemyId++,v:v*(boss?1:1.08+.22*g.rnd()+scale*.58),r:size,
      power:power*(.72+scale*.23),hp,max:hp,xp:Math.round(xp*(1+Math.min(1.86,Math.max(0,g.t-46)/110))),face:q.x>g.p.x?-1:1,flash:0,attackAt:g.t+.9+g.rnd()*1.7,
      stop:0,slow:0,state:'move',next:0,pattern:0,age:0,shieldAt:0,flagAt:0,ax:0,ay:0,step:0,boss,elite};
    g.enemies.push(e);
    return e;
  }
  function waves(g){
    const t=g.t,u=t/540,roll=g.rnd;
    // 每次破阵后让缺口先释放积压的傀儡，稍后再补充成队敌人。
    const breathing=g.down>0&&g.down<5&&t-breaks[g.down-1]<9;
    if(t>=bossAt&&!g.boss){
      g.boss=spawn(g,'boss',-PI/2,142);g.boss.attackAt=t+1.65;
      event(g,'boss');
    }
    g.spawnIn-=dt;
    if(g.spawnIn<=0){
      const phase=t%50, pulse=phase<38?.55+.45*phase/38:phase<42?1.35:.3;
      const cap=Math.min(116,Math.ceil((13+t*.39)*pulse));
      g.spawnIn=1/((t<25?1.32:2.5+u*5.7)*(g.boss?.52:1));
      if(!breathing&&g.enemies.length<cap){
        let x=roll();
        spawn(g,t>112&&x<.11?'archer':t>125&&x<.23?'bomb':t>175&&x<.37?'guard':t>40&&x<.55?'swift':'beast',roll()*TAU);
      }
    }
    if(!g.boss&&t>=g.eliteAt){
      g.eliteAt+=45+roll()*15; spawn(g,'elite',roll()*TAU,195);
      event(g,'elite');
    }
    if(t>=g.packAt&&!g.boss&&!breathing){
      g.packAt+=(26+roll()*12)*(1-.29*u);
      const a=roll()*TAU,n=Math.min(130-g.enemies.length,17+Math.floor(23*u));
      const line=g.packN++%3,pack={broken:false};
      for(let i=0;i<n;i++){
        const kind=t>175&&i%8===3?'guard':t>112&&i%9===2?'archer':t>125&&i%10===5?'bomb':
          (i%5===0&&t<112?'guard':roll()<(line===1?.64:.27)?'swift':'beast');
        const az=a+(line===0?(i+roll()*.82)/n*TAU:(i%6-2.5+roll()*.78)*.146);
        const r=192+roll()*78+(line?Math.floor(i/6)*25:0);
        const e=spawn(g,kind,az,r);e.pack=pack;
        if(line===1){e.rush=angle(e,g.p);e.rushEnd=t+4.7}
      }
    }
  }
  function candidates(g){
    const pool=arts.filter(({id})=>g.ranks[id]<5&&(g.ranks[id]||(id<8?g.slots:g.passives).length<5)).map(a=>a.id);
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(g.rnd()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];
    }
    const choices=pool.slice(0,3),owned=g.slots.filter(i=>g.ranks[i]<5);
    if(owned.length&&!choices.some(i=>owned.includes(i)))choices[2]=owned[Math.floor(g.rnd()*owned.length)];
    return choices.length?choices:[16]; // 满配后沿用前作的回气丹选项
  }
  function heal(g,n){
    const p=g.p,h=Math.min(n,p.max-p.hp);p.hp+=h;
    if(h>=1)fx(g,'num',p,.8,{text:'+'+Math.ceil(h),color:'#8cffae',rise:44});
  }
  function upgrade(g,id){
    if(!g.ranks[id])(id<8?g.slots:g.passives).push(id);
    g.ranks[id]++;
    if(id===15){g.p.max+=22;heal(g,22)}
    if(id<8)g.cd[id]=.06;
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
    let id=g.choices[index];if(id===16)heal(g,30);else upgrade(g,id);g.choices=[];g.mode='play';event(g,'pick',id);return true;
  }
  function cache(g){
    const evo=g.slots.find(i=>canEvolve(g,i)),rolled=[],roll=g.rnd();
    const total=roll<.8?1:roll<.95?3:5;
    if(evo!=null){
      g.evolved[evo]=true;g.firstEvo??=g.t;g.cd[evo]=0;rolled.push({id:evo,evo:true});
      event(g,'evolve',evo);fx(g,'ring',g.p,1,{color:'#ffd166',r:110});
    }
    while(rolled.length<total){
      const a=[...g.slots,...g.passives].filter(i=>g.ranks[i]<5);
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
    const crit=g.rnd()<.06+g.ranks[10]*.08;
    const dmg=Math.min(e.hp,Math.round(n*(crit?2:1)*(e.boss?(d2(e,g.p)<103*103?1.55:.78):1)));
    e.hp-=dmg;e.flash=.075;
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
      g.drops.push(center({x:e.x,y:e.y,t:g.t,xp:e.xp},field-6));
      if(e.elite||g.rnd()<1/220)g.drops.push(center({x:e.x+8,y:e.y+5,t:g.t,bag:e.elite,pill:!e.elite},field-6));
      fx(g,'burst',e,.34,{r:e.r,color:e.elite?'#ffe083':'#f3ab69'});
      if(e.elite)event(g,'break');
    }
  }
  function aoe(g,o,r,damage,knock=0,bossMultiplier=1){
    for(const e of g.enemies)if(e.hp>0&&d2(e,o)<(r+e.r)**2)hit(g,e,damage*(e.boss?bossMultiplier:1),knock,o);
  }
  function hurt(g,n,source){
    const p=g.p;if(p.hurt>0||p.hp<=0)return;
    let damage=n*(1-.06*g.ranks[8])*(p.hp<p.max*.25?.8:1);
    p.hp-=Math.ceil(damage);p.hurt=.5;
    if(p.hp<=0&&g.t>=g.mercy){g.mercy=g.t+45;p.hp=1;p.hurt=1.4;event(g,'mercy')}
    fx(g,'hurt',p,.27);event(g,'hurt');
    if(g.ranks[8]){
      aoe(g,p,51,10+6*g.ranks[8],8);
      fx(g,'ring',p,.31,{r:51,color:'#94f5db'});
    }
    if(p.hp<=0){p.hp=0;g.mode='dead';g.death=source;event(g,'dead')}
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
    if(!near&&![3,4,5,7].includes(id))return .12;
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
      case 1:{
        const n=evo?8:1+l;
        if(evo)fx(g,'volley',p,.43,{a,r:66*m});
        for(let i=0;i<n;i++){
          const target=nearest(g,point(p,TAU*i/n,70),280)||near;
          shoot(g,'blade',p,angle(p,target)+(i-(n-1)/2)*.09,202,8+l*3,evo?1.26:.85,5,{target,left:evo?4:1+Math.floor(l/3),track:evo});
        }
        cd=evo?1.26:1.38-.09*l;break;
      }
      case 2:{
        const q=nearest(g,p,360,true)||near;
        const n=evo?3:1;
        for(let j=0;j<n;j++)zone(g,'claw',q,24*m,.4+j*.16,35+l*22,{target:q,next:.09+j*.16,last:evo&&j===2});
        cd=evo?1.05:1.75-.105*l;break;
      }
      case 3:{
        const r=(evo?96:43+5*l)*m;
        aoe(g,p,r,22+l*9,10,1.5);
        fx(g,'lash',p,.53,{a,r,evo});
        cd=evo?1.12:2.5-.17*l;break;
      }
      case 4:{
        const q=point(p,g.aim+PI,16);
        zone(g,'mist',q,(26+4*l)*m,2.3+l*.28,5+l*2,{bait:evo});
        cd=evo?.7:1.55-l*.114;break;
      }
      case 5:{
        const prev=g.trail[g.trail.length-(evo?6:3)]||point(p,g.aim+PI,46);
        const k=d2(p,prev)<540, b=k?a+PI/2:angle(prev,p);
        const q=k?point(p,b+PI,37*m):prev, to=point(p,b,(evo?55:34)*m);
        zone(g,'thread',q,5,1.45+.2*l,5+3.7*l,{to,web:evo});
        if(evo)fx(g,'web',p,.76,{a:b,r:63*m});
        if(evo)zone(g,'thread',point(p,b+1.57,59),5,1.2,17,{to:point(p,b-1.57,59),web:true});
        cd=evo?.46:1.14-l*.075;break;
      }
      case 6:{
        let target=near,most=0;
        for(let i=0;i<g.enemies.length;i+=5){
          const e=g.enemies[i];if(e.hp<=0||d2(e,p)>240**2)continue;
          let n=0;for(const x of g.enemies)if(d2(e,x)<2304)n++;
          if(n>most){most=n;target=e}
        }
        for(let i=0;i<(evo?6:Math.ceil(l/2));i++){
          const q=point(target,i*2.4,i*9);
          zone(g,'meteor',q,(27+3*l)*m,.45+.09*i,15+l*6,{next:.28+.09*i,flame:evo,from:{x:p.x,y:p.y}});
        }
        cd=evo?1.1:1.74-.07*l;break;
      }
      case 7:if(evo)fx(g,'bastion',p,.68,{r:43*m});cd=1.35;break;
    }
    if(id!==7)event(g,'cast',id);
    return cd*(1-.06*g.ranks[9]);
  }
  function segment(o,a,b){
    const x=b.x-a.x,y=b.y-a.y;
    const k=clamp(((o.x-a.x)*x+(o.y-a.y)*y)/(x*x+y*y||1),0,1);
    return (o.x-a.x-k*x)**2+(o.y-a.y-k*y)**2;
  }
  function combat(g){
    const p=g.p,t=g.t,m=1+g.ranks[12]*.07;
    if(t>=g.trailAt){g.trailAt=t+.18;g.trail.push({x:p.x,y:p.y});if(g.trail.length>7)g.trail.shift()}
    for(const id of g.slots){
      g.cd[id]-=dt;
      if(g.cd[id]<=0)g.cd[id]=cast(g,id,g.ranks[id],g.evolved[id],m);
    }
    g.orbit=[];
    for(let id of [3,7]){
      const l=g.ranks[id],evo=g.evolved[id];
      if(!l)continue;
      const count=id===3?1:evo?4:Math.ceil(l/2),r=(id===3?(evo?59+21*sin(t*5):49):32)*m;
      for(let j=0;j<count;j++){
        const a=(id===3?-3.2:3.45)*t+TAU*j/count;
        const pos=point(p,a,r);
        g.orbit.push({...pos,a,id,evo});
        const timer=id===3?'flagAt':'shieldAt';
        for(const e of g.enemies){
          if(e.hp<=0||e[timer]>t||d2(e,pos)>(e.r+(id===3?18:13))**2)continue;
          hit(g,e,(6+l*3)*(evo?1.8:1)*(e.boss?1.75:1),id===3?3:12);e[timer]=t+.33;
        }
      }
    }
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
      } else if(z.type==='meteor'){
        aoe(g,z,z.r,z.damage,2);fx(g,z.flame?'inferno':'fire',z,.41,{r:z.r});
        if(z.flame)zone(g,'fire',z,31,1.35,10);
        z.life=0;
      } else if(z.type==='thread'){
        for(const e of g.enemies)if(e.hp>0&&segment(e,z,z.to)<(e.r+5)**2){
          hit(g,e,z.damage*(e.boss?1.55:1));if(z.web&&!e.boss)e.slow=g.t+.42;
        }
      } else if(z.type==='mist'||z.type==='fire'){
        aoe(g,z,z.r,z.damage,0,z.type==='mist'?1.6:1);
      }
    }
  }
  function projectiles(g){
    for(let i=g.shots.length-1;i>=0;i--){
      const s=g.shots[i];
      s.life-=dt;
      if(s.life<=0){g.shots.splice(i,1);continue}
      if(!g.silent){
        if(!s.tail)s.tail=[];
        if(g.tick%2===0){s.tail.push({x:s.x,y:s.y,a:s.a});if(s.tail.length>5)s.tail.shift()}
      }
      if(s.kind==='blade'&&s.target&&s.target.hp>0&&s.target!==s.prev)s.a=angle(s,s.target);
      s.x+=cos(s.a)*s.v*dt;s.y+=sin(s.a)*s.v*dt;
      if(s.enemy){
        if(g.ritual>0){s.enemy=false;s.a+=PI;s.damage=50;continue}
        if((g.barrier&&d2(s,g.barrier)<g.barrier.r**2)||(g.evolved[7]&&g.orbit.some(q=>q.id===7&&d2(q,s)<15**2))){
          s.life=0;fx(g,'burst',s,.2,{r:5,color:'#ffce74'});continue;
        }
        if(d2(g.p,s)<(s.r+7)**2){hurt(g,s.damage,'shot');s.life=0}
      }else{
        for(const e of g.enemies){
          if(e.hp<=0||s.prev===e||d2(s,e)>(s.r+e.r)**2)continue;
          hit(g,e,s.damage*(e.boss&&s.kind==='blade'?.8:1),2);s.prev=e;
          if(!s.left||--s.left===0){s.life=0;break}
          if(s.track){s.target=nearest(g,s,158,false,e);if(s.target)break}
        }
      }
    }
  }

  const breaks=[365,409,457,503,539], order=[4,3,1,2,0];
  function arrays(g){
    const p=g.p,t=g.t;
    if(g.ritual>0){
      g.ritual=Math.max(0,g.ritual-dt);
      if(g.ritual===0){aoe(g,{x:0,y:0},field+128,22+g.potency*100,7);event(g,'pulse');fx(g,'union',p,.85,{r:175})}
    }
    if(g.barrier&&g.barrier.until<=t){aoe(g,g.barrier,89,38,6);g.barrier=null}
    if(t>=breaks[g.down]){
      let e=g.eyes[order[g.down++]];e.broken=true;
      g.eyes.forEach(x=>x.lit=false);
      fx(g,'burst',e,.65,{r:40,color:e.color});event(g,'crack',e);
      // 破口由阵旗的裂纹和阵图直接呈现。
    }
    for(const e of g.eyes){
      if(e.broken||e.ready>t||d2(e,p)>25*25)continue;
      const power=clamp(e.used*.34+(t/350)*.63,0,1);
      e.ready=t+60;e.used++;e.lit=!g.down;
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
      if(g.eyes.every(x=>x.lit)){
        g.potency=Math.min(1,t/315);g.ritual=5;g.combos++;fx(g,'union',p,.96,{r:114});
        g.eyes.forEach(x=>x.lit=false);
        for(const u of g.enemies)if(!u.boss)u.stop=t+1+g.potency;
        event(g,'pulse');
      }
    }
  }
  function fireAt(g,e,count,speed,spread){
    for(let j=0;j<count;j++)shoot(g,'bolt',e.origin||e,e.dir+(j-(count-1)/2)*spread,speed,e.power,.1+440/speed,5,{enemy:true});
  }
  function pre(g,e,what,seconds,r=0){
    e.state='wind';e.what=what;e.orig=seconds;e.next=g.t+seconds;e.dir=angle(e,g.p);
    e.tx=g.p.x;e.ty=g.p.y;e.size=r;
    if(Math.abs(g.p.x-e.x)>2)e.face=Math.sign(g.p.x-e.x);
    const mouth=e.boss&&(what==='beam'||what==='aim');
    e.origin=mouth?{x:e.x+e.face*34,y:e.y-10}:null;
    e.dir=angle(e.origin||e,g.p);
    if(e.elite||e.boss)event(g,'danger');
  }
  function attack(g,e){
    const t=g.t,p=g.p,k=e.kind;
    e.state='rest';e.next=t+.44;e.attackAt=t+(e.boss?(e.enraged?1.85:2.55):e.elite?3.8:k==='archer'?4.35:2.7);
    switch(e.what){
      case 'rush':
        e.state='rush';e.next=t+(e.boss?.62:.48);fx(g,'dash',e,.45,{a:e.dir,r:e.r});break;
      case 'blast':
        if(d2(e,p)<e.size**2)hurt(g,e.power,k);
        fx(g,'quake',e,.44,{r:e.size});
        if(k==='bomb'){e.hp=0;event(g,'bomb')}break;
      case 'aim':fireAt(g,e,e.boss?9:1,e.boss?113:98,.235);break;
      case 'quake':{
        const q={x:e.tx,y:e.ty};
        if(d2(p,q)<e.size**2)hurt(g,29,k);
        fx(g,'quake',q,.5,{r:e.size});event(g,'bomb');
        if(e.aftershock){e.aftershock=false;pre(g,e,'quake',.58,42)}
        break;
      }
      case 'beam':{
        const src=e.origin||e,end=point(src,e.dir,410);
        if(segment(p,src,end)<15*15)hurt(g,28,k);
        fx(g,'beam',src,.4,{to:end});event(g,'bomb');break;
      }
    }
  }
  function ai(g,e){
    const p=g.p,t=g.t;
    e.flash-=dt;e.age+=dt;
    if(e.stop>t){if(e.state==='wind')e.next+=dt;return}
    const k=e.kind,dx=p.x-e.x,dy=p.y-e.y,d=hypot(dx,dy);
    if(e.state==='wind'){
      if(t>=e.next)attack(g,e);
      return;
    }
    if(e.state==='rush'&&t>=e.next){
      if(e.repeatRush){e.repeatRush=false;pre(g,e,'rush',.53,35);return}
      e.state='rest';e.next=t+.53;e.attackAt=Math.max(e.attackAt,t+1.07);
    }
    if(e.state==='rest'){
      if(t<e.next)return;
      e.state='move';
    }
    let a=Math.atan2(dy,dx),v=e.v;
    if(e.state==='rush'){
      a=e.dir;v=e.boss?307:207;
      if(g.tick%5===0)fx(g,'dash',e,.25,{a:e.dir+PI,r:e.r*.54});
    }
    else{
      if(e.boss&&t>598.55){pre(g,e,'beam',3,17);return}
      if(e.boss&&t>=e.attackAt){
        if(t>=570&&!e.enraged){
          e.enraged=true;e.pattern=0;event(g,'fury');fx(g,'quake',e,.56,{r:63});
        }
        const deck=e.enraged?['rush','quake','beam','aim','quake']:['beam','aim','rush','quake','aim','beam','rush'];
        const what=deck[e.pattern++%deck.length];
        e.repeatRush=e.enraged&&what==='rush';e.aftershock=e.enraged&&what==='quake';
        pre(g,e,what,e.enraged?(what==='quake'?1.02:.75):.89,what==='quake'?57:what==='rush'?35:15);return;
      }
      if(e.elite&&t>=e.attackAt&&d<153){pre(g,e,'rush',.85,24);return}
      if(k==='archer'&&t>=e.attackAt&&d<(hypot(p.x,p.y)<radius?365:173)){pre(g,e,'aim',.7,4);return}
      if(k==='bomb'&&d<41){pre(g,e,'blast',.83,48);return}
      if(k==='guard'&&d<39&&t>=e.attackAt){pre(g,e,'blast',.72,46);return}
      if(k==='archer'){if(d<85)v*=-.48;else if(d<123)v=0}
      if(e.boss&&d<78){a+=1.42;v*=.75}
      if(e.rushEnd>t&&!e.pack.broken)a=e.rush;
      else if(g.bait&&!e.elite&&!e.boss&&d2(e,g.bait)<105**2)a=angle(e,g.bait);
      if(!e.boss&&d>195)v*=1.33;
      if(!e.boss&&(!e.rushEnd||e.rushEnd<=t||e.pack.broken))a=route(g,e,p,a);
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
    center(e,field-e.r);
    if(d<e.r+6&&k!=='bomb')hurt(g,e.power,k);
  }
  function enemies(g){
    const list=g.enemies;
    for(let i=list.length-1;i>=0;i--){
      const e=list[i];
      if(e.hp<=0&&!e.boss){list.splice(i,1);continue}
      if(e.hp<=0)continue;
      ai(g,e);
      if(g.mode!=='play')break;
      if(g.tick%3||e.boss)continue;
      for(let j=0;j<i;j++){
        const b=list[j],dx=e.x-b.x,dy=e.y-b.y,r=(e.r+b.r)*.82;
        if(Math.abs(dx)>r||Math.abs(dy)>r)continue;
        let n=hypot(dx,dy);
        if(n>=r||n===0)continue;
        const push=(r-n)*.41/n;
        e.x+=dx*push;e.y+=dy*push;
        if(!b.boss){b.x-=dx*push;b.y-=dy*push}
      }
    }
    for(const e of list){center(e,field-e.r);wall(g,e)}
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
    if(g.tick%300===0&&g.ranks[13])heal(g,g.ranks[13]*1.5);
    let d=hypot(x,y);
    if(d>.05){
      g.aim=Math.atan2(y,x);if(Math.abs(x)>.08)p.face=Math.sign(x);
      let speed=93.6*(1+.08*g.ranks[11]);
      p.move=1;p.phase+=dt*7.2;
      p.x+=x/Math.max(1,d)*speed*dt;p.y+=y/Math.max(1,d)*speed*dt;center(p);
    }else p.move=0;
    waves(g);arrays(g);combat(g);zones(g);projectiles(g);
    if(g.mode==='play')enemies(g);
    if(g.mode==='play')drops(g);
  }
  // 结局清场独立处理，不触发伤害、经验、装备与击杀奖励。
  function strike(g){
    if(g.mode!=='outro'||g.struck)return;
    g.struck=true;g.orbit=[];g.numberCount=0;g.boss.hp=0;g.shots=[];g.zones=[];g.enemies=[];g.fx=[];g.drops=[];
  }
  return {shieldRadius,sector,strike,xpCost,newGame,tick,choose,canEvolve,field,dt,radius,arts,kinds,elements,end,bossAt,breaks,order};
})();
if(typeof module!=='undefined')module.exports=QZ;
