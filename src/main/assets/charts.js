const fmt=n=>n==null?'—':String(Math.round(n*10)/10);
function draw(rows,m,values,limit,selected,sorted,theme){
 const canvas=$('chart'),c=canvas.getContext('2d'),ink=theme[5],bg=theme[4],accent=theme[3];
 c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,380,330);
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 const dot=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()};
 const text=(str,x,y,size=13,col=ink)=>{c.fillStyle=col;c.font=`600 ${size}px monospace`;c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y)};
 const path=(pts,col,width=1,fill=null)=>{c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);if(fill){c.fillStyle=fill;c.fill()}c.strokeStyle=col;c.lineWidth=width;c.stroke()};
 const head=(value,unit,label)=>{$('headline').innerHTML=`<strong>${value}<small> ${unit}</small></strong><span>${label}</span>`};
 const hint=str=>$('caption').textContent=str;
 const n=rows.length,last=rows[n-1],pick=rows.find(r=>r.n===selected)||last;
 const max=Math.max(1,...values),scale=Math.max(10,Math.ceil(max/8)*8);
 const chartIndex=rows.indexOf(pick);
 head(fmt(last?.a),'ms',last?`第 ${last.n} 包${last.a==null?' · 超时':''}`:'当前延迟');hint(theme[1]);
 if(!n&&![6,11].includes(m)){
  for(let i=0;i<24;i++){
   if(m===2){const t=i*Math.PI/12;dot(190+95*Math.cos(t),125+95*Math.sin(t),4,ink+'99')}
   else if(m===10){rect(i%4*95+3,Math.floor(i/4)*55+3,89,49,ink+'15')}
   else rect(14+i*15,116,6,18,ink+'55');
  }
  text(theme[1],190,m===10?165:84,17);hint('点击下方开始检测 · 点击左上角切换主题');return;
 }
 if(m===0){
  rows.forEach(({a},i)=>{
   const y=80+i*138/Math.max(1,n-1),pts=[];
   for(let x=0;x<=380;x+=2){const z=(x-22-336*a/scale)/20;pts.push([x,y-(a==null?0:72*Math.exp(-z*z/2)+3*Math.sin(x/13+i))])}
   path(pts,i===n-1?ink:`hsl(${221-34*i/n},95%,60%)`,i===n-1?2.5:1.4,'#082456ee');
  });
  for(let j=0;j<5;j++)text(fmt(j*scale/4),22+j*84,238);
  hint('横轴为延迟（ms） · 最下方为最新回复');
 }else if(m===1){
  for(let j=0;j<=4;j++)text(fmt(scale*j/4),64+j*69,12);
  [...rows].reverse().forEach(({a,n},i)=>{const y=30+i*9.25;if(!i)rect(0,y-6,380,12,ink);
   for(const x of [10,370])dot(x,y,3,'#fff');if(i%4===0)text(n,35,y,10,i?ink:bg);
   if(a!=null)dot(64+a/scale*276,y,4,i?ink:bg);else text('×',350,y,11,'#BD351B');
  });hint('孔位越靠右延迟越高 · 最新回复在首行');
 }else if(m===2){
  for(let j=0;j<120;j++){
   const a=rows[n-1-(Math.floor((j+2)/5)%24)*1]?.a;
   const t=-j*Math.PI/60-Math.PI/2,p=r=>[190+Math.cos(t)*r,125+Math.sin(t)*r];
   path([p(68),p(115)],'#224539',2);
   if(a!=null)path([p(68),p(70+44*a/max)],j<3||j>117?'#FFFFFF':`hsl(${90+j*.55},78%,65%)`,2.5);
  }
  text(fmt(last.a),190,120,32,'#FFFFFF');text('ms',190,150,14);head('','', '');hint('12 点方向为最新回复 · 刻线越长延迟越高');
 }else if(m===3){
  for(const r of rows){if(r.a==null)continue;const w=334*r.a/scale;const pts=[];
   for(let j=0;j<=100;j++)pts.push([22+w*j/100,218-185*w/334*Math.sin(Math.PI*j/100)]);
   path(pts,r===last?ink:ink+'52',r===last?4:1.3);dot(22+w,218,4,ink);
  }path([[22,218],[356,218]],ink);for(let j=0;j<5;j++)text(fmt(j*scale/4),22+83.5*j,237);hint('从左侧发出 · 落点为往返时间（ms）');
 }else if(m===4||m===9){
  const low=Math.floor(Math.min(max,...values)),step=Math.max(1,Math.ceil((Math.floor(max)-low+1)/6));
  const bins=Array.from({length:6},(_,i)=>({low:low+i*step,count:0}));
  values.forEach(v=>bins[Math.floor((v-low)/step)].count++);
  const peak=Math.max(...bins.map(b=>b.count)),winner=bins.find(b=>b.count===peak);
  if(sorted&&m===9)bins.sort((x,y)=>y.count-x.count);
  head(peak?winner.low+'–'+(winner.low+step-1):'—','ms',`最集中 · ${peak} 包`);
  bins.forEach((bin,i)=>{const col=bin===winner?ink:accent,label=step===1?bin.low:`${bin.low}–${bin.low+step-1}`;
   if(m===9){text(label,45,24+i*40,13,accent);for(let j=0;j<bin.count;j++)rect(99+j*232/peak,9+i*40,232/peak-2,29,col);text(bin.count,356,24+i*40,17,col)}
   else {const x=9+i*62,y=214-6*i,h=Math.min(23,150/Math.max(1,peak));
    for(let j=0;j<bin.count;j++){const v=y-j*h;path([[x,v],[x+34,v-8],[x+48,v],[x+48,v-h],[x+34,v-h-8],[x,v-h],[x,v]],bg,1,col);path([[x,v-h],[x+13,v-h+7],[x+48,v-h]],bg,1,'#9DB6FF')}
    text(label,x+24,y+20,11);text(bin.count,x+24,y-bin.count*h-20,14);
   }
  });hint(m===4?'按整毫秒分组 · 每块代表一个回复':sorted?'点击恢复延迟顺序':'点击按频次排序');
 }else if(m===5){
  const points=rows.map((r,i)=>[30+((Math.floor(i/8)%2)?7-i%8:i%8)*45,202-Math.floor(i/8)*73]);path(points,'#8976BE',1.5);
  rows.forEach(({a},i)=>{const [x,y]=points[i];if(a==null)text('×',x,y);else{const r=6+12*a/max;dot(x,y,r+1,'#FFFFFF');dot(x,y,r,i===n-1?ink:i<8?'#55BC97':'#A788D8')}});hint('气泡越大延迟越高 · 深紫为最新回复');
 }else if(m===6||m===11){
  const top=Math.max(40,Math.ceil(max/10)*10);canvas.dataset.scale=top;
  const y=v=>224-200*v/top,Y=y(limit),ok=values.filter(v=>v<=limit).length;
  if(m===6){head(`${ok} / ${n}`,'包达标',`${values.length-ok} 个超限`);
   rows.forEach(({a},i)=>{if(a!=null){rect(42+i*11.3,y(Math.min(limit,a)),8,224-y(Math.min(limit,a)),ink);if(a>limit)rect(42+i*11.3,y(a),8,Y-y(a),'#C9512A')}});
  }else{head(n?Math.round(100*ok/n)+'%':'—','达标',`${ok} / ${n} 包在预算内`);rect(0,Y,380,250-Y,ink)}
  for(let i=0;i<=4;i++){let v=top*i/4;text(fmt(v),21,y(v),11,m===11&&y(v)>Y?'#fff':ink)}
  rect(34,Y-1,335,2,accent);rect(310,Y-20,68,40,m===11?'#DFFF73':'#123178');text('↕ '+limit,344,Y,15,m===11?ink:'#fff');hint(`上下拖动调整上限 · ${limit} ms · 超时计为未达标`);
 }else if(m===7||m===12){
  const diff=r=>r.a==null||r.b==null?null:r.b-r.a;
  const d=diff(pick),colorB=m===7?'#C8BBFF':'#F15532';
  if(m===7){head(d==null?'超时':d===0?'持平':`${d>0?'A':'B'} 快 ${fmt(Math.abs(d))}`,d?'ms':'',`第 ${pick.n} 轮`);
   const tilt=d?Math.sign(d)*Math.min(48,10+Math.abs(d)*2):0;
   path([[190,91],[166,164],[214,164],[190,91]],'#72586B',2,'#72586B');path([[69,91-tilt],[311,91+tilt]],'#FFF3E7',4);
   for(let i=0;i<2;i++){const x=i?311:69,y=91+(i?tilt:-tilt),color=i?colorB:ink;path([[x-45,y+34],[x,y],[x+45,y+34]],color,2);rect(x-56,y+34,112,39,color);text(`${i?'B':'A'} ${fmt(i?pick.b:pick.a)} ms`,x,y+54,15,bg)}
   rows.forEach((r,i)=>{const v=diff(r)||0,h=Math.min(17,Math.abs(v));rect((i+.5)*380/n-4,232-(v>0?h:0),8,h||1,v>0?ink:colorB)});
  }else{
   const A=rows.filter(r=>diff(r)>0).length,B=rows.filter(r=>diff(r)<0).length;
   head(`A ${A} : ${B} B`,'',`平局或超时 ${n-A-B} 轮`);
   const pts=[];let score=0;path([[0,116],[380,116]],'#BACACC');
   rows.forEach((r,i)=>{score+=Math.sign(diff(r)||0);pts.push([(i+.5)*380/n,116-score*100/n])});path(pts,ink,2);
   pts.forEach(([x,y],i)=>dot(x,y,4,diff(rows[i])<0?colorB:ink));
   text(`第 ${pick.n} 轮   A ${fmt(pick.a)} ms   B ${fmt(pick.b)} ms`,190,236,13);
  }
  rect((chartIndex+.5)*380/n-1,m===7?210:0,2,m===7?40:214,ink+'66');hint('滑动对照同一轮 · 双击跟随最新');
 }else if(m===8){
  head(fmt(pick.a),'ms',`第 ${pick.n} 包`);rows.forEach(({a},i)=>{const h=a==null?1:8+98*a/max;const x=(i+.5)*380/n;for(let j=-1;j<=1;j++)rect(x+j*4-1.5,124-h,3,h*2,i===chartIndex?ink:i<chartIndex?'#fff':'#A6C2FF')});
  rect((chartIndex+.5)*380/n-1,0,2,247,ink);hint('滑动查看每一包 · 双击返回最新');
 }else if(m===10){
  head(`${values.length} / ${n}`,'回复','点选查看详情');rows.forEach(({a,n},i)=>{const x=i%4*95,y=Math.floor(i/4)*55,active=n===pick.n;rect(x+2,y+2,91,51,active?ink:a===null?'#81334D':`hsl(274,34%,${25+30*a/max}%)`);text(n,x+15,y+13,10,active?bg:'#fff');text(fmt(a),x+51,y+29,20,active?bg:'#fff')});hint(`第 ${pick.n} 包 · ${pick.a==null?'超时':fmt(pick.a)+' ms'} · TTL ${pick.ttl||'—'}`);
 }
}
