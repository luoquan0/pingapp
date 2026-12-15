const $ = id => document.getElementById(id);
// name, purpose, background, foreground, graph, graph ink, action, action ink, corners
const themes = [
 ['回波','逐包回波','#EBEEF1','#19212D','#071733','#A3F4FF','#FA581C','#191A23',22],
 ['纸带','孔位读延迟','#FAF9F4','#181815','#FFD032','#181815','#181815','#FFFFFF',0],
 ['刻时','环形计时','#081510','#F5FFF7','#081510','#B5FF58','#B5FF58','#081510',30],
 ['返程','往返弧线','#FFF6F2','#2C1B2D','#FDE4DC','#AD351F','#AD351F','#FFFFFF',12],
 ['堆栈','分组统计','#F3F5F8','#101D32','#E5EBFC','#1742E7','#1742E7','#FFFFFF',0],
 ['气泡','顺序轨迹','#EEFAF4','#24213D','#E8E3FF','#5830C7','#5830C7','#FFFFFF',28],
 ['限时闸','超限试算','#F4F7FF','#102A70','#E8EEFF','#1948C8','#1948C8','#FFFFFF',4],
 ['对秤','双目标逐轮对比','#FCF2E8','#2E2024','#2C2034','#FFB38B','#2E2024','#FCF2E8',12],
 ['回放台','拖动逐包定位','#163BD9','#FFFFFF','#163BD9','#DFFF73','#DFFF73','#152A78',30],
 ['频次谱','区间排序','#F8F7F4','#201E1C','#F8F7F4','#C8441B','#201E1C','#FFFFFF',3],
 ['样本簿','点选回复详情','#211831','#FBF6FF','#211831','#FFF2A9','#F3BEFF','#341643',14],
 ['水位尺','延迟预算','#E1F7E9','#073E33','#E1F7E9','#075D4C','#073E33','#FFFFFF',10],
 ['领先榜','双目标胜负','#FFF9EF','#153746','#FFF9EF','#153746','#153746','#FFFFFF',20]
];
let mode=Number(localStorage.theme)||0, rows=[], running=false, session='', previous='' , seq=0, selected=null, sorted=false;
let limit=Number(localStorage.limit)||20, counter=0;
const dual=()=>mode===7||mode===12;
const pending=new Map();
window.reply=(id,result)=>{pending.get(id)?.(result);pending.delete(id)};
function request(host,action){
 return new Promise(resolve=>{
  if(!window.Native) return resolve({error:'请在 Android 应用内运行'});
  const id=++counter;
  const timer=setTimeout(()=>reply(id,{error:'请求超时'}),15000);
  pending.set(id,data=>{clearTimeout(timer);resolve(data)});
  Native.request(id,host,action);
 });
}
const fields=['223.5.5.5','119.29.29.29'].map((value,i)=>{
 const box=document.createElement('div');
 box.innerHTML=`<div class="field"><b>${i?'B':'A'}</b><input maxlength="253" inputmode="url" autocomplete="off" spellcheck="false" aria-label="目标 ${i?'B':'A'}" placeholder="IP 或域名"><button>查询</button></div><div class="geo"></div>`;
 $('addresses').append(box);
 const input=box.querySelector('input'), geo=box.querySelector('.geo'), button=box.querySelector('button');
 input.value=localStorage['host'+i]||value;
 geo.textContent='输入 IP 或域名 · 查询归属地';
 input.oninput=()=>{reset();geo.textContent='输入 IP 或域名 · 查询归属地'};
 input.onchange=()=>localStorage['host'+i]=input.value.trim();
 button.onclick=async()=>{
  const host=input.value.trim(); if(!host)return input.focus();
  if(!localStorage.consent){
   show('归属地查询');
   addOption('允许查询','仅手动查询时将目标公网 IP 发送给 ipwho.is，结果为估算。',()=>{localStorage.consent='yes';button.click()});return;
  }
  button.disabled=true;geo.textContent='正在查询…';
  const result=await request(host,'lookup');button.disabled=false;
  if(host===input.value.trim())geo.textContent=[result.ip,result.info||result.error].filter(Boolean).join(' · ');
 };
 input.onkeydown=e=>{if(e.key==='Enter'){input.blur();button.click()}};
 return {input,box,geo};
});
function show(name){$('title').textContent=name;$('list').replaceChildren();$('sheet').showModal()}
function addOption(label,detail,action,cls='record'){
 const b=document.createElement('button');b.className=cls;b.textContent=label;
 const info=document.createElement('small');info.textContent=detail;b.append(info);
 b.onclick=()=>{$('sheet').close();action()};$('list').append(b);return b;
}
$('closeBtn').onclick=()=>$('sheet').close();
$('themesBottom').onclick=$('theme').onclick=()=>{
 show('切换主题');
 themes.forEach(([name,desc,bg,ink],i)=>{
  const b=addOption(name,desc,()=>choose(i),mode===i?'chosen':'');
  b.style.background=bg;b.style.color=ink;
 });
};
function choose(id){
 if(dual()!==(id===7||id===12))reset();
 mode=id;localStorage.theme=id;
 const [name,,bg,ink,panel,line,button,label,r]=themes[id];
 document.body.dataset.id=id;
 document.body.className=[[2,6,7,8,10,11,12].includes(id)?'bottom':'',[1,3,4,6,11].includes(id)?'full':'',[6,11].includes(id)?'interactive':''].join(' ');
 const vars={bg,ink,panel,line,button,label,round:r+'px',paper:id===10?'#3D2E4D':id===2?'#173626':'#FFFFFF',text:[10,2].includes(id)?ink:'#171A22'};
 Object.entries(vars).forEach(([key,v])=>document.body.style.setProperty('--'+key,v));
 fields[1].box.hidden=!dual();fields[0].box.querySelector('b').hidden=!dual();
 $('theme').textContent=name+' · Ping';
 $('chart').height=id===10?660:500;render();
}
function reset(){stopTest();rows=[];seq=0;selected=null;render()}
function stopTest(){
 if(running)Native.stop();
 session='';running=false;fields.forEach(f=>f.input.disabled=false);render();
}
window.stopTest=stopTest;
const historyList=()=>JSON.parse(localStorage.records||'[]');
function save(){
 if(!rows.length)return;
 const record={id:mode,hosts:fields.map(f=>f.input.value.trim()),time:new Date().toLocaleString(),data:rows};
 localStorage.records=JSON.stringify([record,...historyList()].slice(0,15));
}
$('historyBtn').onclick=()=>{
 const entries=historyList();show(entries.length?'最近检测 · 本机保存':'暂无检测记录');
 entries.forEach(r=>addOption(r.hosts.slice(0,[7,12].includes(r.id)?2:1).join(' / '),r.time+' · '+themes[r.id][0],()=>{
  stopTest();choose(r.id);fields.forEach((f,i)=>{f.input.value=r.hosts[i];f.geo.textContent='历史目标 · 可重新查询'});
  rows=r.data;seq=rows.at(-1).n;selected=null;render();
 }));
 if(entries.length)addOption('清空历史','',()=>localStorage.removeItem('records'));
};
$('go').onclick=()=>{
 if(running){save();stopTest();return}
 const targets=fields.slice(0,dual()?2:1).map(f=>f.input.value.trim());
 if(targets.some(h=>!h)){fields[targets.indexOf('')].input.focus();return}
 reset();session=String(Date.now());
 if(!window.Native?.start(session,targets[0],targets[1]||'')){
  session='';$('status').textContent='无法启动后台检测，请检查地址和系统权限';return;
 }
 running=true;fields.forEach(f=>f.input.disabled=true);render();
};
function sync(restore=false){
 if(!window.Native||(!session&&!restore)||document.hidden)return;
 const raw=Native.state();
 if(!raw||raw===previous)return;
 const state=JSON.parse(raw);
 if(restore&&state.active){
  if(dual()!==Boolean(state.b))choose(state.b?7:0);
  session=state.session;fields[0].input.value=state.a;
  if(state.b)fields[1].input.value=state.b;
 }
 if(session!==state.session)return;
 previous=raw;rows=state.rows;seq=rows.at(-1)?.n||0;
 running=state.active;fields.forEach(f=>f.input.disabled=running);
 render();
 if(!running||seq%24===0)save();
 if(!running)session='';
 if(state.error)$('status').textContent=state.error;
}
function render(){
 const values=rows.map(r=>r.a).filter(Number.isFinite),n=values.length;
 const loss=key=>rows.length?Math.round(100*rows.filter(r=>r[key]==null).length/rows.length)+'%':'—';
 const mean=n?fmt(values.reduce((a,b)=>a+b,0)/n):'—';
 const metrics=dual()?[['A 延迟',fmt(rows.at(-1)?.a)],['B 延迟',fmt(rows.at(-1)?.b)],['A 丢包',loss('a')],['B 丢包',loss('b')]]:[['最小',n?fmt(Math.min(...values)):'—'],['平均',mean],['最大',n?fmt(Math.max(...values)):'—'],['丢包率',loss('a')]];
 $('metrics').innerHTML=metrics.map(([l,v])=>`<div><b>${v}</b>${l}</div>`).join('');
 $('status').innerHTML=`<span>${running?'后台检测中':seq?'已停止':'准备就绪'} · ${seq} 轮</span><span>${seq>24?'最近 24 轮 · ':''}延迟单位 ms</span>`;
 $('go').textContent=running?'■　停止 '+(dual()?'对测':'Ping'):'▶　开始 '+(dual()?'对测':'Ping');
 draw(rows,mode,values,limit,selected,sorted,themes[mode]);
}
function select(e){
 const rect=$('chart').getBoundingClientRect(),x=(e.clientX-rect.left)*380/rect.width,y=(e.clientY-rect.top)*250/rect.height;
 if([6,11].includes(mode)){
  const scale=Number($('chart').dataset.scale);
  limit=Math.max(1,Math.min(scale,Math.round((224-y)*scale/200)));localStorage.limit=limit;
 }else if(mode===10)selected=rows[Math.floor(y*6/250)*4+Math.floor(x/95)]?.n;
 else if([7,8,12].includes(mode))selected=rows[Math.max(0,Math.min(rows.length-1,Math.floor(x/380*rows.length)))]?.n;
 else return;
 render();
}
$('chart').onpointerdown=e=>{e.currentTarget.setPointerCapture(e.pointerId);select(e)};
$('chart').onpointermove=e=>{if(e.buttons)select(e)};
$('chart').onclick=()=>{if(mode===9){sorted=!sorted;render()}};
$('chart').ondblclick=()=>{selected=null;render()};
choose(mode);
sync(true);
setInterval(()=>sync(),500);
document.addEventListener('visibilitychange',()=>sync(!session&&!previous));
