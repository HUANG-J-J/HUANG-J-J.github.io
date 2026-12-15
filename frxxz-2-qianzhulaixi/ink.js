'use strict';
// 以《血色禁地》的画布网格、字模和硬边描线为基准。只为二代新美术建立显示缓存。
const Ink=(()=>{
  const DIGITS = [
    ['xxx', 'x.x', 'x.x', 'x.x', 'xxx'], ['.x.', 'xx.', '.x.', '.x.', 'xxx'], ['xxx', '..x', 'xxx', 'x..', 'xxx'], ['xxx', '..x', 'xxx', '..x', 'xxx'], ['x.x', 'x.x', 'xxx', '..x', '..x'],
    ['xxx', 'x..', 'xxx', '..x', 'xxx'], ['xxx', 'x..', 'xxx', 'x.x', 'xxx'], ['xxx', '..x', '..x', '..x', '..x'], ['xxx', 'x.x', 'xxx', 'x.x', 'xxx'], ['xxx', 'x.x', 'xxx', '..x', 'xxx']];
  const outline='#1a1418';
  const glyphs={};
  function number(c,value,x,y,crit=false){
    const text=String(value),color=text[0]==='+'?'#86de87':crit?'#ffd040':'#ffffff';
    // 1 代字面 3×5，四邻域 1 点描边，字距 4。宽屏同人物一起等比例放大。
    if(!glyphs[color]){
      const film=document.createElement('canvas');film.width=55;film.height=7;
      const pen=film.getContext('2d');
      [...DIGITS,['...','.x.','xxx','.x.','...']].forEach((rows,id)=>{
        for(const back of [true,false]){
          pen.fillStyle=back?outline:color;
          rows.forEach((row,j)=>{for(let k=0;k<3;k++)if(row[k]==='x'){
            const a=5*id+k+1,b=j+1;
            if(back){pen.fillRect(a-1,b,3,1);pen.fillRect(a,b-1,1,3)}
            else pen.fillRect(a,b,1,1);
          }});
        }
      });
      glyphs[color]=film;
    }
    let left=Math.round(x-text.length*3-1),top=Math.round(y-5);
    for(const ch of text){
      const col=ch==='+'?10:Number(ch);
      if(Number.isInteger(col))c.drawImage(glyphs[color],col*5,0,5,7,left,top,8,11);
      left+=6;
    }
  }
  // 限制新图的色阶。轮廓和底色故意压暗，让敌弹和预警比装甲亮。
  const hues={
    brass:'251921 493032 794530 a46738 cc914c e9bc70 f5df9d',
    red:'2c1721 522329 882d29 b3442f cf6135 e58552 f5c07e',
    sage:'142124 273a35 40553d 607246 7e995a abc379 d0dc98',
    jade:'10242a 1c423e 25604b 3c8566 6bb58e a0dbb0 e1edc8',
    steel:'191823 313040 4c4853 696374 8d8690 b7aa9e ded1b6',
    aqua:'171d31 273450 35527a 4e799d 6d98ac a2c3c8 d8e0d0',
    violet:'24162d 40213d 653459 834a74 a86292 ca8eac e2bfd0',
    cut:'193439 245952 33836b 57ac86 81cfaa b1ecc8 ecffe3',
    ice:'152638 254760 3e6991 568cb6 7ebcd9 b1d8e2 e5fafa',
    flare:'451a22 762824 aa3926 d75921 f18725 f9c350 fff4bb',
    gold:'422023 783921 ad5e24 cf842c e8ab48 f8d479 fff2b6',
    poison:'2a1534 451c4a 652664 8b3c87 ae56a4 d584c9 eab6d6'
  };
  for(const key in hues)hues[key]=hues[key].split(' ').map(hex=>{
    const n=parseInt(hex,16);return [n>>16,n>>8&255,n&255];
  });
  function pick(r,g,b,fx){
    const high=Math.max(r,g,b),low=Math.min(r,g,b);
    if(high<46)return hues.steel[0];
    if(high-low<22)return (fx?hues.ice:hues.steel)[high<74?1:high<106?2:high<151?3:high<196?4:high<231?5:6];
    let hue;
    if(g>r&&g>=b)hue=b<g*.65?'sage':fx?'cut':'jade';
    else if(b>r&&b>g)hue=g>r*1.12?(fx?'ice':'aqua'):(fx?'poison':'violet');
    else if(r>b&&g<b*.86)hue=fx?'poison':'violet';
    else if(g<r*.49)hue=fx?'flare':'red';
    else hue=fx?'gold':'brass';
    const l=.25*r+.43*g+.12*b+.2*high;
    return hues[hue][l<47?0:l<74?1:l<104?2:l<139?3:l<182?4:l<220?5:6];
  }
  function strip(source,a,w,h,fx){
    // 取样和色阶归并仅在载入时做一次。画面里逐帧只读同一张小帧条。
    const film=document.createElement('canvas'),pad=fx?0:1;
    const W=w+2*pad,H=h+2*pad;
    film.width=W*a.n;film.height=H;
    const c=film.getContext('2d',{willReadFrequently:true});c.imageSmoothingEnabled=false;
    for(let i=0;i<a.n;i++)c.drawImage(source,a.x+i*a.w,a.y,a.w,a.h,i*W+pad,pad,w,h);
    const px=c.getImageData(0,0,film.width,H),d=px.data;
    const solid=new Uint8Array(d.length/4);
    for(let i=0;i<d.length;i+=4){
      const opacity=d[i+3];
      if(opacity<(fx?94:100)){d[i+3]=0;continue}
      const rgb=pick(d[i],d[i+1],d[i+2],fx);
      d[i]=rgb[0];d[i+1]=rgb[1];d[i+2]=rgb[2];
      d[i+3]=fx&&opacity<162?159:255;
      solid[i/4]=1;
    }
    if(!fx){
      const stride=film.width;
      for(let i=0;i<solid.length;i++){
        if(!solid[i]&&(solid[i-1]||solid[i+1]||solid[i-stride]||solid[i+stride])){
          d[4*i]=26;d[4*i+1]=20;d[4*i+2]=24;d[4*i+3]=255;
        }
      }
    }
    c.putImageData(px,0,0);
    return {film,w:W,h:H,n:a.n};
  }
  function battleSprites(sheet,assets){
    const cache={};
    for(const [key,a] of Object.entries(assets)){
      if(!key.startsWith('puppet_'))continue;
      const k=key.slice(7),ratio=k==='lion'?.85:['crab','weaver','sentinel'].includes(k)?.81:.77;
      cache[key]=strip(sheet,a,Math.round(a.w*ratio),Math.round(a.h*ratio),false);
    }
    return cache;
  }
  function spells(sheet,frames){
    const cache={};
    const sizes={jade_cut:42,jade_domain:72,claw:32,twin_dragons:56,plume:40,venom:38,spark:14,gold_blade:21,
      metal:72,water:80,wood:80,fire:38,earth:77,union:76,ray:86,quake:57,rupture:96,fault:40,relay:48,seal:20};
    for(const [key,width] of Object.entries(sizes)){
      const a=frames[key];
      cache[key]=strip(sheet,a,width,Math.round(a.h*width/a.w),true);
    }
    return cache;
  }

  // 用整像素短横线组成光点和圆环。坐标先投到低分辨率画布，避开缩放和旋转插值。
  function disk(c,x,y,r,color,ry=r){
    const m=c.getTransform(),s=Math.hypot(m.a,m.b);
    const u=Math.round(m.a*x+m.c*y+m.e),v=Math.round(m.b*x+m.d*y+m.f);
    const w=Math.max(0,Math.round(s*r)),h=Math.max(0,Math.round(s*ry));
    c.save();c.resetTransform();c.fillStyle=color;
    for(let j=-h;j<=h;j++){
      const l=Math.round(w*Math.sqrt(1-j*j/(h*h||1)));
      c.fillRect(u-l,v+j,2*l+1,1);
    }
    c.restore();
  }
  function line(c,x,y,ex,ey,color,size=1){
    const m=c.getTransform(),s=Math.hypot(m.a,m.b);
    const x0=Math.round(x*m.a+y*m.c+m.e),y0=Math.round(x*m.b+y*m.d+m.f);
    const dx=Math.round(ex*m.a+ey*m.c+m.e)-x0,dy=Math.round(ex*m.b+ey*m.d+m.f)-y0;
    const n=Math.max(Math.abs(dx),Math.abs(dy)),k=Math.max(1,Math.round(s*size));
    c.save();c.resetTransform();c.fillStyle=color;
    // 一次填充，防止半透明宽线在像素重叠处加深。
    if(k>5){
      c.lineWidth=k;c.strokeStyle=color;c.beginPath();c.moveTo(x0,y0);c.lineTo(x0+dx,y0+dy);c.stroke();
    }else{
      const hor=Math.abs(dx)>=Math.abs(dy),pad=(k/2)|0;
      const span=Math.max(1,Math.round(k*Math.hypot(dx,dy)/(n||1)));
      let run=0,last=0;
      for(let i=1;i<=n+1;i++){
        const j=Math.round((hor?dy:dx)*i/(n||1));
        if(i===n+1||j!==last){
          const d=hor?dx:dy,u=d<0?1-i:run;
          if(hor)c.fillRect(x0+u,y0+last-pad,i-run,span);
          else c.fillRect(x0+last-pad,y0+u,span,i-run);
          last=j;run=i;
        }
      }
    }
    c.restore();
  }
  function ring(c,x,y,r,color,size=1,start=0,end=Math.PI*2){
    if(r<.5||end<=start)return;
    const m=c.getTransform(),s=Math.hypot(m.a,m.b),a=start+Math.atan2(m.b,m.a);
    const u=Math.round(m.a*x+m.c*y+m.e),v=Math.round(m.b*x+m.d*y+m.f);
    const rad=Math.round(r*s),len=end-start,thick=Math.max(1,Math.round(size*s));
    c.save();c.resetTransform();c.fillStyle=color;
    if(len>=Math.PI*2-.0001){
      const outer=rad+thick/2,inner=Math.max(0,outer-thick);
      for(let j=-Math.floor(outer);j<=Math.floor(outer);j++){
        const b=Math.floor(Math.sqrt(outer**2-j*j));
        const d=Math.abs(j)>=inner?0:Math.ceil(Math.sqrt(inner**2-j*j));
        if(!d)c.fillRect(u-b,v+j,2*b+1,1);
        else if(d<=b){c.fillRect(u-b,v+j,b-d+1,1);c.fillRect(u+d,v+j,b-d+1,1)}
      }
    }else{
      const n=Math.max(1,Math.ceil(len*rad*1.2));
      c.beginPath();
      for(let i=0;i<=n;i++){
        const b=a+len*i/n;
        c.rect(u+Math.round(rad*Math.cos(b))-(thick>>1),v+Math.round(rad*Math.sin(b))-(thick>>1),thick,thick);
      }
      c.fill();
    }
    c.restore();
  }
  function glow(c,x,y,r,col){
    const f=col.length===9?parseInt(col.slice(-2),16)/255:1;
    c.save();c.globalCompositeOperation='lighter';
    const a=c.globalAlpha*f;
    c.globalAlpha=a*.16;disk(c,x,y,r*.72,col.slice(0,7));
    c.globalAlpha=a*.32;disk(c,x,y,r*.4,col.slice(0,7));c.restore();
  }
  return {number,disk,line,ring,glow,battleSprites,spells};
})();
