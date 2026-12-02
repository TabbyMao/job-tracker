/* ---------- state ---------- */
let S = {v:1, ts:0, status:{}, checks:{}, notes:{}, custom:[]};
let cmp = new Set(), view = "table", dbRef = null, saveTimer = null, saveKey = "";
const $ = id => document.getElementById(id);
const esc = s => String(s==null?"":s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const today = new Date(); today.setHours(0,0,0,0);
const parse = iso => { const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso||""); return m? new Date(+m[1],+m[2]-1,+m[3]) : null; };
const days = iso => { const d=parse(iso); return d? Math.round((d-today)/86400000) : null; };
const jobs = () => CATALOG.concat(S.custom||[]);
const statusOf = j => { const s = S.status[j.id] || ""; return s==="已拒 / 放弃" ? "取消" : s==="待研究" ? "" : s==="准备材料" ? "重要" : s; };
const effMatch = j => statusOf(j)==="重要" ? "strong" : (j.match==="strong" ? "good" : j.match);
const isPT = j => !!j.pt;
const ptTag = j => isPT(j) ? ' <span class="pill soon">'+t("兼职","Part-time")+'</span>' : "";
const stCls = j => ({"重要":" imp","被拒":" rej","Offer":" offer"}[statusOf(j)]||"");
(()=>{ const st=document.createElement("style"); st.textContent=`tr.imp td{background:#fff7e0}tr.imp:hover td{background:#fff1cc}tr.imp td:first-child{box-shadow:inset 4px 0 0 #e0a100}tr.imp .t,.item.imp .what .t,.card.imp .t{font-weight:800}.item.imp,.card.imp{background:#fff7e0;border-color:#f0d58a}.impstar{color:#d99600;font-weight:800}.subcheck{color:var(--good);font-weight:800}td.dlc,td.stc{width:1%}td.dlc .mono{white-space:nowrap}td.dlc small{overflow-wrap:anywhere;min-width:150px}.tablebox tbody td:first-child{width:20%}.tablebox tbody td:nth-child(7){width:20%}select.st-imp{background:#fff1cc;border-color:#e0a100;font-weight:700}`; document.head.appendChild(st); })();
const isCancel = j => statusOf(j)==="取消";
const expired = j => { const n=days(j.dl); return n!==null && n<0 && j.hard; };
const fmt = d => (d.getMonth()+1)+"/"+d.getDate();
const SAVE_TXT = {local:["进度仅保存在此浏览器","Progress saved in this browser only"],saving:["正在保存…","Saving…"],cloud:["进度已保存到你的账户","Progress saved to your account"],fail:["云端保存失败，已存在此浏览器","Cloud save failed; saved in this browser"],loading:["正在读取保存的进度…","Loading saved progress…"]};
function setSave(k){ saveKey=k; $("saveState").textContent = SAVE_TXT[k][isEn()?1:0]; }

