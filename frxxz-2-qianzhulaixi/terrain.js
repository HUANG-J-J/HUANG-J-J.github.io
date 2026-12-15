'use strict';
// 同一份地形网格同时驱动可见台阶、碰撞、视线和追踪。高台只从南北石阶进入。
const Valley=(()=>{
  const C=16,H=70,N=H*2,total=N*N;
  const levels=new Int8Array(total),slopes=new Int8Array(total),valid=new Uint8Array(total);
  const cells=[],links=new Uint8Array(total),dirs=[1,-1,N,-N];
  const cell=(x,y)=>Math.floor(x/C)+H+(Math.floor(y/C)+H)*N;
  const X=i=>(i%N-H+.5)*C,Y=i=>(Math.floor(i/N)-H+.5)*C;
  // 前两处靠近山门和南路。各处阶口错开，丘顶保留足够的横移空间。
  const terraces=[
    [-7,-13,14,8,7,7,'jade'],[-11,29,22,12,11,15,'forest'],
    [28,-9,16,15,5,10,'marsh'],[-45,-8,16,18,10,5,'rock'],
    [-12,-52,24,15,8,15,'rock'],[16,-41,15,13,7,8,'forest'],
    [-35,-42,15,15,5,9,'rock'],[-39,22,16,13,7,11,'marsh'],
    [23,22,16,14,11,5,'forest'],[-18,47,21,12,12,6,'forest']
  ].map(([x,y,w,h,a,b,kind],i)=>({x:x*C,y:y*C,w:w*C,h:h*C,a:(x+a)*C,b:(x+b)*C,kind,id:i+1}));
  for(let i=0;i<total;i++)valid[i]=+(Math.hypot(X(i),Y(i))<1092);
  for(const m of terraces){
    for(let j=0;j<m.h/C;j++){
      const trim=Math.min(j,m.h/C-1-j)<2?2:0;
      for(let k=trim;k<m.w/C-trim;k++){
        const x=m.x+k*C,y=m.y+j*C,i=cell(x,y);
        levels[i]=m.id;cells.push({x,y,i});
      }
    }
    for(const s of [-1,1]){
      const x=s===1?m.b:m.a,y=s===1?m.y+m.h:m.y-2*C;
      for(let j=0;j<2;j++)for(let k=-2;k<2;k++)slopes[cell(x+k*C,y+j*C)]=m.id;
    }
  }
  // 南侧两格是看得见的崖面。出生点和落在壁上的物品吸附到最近的崖脚。
  const face=new Uint8Array(total);
  for(const {i} of cells)if(!levels[i+N]&&!slopes[i+N]){
    for(let j=1;j<=2;j++)if(!slopes[i+N*j]){valid[i+N*j]=0;face[i+N*j]=1}
  }
  function settle(o){
    let i=cell(o.x,o.y);
    while(face[i]){o.y=Y(i+N);i+=N}
    return o;
  }
  function connected(i,j){
    if(i===j)return true;
    if(!valid[i]||!valid[j])return false;
    if(slopes[i]||slopes[j]){
      if(slopes[i]===slopes[j])return true;
      const s=slopes[i]||slopes[j],other=slopes[i]?j:i;
      return Math.abs(i-j)===N&&(levels[other]===0||levels[other]===s);
    }
    return levels[i]===levels[j];
  }
  for(let i=0;i<total;i++){
    if(!valid[i])continue;
    for(let j=0;j<4;j++)if(connected(i,i+dirs[j]))links[i]|=1<<j;
  }
  function clear(x,y,bx,by){
    const n=Math.ceil(Math.max(Math.abs(bx-x),Math.abs(by-y))/7);
    let prev=cell(x,y);
    for(let k=1;k<=n;k++){
      const i=cell(x+(bx-x)*k/n,y+(by-y)*k/n);
      if(i===prev)continue;
      if(Math.abs(i-prev)>1&&Math.abs(i-prev)!==N){
        const side=prev+(i%N-prev%N),other=i-(side-prev);
        if(!connected(prev,side)||!connected(prev,other)||!connected(side,i)||!connected(other,i))return false;
      }else if(!connected(prev,i))return false;
      prev=i;
    }
    return true;
  }
  function move(o,x,y){
    const dx=o.x-x,dy=o.y-y,n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/7));
    let stop=false;
    for(let j=0;j<n;j++){
      const u=x+dx/n,v=y+dy/n;
      if(connected(cell(x,y),cell(u,y)))x=u;else stop=true;
      if(connected(cell(x,y),cell(x,v)))y=v;else stop=true;
    }
    o.x=x;o.y=y;
    return stop;
  }
  function flow(g){
    const target=cell(g.p.x,g.p.y);
    if(g.mapFlow?.target===target)return g.mapFlow.cost;
    if(!g.mapFlow)g.mapFlow={cost:new Int16Array(total),queue:new Int32Array(total)};
    const {cost,queue}=g.mapFlow;g.mapFlow.target=target;
    cost.fill(-1);cost[target]=0;queue[0]=target;
    let count=1;
    for(let k=0;k<count;k++){
      const i=queue[k];
      for(let j=0;j<4;j++){
        const u=i+dirs[j];if(!(links[i]&(1<<j))||cost[u]>=0)continue;
        cost[u]=cost[i]+1;queue[count++]=u;
      }
    }
    return cost;
  }
  function steer(g,e,dir){
    const p=g.p;
    if(!e.stuck&&!(g.t>=e.checkTerrain)&&e.terrainAim!=null)return e.terrainAim;
    if(e.stuck||!e.checkTerrain||g.t>=e.checkTerrain){
      e.checkTerrain=g.t+.15;
      if(e.stuck||!clear(e.x,e.y,p.x,p.y))e.findPathUntil=g.t+.3;
      e.stuck=false;e.terrainAim=null;
    }
    if(!(e.findPathUntil>g.t))return dir;
    const cost=flow(g);let i=cell(e.x,e.y),start=i;
    for(let k=0;k<4&&cost[i]>1;k++){
      let u=i,best=Infinity;
      for(let j=0;j<4;j++){
        const v=i+dirs[j];
        if(!(links[i]&(1<<j))||cost[v]<0||cost[v]>=cost[i])continue;
        const d=(X(v)-p.x)**2+(Y(v)-p.y)**2;
        if(d<best){u=v;best=d}
      }
      if(u===i||!clear(e.x,e.y,X(u),Y(u)))break;
      i=u;
    }
    if(i===start)return dir;
    if(e.pack)e.pack.broken=true;
    e.terrainAim=Math.atan2(Y(i)-e.y,X(i)-e.x);
    return e.terrainAim;
  }
  return {settle,face,terraces,cells,cell,X,Y,C,levels,slopes,connected,clear,move,steer,flow,
    level:(o)=>levels[cell(o.x,o.y)]||0,onStep:(o)=>slopes[cell(o.x,o.y)]||0};
})();
if(typeof module!=='undefined')module.exports=Valley;
