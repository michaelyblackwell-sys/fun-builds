// The machine, drawn on a canvas. left = 1 just wound, 0 = stopped. size 'L' is 500 by 525 units, 'S' 500 by 500.
// Without `live` it is a still, with the swing shown as light and pale keys. The window draws it live, in three parts
// so that only what moves is drawn again: live = {part: 'back' | 'key' | 'front', angle, speed, alive}.
function paintMachine(q,left,turn,size,live){
 const L=size==='L',W=500,H=L?525:500,TAU=Math.PI*2,run=left>0,warm=live?live.alive*(.3+.7*left):run?.3+.7*left:0,part=p=>!live||live.part===p;
 const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),mix=(a,b,t)=>{a=hex(a);b=hex(b);return'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*t).toString(16).padStart(2,'0')).join('')};
 const g=(day,rest)=>mix(rest,day,warm);                                  // gold by day, cool old brass at rest
 const hi=g('#fff3c4','#b3b596'),mid=g('#eebb3f','#837c55'),low=g('#b27a1b','#4b4b39'),deep=g('#6d430c','#27312b'),ink=mix('#07181b','#0b2d30',warm);
 const metal=(x,y,r)=>{const m=q.createLinearGradient(x-r*.7,y-r*.8,x+r*.7,y+r*.8);m.addColorStop(0,hi);m.addColorStop(.38,mid);m.addColorStop(1,low);return m};
 const disc=(x,y,r,f)=>{q.beginPath();q.arc(x,y,r,0,TAU);q.fillStyle=f;q.fill()};
 const ring=(x,y,r,w,f)=>{q.beginPath();q.arc(x,y,r,0,TAU);q.strokeStyle=f;q.lineWidth=w;q.stroke()};
 const shade=(b,y,a=.45)=>{const t=q.getTransform().a;q.shadowColor=`rgba(1,12,14,${a})`;q.shadowBlur=b*t;q.shadowOffsetY=y*t},clear=()=>{q.shadowColor='transparent';q.shadowBlur=0;q.shadowOffsetY=0};
 const cx=250,cy=L?186:172,R=L?112:124,amp=(L?.6:.62)*left,rod=L?226:222,arc=L?272:282;

 // the room, and the light the machine gives
 let b;if(part('back')){b=q.createRadialGradient(cx,cy,20,cx,cy+60,430);b.addColorStop(0,mix('#143338','#2f7b77',warm));b.addColorStop(.55,mix('#0d2529','#1a5353',warm));b.addColorStop(1,mix('#081a1e','#0e3438',warm));q.fillStyle=b;q.fillRect(-60,-60,W+120,H+120);
 if(run){b=q.createRadialGradient(cx,cy,R*.6,cx,cy,R*2.5);b.addColorStop(0,`rgba(255,196,84,${.5*warm})`);b.addColorStop(.45,`rgba(255,180,70,${.17*warm})`);b.addColorStop(1,'rgba(255,170,60,0)');q.fillStyle=b;q.fillRect(-60,-60,W+120,H+120)}}

 const gear=(x,y,r,n,h,a,w)=>{                                            // teeth and rim as one shape with a hole
  q.beginPath();for(let i=0;i<n;i++){const t=a+i*TAU/n,p=TAU/n;q.arc(x,y,r-h,t-p*.5,t-p*.3);q.arc(x,y,r,t-p*.17,t+p*.17);q.arc(x,y,r-h,t+p*.3,t+p*.5)}q.closePath();
  q.moveTo(x+r-h-w,y);q.arc(x,y,r-h-w,0,TAU,true);shade(9,5);q.fillStyle=metal(x,y,r);q.fill();clear();
  q.lineWidth=1.6;q.strokeStyle=deep;q.globalAlpha=.55;q.stroke();q.globalAlpha=1;ring(x,y,r-h-w*.5,1.6,low);ring(x,y,r-h-w+1.4,2,hi)};
 const spoked=(x,y,r,n,h,a,arms)=>{const w=r*.2;
  q.save();q.translate(x,y);q.rotate(a);shade(7,4);q.fillStyle=metal(0,0,r);for(let i=0;i<arms;i++){q.rotate(TAU/arms);q.beginPath();q.moveTo(-r*.09,0);q.lineTo(-r*.06,-(r-h-w*.6));q.lineTo(r*.06,-(r-h-w*.6));q.lineTo(r*.09,0);q.fill()}clear();q.restore();
  gear(x,y,r,n,h,a,w);disc(x,y,r*.22,metal(x,y,r*.22));ring(x,y,r*.22,1.4,deep);disc(x,y,r*.09,deep)};

 // two wheels it drives, behind; the teeth of all three keep the same pitch so they meet
 const n=24,h=L?13:17,pitch=(R+13-h/2)/n,main=turn*TAU/n;
 const side=(ang,m,arms)=>{const r=pitch*m+h/2,d=pitch*(n+m),x=cx+Math.cos(ang)*d,y=cy+Math.sin(ang)*d;spoked(x,y,r,m,h,ang+Math.PI+Math.PI/m-(main-ang)*n/m,arms)};
 if(L&&part('back')){side(-2.62,14,4);side(-.18,11,3)}                                  // the small one is all wheel, so it reads from across the room

 // the swing: light where it passes, then the key itself, at one end of its swing
 const key=(a,alpha,ghost)=>{q.save();q.globalAlpha=alpha;q.translate(cx,cy);q.rotate(a);const s=L?1:1.4,y=rod;
  const body=()=>{q.beginPath();q.roundRect(-4.5*s,40,9*s,y-40-14*s,3);q.fill();q.beginPath();q.roundRect(-11*s,y-30*s,22*s,11*s,4*s);q.fill();
   for(const d of[-1,1]){q.beginPath();q.arc(d*20*s,y+4*s,20.5*s,0,TAU);q.arc(d*20*s,y+4*s,9.5*s,0,TAU,true);q.fill()}q.beginPath();q.roundRect(-8*s,y-24*s,16*s,37*s,6*s);q.fill()};
  if(ghost){q.fillStyle='#ffd67a';body()}
  else{shade(9,6);q.fillStyle=metal(0,y,34*s);body();clear();q.globalAlpha=.6;for(const d of[-1,1]){ring(d*20*s,y+4*s,9.5*s,1.6,deep);q.beginPath();q.arc(d*20*s,y+4*s,17*s,Math.PI*1.05,Math.PI*1.6);q.lineWidth=2.6*s;q.strokeStyle=hi;q.stroke()}}
  q.restore()};
 const sideNow=turn%2?-1:1,at=live?live.angle:run?amp*sideNow:0;                           // canvas angle: positive swings to the left
 const fan=(from,to,a,z)=>{if(to-from<.002)return;q.save();q.globalCompositeOperation='screen';q.beginPath();q.moveTo(cx,cy);q.arc(cx,cy,rod+(L?28:36),from,to);q.closePath();   // live light, from alpha a to alpha z
  const g=q.createConicGradient(from-1e-3,cx,cy);g.addColorStop(0,`rgba(255,178,58,${a})`);g.addColorStop((to-from)/TAU,`rgba(255,178,58,${z})`);q.fillStyle=g;q.fill();q.restore()};
 if(live){const down=Math.PI/2,s=(.3+.32*left)*live.alive;
  if(live.part==='back')fan(down-amp*live.alive,down+amp*live.alive,s*.4,s*.4);
  if(live.part==='key'){const v=live.speed,back=Math.min(Math.abs(v)*amp*.95,amp*live.alive+at*Math.sign(v));      // a trail behind the key, longest where it is fastest
   if(v>0)fan(down+at-back,down+at,0,s*.75);else fan(down+at,down+at+back,s*.75,0)}}
 else if(run){q.save();q.globalCompositeOperation='screen';q.beginPath();q.moveTo(cx,cy);q.arc(cx,cy,rod+(L?28:36),Math.PI/2-amp,Math.PI/2+amp);q.closePath();
  const from=Math.PI/2-amp,span=2*amp/TAU,near=sideNow<0?0:span,sweep=q.createConicGradient(from-1e-3,cx,cy),s=.3+.32*left;                 // brightest behind the key, fading back along the swing
  sweep.addColorStop(near,`rgba(255,178,58,${s})`);sweep.addColorStop(span-near,`rgba(255,178,58,${s*.22})`);q.fillStyle=sweep;q.fill();q.restore();
  for(let i=3;i>0;i--)key(at*(1-i/4*2),[0,.3,.17,.09][i]*(.55+.45*left),true)}
 if(part('key'))key(at,1,false);

 // the gauge: beads that go out as the swing gets smaller, from both ends to the middle
 const m=L?12:6;if(part('back'))for(let i=-m;i<=m;i++){const a=Math.PI/2+i/m*(L?.6:.62),x=cx+Math.cos(a)*arc,y=cy+Math.sin(a)*arc,lit=run?Math.max(0,Math.min(1,left*m-Math.abs(i)+1))*(live?live.alive:1):0,r=(L?4.6:9)*(i?1:1.3);
  disc(x,y,r,mix('#1c3a3d','#0c3033',warm));ring(x,y,r,L?1.3:2,mix('#3f5e5c','#2e6664',warm));
  if(lit){q.globalAlpha=lit;const t=q.getTransform().a;q.shadowColor='rgba(255,190,80,.9)';q.shadowBlur=(L?9:14)*t;disc(x,y,r,'#ffd978');clear();q.globalAlpha=1}}

 // the great wheel with its spring: wound tight around the middle, slack against the wall
 if(!part('front'))return;
 disc(cx,cy,R-8,ink);b=q.createRadialGradient(cx,cy,4,cx,cy,R);b.addColorStop(0,`rgba(255,180,70,${.55*warm})`);b.addColorStop(1,'rgba(255,150,40,0)');disc(cx,cy,R-8,b);
 const well=R-(L?19:22),r0=L?17:21,turns=5.2+4.6*left,steps=900,E=t=>t*t*(3-2*t);
 q.beginPath();for(let i=0;i<=steps;i++){const u=i/steps,tight=r0+(well-r0)*.5*Math.min(1,u/.9)+(u>.9?(well-r0)*.5*E((u-.9)/.1):0),slack=r0+(well-r0)*.56*E(Math.min(1,u/.2))+(well-r0)*.44*u,r=tight*left+slack*(1-left),a=main+Math.PI*.2+u*turns*TAU-turns*TAU;q[i?'lineTo':'moveTo'](cx+Math.cos(a)*r,cy+Math.sin(a)*r)}
 q.lineJoin='round';q.lineWidth=L?4.4:5.4;q.strokeStyle=deep;q.stroke();q.lineWidth=L?2.5:3.2;q.strokeStyle=metal(cx,cy,well);q.stroke();
 gear(cx,cy,R+13,n,h,main,L?17:20);
 for(let i=0;i<6;i++){const a=main+(i+.5)*TAU/6,r=R+13-h-(L?8.5:10);disc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,L?3.4:4.4,deep);disc(cx+Math.cos(a)*r-.7,cy+Math.sin(a)*r-.9,L?2.2:3,hi)}
 shade(6,3);disc(cx,cy,r0+2,metal(cx,cy,r0));clear();ring(cx,cy,r0+2,1.5,deep);q.save();q.translate(cx,cy);q.rotate(main);q.fillStyle=deep;const k=r0*.95;q.fillRect(-k/2,-k/2,k,k);q.restore();
}