function unwrap(r){
  const c = [r, r && typeof r.data==="function" ? r.data() : null, r && r.data, r && r.value];
  for(const x of c){ if(x && typeof x==="object" && x.v===1 && x.status) return x; }
  return null;
}
function loadLocal(){ try{ const x=JSON.parse(localStorage.getItem("mathJobTracker")||"null"); if(x && x.v===1) S=Object.assign(S,x); }catch(e){} }
function save(){
  S.ts = Date.now();
  try{ localStorage.setItem("mathJobTracker", JSON.stringify(S)); }catch(e){}
  if(!dbRef){ setSave("local"); return; }
  setSave("saving");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async()=>{
    try{ await dbRef.set(JSON.parse(JSON.stringify(S))); setSave("cloud"); }
    catch(e){ setSave("fail"); }
  }, 700);
}
async function connect(){
  const giveUp = setTimeout(()=>{ if(!dbRef) setSave("local"); }, 10000);
  try{
    if(!window.claude || !window.claude.use){ clearTimeout(giveUp); setSave("local"); return; }
    const [db,user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
    if(!db){ clearTimeout(giveUp); setSave("local"); return; }
    let id=null; try{ id = user ? await user.id() : null; }catch(e){}
    dbRef = id ? db.collection("data/users/"+id).doc("tracker") : db.doc("tracker/state");
    const remote = unwrap(await dbRef.get());
    clearTimeout(giveUp);
    if(remote && (remote.ts||0) > (S.ts||0)){ S = Object.assign({v:1,ts:0,status:{},checks:{},notes:{},custom:[]}, remote); render(); }
    setSave("cloud");
  }catch(e){ clearTimeout(giveUp); setSave("local"); }
}

/* ---------- filtering ---------- */
const isTT = j => catOf(j)==="教学型院校 tenure-track";
function filtered(){
  const q=$("q").value.trim().toLowerCase(), st=$("fSt").value, ty=$("fType").value, dlf=$("fDl").value,
        g=$("fGrad").value, ca=$("fCat").value, sk=$("fStart").value, rf=$("fRef").value, cp=$("fCap").value, vi=$("fVisa").value, ss=$("fStatus").value, m=$("fMatch").value, showExp=$("showExp").checked;
  return jobs().filter(j=>{
    if(view==="bin"){ if(!isCancel(j) && !isTT(j) && !isEarly(j)) return false; if(!isCancel(j) && !showExp && expired(j)) return false; }
    else if(isCancel(j)) return false;
    else if(view==="applied"){ if(!APPLIED.includes(statusOf(j))) return false; }
    else { if(isTT(j) || isEarly(j)) return false; if(!showExp && expired(j)) return false; }
    if(q && !(j.inst+" "+j.title+" "+j.city+" "+X(j,"inst")+" "+X(j,"title")+" "+X(j,"city")).toLowerCase().includes(q)) return false;
    if(st && j.st!==st) return false;
    if(ty && j.type!==ty) return false;
    if(ca && catOf(j)!==ca) return false;
    if(sk && startKind(j)!==sk) return false;
    if(rf && refOf(j)[0]!==rf) return false;
    if(cp && capOf(j)!==cp) return false;
    const n=days(j.dl);
    if(dlf==="roll"){ if(n!==null) return false; }
    else if(dlf){ if(n===null || n<0 || n>+dlf) return false; }
    if(g && j.grad!==g) return false;
    if(vi==="okonly"){ if(j.visa==="no") return false; } else if(vi && j.visa!==vi) return false;
    if(ss && statusOf(j)!==(ss==="__none"?"":ss)) return false;
    if(m && effMatch(j)!==m) return false;
    return true;
  }).sort(sorter($("fSort").value));
}
function sorter(mode){
  const mo={strong:0,good:1,check:2}, so={summer:0,fall:1,spring:0,asap:2,term:3,unknown:4};
  const I=j=>String(X(j,"inst")||"");
  const tie=(a,b)=>(mo[effMatch(a)]-mo[effMatch(b)]) || I(a).localeCompare(I(b));
  const r=n=>n===null?2:(n<0?1.5:1);
  const byDl=(a,b,dir)=>{ const x=days(a.dl), y=days(b.dl);
    if(r(x)!==r(y)) return r(x)-r(y);
    if(x!==null && x!==y) return x<0 ? y-x : dir*(x-y);
    return tie(a,b); };
  if(mode==="dlDesc") return (a,b)=>byDl(a,b,-1);
  if(mode==="rollFirst") return (a,b)=>{ const x=days(a.dl)===null?0:1, y=days(b.dl)===null?0:1; return (x-y) || byDl(a,b,1); };
  if(mode==="startDesc") return (a,b)=>{ const g=j=>{const k=startKind(j); return k==="unknown"?3:k==="term"?2:k==="asap"?1:0;};
    if(g(a)!==g(b)) return g(a)-g(b);
    return String(b.start).localeCompare(String(a.start)) || byDl(a,b,1); };
  if(mode==="matchDesc") return (a,b)=>(mo[effMatch(b)]-mo[effMatch(a)]) || byDl(a,b,1);
  if(mode==="instDesc") return (a,b)=>I(b).localeCompare(I(a)) || byDl(a,b,1);
  if(mode==="match") return (a,b)=>(mo[effMatch(a)]-mo[effMatch(b)]) || byDl(a,b,1);
  if(mode==="start") return (a,b)=>(so[startKind(a)]-so[startKind(b)]) || String(a.start).localeCompare(String(b.start)) || byDl(a,b,1);
  if(mode==="added") return (a,b)=>String(b.added||"").localeCompare(String(a.added||"")) || byDl(a,b,1);
  if(mode==="inst") return (a,b)=>I(a).localeCompare(I(b)) || byDl(a,b,1);
  return (a,b)=>byDl(a,b,1);
}
const ROLL = () => t("滚动","Rolling");
const leftTxt = n => t("还剩 "+n+" 天", n+" day"+(n===1?"":"s")+" left");
function dlCell(j){
  const n=days(j.dl);
  if(n===null) return '<span class="mono">'+ROLL()+'</span><small>'+esc(X(j,"dlNote")||"")+'</small>';
  let p;
  if(n<0) p = j.hard ? '<span class="pill expired">'+t("已过期","Expired")+'</span>' : '<span class="pill">'+t("优先期已过 "+(-n)+" 天","Priority date passed "+(-n)+"d ago")+'</span>';
  else if(n===0) p='<span class="pill urgent">'+(j.hard?t('今天截止，可能已关闭','Due today, may be closed'):t('今天','Today'))+'</span>';
  else p='<span class="pill '+(n<=7?"urgent":n<=21?"soon":"")+'">'+leftTxt(n)+'</span>';
  return '<span class="mono">'+esc(j.dl)+'</span> '+p+'<small>'+(j.hard?t("硬性截止","Hard deadline"):t("优先审核","Priority review"))+'</small>';
}
const statusSelect = j => '<select class="'+(statusOf(j)==="重要"?"st-imp":"")+'" data-status="'+esc(j.id)+'" aria-label="'+t("申请状态","Application status")+'">'+STATUS.map(s=>'<option value="'+s+'"'+(s===statusOf(j)?" selected":"")+'>'+stLabel(s)+'</option>').join("")+'</select>';
const matchPill = j => '<span class="pill '+effMatch(j)+'">'+matchL(effMatch(j))+'</span>'+(j.v?'':' <span class="pill unv">'+t("待核实","Unverified")+'</span>');
const gradPill = j => '<span class="pill '+j.grad+'">'+gradL(j.grad)+'</span>';

/* ---------- views ---------- */
const EMPTY = () => '<div class="empty">'+t("没有符合筛选条件的职位。","No jobs match the current filters.")+'</div>';
function vTable(rows){
  if(!rows.length) return EMPTY();
  return '<div class="tablebox"><table><thead><tr>'+sortTh(t('学校 / 职位','School / Position'),'inst','instDesc')+'<th>'+t("地点","Location")+'</th><th>'+t("类别 / 类型","Category / Type")+'</th>'+sortTh(t('截止日期','Deadline'),'dlAsc','dlDesc')+sortTh(t('入职时间','Start date'),'start','startDesc')+'<th>'+t("推荐信","References")+'</th><th>'+t("毕业资格","Eligibility")+'</th><th>'+t("身份","Visa")+'</th><th>'+t("状态","Status")+'</th><th>'+t("链接","Link")+'</th>'+sortTh(t('匹配','Match'),'match','matchDesc')+'</tr></thead><tbody>'+
  rows.map(j=>'<tr class="'+(effMatch(j)==="strong"?"strongrow ":"")+(expired(j)?"exp":"")+stCls(j)+'">'+
    '<td>'+mark(j)+'<button class="t" data-open="'+esc(j.id)+'">'+esc(X(j,"inst"))+'</button><small>'+esc(X(j,"title"))+ptTag(j)+'</small></td>'+
    '<td>'+esc(X(j,"city"))+', '+esc(X(j,"st"))+'</td><td>'+esc(catL(catOf(j)))+'<small>'+esc(typeL(j.type))+'</small></td><td class="dlc">'+dlCell(j)+'</td><td class="stc">'+startCell(j)+'</td><td>'+refCell(j)+'</td>'+
    '<td>'+gradPill(j)+'<small>'+esc(X(j,"minQual"))+'</small></td>'+
    '<td><span class="pill '+j.visa+'">'+visaL(j.visa)+'</span><small>'+capL(capOf(j))+'</small></td>'+
    '<td>'+statusSelect(j)+'</td>'+
    '<td><a href="'+esc(j.url)+'" target="_blank" rel="noopener">'+(j.ul?t('列表页','List page'):t('职位页','Job page'))+'</a>'+(j.ul?'<small>'+t('页内搜 ','Search page for ')+esc(X(j,"find")||X(j,"inst"))+'</small>':'')+'</td><td>'+matchPill(j)+'</td></tr>').join("")+'</tbody></table></div>';
}
function sortTh(label,a,b){
  const cur=$("fSort").value, on=cur===a||cur===b;
  const arrow = on ? (cur===b ? " ▼" : " ▲") : " ↕";
  return '<th><button class="sortbtn'+(on?" on":"")+'" type="button" data-sorta="'+a+'" data-sortb="'+(b||"")+'" title="'+t("点击排序","Click to sort")+'">'+label+arrow+'</button></th>';
}
function vBoard(rows){
  return '<div class="board">'+STATUS.filter(s=>s!=="取消").map(s=>{
    const list=rows.filter(j=>statusOf(j)===s);
    return '<div class="col" data-col="'+s+'"><h3><span>'+stLabel(s)+'</span><span class="mono">'+list.length+'</span></h3>'+
      list.map(j=>{const n=days(j.dl); return '<div class="card '+(effMatch(j)==="strong"?"strong":"")+stCls(j)+'" draggable="true" data-drag="'+esc(j.id)+'">'+
        '<b>'+mark(j)+'<button class="t" data-open="'+esc(j.id)+'">'+esc(X(j,"inst"))+'</button></b><small>'+esc(X(j,"title"))+ptTag(j)+'</small>'+
        '<small class="mono">'+(j.dl?esc(j.dl)+(n!==null&&n>=0?" · "+t("剩 "+n+" 天",n+"d left"):""):ROLL())+'</small>'+
        '<div>'+startCell(j)+' '+gradPill(j)+'</div>'+statusSelect(j)+'</div>';}).join("")+'</div>';
  }).join("")+'</div>';
}
function vTimeline(rows){
  const dated=rows.filter(j=>days(j.dl)!==null && days(j.dl)>=0), roll=rows.filter(j=>days(j.dl)===null);
  if(!dated.length && !roll.length) return EMPTY();
  const span=Math.max(60, ...dated.map(j=>days(j.dl)))+10, pct=n=>(n/span*100).toFixed(2)+"%";
  let ticks="", d=new Date(today.getFullYear(), today.getMonth()+1, 1);
  ticks+='<span class="tl-tick" style="left:0">'+t("今天 ","Today ")+fmt(today)+'</span>';
  while((d-today)/86400000 < span){ ticks+='<span class="tl-tick" style="left:'+pct((d-today)/86400000)+'">'+d.getFullYear()+"/"+(d.getMonth()+1)+'</span>'; d=new Date(d.getFullYear(), d.getMonth()+1, 1); }
  let h='<div class="tl"><div class="tl-inner"><div class="tl-row"><span></span><div class="tl-track axis">'+ticks+'</div></div>'+
   dated.map(j=>{const n=days(j.dl); return '<div class="tl-row"><button class="lab" data-open="'+esc(j.id)+'" title="'+esc(X(j,"inst")+" · "+X(j,"title"))+'">'+esc(X(j,"inst"))+'</button>'+
     '<div class="tl-track"><span class="tl-line" style="width:'+pct(n)+'"></span><span class="tl-dot '+(n<=7?"urgent":effMatch(j)==="strong"?"strong":"")+(j.hard?" hard":"")+'" style="left:'+pct(n)+'"></span>'+
     '<span class="tl-date" style="left:'+pct(n)+'">'+fmt(parse(j.dl))+' · '+stLabel(statusOf(j))+'</span></div></div>';}).join("")+'</div></div>'+
   '<div class="legend"><span>'+t("● 优先审核日","● Priority review date")+'</span><span>'+t("■ 硬性截止日","■ Hard deadline")+'</span><span>'+t("绿色为 strong match，红色为 7 天内","Green = strong match, red = within 7 days")+'</span></div>';
  if(roll.length) h+='<h2 class="sec">'+t("滚动审阅，没有固定日期（越早投越好）","Rolling review, no fixed date (apply early)")+'</h2>'+vList(roll);
  return h;
}
function vList(rows){
  return '<div class="list">'+rows.map(j=>{const n=days(j.dl);
    const cls=n!==null&&n<=7?"urgent":n!==null&&n<=21?"soon":"";
    const stc=stCls(j);
    return '<div class="item '+(effMatch(j)==="strong"?"strong":"")+stc+'"><div class="when"><b>'+(j.dl||ROLL())+'</b><span class="'+cls+'">'+(n===null?t("招满为止","Open until filled"):n<0?t("优先期已过","Priority date passed"):n===0?t("今天","Today"):leftTxt(n))+'</span></div>'+
     '<div class="what"><b>'+mark(j)+'<button class="t" data-open="'+esc(j.id)+'">'+esc(X(j,"inst"))+'</button></b> '+matchPill(j)+' '+gradPill(j)+' <span class="pill">'+startL(startKind(j))+'</span> <span class="pill">'+refLabel(j)+'</span><small>'+esc(X(j,"title"))+ptTag(j)+' · '+esc(X(j,"city"))+', '+esc(X(j,"st"))+' · '+esc(X(j,"dlNote")||"")+'</small></div>'+
     '<div>'+(view==="bin"&&isCancel(j)?'<button class="btn sm ghost" type="button" data-restore="'+esc(j.id)+'">'+t("恢复","Restore")+'</button>':statusSelect(j))+'</div></div>';}).join("")+'</div>';
}
function vApplied(rows){
  if(!rows.length) return '<div class="empty">'+t("还没有申请过的职位。把状态改成「已提交」「面试」「Offer」或「被拒」后，职位会出现在这里。","No applications yet. Jobs show up here once their status is Submitted, Interview, Offer or Rejected.")+'</div>';
  const ord={Offer:0,"面试":1,"已提交":2,"被拒":3};
  const list=rows.slice().sort((a,b)=>(ord[statusOf(a)]-ord[statusOf(b)]) || String(X(a,"inst")).localeCompare(String(X(b,"inst"))));
  const n=s=>rows.filter(j=>statusOf(j)===s).length;
  return '<p class="legend">'+t("所有投过的职位，包括 tenure-track 和已过截止日的。Offer "+n("Offer")+" · 面试 "+n("面试")+" · 已提交 "+n("已提交")+" · 被拒 "+n("被拒")+"。被拒的显示为淡色。",
    "Every job you have applied to, including tenure-track and past-deadline ones. Offer "+n("Offer")+" · Interview "+n("面试")+" · Submitted "+n("已提交")+" · Rejected "+n("被拒")+". Rejected ones are faded.")+'</p>'+vList(list);
}
function vBin(rows){
  const can=rows.filter(isCancel), early=rows.filter(j=>!isCancel(j)&&isEarly(j)), tt=rows.filter(j=>!isCancel(j)&&!isEarly(j)&&isTT(j));
  let h='<h2 class="sec">'+t("已取消（"+can.length+"）","Cancelled ("+can.length+")")+'</h2>';
  h+= can.length ? '<p class="legend">'+t("状态为「取消」的职位。点「恢复」会清除状态并放回原来的列表。","Jobs with status Cancelled. Restore clears the status and returns the job to its list.")+'</p>'+vList(can)
                 : '<div class="empty">'+t("没有已取消的职位。把职位状态改成「取消」，它就会移到这里。","No cancelled jobs. Set a job's status to Cancelled to move it here.")+'</div>';
  h+='<h2 class="sec">'+t("入职太早（"+early.length+"）","Starts too early ("+early.length+")")+'</h2><p class="legend">'+t("入职日期早于 2027 年 6 月 1 日的职位，不符合你的入职时间，放在这里备查。","Jobs that start before June 1, 2027, which doesn't fit your timing; kept here for reference.")+'</p>'+(early.length?vTable(early):EMPTY());
  h+='<h2 class="sec">'+t("Tenure-track（"+tt.length+"）","Tenure-track ("+tt.length+")")+'</h2><p class="legend">'+t("教学型院校的 tenure-track 助理教授岗位。竞争通常比 lecturer 岗激烈，所以单独放在回收站里，不计入上方的统计，也不出现在其他视图中。筛选和排序在这里同样可用；状态改成「已提交」等之后也会出现在「我的申请」里。",
    "Tenure-track assistant professor jobs at teaching-focused schools. They are usually more competitive than lecturer jobs, so they sit here in the recycle bin, out of the stats and the other views. Filters and sorting still work here, and once you mark one Submitted or later it also shows in My applications.")+'</p>'+(tt.length?vTable(tt):EMPTY());
  return h;
}
function vDue(rows){
  const open=rows.filter(j=>!["已提交","面试","Offer","被拒","取消"].includes(statusOf(j)));
  const a=open.filter(j=>{const n=days(j.dl);return n!==null&&n>=0&&n<=14;}), b=open.filter(j=>{const n=days(j.dl);return n!==null&&n>14&&n<=30;});
  const late=open.filter(j=>{const n=days(j.dl);return n!==null&&n<0&&!j.hard;});
  let h="";
  h+='<h2 class="sec">'+t("14 天内到期，还没提交（"+a.length+"）","Due within 14 days, not yet submitted ("+a.length+")")+'</h2>'+(a.length?vList(a):'<div class="empty">'+t("14 天内没有待提交的职位。","Nothing due in the next 14 days.")+'</div>');
  h+='<h2 class="sec">'+t("15–30 天内到期（"+b.length+"）","Due in 15–30 days ("+b.length+")")+'</h2>'+(b.length?vList(b):'<div class="empty">'+t("这个区间没有待提交的职位。","Nothing due in this range.")+'</div>');
  if(late.length) h+='<h2 class="sec">'+t("优先审核日已过但仍在招，尽快投（"+late.length+"）","Priority date passed but still open, apply soon ("+late.length+")")+'</h2>'+vList(late);
  return h;
}
function vNew(rows){
  const wk = iso => { const d=parse(iso)||today; const m=new Date(d); m.setDate(d.getDate()-((d.getDay()+6)%7)); return m; };
  const groups={};
  rows.forEach(j=>{const m=wk(j.added); const k=m.getTime(); (groups[k]=groups[k]||{m,list:[]}).list.push(j);});
  const keys=Object.keys(groups).sort((a,b)=>b-a);
  if(!keys.length) return EMPTY();
  const thisWk=wk(null).getTime();
  return keys.map(k=>{const g=groups[k], e=new Date(g.m); e.setDate(e.getDate()+6);
    return '<h2 class="sec">'+(+k===thisWk?t("本周新增 · ","This week · "):"")+fmt(g.m)+' – '+fmt(e)+t('（'+g.list.length+'）',' ('+g.list.length+')')+'</h2>'+vList(g.list);}).join("")+
    '<p class="legend">'+t("按职位加入追踪器的那一周分组。你自己添加的职位会出现在添加当周。","Grouped by the week each job was added to the tracker. Jobs you add yourself appear in the week you add them.")+'</p>';
}
function vTT(r){ return '<p class="legend">'+t("教学型院校的 tenure-track 助理教授岗位。竞争通常比 lecturer 岗激烈，所以单独放在这里，不计入上方的统计，也不出现在表格、看板、时间线、即将到期和每周新增里。筛选和排序在这里同样可用。",
  "Tenure-track assistant professor jobs at teaching-focused schools. They are usually more competitive than lecturer jobs, so they are kept here, out of the stats above and out of the table, board, timeline, due-soon and new-this-week views. Filters and sorting still work here.")+'</p>'+vTable(r); }

function render(){
  const all=jobs().filter(j=>!isTT(j)&&!isCancel(j)&&!isEarly(j)), ttAll=jobs().filter(j=>(isTT(j)||isEarly(j))&&!isCancel(j)), live=all.filter(j=>!expired(j)), rows=filtered();
  const due=live.filter(j=>{const n=days(j.dl);return n!==null&&n>=0&&n<=14 && statusOf(j)!=="已提交";}).length;
  $("stats").innerHTML=[[live.length,t("未过期的职位","Open jobs")],[live.filter(j=>effMatch(j)==="strong").length,"Strong match"],[due,t("14 天内到期且未提交","Due in 14 days, not submitted")],[jobs().filter(j=>APPLIED.includes(statusOf(j))).length,t("已申请","Applied")]]
    .map(s=>'<div class="stat"><b>'+s[0]+'</b><span>'+s[1]+'</span></div>').join("");
  $("count").textContent = view==="applied" ? t("共 "+rows.length+" 个申请过的职位",rows.length+" applications") : view==="bin" ? t("回收站：已取消 "+rows.filter(isCancel).length+" 个，入职太早 "+rows.filter(j=>!isCancel(j)&&isEarly(j)).length+" 个，tenure-track "+rows.filter(j=>!isCancel(j)&&!isEarly(j)).length+" 个","Recycle bin: "+rows.filter(isCancel).length+" cancelled, "+rows.filter(j=>!isCancel(j)&&isEarly(j)).length+" start too early, "+rows.filter(j=>!isCancel(j)&&!isEarly(j)).length+" tenure-track") : t("显示 "+rows.length+" / "+all.length+" 条（另有 "+ttAll.length+" 个 tenure-track 或入职太早的职位放在回收站里）","Showing "+rows.length+" / "+all.length+" jobs ("+ttAll.length+" tenure-track or too-early jobs are in the recycle bin)");
  document.querySelectorAll("#tabs a").forEach(a=>a.classList.toggle("on",a.dataset.v===view));
  $("view").innerHTML = ({table:vTable,board:vBoard,timeline:vTimeline,due:vDue,new:vNew,applied:vApplied,bin:vBin}[view]||vTable)(rows);
}
function fillFilters(){
  const keep = id => $(id).value;
  const opt=(id,vals,lab)=>{const cur=keep(id); $(id).innerHTML='<option value="">'+t("全部","All")+'</option>'+vals.map(v=>'<option value="'+esc(v)+'"'+(v===cur?" selected":"")+'>'+esc(lab?lab(v):v)+'</option>').join("");};
  opt("fSt",[...new Set(jobs().map(j=>j.st))].sort(), v=>isEn()?enOf("place",v,v):v);
  opt("fType",[...new Set(jobs().map(j=>j.type))].sort(), typeL);
  opt("fStatus",STATUS.map(s=>s||"__none"), v=>stLabel(v==="__none"?"":v));
  opt("fCat",[...new Set(jobs().map(catOf))], catL);
}

/* ---------- static text (Chinese stays as written in the HTML) ---------- */
const ZH_STATIC = new Map();
function applyStatic(){
  const E=EN.static||{};
  const set=(el,key)=>{ if(!el) return; if(!ZH_STATIC.has(el)) ZH_STATIC.set(el, el.innerHTML); el.innerHTML = isEn() && E[key]!=null ? E[key] : ZH_STATIC.get(el); };
  set(document.querySelector("header h1"),"h1");
  set(document.querySelector("header p"),"intro");
  document.querySelectorAll("#tabs a").forEach(a=>set(a,"tab_"+a.dataset.v));
  set($("addBtn"),"add");
  document.querySelectorAll(".filters label[for]:not(.check)").forEach(l=>set(l, "lab_"+l.getAttribute("for")));
  document.querySelectorAll(".filters label.check").forEach(l=>{ const tn=[...l.childNodes].find(n=>n.nodeType===3 && n.textContent.trim()); if(!tn) return; if(!l.dataset.zh) l.dataset.zh=tn.textContent; tn.textContent = isEn() ? " "+(E["lab_"+l.getAttribute("for")]||"Show expired") : l.dataset.zh; });
  document.querySelectorAll(".filters select option").forEach(o=>{ const s=o.parentElement.id; if(["fSt","fType","fStatus","fCat"].includes(s)) return; set(o,"opt_"+s+"_"+(o.value||"all")); });
  const q=$("q"); if(!q.dataset.zh) q.dataset.zh=q.placeholder; q.placeholder = isEn() ? (E.searchPh||"Search") : q.dataset.zh;
  const lg=document.querySelectorAll(".legend")[0]; if(lg){ const sp=lg.querySelectorAll(":scope > span:not(#count)"); sp.forEach((s,i)=>set(s,"legend"+i)); }
  const sec=document.querySelector("main#view + section"); if(sec){ set(sec.querySelector("h2"),"srcTitle"); set(sec.querySelector("p"),"srcIntro");
    sec.querySelectorAll("li").forEach(li=>{ const a=li.querySelector("a"); const k="src_"+(a?a.getAttribute("href"):""); set(li,(E[k]!=null)?k:"__none"); }); }
  const fp=document.querySelector("footer p"); if(fp){ if(!ZH_STATIC.has(fp)) ZH_STATIC.set(fp,fp.innerHTML);
    const m=/(\d{4}-\d{2}-\d{2})/.exec(ZH_STATIC.get(fp)); fp.innerHTML = isEn() ? String(E.footer||"").replace("{date}", m?m[1]:"") : ZH_STATIC.get(fp); }
  document.documentElement.lang = isEn() ? "en" : "zh-CN";
  document.title = isEn() ? (E.title||"Math Teaching Job Tracker") : "数学教学岗申请追踪器";
  const lb=$("langBtn"); if(lb){ lb.textContent = isEn() ? "中文" : "EN"; lb.title = isEn() ? "切换到中文" : "Switch to English"; }
}
function setLang(l){ LANG=l; try{ localStorage.setItem("mathJobTrackerLang",l); }catch(e){} applyStatic(); fillFilters(); if(saveKey) setSave(saveKey); if($("dlg").open) $("dlg").close(); render(); }

/* ---------- dialogs ---------- */
function openDetail(id){
  const j=jobs().find(x=>x.id===id); if(!j) return;
  const ck=S.checks[id]||{}, custom=!CATALOG.includes(j), k=startKind(j);
  const dd=(a,b)=>'<dt>'+a+'</dt><dd>'+b+'</dd>';
  $("dlgBody").innerHTML='<h2>'+esc(X(j,"inst"))+'</h2><div class="sub">'+esc(X(j,"title"))+ptTag(j)+' · '+esc(X(j,"city"))+', '+esc(X(j,"st"))+'</div>'+
   '<div class="row">'+matchPill(j)+gradPill(j)+'<span class="pill '+j.visa+'">'+visaL(j.visa)+'</span>'+(expired(j)?'<span class="pill expired">'+t("已过期","Expired")+'</span>':'')+'</div>'+
   '<dl>'+dd(t("岗位类别","Category"),esc(catL(catOf(j))))+dd("Appointment type",esc(typeL(j.type)))+
   dd(t("入职时间","Start date"),'<b>'+startL(k)+'</b>'+(hasDate(j)?(isEn()?" (":"（")+esc(j.start)+(isEn()?")":"）"):"")+(isEn()?". ":"。")+esc(X(j,"startNote")||startNoteL(k)))+
   dd(t("截止日期","Deadline"),(j.dl?esc(j.dl)+(isEn()?" (":"（")+(j.hard?t("硬性截止","hard deadline"):t("优先审核","priority review"))+(isEn()?")":"）"):ROLL())+(isEn()?". ":"。")+esc(X(j,"dlNote")||""))+
   dd(t("最低资格","Minimum qualifications"),esc(X(j,"minQual")))+dd(t("即将毕业","Graduating candidates"),esc(X(j,"gradNote")))+
   dd(t("身份担保","Visa sponsorship"),esc(X(j,"visaNote")))+dd(t("H-1B 名额","H-1B cap"),capL(capOf(j))+(capOf(j)==="exempt"?t("。高校雇主随时可递交，不用抽签；是否愿意担保仍取决于学校",". Universities can file any time without the lottery; whether they sponsor is still up to the school"):""))+
   dd(t("教学侧重","Why it fits"),esc(X(j,"why")))+
   dd(t("推荐信","References"),'<b>'+refLabel(j)+'</b>'+(isEn()?". ":"。")+esc(refOf(j)[2]))+dd(t("课时与聘期","Load and term"),esc(X(j,"load")))+dd(t("薪资","Salary"),esc(X(j,"salary")))+dd(t("来源","Source"),esc(X(j,"src")))+
   (j.ul?dd(t("链接说明","About the link"),t('<b>这个链接是列表页，不是职位本身。</b>我没能拿到该职位的直达链接；打开后按 Ctrl+F 搜索「'+esc(X(j,"find")||X(j,"inst"))+'」即可找到。','<b>This link is a list page, not the job itself.</b> No direct link was available; open it and press Ctrl+F for "'+esc(X(j,"find")||X(j,"inst"))+'".')):'')+'</dl>'+
   '<div class="two"><div><b>'+t("材料清单","Materials checklist")+'</b><div class="checks">'+(j.mats||[]).map(m=>'<label><input type="checkbox" data-ck="'+esc(id)+'|'+m+'"'+(ck[m]?" checked":"")+'> '+esc(matName(m))+'</label>').join("")+'</div></div>'+
   '<div><label for="noteBox"><b>'+t("备注","Notes")+'</b></label><textarea id="noteBox" data-note="'+esc(id)+'" placeholder="'+t("联系人、面试时间、要问 HR 的问题…","Contacts, interview times, questions for HR…")+'">'+esc(S.notes[id]||"")+'</textarea></div></div>'+
   '<div class="row"><label for="dStatus">'+t("状态","Status")+'</label> <span id="dStatus">'+statusSelect(j)+'</span><a class="btn" href="'+esc(j.url)+'" target="_blank" rel="noopener">'+(j.ul?t('打开来源列表页','Open source list page'):t('打开职位页面','Open job page'))+'</a>'+
   (custom?'<button class="btn ghost" data-del="'+esc(id)+'" type="button">'+t("删除这个职位","Delete this job")+'</button>':'')+'<button class="btn ghost" data-close type="button">'+t("关闭","Close")+'</button></div>';
  $("dlg").showModal();
}
function openAdd(){
  const o=(v,zh,en)=>'<option value="'+v+'">'+t(zh,en)+'</option>';
  const L=(zh,en,inner,cls)=>'<label'+(cls?' class="'+cls+'"':'')+'>'+t(zh,en)+inner+'</label>';
  const cats=["高校教学岗","社区学院","教学型院校 tenure-track","K-12 私校","课程与内容开发","高校职员岗","测评与教材内容","数学软件与形式化","编辑与 AI 数学","其他"];
  $("dlgBody").innerHTML='<h2>'+t("添加职位","Add a job")+'</h2>'+
   '<div class="qa"><b>'+t("快速添加：粘贴网页内容，自动识别","Quick add: paste the posting and the fields are filled in for you")+'</b>'+
   '<p class="legend">'+t("在职位页面按 Ctrl+A 全选、Ctrl+C 复制，粘贴到下面；一次粘贴多个职位也可以。链接可填可不填。识别结果请先核对再添加。","On the job page press Ctrl+A then Ctrl+C and paste below; several jobs at once is fine. The link is optional. Check the results before adding.")+'</p>'+
   '<input type="url" id="qaUrl" placeholder="'+t("职位链接（可选）","Job link (optional)")+'">'+
   '<textarea id="qaText" placeholder="'+t("把职位启事的全部内容粘贴在这里…","Paste the full job posting here…")+'"></textarea>'+
   '<div class="row"><button class="btn" id="qaGo" type="button">'+t("自动识别","Read posting")+'</button><span id="qaMsg" class="legend"></span></div><div id="qaOut"></div></div>'+
   '<h3 class="qa-or">'+t("或手动填写","Or fill in by hand")+'</h3><form class="add" id="addForm">'+
   L("学校","School",'<input type="text" id="aInst" required>')+L("职位名称","Position title",'<input type="text" id="aTitle" required>')+
   L("城市","City",'<input type="text" id="aCity">')+L("州（两位缩写）","State (2 letters)",'<input type="text" id="aSt" maxlength="2">')+
   L("岗位类别","Category",'<select id="aCat">'+cats.map(c=>'<option value="'+c+'">'+esc(catL(c))+'</option>').join("")+'</select>')+
   L("H-1B 名额","H-1B cap",'<select id="aCap">'+o("unknown","待确认","Unknown")+o("exempt","不占名额（高校）","Cap-exempt (university)")+o("subject","需抽签","Subject to lottery")+'</select>')+
   L("Appointment type","Appointment type",'<select id="aType">'+["Lecturer","Teaching Professor","Instructor","Preceptor","Visiting（教学为主）","Lecturer pool","教学型教职"].map(v=>'<option value="'+v+'">'+esc(typeL(v))+'</option>').join("")+'</select>')+
   L("入职时间","Start date",'<input type="text" id="aStart" placeholder="2027-08">')+
   L("截止日期","Deadline",'<input type="date" id="aDl">')+L("截止类型","Deadline type",'<select id="aHard">'+o("0","优先审核","Priority review")+o("1","硬性截止","Hard deadline")+'</select>')+
   L("是否接受即将毕业者","Graduating candidates",'<select id="aGrad">'+o("unknown","未说明","Not stated")+o("ok","明确接受 ABD 或硕士","ABD or master's accepted")+o("byStart","入职前拿到博士即可","PhD by start date")+o("risk","有限制","Restricted")+'</select>')+
   L("身份担保","Visa sponsorship",'<select id="aVisa">'+o("unknown","未说明","Not stated")+o("no","明确不担保","No sponsorship")+o("limited","有限制","Limited")+'</select>')+
   L("匹配度","Match",'<select id="aMatch">'+o("good","较合适","Good fit")+o("strong","Strong match","Strong match")+o("check","需自行判断","Judge for yourself")+'</select>')+
   L("推荐信","References",'<select id="aRef">'+o("unknown","待核实","TBC")+o("letters","需要推荐信","Letters required")+o("contacts","只需联系方式","Contacts only")+o("none","不需要","None")+'</select>')+L("推荐信封数","Number of letters",'<input type="text" id="aRefN" placeholder="3">')+
   L("官方招聘链接","Official job link",'<input type="url" id="aUrl" placeholder="https://">')+
   L("最低资格","Minimum qualifications",'<input type="text" id="aQual">',"full")+
   '<div class="full row"><button class="btn" type="submit">'+t("保存","Save")+'</button><button class="btn ghost" data-close type="button">'+t("取消","Cancel")+'</button></div></form>';
  $("dlg").showModal();
}

/* ---------- quick add (asks Claude) ---------- */
let QA=[];
function qaPrompt(text,url){
  const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
  return `You extract US job postings into JSON for a math PhD's job tracker. Today is ${today} (US Eastern time).
The applicant finishes a pure-math PhD in summer 2027, can start no earlier than 2027-06-01, will need visa sponsorship later (F-1 OPT), has no publications, and wants teaching-focused or non-research math jobs.
Return ONLY a JSON object {"jobs":[...]} with one object per distinct job in the text (usually one). Never invent facts: if something isn't stated, use "待核实" for text fields and null for dl.
Fields (Chinese for the Chinese text fields, concise):
- inst, title, city, st (2-letter state, or "远程" if remote), url (use "${url||""}" if given, else a direct job URL found in the text, else "")
- cat: one of "高校教学岗","社区学院","教学型院校 tenure-track","高校职员岗","K-12 私校","课程与内容开发","测评与教材内容","数学软件与形式化","编辑与 AI 数学","其他"
- type: e.g. "Lecturer / Instructor","Teaching Professor","Visiting（教学为主）","社区学院教职","Tenure-track 助理教授","企业全职","私立中学教师","高校职员"
- start: "YYYY-MM" or "YYYY-MM-DD" if stated, "滚动" for company rolling hires, "按学期" for term-by-term hires, else "待核实"; startNote: Chinese note if useful
- dl: last day an applicant can still submit, "YYYY-MM-DD", US Eastern time. "by/before X 11:59pm" -> X. A job board's "Closes/Expires/Valid through/Posting end date", or a date-only HR "Close Date", means removal at midnight, so use the day before and explain in dlNote. "Review begins / priority / full consideration" dates -> that date with hard:false. Only an explicit final deadline -> hard:true. If unsure, use the earlier day. No date -> null.
- hard (boolean); dlNote (Chinese: the original wording or date and any conversion)
- minQual; gradNote (Chinese: whether ABD or graduating candidates qualify); grad: "ok" (ABD or master's accepted) | "byStart" (PhD by start date) | "risk" (PhD needed earlier, or another blocker) | "unknown"
- visa: "no" | "limited" | "unknown"; visaNote (Chinese)
- match: "strong" only if it values college teaching and a summer-2027 graduate can apply; "good"; or "check" (statistics-heavy, research-heavy, tenure-track, starts before 2027-06-01, citizen-only, etc.)
- why (Chinese, one sentence on what the job is and how well it fits), load, salary
- mats: array from CL CV TS RS TE TP DS SS LP TR REF3 REF2 REFc AMS PL CT CHK (CHK if unclear)
- refKind: "letters" | "contacts" | "none" | "unknown"; refN (integer); refNote (Chinese)
- en: object with English versions of inst, title, city, st, startNote, dlNote, minQual, gradNote, visaNote, why, load, salary, refNote (accurate, concise, same dates and numbers)

Posting text (between the markers):
<<<
${text.slice(0,60000)}
>>>`;
}
async function qaRun(){
  const text=$("qaText").value.trim(), url=$("qaUrl").value.trim(), msg=$("qaMsg"), btn=$("qaGo");
  if(!text){ msg.textContent=t("先粘贴职位内容。只给链接的话这里读不到网页，请把页面内容一起复制进来。","Paste the posting text first. A link alone can't be read from here, so copy the page content too."); return; }
  let sample=null; try{ sample = window.claude && window.claude.use ? await window.claude.use("sample") : null; }catch(e){}
  if(!sample){ msg.textContent=t("自动识别只能在 Claude 里打开的页面使用；在这里请手动填写下面的表格。","Auto-reading only works when this page is opened in Claude; please use the form below."); return; }
  btn.disabled=true; msg.textContent=t("正在识别…","Reading…");
  try{
    let v;
    if(typeof sample.json==="function") v=await sample.json(qaPrompt(text,url),{modelTier:"default"});
    else { const r=await sample(qaPrompt(text,url),{modelTier:"default"}); const m=/\{[\s\S]*\}/.exec(r.text||""); v=m?JSON.parse(m[0]):null; }
    QA=(v&&Array.isArray(v.jobs))?v.jobs.filter(j=>j&&j.inst):[];
    if(!QA.length){ msg.textContent=t("没识别出职位，请检查粘贴的内容。","No job found in the text; check what you pasted."); $("qaOut").innerHTML=""; return; }
    msg.textContent=t("识别出 "+QA.length+" 个职位，核对后点「添加选中」。","Found "+QA.length+" job(s). Check them, then click Add selected.");
    $("qaOut").innerHTML='<div class="list">'+QA.map((j,i)=>'<label class="item qa-item"><input type="checkbox" data-qa="'+i+'" checked><div class="what"><b>'+esc(j.inst)+'</b> · '+esc(j.title)+'<small>'+esc((j.city||"")+", "+(j.st||""))+' · '+t("截止 ","Deadline ")+esc(j.dl||t("滚动","rolling"))+(j.hard?t("（硬性）"," (hard)"):"")+' · '+t("入职 ","Start ")+esc(j.start||"")+'</small><small>'+esc(isEn()&&j.en&&j.en.why?j.en.why:(j.why||""))+'</small></div></label>').join("")+'</div><div class="row"><button class="btn" id="qaAdd" type="button">'+t("添加选中","Add selected")+'</button></div>';
  }catch(e){
    msg.textContent = e&&e.code==="not_granted" ? t("没有获得授权，无法自动识别。","Permission wasn't granted, so the posting can't be read.") : e&&e.code==="rate_limited" ? t("请求太频繁，请稍后再试。","Too many requests; try again shortly.") : t("识别失败：","Couldn't read it: ")+(e&&e.message||e);
  }finally{ btn.disabled=false; }
}
function qaAdd(){
  const iso=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const pick=[...document.querySelectorAll("[data-qa]")].filter(c=>c.checked).map(c=>QA[+c.dataset.qa]);
  const cats=["高校教学岗","社区学院","教学型院校 tenure-track","K-12 私校","课程与内容开发","高校职员岗","测评与教材内容","数学软件与形式化","编辑与 AI 数学","其他"], uni=["高校教学岗","社区学院","教学型院校 tenure-track","高校职员岗"];
  const V=(v,ok,d)=>ok.includes(v)?v:d, txt=v=>v==null||v===""?"待核实":String(v);
  pick.forEach((j,i)=>{ const cat=V(j.cat,cats,"其他"), o={id:"c"+Date.now()+i,cat,cap:uni.includes(cat)?"exempt":"subject",inst:txt(j.inst),title:txt(j.title),city:txt(j.city),st:txt(j.st),type:txt(j.type),
      start:txt(j.start),dl:/^\d{4}-\d{2}-\d{2}$/.test(j.dl||"")?j.dl:null,hard:!!j.hard,dlNote:txt(j.dlNote),minQual:txt(j.minQual),
      grad:V(j.grad,["ok","byStart","risk","unknown"],"unknown"),gradNote:txt(j.gradNote),visa:V(j.visa,["no","limited","unknown"],"unknown"),visaNote:txt(j.visaNote),
      match:V(j.match,["strong","good","check"],"check"),why:txt(j.why),load:txt(j.load),salary:txt(j.salary),
      mats:Array.isArray(j.mats)&&j.mats.filter(m=>MAT[m]).length?j.mats.filter(m=>MAT[m]):["CHK"],refKind:V(j.refKind,["letters","contacts","none","unknown"],"unknown"),refN:parseInt(j.refN)||0,refNote:txt(j.refNote),
      url:/^https:\/\//.test(j.url||"")?j.url:(/^https:\/\//.test($("qaUrl").value.trim())?$("qaUrl").value.trim():"#"),src:"自行添加（粘贴识别）",added:iso,v:0,
      en:Object.assign({}, j.en&&typeof j.en==="object"?j.en:{}, {src:"Added by you (read from a pasted posting)"})};
    if(j.startNote) o.startNote=String(j.startNote);
    S.custom.push(o); });
  save(); $("dlg").close(); fillFilters(); render();
}
document.addEventListener("click", e=>{ if(e.target.id==="qaGo") qaRun(); else if(e.target.id==="qaAdd") qaAdd(); });
(()=>{ const st=document.createElement("style"); st.textContent=".qa{display:flex;flex-direction:column;gap:8px;padding:14px 16px;background:var(--accent-soft);border-radius:8px}.qa textarea{min-height:140px}.qa-item{grid-template-columns:auto 1fr!important;cursor:pointer}.qa-or{margin:6px 0 0;font-size:14px;color:var(--muted)}"; document.head.appendChild(st); })();

/* ---------- events ---------- */
document.addEventListener("change", e=>{
  const t=e.target;
  if(t.dataset.status!==undefined && t.matches("select")){ if(t.value) S.status[t.dataset.status]=t.value; else delete S.status[t.dataset.status]; save(); render(); }
  else if(t.dataset.ck){ const [id,m]=t.dataset.ck.split("|"); (S.checks[id]=S.checks[id]||{})[m]=t.checked; save(); }
});
document.addEventListener("input", e=>{
  const t=e.target;
  if(t.dataset.note!==undefined && t.id==="noteBox"){ S.notes[t.dataset.note]=t.value; save(); }
  else if(t.closest && t.closest(".filters")) render();
});
document.addEventListener("click", e=>{
  const rs=e.target.closest("[data-restore]");
  if(rs){ delete S.status[rs.dataset.restore]; save(); render(); return; }
  const sb=e.target.closest("[data-sorta]");
  if(sb){ const a=sb.dataset.sorta, b=sb.dataset.sortb, cur=$("fSort").value; $("fSort").value = (cur===a && b) ? b : a; render(); return; }
  const t=e.target.closest("[data-open],[data-close],[data-del]"); if(!t) return;
  if(t.dataset.open) openDetail(t.dataset.open);
  else if(t.dataset.del){ S.custom=S.custom.filter(j=>j.id!==t.dataset.del); save(); $("dlg").close(); fillFilters(); render(); }
  else { $("dlg").close(); render(); }
});
document.addEventListener("submit", e=>{
  if(e.target.id!=="addForm") return; e.preventDefault();
  const iso=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const mine=isEn()?"Added by you":"自行添加", blank=isEn()?"Not filled in":"未填";
  S.custom.push({id:"c"+Date.now(),cat:$("aCat").value,refKind:$("aRef").value,refN:parseInt($("aRefN").value)||0,refNote:mine,cap:$("aCap").value,inst:$("aInst").value.trim(),title:$("aTitle").value.trim(),city:$("aCity").value.trim()||"—",st:($("aSt").value.trim()||"—").toUpperCase(),
    type:$("aType").value,start:$("aStart").value.trim()||blank,dl:$("aDl").value||null,hard:$("aHard").value==="1",dlNote:"",minQual:$("aQual").value.trim()||blank,
    grad:$("aGrad").value,gradNote:mine,visa:$("aVisa").value,visaNote:mine,match:$("aMatch").value,why:mine,load:blank,salary:blank,
    mats:["CL","CV","TS","TE","REF3"],url:$("aUrl").value.trim()||"#",src:mine,added:iso,v:1});
  save(); $("dlg").close(); fillFilters(); render();
});
$("addBtn").addEventListener("click", openAdd);
(()=>{ const b=document.createElement("button"); b.id="langBtn"; b.type="button"; b.className="btn sm ghost"; b.style.marginRight="6px"; b.addEventListener("click",()=>setLang(isEn()?"zh":"en")); $("addBtn").before(b); })();
let dragId=null;
document.addEventListener("dragstart", e=>{ const c=e.target.closest&&e.target.closest("[data-drag]"); if(c){ dragId=c.dataset.drag; e.dataTransfer.setData("text/plain",dragId);} });
document.addEventListener("dragover", e=>{ const c=e.target.closest&&e.target.closest("[data-col]"); if(c){ e.preventDefault(); } });
document.addEventListener("drop", e=>{ const c=e.target.closest&&e.target.closest("[data-col]"); if(c&&dragId){ e.preventDefault(); if(c.dataset.col) S.status[dragId]=c.dataset.col; else delete S.status[dragId]; dragId=null; save(); render(); } });
function route(){ const h=location.hash.replace("#",""); view=["table","board","timeline","due","new","applied","bin"].includes(h)?h:(h==="tt"?"bin":"table"); render(); }
window.addEventListener("hashchange", route);

loadLocal(); applyStatic(); setSave("loading"); fillFilters(); route(); connect();
