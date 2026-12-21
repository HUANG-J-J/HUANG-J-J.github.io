'use strict';
// 使用独立的逐帧图集，世界坐标与碰撞对齐。渲染不读战斗随机数。
function combatArt(ctx,base,glow,line,ring,disk,label,reduce){
  const sheet=new Image(),frames=EFFECTS.frames,{sin,cos,PI,hypot,atan2}=Math;
  let cache;
  const ready=async()=>{sheet.src=EFFECTS.src;await sheet.decode();cache=Ink.spells(sheet,frames)};
  const clamp=k=>Math.min(1,Math.max(0,k));
  function frame(key,x,y,width,k,angle=0,alpha=1,height,ax=.5,ay=.5){
    if(alpha<.025||width<1)return;
    const s=frames[key];
    if(!s)throw Error('Missing FX strip '+key);
    const index=Math.min(s.n-1,Math.floor(clamp(k)*s.n));
    height=height||width*s.h/s.w;
    ctx.save();ctx.translate(Math.round(x),Math.round(y));
    if(angle)ctx.rotate(angle);
    ctx.globalAlpha*=Math.ceil(clamp(alpha)*5)/5;
    const a=cache[key];
    ctx.drawImage(a?a.film:sheet,a?a.w*index:s.x+s.w*index,a?0:s.y,a?a.w:s.w,a?a.h:s.h,Math.round(-width*ax),Math.round(-height*ay),Math.round(width),Math.round(height));
    ctx.restore();
  }
  function turned(key,x,y,angle,scale,i=0,alpha=1){
    ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle);ctx.globalAlpha*=alpha;
    base(key,0,0,scale,i);ctx.restore();
  }
  function projectiles(s,t){
    if(s.enemy){
      glow(s.x,s.y,14,'#ff4f21be');
      frame('wfire',s.x,s.y,23,0,s.a+PI);
      frame('spark',s.x,s.y,13,0,t*4,.95);
      return;
    }
    const width=s.kind==='gold'?26:29;
    for(let i=0;i<(s.tail?.length||0);i+=2){
      const f=s.tail[i];
      frame('gold_blade',f.x,f.y,width*.87,.5,f.a,.08+i*.035,undefined,.89);
    }
    glow(s.x,s.y,width*.52,'#ffc83466');
    frame('gold_blade',s.x,s.y,width,(t*4)%1,s.a,1,undefined,.87);
  }
  function zones(z,t){
    const {x,y,r}=z,age=z.max-z.life,alpha=clamp(z.life*3.6);
    switch(z.type){
      case 'mist':{
        const f=(t*.78+x*.01+20)%1;
        const k=1-Math.abs(1-2*(f<0?f+1:f));
        frame('plume',x,y,r*(1.64+.40*clamp(age*3)),k,0,alpha*(z.bait?.58:.8),r*1.72,.5,.65);
        if(z.bait){
          frame('venom',x,y,r*1.74,(age*1.4)%1,0,.72*alpha,r*1.55,.5,.74);
          turned('han_idle',x,y-16,0,.75,t*2,alpha*.53);
        }
        break;
      }
      case 'fire':
        frame('fire',x,y,r*1.64,(age*2+x*.04+60)%1,0,.66*alpha,1.8*r,.5,.8);break;
    }
  }
  const ramp=(t,duration)=>clamp(t/duration);
  function effect(g,f){
    const k=clamp(1-f.life/f.max),fade=clamp((1-k)*3.6),{x,y,r}=f,p=g.p;
    switch(f.type){
      case 'cut':{
        const a=f.a+(k-.4)*.38,d=r*(.33+.20*k);
        frame('jade_cut',x+d*cos(a),y+d*sin(a),r*.76,k,a,fade,1.36*r);
        break;
      }
      case 'domain':
        frame('jade_domain',x,y,r*(1.51+.49*k),k,f.a*.1+k*.67,fade*.88);break;
      case 'claw':
        if(f.last)frame('twin_dragons',x,y,r*4.16,k,0,fade);
        else{
          const d=(1-ramp(k,.6))*r*.93+7;
          for(const s of [-1,1])turned('jade_claw',x+s*d,y,s===1?PI:0,.91,0,fade);
          frame('claw',x,y,r*2.25,k,0,fade);
        }
        break;
      case 'bind':frame(f.key,x,y-7,r*2.2,k,0,fade*.74);break;
      case 'pillar':frame('fire',x,y,r*1.6,k,0,fade*.77,r*1.85,.5,.85);break;
      case 'beam':{
        const a=atan2(f.to.y-y,f.to.x-x),d=hypot(f.to.y-y,f.to.x-x);
        frame('ray',x,y,d*1.07,k,a,fade,78,.04);
        frame('spark',x,y,49,k,a,fade);
        break;
      }
      case 'dash':{
        const a=f.a,spread=r*(.68+k*.88);
        for(const sign of [-1,1]){
          const dx=-sin(a)*spread*sign,dy=cos(a)*spread*sign;
          turned('fx_dust',x+dx,y+dy-8*k,sign*.17,r*.054,k*4,fade*.66);
        }
        break;
      }
      case 'fault':frame('fault',x,y,r*2.28,k,0,fade,r*2.48,.5,.86);break;
      case 'sundering':frame('metal',x,y,r*2.1,k,k*1.1,fade);frame('spark',x,y,60,k);break;
      case 'quake':frame('quake',x,y,2.25*r,k,0,fade,2.12*r);break;
      case 'element':{
        const fire=f.key==='fire',metal=f.key==='metal';
        const soft=f.key==='water'||f.key==='wood';
        const sz=r*(fire?.92:metal?1.36:soft?1.06+.56*k:1.3+.69*clamp(k*2));
        frame(f.key,x,y,sz,k,0,fade*(fire?.68:soft?.83-k*.36:.98),sz,.5,fire?.86:.5);break;
      }
      case 'union':frame('union',x,y,r*(1.5+.68*k),k,k*.42,fade*.94);break;
      case 'ring':frame('union',x,y,r*2,k,-k*.56,fade*.68);break;
      case 'recoil':case 'parry':{
        const n=f.type==='recoil'?4:2;
        for(let j=0;j<n;j++){
          const a=j*2*PI/n+k*.54,d=r*(.29+.61*k);
          frame('jade_cut',x+d*cos(a),y-7+d*sin(a),18+12*k,k,a,fade*.84,34);
        }
        break;
      }
      case 'hurt':frame('fx_slash',x,y-11,55,k,-.44,fade);break;
      case 'thunder':
        glow(x,y-10,70,'#dbffffaa');
        turned('fx_thunder',x,y-34,0,1.4,Math.min(3,k*5),fade);
        frame('spark',x,y,80,k,0,fade);
        break;
      case 'spark':
        if(f.crit)frame('spark',x,y-9,r*1.14,k,f.a,fade);
        else turned('fx_hit',x,y-7,0,1,Math.min(3,k*4),fade);
        break;
      case 'burst':
        turned('fx_dust',x,y,0,r*2.5/39,k*4,fade*.91);
        if(r>=17)frame('spark',x,y,r*1.32,k,k*.47,fade);
        break;

    }
  }
  // 预警只标实际受击范围，最后 0.22 秒提高边缘明度。运动减弱时关闭闪烁。
  function paths(g){
    for(const l of g.links){
      const d=hypot(l.to.x-l.from.x,l.to.y-l.from.y),angle=atan2(l.to.y-l.from.y,l.to.x-l.from.x);
      const n=Math.ceil(d/97);
      for(let j=0;j<n;j++){
        const k=(j+.5)/n;
        frame('relay',l.from.x+(l.to.x-l.from.x)*k,l.from.y+(l.to.y-l.from.y)*k,d/n*1.11,
          (g.t*2.5+j*.25)%1,angle,clamp(l.until-g.t)*(l.birth?.78:.58),l.birth?21:29);
      }
      if(!l.birth)frame('spark',l.to.x,l.to.y,44,(g.t*2)%1);
    }
    const p=g.p,e=g.lastEye;
    if(e){
      const a=g.t*2.1;
      glow(p.x+cos(a)*25,p.y-14+sin(a)*21,16,e.color+'bb');
      frame('seal',p.x+cos(a)*27,p.y-14+sin(a)*23,29,(g.t*1.33)%1,.13*sin(a));
    }
    if(g.ward&&g.wardUntil>g.t)glow(p.x,p.y-11,30,'#80ffd67a');
    if(g.aura&&g.aura.until>g.t){
      const a=PI-g.t*1.65;
      base('eye_'+g.aura.id+'_ready',p.x+cos(a)*29,p.y-14+sin(a)*21,.43);
    }
  }
  function warningCircle(x,y,r,f,col='#ffbd70'){
    disk(x,y,r,'#62101979');disk(x,y,r*f,'#ef411968');
    ring(x,y,r,'#530d1c',4);ring(x,y,r,f>.83?'#fff3bf':col,1.65);
    ring(x,y,r*f,'#ffcd7e',1.6);
    for(let i=0;i<4;i++){
      const a=PI/2*i;
      line(x+r*cos(a),y+r*sin(a),x+(r-7)*cos(a),y+(r-7)*sin(a),col,2);
    }
  }
  function fieldDanger(g){
    for(const h of g.hazards){
      const age=g.t-h.at;
      if(h.kind==='spike'){warningCircle(h.x,h.y,h.r,clamp(1+age/h.delay));continue}
      const a=h.gap+h.half,b=h.gap+2*PI-h.half;
      const r=age<0?36+9*clamp(1+age/h.delay):h.r;
      ctx.save();ctx.translate(h.x,h.y);
      if(age>=0){
        ctx.save();ctx.beginPath();ctx.arc(0,0,r+9,a,b);
        ctx.arc(0,0,Math.max(1,r-15),b,a,true);ctx.closePath();ctx.clip();
        frame('rupture',0,0,2.35*r,.59,g.t*.65,.78);
        ctx.restore();
      }
      ring(0,0,r,'#65101ba6',11,a,b);ring(0,0,r,'#ff6035',6,a,b);ring(0,0,r,'#fff4ae',2,a,b);
      for(const u of [a,b]){
        line(cos(u)*r,sin(u)*r,cos(u)*(r+40),sin(u)*(r+40),'#84ffce',2.6);
        frame('spark',cos(u)*r,sin(u)*r,22,0);
      }
      ctx.restore();
    }
  }
  function cone(x,y,r,start,end,alpha){
    ctx.save();ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,r,start,end);ctx.closePath();
    ctx.fillStyle='rgba(226,54,26,'+alpha+')';ctx.fill();ctx.restore();
    ring(x,y,r,'#ffd290',1.6,start,end);
    for(const a of [start,end])line(x,y,x+r*cos(a),y+r*sin(a),'#ffd290',1.6);
  }
  function warn(e,t){
    if(e.state==='leap'||e.state==='dig'){
      warningCircle(e.tx,e.ty,e.size||32,clamp(1-(e.next-t)/(e.orig||1.04)));
      return;
    }
    if(e.state==='sweep'){
      frame('ray',e.origin.x,e.origin.y,424,(t*5)%1,e.dir,1,69,.04);
      line(e.origin.x,e.origin.y,e.origin.x+396*cos(e.dir),e.origin.y+396*sin(e.dir),'#fff4bb',2.2);return;
    }
    if(e.state!=='wind')return;
    const left=Math.max(0,e.next-t),f=clamp(1-left/e.orig),r=e.size;
    const hot=left<.22&&(reduce||Math.floor(left*18)%2===0);
    const bright=hot?'#ffffdf':'#ffbb73',dark='#681321',red=hot?'#ff422668':'#fa3a1c45';
    ctx.save();
    if(e.what==='clap'){
      const half=e.boss?1.23:1;
      cone(e.x,e.y,r,e.dir-half,e.dir+half,.19);
      cone(e.x,e.y,r*f,e.dir-half,e.dir+half,hot?.59:.38);
    }else if(e.what==='spikes'){
      warningCircle(e.tx,e.ty,23,f);
    }else if(e.what==='sweep'){
      const {x,y}=e.origin;
      cone(x,y,396,e.start,e.start+e.arc,.135);
      const dir=e.start+e.arc*f;
      for(let i=0;i<5;i++){
        const a=e.start+(e.arc*.25*i);
        line(x+cos(a)*53,y+sin(a)*53,x+cos(a)*123,y+sin(a)*123,'#ff9b5477',1.5);
      }
      line(x,y,x+cos(e.start)*396,y+sin(e.start)*396,bright,4);
      line(x,y,x+cos(dir)*396,y+sin(dir)*396,'#ffd572b3',2.5);
    }else if(e.what==='blast'||e.what==='quake'){
      const x=e.what==='blast'?e.x:e.tx,y=e.what==='blast'?e.y:e.ty;
      disk(x,y,r,'#6c101256');disk(x,y,r*f,red);
      ring(x,y,r,dark,4);ring(x,y,r,bright,1.8);ring(x,y,r*f,'#ffd18a',1.5);
      for(let j=0;j<8;j++){
        let a=j*PI/4;line(x+r*cos(a),y+r*sin(a),x+(r-6)*cos(a),y+(r-6)*sin(a),bright,2);
      }
    }else{
      const origin=e.origin||e;ctx.translate(origin.x,origin.y);ctx.rotate(e.dir);
      const dash=e.what==='rush',aim=e.what==='aim'||e.what==='weave',len=dash?(e.boss?(e.enraged?250:223):e.kind==='mantis'?95:100):aim?440:410;
      if(aim){
        const rays=e.boss?4:e.kind==='kite'?1:e.kind==='weaver'?2:0;
        if(e.kind==='weaver')ring(0,0,61,bright,2);
        for(let i=-rays;i<=rays;i++){
          ctx.save();ctx.rotate((e.kind==='weaver'?.38:.235)*i);
          line(0,0,len,0,'#4d0b11bc',4);line(0,0,len,0,'#ff5d44c4',2);
          line(0,0,len*f,0,bright,hot?3:1.5);ctx.restore();
        }
      }else{
        // 圆头冲锋轨道与扇面箭头，实际发动时换成精灵光柱或尘烟。
        ctx.lineCap='round';
        line(0,0,len,0,'#771e2b52',r*2);
        line(0,0,len*f,0,red,r*2);
        ctx.lineCap='butt';
        for(let side of [-1,1]){
          line(0,side*r,len,side*r,dark,4);
          line(0,side*r,len,side*r,bright,1.75);
        }
        ring(len,0,r,dark,4,-PI/2,PI/2);ring(len,0,r,bright,2,-PI/2,PI/2);
        for(let x=11+(reduce?0:(t*68)%32);x<len;x+=32){
          const c=x<len*f?bright:'#ff70558a';
          for(let s of [-1,1])line(x-7,s*r*.47,x,0,c,2.6);
        }
        if(!dash)line(0,0,len*f,0,'#fffcba',hot?4:1.7);
      }
    }
    ctx.restore();
  }
  const ground=new Set(['union','web','element','ring','bastion','lash','domain','pillar','dash']);
  function field(g){
    paths(g);
    if(g.ritual>0)frame('union',g.p.x,g.p.y,118,(g.t*1.2)%1,g.t*.3,.45);
    for(const z of g.zones)zones(z,g.t);
    for(const q of g.pillars)frame('earth',q.x,q.y,3.2*q.r,.61,0,.8*clamp((q.until-g.t)*2));
    if(g.barrier){
      const b=g.barrier;frame('earth',b.x,b.y,2.44*b.r,.61,0,clamp((b.until-g.t)*2));
    }
    for(const f of g.fx)if(ground.has(f.type))effect(g,f);
  }
  // 给暴击留一行，同一密集区的数字依次错开，避免挡住命中点。
  function numbers(g){
    const placed=[];
    for(const f of g.fx){
      if(f.type!=='num'||Math.abs(f.x-g.p.x)>420||Math.abs(f.y-g.p.y)>520)continue;
      const k=1-f.life/f.max,half=String(f.text).length*3+1;
      let x=f.x,y=f.y-f.rise-18*k;
      for(let n=0;n<10;n++){
        const offset=(n%3===0?0:n%3===1?-1:1)*Math.max(20,half*1.7);
        x=f.x+offset;y=f.y-f.rise-18*k-13*Math.floor(n/3);
        if(!placed.some(a=>Math.abs(a.x-x)<a.half+half&&Math.abs(a.y-y)<12))break;
      }
      placed.push({x,y,half});
      ctx.globalAlpha=k>.85?.67:1;
      Ink.number(ctx,f.text,x,y,f.crit);
    }
    ctx.globalAlpha=1;
  }
  function action(g){
    Inherited.draw(g,ctx,base);
    for(const s of g.shots)if(!s.enemy)projectiles(s,g.t);
    for(const f of g.fx)if(!ground.has(f.type)&&f.type!=='num')effect(g,f);
    // 危险轨道与飞弹最后画，范围从屏外延伸进来的也要看得见。
    fieldDanger(g);
    for(const e of g.enemies)if(e.hp>0&&e.state!=='move')warn(e,g.t);
    for(const s of g.shots)if(s.enemy)projectiles(s,g.t);
    numbers(g);
  }
  return {ready,field,action};
}
