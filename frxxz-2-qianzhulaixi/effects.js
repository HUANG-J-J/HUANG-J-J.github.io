'use strict';
// 使用独立的逐帧图集，世界坐标与碰撞对齐。渲染不读战斗随机数。
function combatArt(ctx,base,glow,line,ring,disk,label,reduce){
  const sheet=new Image(),frames=EFFECTS.frames,{sin,cos,PI,hypot,atan2}=Math;
  const ready=()=>{sheet.src=EFFECTS.src;return sheet.decode()};
  const clamp=k=>Math.min(1,Math.max(0,k));
  function frame(key,x,y,width,k,angle=0,alpha=1,height,ax=.5,ay=.5){
    if(alpha<.025||width<1)return;
    const s=frames[key];
    if(!s)throw Error('Missing FX strip '+key);
    const index=Math.min(s.n-1,Math.floor(clamp(k)*s.n));
    height=height||width*s.h/s.w;
    ctx.save();ctx.translate(Math.round(x),Math.round(y));
    if(angle)ctx.rotate(angle);
    ctx.globalAlpha*=clamp(alpha);
    ctx.drawImage(sheet,s.x+s.w*index,s.y,s.w,s.h,Math.round(-width*ax),Math.round(-height*ay),Math.round(width),Math.round(height));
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
    const width=s.track?48:s.kind==='gold'?37:43;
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
      case 'thread':{
        const a=atan2(z.to.y-y,z.to.x-x),d=hypot(z.to.x-x,z.to.y-y);
        frame('silk',(x+z.to.x)/2,(y+z.to.y)/2,d/.68,(age*2)%1,a,(z.web?.68:.94)*alpha,24);
        break;
      }
      case 'mist':{
        const f=(t*.78+x*.01+20)%1;
        const k=1-Math.abs(1-2*(f<0?f+1:f));
        frame('plume',x,y,r*(1.8+.56*clamp(age*3)),k,0,alpha*(z.bait?.58:.8),r*1.72,.5,.65);
        if(z.bait){
          frame('venom',x,y,r*1.74,(age*1.4)%1,0,.72*alpha,r*1.55,.5,.74);
          turned('han_idle',x,y-16,0,.75,t*2,alpha*.53);
        }
        break;
      }
      case 'fire':
        frame(z.flame?'inferno':'fire',x,y,r*1.64,(age*2+x*.04+60)%1,0,.66*alpha,1.8*r,.5,.8);break;
      case 'meteor':{
        const f=clamp(z.next/(z.max-.17));
        const dx=z.flame?62:z.from.x-x,dy=z.flame?-174:z.from.y-y;
        const a=atan2(-dy+(z.flame?0:cos(f*PI)*122),-dx);
        const px=x+dx*f,py=y+dy*f-(z.flame?0:sin(f*PI)*39);
        glow(px,py,24,'#ff8c2b88');
        frame('ember',px,py,z.flame?64:50,(age*4)%1,a,1,undefined,.76);
        break;
      }
    }
  }
  function orbit(g){
    const p=g.p;
    if(g.evolved[3])base('qingjiao_flag',p.x-11*p.face,p.y-11,1.06,g.t*6,p.face,.97);
    for(const o of g.orbit||[]){
      if(o.id===3){
        const r=hypot(o.x-p.x,o.y-p.y),n=o.evo?12:8,scale=o.evo?1.1:.87;
        for(let i=n;i>=1;i--){
          const a=o.a+i*(12.5*scale/r),x=p.x+cos(a)*r,y=p.y+sin(a)*r;
          turned(i===n?'qingjiao_tail':'qingjiao_body',x,y,a-PI/2,scale,0,1-i*.024);
        }
        turned('qingjiao_head',o.x,o.y,o.a-PI/2,scale*1.13,r>62?1:0);
      }else{
        frame('buckler',o.x,o.y,o.evo?35:31,(g.t*2+o.a/7)%1,o.a,1);
      }
    }
  }
  const ramp=(t,duration)=>clamp(t/duration);
  function effect(g,f){
    const k=clamp(1-f.life/f.max),fade=clamp((1-k)*3.6),{x,y,r}=f,p=g.p;
    switch(f.type){
      case 'cut':{
        const a=f.a+(k-.4)*.38,d=r*(.33+.20*k);
        frame('jade_cut',x+d*cos(a),y+d*sin(a),r*.94,k,a,fade,1.68*r);
        break;
      }
      case 'domain':
        frame('jade_domain',x,y,r*(1.58+.67*k),k,f.a*.1+k*.67,fade*.97);break;
      case 'volley':
        frame('gold_storm',x,y,r*1.23,k,f.a,fade*.92,undefined,.07);break;
      case 'lash':
        if(f.evo)frame('fx_qingjiao_lash',x,y,r*2.4,k,f.a,fade*.8);
        frame('jade_wave',x,y,r*2.13,k,f.a+k*1.35,fade*(f.evo?.82:.96));break;
      case 'web':
        frame('silk_web',x,y,2*r,k,f.a,.59*fade);break;
      case 'claw':
        if(f.last)frame('twin_dragons',x,y,r*5.1,k,0,fade);
        else{
          const d=(1-ramp(k,.6))*r*.93+7;
          for(const s of [-1,1])turned('jade_claw',x+s*d,y,s===1?PI:0,.91,0,fade);
          frame('claw',x,y,r*2.8,k,0,fade);
        }
        break;
      case 'bastion':
        frame('bastion',p.x,p.y,r*2.3,k,g.t*3.45,fade*.76);break;
      case 'bind':frame(f.key,x,y-7,r*2.2,k,0,fade*.74);break;
      case 'pillar':frame('fire',x,y,r*1.6,k,0,fade*.77,r*1.85,.5,.85);break;
      case 'fire':
        frame('fx_fire',x,y,r*2.15,k,0,fade,1.96*r,.5,.7);break;
      case 'inferno':
        frame('inferno',x,y,r*1.94,k,0,fade,r*2.42,.5,.88);break;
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
      case 'quake':frame('quake',x,y,2.25*r,k,0,fade,2.12*r);break;
      case 'element':{
        const fire=f.key==='fire',metal=f.key==='metal';
        const soft=f.key==='water'||f.key==='wood';
        const sz=r*(fire?.92:metal?1.36:soft?1.06+.56*k:1.3+.69*clamp(k*2));
        frame(f.key,x,y,sz,k,0,fade*(fire?.68:soft?.83-k*.36:.98),sz,.5,fire?.86:.5);break;
      }
      case 'union':frame('union',x,y,r*(1.5+.68*k),k,k*.42,fade*.94);break;
      case 'ring':frame('union',x,y,r*2,k,-k*.56,fade*.68);break;
      case 'hurt':frame('fx_slash',x,y-11,55,k,-.44,fade);break;
      case 'spark':frame('spark',x,y-9,r*2,k,f.a,fade);break;
      case 'burst':
        turned('fx_dust',x,y,0,r*2.5/39,k*4,fade*.91);
        if(r>=17)frame('spark',x,y,r*2.32,k,k*.47,fade);
        break;

    }
  }
  // 预警只标实际受击范围，最后 0.22 秒提高边缘明度。运动减弱时关闭闪烁。
  function warn(e,t){
    if(e.state!=='wind')return;
    const left=Math.max(0,e.next-t),f=clamp(1-left/e.orig),r=e.size;
    const hot=left<.22&&(reduce||Math.floor(left*18)%2===0);
    const bright=hot?'#ffffdf':'#ffbb73',dark='#681321',red=hot?'#ff422668':'#fa3a1c45';
    ctx.save();
    if(e.what==='blast'||e.what==='quake'){
      const x=e.what==='blast'?e.x:e.tx,y=e.what==='blast'?e.y:e.ty;
      disk(x,y,r,'#6c101256');disk(x,y,r*f,red);
      ring(x,y,r,dark,4);ring(x,y,r,bright,1.8);ring(x,y,r*f,'#ffd18a',1.5);
      for(let j=0;j<8;j++){
        let a=j*PI/4;line(x+r*cos(a),y+r*sin(a),x+(r-6)*cos(a),y+(r-6)*sin(a),bright,2);
      }
    }else{
      const origin=e.origin||e;ctx.translate(origin.x,origin.y);ctx.rotate(e.dir);
      const dash=e.what==='rush',aim=e.what==='aim',len=dash?(e.boss?191:100):aim?440:410;
      if(aim){
        for(let i=e.boss?-4:0;i<=(e.boss?4:0);i++){
          ctx.save();ctx.rotate(.235*i);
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
    if(g.ritual>0)frame('union',g.p.x,g.p.y,171,(g.t*1.2)%1,g.t*.3,.45);
    for(const z of g.zones)if(z.type!=='meteor')zones(z,g.t);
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
      const k=1-f.life/f.max,size=f.crit?13:10,half=String(f.text).length*size*.31+2;
      let x=f.x,y=f.y-f.rise-18*k;
      for(let n=0;n<10;n++){
        const offset=(n%3===0?0:n%3===1?-1:1)*Math.max(20,half*1.7);
        x=f.x+offset;y=f.y-f.rise-18*k-13*Math.floor(n/3);
        if(!placed.some(a=>Math.abs(a.x-x)<a.half+half&&Math.abs(a.y-y)<12))break;
      }
      placed.push({x,y,half});
      ctx.globalAlpha=clamp((1-k)*3.6);
      label(f.text,x,y,f.color,size);
    }
    ctx.globalAlpha=1;
  }
  function action(g){
    orbit(g);
    for(const z of g.zones)if(z.type==='meteor')zones(z,g.t);
    for(const s of g.shots)if(!s.enemy)projectiles(s,g.t);
    for(const f of g.fx)if(!ground.has(f.type)&&f.type!=='num')effect(g,f);
    // 危险轨道与飞弹最后画，范围从屏外延伸进来的也要看得见。
    for(const e of g.enemies)if(e.hp>0&&e.state==='wind')warn(e,g.t);
    for(const s of g.shots)if(s.enemy)projectiles(s,g.t);
    numbers(g);
  }
  return {ready,field,action};
}
