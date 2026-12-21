'use strict';
const View=(()=>{
  const canvas=document.querySelector('#field'),motes=document.querySelector('#motes'),map=document.querySelector('#map');
  const sheet=new Image(),floor=document.createElement('canvas'),pi=Math.PI,turn=pi*2,{sin,cos}=Math;
  const asset=ATLAS.frames,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ctx=canvas.getContext('2d',{alpha:false}),w,h,dpi,unit,portrait,worldW,worldH;
  let lightSheet,puppets;
  const power=combatArt(ctx,sprite,glow,line,ring,disk,label,reduce);
  function resize(){
    w=innerWidth;h=innerHeight;portrait=w/h<.8;dpi=Math.min(devicePixelRatio||1,3);
    document.documentElement.style.setProperty('--ui',Math.min(1.8,Math.max(1,Math.min(w,h)/560)).toFixed(3));
    // 沿用第一部 390 像素短边的低分辨率画布和整数像素倍率。
    const k=Math.max(1,Math.round(Math.min(w,h)*dpi/390));
    dpi/=k;unit=Math.min(w,h)/390;
    for(const c of [canvas,motes]){c.width=Math.ceil(w*dpi);c.height=Math.ceil(h*dpi)}
    worldW=w/unit;worldH=h/unit;
    ctx.imageSmoothingEnabled=false;
  }
  function sprite(key,x,y,s=1,frame=0,flip=1,anchor=.5,white=false){
    const a=asset[key];
    const dw=Math.round(s*a.w),dh=Math.round(s*a.h);
    if(flip<0){ctx.save();ctx.scale(-1,1);x=-x}
    const cooked=puppets?.[key],i=Math.floor(frame%a.n);
    const px=Math.round(x-dw*.5),py=Math.round(y-dh*anchor);
    if(cooked){
      ctx.drawImage(white?cooked.flash:cooked.film,i*cooked.w,0,cooked.w,cooked.h,px-1,py-1,dw+2,dh+2);
    }else ctx.drawImage(white?lightSheet:sheet,a.x+i*a.w,a.y,a.w,a.h,px,py,dw,dh);
    if(flip<0)ctx.restore();
  }
  function disk(x,y,r,c,ry=r){Ink.disk(ctx,x,y,r,c,ry)}
  function line(x,y,a,b,c,l=1){Ink.line(ctx,x,y,a,b,c,l)}
  function ring(x,y,r,c,l=1,a=0,b=turn){Ink.ring(ctx,x,y,r,c,l,a,b)}
  function glow(x,y,r,c){Ink.glow(ctx,x,y,r,c)}
  function label(str,x,y,c='#fff5d2',size=10){
    ctx.font='bold '+size+'px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.strokeStyle='#04171a';ctx.lineWidth=2.4;ctx.lineJoin='round';
    ctx.strokeText(str,x,y);ctx.fillStyle=c;ctx.fillText(str,x,y);
  }
  function star(pts,c,width=1,step=1){
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+step)%pts.length];line(a.x,a.y,b.x,b.y,c,width);
    }
  }
  function petals(x,y,r,c,count=8){
    ctx.save();ctx.translate(x,y);
    for(let i=0;i<count;i++){
      ctx.rotate(turn/count);
      const d=r*.1;
      line(0,-r,d,-r*.77,c);line(d,-r*.77,0,-r*.5,c);
      line(0,-r*.5,-d,-r*.77,c);line(-d,-r*.77,0,-r,c);
    }
    ctx.restore();
  }
  function plateaus(){
    const {C,cell,levels,terraces,cells,slopes}=QZ.valley;
    const tile=(key,x,y,w,h,sx=0,sw=asset[key].w)=>{
      const m=asset[key];ctx.drawImage(sheet,m.x+sx,m.y,sw,m.h,x,y,w,h);
    };
    for(const m of terraces){
      const {x,y,w,h,kind}=m;
      ctx.save();ctx.beginPath();
      for(let j=0;j<h;j+=C){
        const d=j<C*2||j>=h-2*C?2*C:0;
        ctx.rect(x+d,y+j,w-d*2,C);
      }
      ctx.clip();
      for(let j=0;j<h;j+=64)for(let i=0;i<w;i+=64)tile('tile_'+kind,x+i,y+j,64,64);
      ctx.fillStyle=kind==='jade'?'#34635b52':'#efcf7f24';ctx.fillRect(x,y,w,h);
      for(let j=0;j<20;j++)sprite(j%2?'decal_grass':'decal_moss',x+(j*67)%w,y+(j*73)%h);
      ctx.restore();
    }
    for(const {x,y} of cells){
      if(!levels[cell(x,y+C)]&&!slopes[cell(x,y+C)]){
        const sy=y+C;
        ctx.fillStyle='#100e1480';ctx.fillRect(x,sy+29,C,9);
        tile('cliff_edge',x,sy,C,32,(Math.abs(x)/C%3)*16,16);
        line(x,sy,x+C,sy,'#e6d79f',2);
        line(x,sy+31,x+C,sy+31,'#18202c',2);
      }
      if(!levels[cell(x,y-C)]&&!slopes[cell(x,y-C)]){
        line(x,y,x+C,y,'#0e151b',5);line(x,y+1,x+C,y+1,'#ebe0a9',1);
      }
      for(const d of [-1,1])if(!levels[cell(x+d*C,y)]){
        const u=x+(d===1?C:0);line(u,y,u,y+C,'#101b20',5);line(u-d,y,u-d,y+C,'#d4c891');
      }
    }
    for(const m of terraces){
      for(const [x,y] of [[m.a,m.y-2*C],[m.b,m.y+m.h]]){
        tile('plateau_stairs',x-32,y,64,32);
        for(let k of [-1,1]){
          sprite('brk_lantern',x+k*38,y+10,.78,0,1,.92);
          glow(x+k*38,y-5,14,'#ffc35c87');
        }
      }
      if(m.id===1)continue;
      const x=m.x+58,y=m.y+42;
      sprite(m.id%2?'pine_old':'pavilion',x,y,1.23);
      sprite('stele',m.x+m.w-39,m.y+m.h*.54,1.1);
      sprite('shrub_flower',x+19,y+28);
    }
  }
  function makeFloor(){
    let seed=333;
    function rng(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const prev=ctx;
    floor.width=floor.height=2688;
    ctx=floor.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.translate(1344,1344);
    // 山谷外围走前作林地、湿地、岩地三套纹理，用弧形石路串起路标。
    for(let i=-21;i<21;i++)for(let j=-21;j<21;j++)sprite('tile_forest',64*i+32,64*j+32);
    function patch(x,y,r,key){
      ctx.save();ctx.beginPath();
      for(let i=0;i<=72;i++){
        let a=i*turn/72,d=r*(.96+.08*cos(a*5)+.035*sin(a*11));
        ctx.lineTo(x+Math.round(d*cos(a)/6)*6,y+Math.round(d*sin(a)/6)*6);
      }
      ctx.clip();
      for(let j=-Math.ceil(r/56);j<=Math.ceil(r/56);j++)
        for(let i=-Math.ceil(r/56);i<=Math.ceil(r/56);i++)sprite(key,x+64*i,y+64*j);
      ctx.restore();
    }
    patch(686,165,440,'tile_marsh');patch(-460,-580,495,'tile_rock');patch(-570,480,256,'tile_marsh');
    for(let i=0;i<2200;i++){
      const a=rng()*turn,r=334+780*Math.sqrt(rng());
      ctx.globalAlpha=.46+.4*rng();
      sprite(['decal_grass','decal_moss','decal_pebble','decal_grass','ferns'][i%5],cos(a)*r,sin(a)*r,1,0,i%2?1:-1);
    }
    ctx.globalAlpha=1;
    for(let i=0;i<165;i++){
      const a=i*turn/165,r=412+673*rng();
      const x=r*cos(a),y=r*sin(a);
      sprite(['pine_blue','tree_leafy','pine_old','rock_fern','rock_slab','rock_pair','column_broken'][i%7],x,y,1,0,i%2?1:-1);
      sprite('shrub_flower',x+23,y+15,.83);
    }
    ctx.fillStyle='#161b2816';ctx.fillRect(-1344,-1344,2688,2688);
    for(let i=0;i<180;i++){
      const a=i*turn/180,r=1128+53*rng();
      sprite(['rock_big_forest','pine_old','tree_big_forest'][i%3],r*cos(a),r*sin(a),1.6,0,i%2?1:-1);
    }
    ctx.save();ctx.beginPath();ctx.rect(-1344,-1344,2688,2688);ctx.arc(0,0,QZ.field,0,turn,true);ctx.fillStyle='#031827c9';ctx.fill('evenodd');ctx.restore();
    ring(0,0,QZ.field,'#789580aa',3);
    // 林地延伸到阵内，只在山门下保留石坪和旧阵基。
    ctx.save();ctx.beginPath();
    for(let y=-320;y<320;y+=8){
      const dx=8*Math.floor(Math.sqrt(Math.max(0,320**2-(y+4)**2))/8);
      ctx.rect(-dx,y,dx*2,8);
    }
    ctx.clip();
    for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++)sprite('tile_forest',64*i+32,64*j+32);
    ctx.fillStyle='#18383336';ctx.fillRect(-325,-325,650,650);
    for(let i=0;i<100;i++){
      const a=rng()*turn,r=Math.sqrt(rng())*305;
      sprite(['decal_grass','decal_pebble','decal_moss'][i%3],cos(a)*r,sin(a)*r,1,0,i%2?1:-1);
    }
    for(let j=-128;j<128;j+=16){
      const span=j<-80?80:Math.max(16,Math.round(Math.sqrt(Math.max(0,112**2-j*j))/16)*16);
      for(let i=-span;i<span;i+=16)if(i>-span&&i<span-16||rng()>.56){
        const m=asset.tile_rock;
        ctx.drawImage(sheet,m.x+(Math.abs(i)%64),m.y+Math.abs(j)%64,16,16,i,j,16,16);
        ctx.fillStyle='#1b26353f';ctx.fillRect(i,j,16,16);
      }
    }
    ctx.restore();
    for(let i=0;i<18;i++){
      const a=i*turn/18; sprite(i%4===0?'ferns':'decal_moss',Math.round(104*cos(a)),Math.round(109*sin(a)),.83);
    }
    const gold='#c6aa6670';
    ring(0,0,321,'#241e20ac',3);ring(0,0,319,'#c2a46d',1);
    for(let r of [26,42,74])ring(0,0,r,gold);
    petals(0,0,42,'#dbbe715c',8);
    disk(0,0,16,'#0e3032');ring(0,0,16,'#dca35292');
    disk(0,0,13,'#beb88571');disk(0,0,13,'#091e25',13);
    ctx.beginPath();ctx.arc(0,0,13,-pi/2,pi/2);ctx.arc(0,6.5,6.5,pi/2,-pi/2,true);ctx.arc(0,-6.5,6.5,pi/2,-pi/2);
    ctx.fillStyle='#bfb887aa';ctx.fill();disk(0,-6.5,2,'#12272c');disk(0,6.5,2,'#d5c890');
    for(const e of QZ.elements){
      disk(e.x,e.y+4,29,'#17181bb3',18);
    }
    for(let j=1;j<36;j++){
      if(j%7===0||j%3!==0||j===18)continue;
      const a=j*turn/36-pi/2,r=301+rng()*12;
      const k=['rock_pair','ferns','stele','rock_slab','shrub_flower','column_broken'][j%6];
      sprite(k,cos(a)*r,sin(a)*r,.98,0,j%2?1:-1,.75);
    }
    // 洞府门位于阵内，阵旗四周留出落脚位置。
    plateaus();
    sprite('gate_arch',0,-144,2.25);
    sprite('pine_old',-63,-103,1.25);sprite('pine_blue',59,-104,1.36);
    for(let sign of [-1,1]){
      sprite('stele',sign*55,-99);glow(sign*55,-104,21,'#ffbf6259');
      disk(sign*55,-104,2,'#ffd386');
    }
    ctx=prev;
  }
  async function init(){
    sheet.src=ATLAS.src;await Promise.all([sheet.decode(),power.ready()]);
    lightSheet=document.createElement('canvas');lightSheet.width=sheet.width;lightSheet.height=sheet.height;
    const c=lightSheet.getContext('2d');c.drawImage(sheet,0,0);c.globalCompositeOperation='source-atop';
    c.fillStyle='#ffffffcd';c.fillRect(0,0,sheet.width,sheet.height);
    puppets=Ink.battleSprites(sheet,asset);
    for(const m of Object.values(puppets)){
      const flash=document.createElement('canvas');flash.width=m.film.width;flash.height=m.film.height;
      const pen=flash.getContext('2d');pen.drawImage(m.film,0,0);pen.globalCompositeOperation='source-atop';
      pen.fillStyle=m.w>=50?'#fff1d47c':'#fff1d4ae';pen.fillRect(0,0,flash.width,flash.height);m.flash=flash;
    }
    resize();makeFloor();cacheRims();
  }
  function icon(key,size=44){
    const out=document.createElement('canvas'),N=size*2;out.width=out.height=N;out.className='icon';
    const old=ctx;ctx=out.getContext('2d');ctx.imageSmoothingEnabled=false;
    const a=asset[key];out.dataset.sprite=key;
    sprite(key,N/2,N/2,.92*N/Math.max(a.w,a.h));
    ctx=old;return out;
  }
  function portraitArt(c,key){
    const a=asset[key],cg=c.getContext('2d'),s=key==='portrait_han'?1:2;
    cg.imageSmoothingEnabled=false;cg.fillStyle='#3a2630';cg.fillRect(0,0,48,40);
    cg.drawImage(sheet,a.x,a.y+(s===1?2:0),a.w,40/s,Math.round((48-a.w*s)/2),0,a.w*s,40);
  }
  function title(){
    const c=document.createElement('canvas');c.width=266;c.height=78;
    const cg=c.getContext('2d'),text='千竹来袭',h1=document.querySelector('#homeTitle');
    cg.textAlign='center';cg.textBaseline='middle';cg.lineJoin='round';
    cg.font='68px STXingkai,华文行楷,KaiTi,楷体,serif';
    const grad=cg.createLinearGradient(0,-31,0,31);
    for(const [i,col] of ['#fff6c4','#ffd076','#ff9728','#ec4716','#c71709','#970a08'].entries())grad.addColorStop(i/5,col);
    for(let i=0;i<4;i++){
      cg.save();cg.translate(38+i*63,39+[1,-3,1,-1][i]);cg.rotate([- .11,-.075,-.08,-.13][i]);
      cg.lineWidth=6;cg.strokeStyle='#490a05';cg.strokeText(text[i],0,2);
      cg.lineWidth=3;cg.strokeStyle='#9d1807';cg.strokeText(text[i],0,1);
      cg.strokeStyle=cg.fillStyle=grad;cg.lineWidth=.8;cg.strokeText(text[i],0,0);cg.fillText(text[i],0,0);cg.restore();
    }
    h1.className='has-logo';h1.setAttribute('aria-label',text);h1.replaceChildren(c);
  }
  function home(t){
    const old=ctx;ctx=motes.getContext('2d');ctx.imageSmoothingEnabled=false;
    ctx.setTransform(dpi,0,0,dpi,0,0);ctx.clearRect(0,0,w,h);
    const y=Math.min(h*(portrait?.594:.61),document.querySelector('.home-menu').getBoundingClientRect().top+4);
    const s=Math.min(h*.0025,w*.0062);
    if(reduce)t=0;
    for(let j=0;j<58;j++){
      const x=w*((j*.61803399)%1)+Math.sin(t*.8+j)*17,y=h*(1-(t*(.016+j%8*.003)+j*.319)%1);
      ctx.globalAlpha=.46+.37*cos(j+t*1.9);ctx.fillStyle=j%4?'#ffd775':'#a5ffe4';ctx.fillRect(Math.floor(x),Math.floor(y),j%5?2:3,2);
      if(!(j%4))glow(x,y,8,'#fbda6c6a');
    }
    ctx.globalAlpha=1;disk(w/2,y,17*s,'#041619bf',4*s);glow(w/2,y-10*s,s*39,'#f3bc493d');
    sprite('han_idle',w/2,y,s,Math.floor(t*2.6),1,.97);
    ctx=old;
  }
  function setWorld(x,y,s=unit){
    ctx.setTransform(s*dpi,0,0,s*dpi,Math.round(dpi*(w/2-x*s)),Math.round(dpi*(h/2-y*s)));
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#041b20';ctx.fillRect(x-w/s/2-1,y-h/s/2-1,w/s+2,h/s+2);
    ctx.drawImage(floor,-1344,-1344);
  }
  // 阵幕的弧形只在装载时栅格化。阵旗破损时不再画对应区段。
  const rims=[];
  function cacheRims(){
    const r=QZ.shieldRadius;
    QZ.elements.forEach((e,i)=>{
      const a=i*turn/5-pi/2,lo=a-pi/5,hi=a+pi/5;
      const xs=[0,.25,.5,.75,1].map(u=>r*cos(lo+(hi-lo)*u));
      const ys=[0,.25,.5,.75,1].map(u=>r*sin(lo+(hi-lo)*u));
      const x=Math.floor(Math.min(...xs))-10,y=Math.floor(Math.min(...ys))-10;
      const c=document.createElement('canvas');
      c.width=Math.ceil(Math.max(...xs))-x+10;c.height=Math.ceil(Math.max(...ys))-y+10;
      const pen=c.getContext('2d');pen.translate(-x,-y);
      Ink.ring(pen,0,0,r,e.color+'39',5,lo,hi);Ink.ring(pen,0,0,r,e.color+'e5',1,lo,hi);
      rims.push({c,x,y});
    });
  }
  function eyes(g,t){
    const active=g.ritual>0;
    for(let i=0;i<5;i++){
      const e=g.eyes[i],a=i*turn/5-pi/2,b=a-pi/5,end=a+pi/5;
      if(e.broken)continue;
      const col=e.color,rim=rims[i];ctx.drawImage(rim.c,rim.x,rim.y);
      for(let j=0;j<16;j++){
        let u=b+(end-b)*(j+.5)/16,r=QZ.shieldRadius;
        const x=r*cos(u),y=r*sin(u);
        if(j%8===1){
          const lift=10+3*sin(t*2+i+j);
          glow(x,y-lift,15,col+'59');
          sprite('talisman',x,y-lift,.74);
        }
        if(j%3===0)sprite('fx_hit',x,y-((t*13+j*23)%18),.5,(t*4+j)%4);
      }
    }
    if(active){
      star(g.eyes,'#f3ce6fba',2,2);ring(0,0,QZ.radius,'#fcdf8395',3);
      ctx.save();ctx.rotate(-t*.6);petals(0,0,204,'#f7ee8e60',15);ctx.restore();
    }
    for(const e of g.eyes){
      let state=e.broken?'broken':t>=e.ready?'ready':'cd';
      if(state==='ready'){
        glow(e.x,e.y,26,e.color+'44');
        for(let i=0;i<4;i++){
          let x=e.x+cos(i*2+t)*17,y=e.y-((i*7+t*14)%39);
          ctx.fillStyle=e.color;ctx.fillRect(x,y,1.6,1.6);
        }
      }
      if(active)line(0,0,e.x,e.y,e.color+'94',1);
      sprite('eye_'+e.id+'_'+state,e.x,e.y-3,1);
      if(state==='cd')ring(e.x,e.y,26,e.color,1.7,-pi/2,-pi/2+turn*(1-(e.ready-t)/43));
      label(e.name+(e.broken?'':state==='cd'?' '+Math.ceil(e.ready-t):''),e.x,e.y+23,e.broken?'#86a2a1':e.color,10);
      // 阵眼告急：红光闪烁，外圈是阵眼剩余气血，有傀儡在砸时圈更亮。
      const s=g.siege;
      if(!e.broken&&e.shell<97&&!(s&&s.eye===e)){
        const k=e.shell/100;
        ring(e.x,e.y,31,'#2a0b0b99',3);ring(e.x,e.y,31,k<.35?'#ff3b2f':'#d9c38a',2,-pi/2,-pi/2+turn*k);
      }
      if(s&&s.eye===e&&!e.broken){
        const k=s.hp/s.max,beat=.5+.5*sin(t*(s.press?11:6));
        glow(e.x,e.y,38+6*beat,'#ff4a2e'+(s.press?'66':'38'));
        ring(e.x,e.y,33,'#2a0b0bcc',4);
        ring(e.x,e.y,33,k<.35?'#ff3b2f':'#ffb347',3,-pi/2,-pi/2+turn*k);
        label('告急',e.x,e.y-36,'#ffcf7a',11);
      }
    }
  }
  function compass(g){
    const old=ctx;ctx=map.getContext('2d');ctx.clearRect(0,0,300,300);ctx.save();ctx.translate(150,150);
    disk(0,0,119,'#031316cb');ring(0,0,118,'#ae9867b8',3);
    const scale=84/QZ.radius;
    const pts=g.eyes.map(e=>({x:e.x*scale,y:e.y*scale}));star(pts,g.ritual?'#fff293':'#607972',3);
    for(let i=0;i<5;i++)if(!g.eyes[i].broken){
      let a=i*turn/5-pi/2;
      ring(0,0,84,g.eyes[i].color,3,a-pi/5,a+pi/5);
    }
    const project=o=>Math.min(scale,109/(Math.hypot(o.x,o.y)||1));
    for(const o of g.enemies)if(o.boss||o.elite)disk(o.x*project(o),o.y*project(o),o.boss?10:6,'#ff755b');
    for(const d of g.drops)if(d.bag)sprite('bag',d.x*project(d),d.y*project(d),2);
    if(!g.down)star(pts,'#dec98c60',2,2);
    if(g.siege&&!g.siege.eye.broken){
      const u=pts[g.eyes.indexOf(g.siege.eye)],beat=.5+.5*Math.sin(g.t*8);
      ring(u.x,u.y,20+6*beat,'#ff5a3c',4);
    }
    if(g.lastEye){
      const j=g.eyes.indexOf(g.lastEye),u=pts[j];
      for(let i=0;i<5;i++){
        const o=g.eyes[i];if(i===j||o.broken||o.ready>g.t)continue;
        const w=pts[i],n=Math.abs(i-j),v=(g.t*.95)%1;
        const col=(n===1||n===4)?'#93ffdc':'#ff9d49';
        line(u.x,u.y,w.x,w.y,col+'77',3);
        disk(u.x+(w.x-u.x)*v,u.y+(w.y-u.y)*v,5,col);
      }
    }
    g.eyes.forEach((e,i)=>{
      const {x,y}=pts[i],cd=Math.max(0,Math.ceil(e.ready-g.t)),c=e.broken?'#717f79':e.color;
      disk(x,y,24,e.lit||g.ritual?c:'#0c1c20');ring(x,y,23,c,3);
      if(e.broken){line(x-14,y-14,x+14,y+14,'#acaea6',4);line(x-14,y+14,x+14,y-14,'#acaea6',4)}
      else if(e.lit||g.ritual){ctx.fillStyle='#192420';ctx.font='bold 30px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(e.name,x,y)}
      else label(cd||e.name,x,y,cd?'#aec5bd':c,cd?26:29);
    });
    for(const l of g.links)line(l.from.x*scale,l.from.y*scale,l.to.x*scale,l.to.y*scale,l.birth?'#80ffdf':'#ffaf69',5);
    if(g.lastEye){
      const o=g.lastEye;
      ring(o.x*scale,o.y*scale,28,'#ffffcf',4,-pi/2,-pi/2+turn*(g.linkUntil-g.t)/13);
    }
    const x=g.p.x*project(g.p),y=g.p.y*project(g.p);
    disk(x,y,11,'#011018');disk(x,y,8,'#fefff0');
    if(g.ritual>0)ring(0,0,126,'#ffe071',6,-pi/2,-pi/2+turn*g.ritual/5);
    ctx.restore();ctx=old;
  }
  function puppet(e,t){
    const k=e.kind,giant=e.boss||k==='elite',x=e.x,y=e.y;
    const key=giant?'lion':k==='beast'?'beast_walk':k==='swift'?'hound':k;
    const m=asset['puppet_'+key],special=m.n===3;
    const scale=e.boss?1.24:giant?.71:e.elite?1.02:k==='swift'?.8:k==='guard'?.79:k==='kite'?.97:special?.94:.74;
    const attack=e.raise||e.state==='wind'||e.state==='rush'||e.state==='sweep';
    let frame=Math.floor(e.step*9+e.id)%4;
    if(giant)frame=attack?3:[0,1,2,1][Math.floor(t*5)%4];
    if(special)frame=attack?2:k==='kite'?[0,1,2,1][Math.floor(t*7)%4]:Math.floor(e.step*7+e.id)%2;
    const height=(e.lift||0)+(k==='kite'?17+4*cos(t*5+e.id):0),foot=y+e.r*.74-height;
    disk(x,foot+height,e.r*1.31,'#000b0fb0',e.r*.44);
    if(e.state==='dig'){
      sprite('fx_dust',x,y,.92,t*11);
      sprite('rock_pair',x,y+1,.52);return;
    }
    if(e.stop>t||e.slow>t)glow(x,y,2*e.r,'#85cfffcc');
    if(e.enraged)glow(x,y-height-17,39,'#ff511e96');
    if(e.boss)sprite('lsjian',x-11*e.face,foot-52,1.15,0,e.face,1);
    sprite('puppet_'+key,x,foot,scale,frame,e.face,k==='kite'?.60:.96,e.flash>0);
    if(attack)glow(x+(giant?29*e.face*scale:0),y-6,giant?24:13,'#ff531cce');
    if(e.boss&&e.openUntil>t){
      glow(x,y-25,34,'#84fff5d9');sprite('item_lingzhu',x,y-25,1.58);
      ring(x,y-25,14,'#c2fff2',1.7,-pi/2,-pi/2+turn*Math.min(1,e.openUntil-t));
    }
    if(e.elite){
      const top=foot-m.h*scale-4;
      ctx.fillStyle='#061617';ctx.fillRect(x-24,top,48,6);
      ctx.fillStyle='#ffb446';ctx.fillRect(x-23,top+1,46*e.hp/e.max,4);
      sprite('gem3',x-26,top+3,.96);
    }
  }
  function hero(p,t,s=1){
    const guarded=p.blockedUntil>t;
    const key=p.down||!guarded&&p.hurt>.41?'han_hurt':p.move?'han_walk':'han_idle';
    if(p.down)glow(p.x,p.y+4,20+3*sin(t*9),'#ff2a3a66');
    disk(p.x,p.y+7,12*s,'#041114b3',5*s);
    if(p.hurt>0)ring(p.x,p.y+3,11*s,'#8cffe2a1',.85);
    if(!guarded&&p.hurt>0&&Math.floor(t*17)%2)ctx.globalAlpha=.5;
    sprite(key,p.x,p.y+10,s,p.move?p.phase:t*2.8,p.face,.98);
    ctx.globalAlpha=1;
  }
  function battle(g,stick){
    const p=g.p,t=g.t,shake=reduce?0:Math.max(0,p.hurt-.35)*14+Math.max(0,(g.shockUntil||0)-t)*17;
    const cx=p.x+shake*cos(t*88),cy=p.y+shake*sin(t*117);
    setWorld(cx,cy);eyes(g,t);
    for(const o of g.drops){
      if(o.bag)glow(o.x,o.y,21,'#ffb954b3');
      sprite(o.bag?'bag':o.pill?'pill':o.xp<3?'gem1':o.xp<6?'gem2':'gem3',o.x,o.y+sin(t*4+o.x)*1.2,o.bag?1.36:1);
    }
    power.field(g);
    // 金光砖·石柱（五行阵化）：落地时从地里升起，最后半秒下沉淡出。
    for(const q of g.pillars){
      const left=q.until-t,up=Math.min(1,(q.max-left)/.18),fade=Math.min(1,left/.5);
      ctx.globalAlpha=fade;disk(q.x,q.y+q.r*.35,q.r*1.05,'#04100fb0',q.r*.4);
      glow(q.x,q.y-q.r*.4,q.r*1.6,'#ffd27a5a');
      sprite('column_broken',q.x,q.y+q.r*.55,q.r/11*(.4+.6*up),0,1,1);ctx.globalAlpha=1;
    }
    const visible=g.enemies.filter(e=>e.hp>0&&Math.abs(e.x-cx)<worldW*.5+65&&Math.abs(e.y-cy)<worldH*.5+100).sort((a,b)=>a.y-b.y);
    for(const e of visible)puppet(e,t);
    power.action(g);hero(p,t);
    ctx.fillStyle='#1a1014';ctx.fillRect(p.x-11,p.y+16,22,3.2);
    ctx.fillStyle=p.hp/p.max<.25?'#ff4050':'#c8323c';ctx.fillRect(p.x-11,p.y+16,22*p.hp/p.max,3.2);
    const s=g.siege;
    if(s&&!s.eye.broken&&(Math.abs(s.eye.x-cx)>worldW*.5-24||Math.abs(s.eye.y-cy)>worldH*.5-24)){
      const a=Math.atan2(s.eye.y-p.y,s.eye.x-p.x),r=74+3*sin(t*9);
      label('!',p.x+cos(a)*r,p.y+sin(a)*r,'#ffb347',18);
      label(s.eye.name,p.x+cos(a)*(r-15),p.y+sin(a)*(r-15),s.eye.color,10);
    }
    if(g.boss&&g.boss.hp>0&&!visible.includes(g.boss)){
      const a=Math.atan2(g.boss.y-p.y,g.boss.x-p.x);
      label('◆',p.x+cos(a)*61,p.y+sin(a)*61,'#ef6c46',16);
    }
    ctx.setTransform(dpi,0,0,dpi,0,0);
    if(p.hurt>.38&&!reduce&&!(p.blockedUntil>t)){
      ctx.strokeStyle='#ff44334f';ctx.lineWidth=16;ctx.strokeRect(0,0,w,h);
    }
    if(stick){
      disk(stick.x,stick.y,44,'#06171b7f');ring(stick.x,stick.y,44,'#f7e4ae9c',1.5);
      disk(stick.x+stick.dx*33,stick.y+stick.dy*33,16,'#fbebc496');
    }
    if(g.down<5)compass(g);
  }
  function boat(t){
    const s=Math.min(w/230,h/265);
    ctx.setTransform(dpi*s,0,0,dpi*s,w*dpi*.5,h*dpi*.42);
    const span=w/s,ht=h/s;
    const sky=ctx.createLinearGradient(0,-ht/2,0,ht/2);
    sky.addColorStop(0,'#051a2b');sky.addColorStop(.62,'#33696a');sky.addColorStop(1,'#081e25');
    ctx.fillStyle=sky;ctx.fillRect(-span,-ht,span*2,2*ht);
    glow(54,-70,65,'#fef4bd70');disk(54,-70,23,'#fbebbd');
    for(let i=0;i<4;i++){
      const speed=(i+1)*13;
      ctx.fillStyle=['#1c4650','#19434b','#103639','#0b282e'][i];
      for(let x=-span/2;x<span/2;x+=3){
        const a=x+t*speed+i*97;
        let y=18+i*40-65*Math.sin(a*.016)-9*Math.cos(a*.1)-4*Math.sin(a*.5);
        ctx.fillRect(x,y,3.2,ht);
      }
      if(i>0)for(let j=0;j<16;j++){
        const x=((j*163-t*speed)%(span+50)+span+50)%(span+50)-span/2-25;
        sprite('pine_blue',x,20+i*40-65*sin((x+t*speed+i*97)*.016),i*.65);
      }
    }
    ctx.translate((1-Math.exp(-t*2.2))*69-69+Math.max(0,t-4)**2*74,5*sin(t*1.7));
    for(let i=0;i<26;i++){
      const a=13+i*7%36,r=(t*158+i*7)%200;
      line(-40-r,a,-58-r,a,'#acefdb70');
    }
    sprite('yanyue_m_down',-16,9,1.24);sprite('han_idle',19,16,1.17,t*2,1,1);
    sprite('cloud_boat',0,15,1.28,0,1,14/36);
    glow(-3,27,13,'#aaffbf95');ring(0,6,88,'#7cf7bf9a',1,pi*.92,turn+.25);
  }
  function intro(g,t){
    if(t<5.6){boat(t);return}
    const zoom=Math.min(w/233,h/268)*(1-.44*Math.min(1,Math.max(0,t-10)*.3));
    setWorld(0,-40+Math.max(0,t-12)*60,zoom);
    if(t>=10)eyes(g,t);
    const f=Math.max(0,Math.min(1,(t-6)/3.75));
    const pulse=Math.max(0,Math.min(1,(t-9.95)/1.6));
    for(let i=0;i<7;i++){
      const sign=i%2===0?1:-1;
      const x=sign*(150-108*f+i*6),y=-103+i*12;
      const r=Math.max(Math.hypot(x,y),(QZ.shieldRadius+28+i*6)*Math.sqrt(pulse)),a=Math.atan2(y,x);
      sprite('puppet_beast_walk',r*cos(a),r*sin(a),.85,t*9,-sign);
    }
    hero({x:-14,y:Math.max(0,t-12.8)*92,face:1,move:t>12.8,phase:t*8},t,.9);
    if(t<9.7)sprite('yanyue_m',16,-20-33*f,.98,t*6,1,1);
    else sprite('yanyue_m_down',17,-50,1);
    if(t>9.45&&t<10.3)sprite('fx_fire_big',14,-53,1.2,(t-9.45)*4.7);
    if(t>10){
      const r=QZ.shieldRadius*Math.sqrt(pulse);
      disk(0,0,r,'#6bffd125');ring(0,0,r,'#7aefce',2);
      star(g.eyes,'#edcf749b',1.7,2);
      for(let i=0;i<5;i++)sprite('talisman',r*.43*cos(i*turn/5+t),r*.43*sin(i*turn/5+t),1);
    }
  }
  function ending(g,t){
    const s=Math.min(w/248,h/300),e=g.boss;
    const cx=(g.p.x+e.x)/2,cy=(g.p.y+e.y)/2;
    const xrel=e.x-cx,yrel=e.y-cy;
    const z=Math.min(s,w/(Math.abs(xrel)*2+150),h/(Math.abs(yrel)*2+240));
    const f=Math.min(1,Math.max(0,(t-1.6)/2));
    const targetX=cx+xrel*f,targetY=cy+yrel*f;
    setWorld(targetX,targetY+22,z+(s-z)*f);
    if(t<.34){
      eyes(g,g.t);for(const a of g.enemies)if(a.hp>0)puppet(a,g.t);
    }
    if(t<3.5)hero(g.p,g.t);
    if(t<2){
      const x=e.x,y=e.y;
      for(let k=0;k<6;k++){
        let dy=-h/z;
        const xx=x+sin(k*22+t*6)*90,yy=y+dy;
        line(xx,yy,x,y,'#84c5ff99',2);
      }
      sprite('fx_thunder',x,y+22,1.85,Math.min(3,t*4),1,1);
      glow(x,y,110,'#dbffff'+(t<.6?'bd':'4e'));
      if(t>.4)for(let j=0;j<6;j++){
        const a=j*turn/6; sprite('fx_lightning',x+cos(a)*j*13,y+sin(a)*j*13,1.4,t*8+j);
      }
      ctx.fillStyle=reduce?'#edfcff39':'rgba(219,248,255,'+Math.max(0,.93-t*1.29)+')';
      ctx.fillRect(targetX-w/z,targetY-h/z,2*w/z,2*h/z);
    }
    if(t>=1.3){
      disk(e.x,e.y,39,'#021415bc',15);sprite('rock_pair',e.x+19,e.y-8,.92);
      if(t<8.7){glow(e.x,e.y,24,'#ffde79ab');sprite('bag',e.x,e.y,1.35)}
      if(t>=3.5){
        const d=Math.max(0,1-(t-3.5)/3.4);
        hero({x:e.x-27-d*61,y:e.y+8+18*d,face:1,move:d>0,phase:t*7},t,1.05);
      }
      if(t>=8.7){
        const y=e.y-26+sin(t*2)*3;glow(e.x+14,y,49,'#fbd56985');
        sprite('icon_qingyuan',e.x+14,y,1.28);label('大 衍 诀',e.x+14,y-33,'#ffe19b',13);
        for(let i=0;i<18;i++)disk(e.x+14+cos(i)*26,y+22-((i*31+t*14)%62),.9,'#ffe7a4');
      }
    }
  }
  return {init,icon,resize,home,battle,intro,ending,title,portrait:portraitArt};
})();
