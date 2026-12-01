/* ---------- language ---------- */
let LANG = (()=>{ try{ return localStorage.getItem("mathJobTrackerLang")==="en" ? "en" : "zh"; }catch(e){ return "zh"; } })();
const EN = window.EN || {};
const isEn = () => LANG==="en";
const t = (zh,en) => isEn() ? en : zh;
const HAS_CJK = /[　-〿㐀-鿿＀-￯]/;
const enOf = (group,k,zh) => { const g=EN[group]||{}; return g[k]!=null ? g[k] : (zh!=null && !HAS_CJK.test(String(zh)) ? zh : (EN.fallbackWord||"—")); };
function X(j,f){
  const v=j[f]; if(!isEn() || v==null) return v;
  if(j.en && j.en[f]!=null) return j.en[f];
  const o=(EN.jobs||{})[j.id]; if(o && o[f]!=null) return o[f];
  const s=String(v); if(!HAS_CJK.test(s)) return v;
  const p=(EN.phrase||{})[s]; if(p!=null) return p;
  return (EN.fallback||{})[f] || "See the official posting for details.";
}
const MAT = {CL:"Cover letter",CV:"CV",TS:"Teaching statement",RS:"Research statement",TE:"教学评价 / 教学成效证据",TP:"Teaching portfolio",DS:"Diversity / inclusive teaching statement",SS:"Service statement",LP:"Lesson plan 样例",TR:"成绩单",REF3:"3 封推荐信（至少 1 封谈教学）",REF2:"2 封推荐信（1 封谈教学）",REFc:"3 位推荐人联系方式",AMS:"AMS cover sheet",PL:"Publication list",CT:"独立授课清单",CHK:"核对官方页面的材料清单"};
const matName = m => isEn() ? enOf("mat",m,MAT[m]||m) : (MAT[m]||m);
const STATUS = ["","重要","已提交","面试","Offer","被拒","取消"];
const APPLIED = ["Offer","面试","已提交","被拒"];
const stLabel = s => s==="" ? t("未标记","Not marked") : (isEn() ? enOf("status",s,s) : s);
const SUBMITTED = ["已提交","面试","Offer"];
const mark = j => (statusOf(j)==="重要" ? '<span class="impstar" title="'+t("重要","Important")+'">★</span> ' : "") + (SUBMITTED.includes(statusOf(j)) ? '<span class="subcheck" title="'+t("已提交","Submitted")+'">✓</span> ' : "");
const GRAD = {ok:"接受 ABD / 硕士",byStart:"入职前拿到博士",risk:"资格限制",unknown:"未说明"};
const VISA = {no:"明确不担保",limited:"担保有限制",unknown:"签证未说明"};
const CAP = {exempt:"H-1B 不占名额",subject:"H-1B 需抽签",unknown:"H-1B 待确认"};
const gradL = k => isEn() ? enOf("grad",k,"") : GRAD[k];
const visaL = k => isEn() ? enOf("visa",k,"") : VISA[k];
const capL = k => isEn() ? enOf("cap",k,"") : CAP[k];
const catOf = j => j.cat || "高校教学岗", capOf = j => j.cap || (String(j.id).startsWith("c") && /^c\d+$/.test(j.id) ? "unknown" : "exempt");
const catL = c => isEn() ? enOf("cat",c,c) : c;
const typeL = ty => isEn() ? enOf("type",ty,ty) : ty;
const START = {summer:"2027 夏入职",fall:"2027 秋入职",spring:"2027-06 前入职",asap:"录用后尽快入职",term:"按学期聘任",unknown:"入职时间待核实"};
const START_NOTE = {summer:"毕业时间需赶在入职日之前，注意核对学位授予日期。",fall:"夏季毕业后入职，时间上吻合。",spring:"入职早于 2027 年 6 月 1 日，不符合你的入职时间。",asap:"公司现在招的人通常要几周内到岗。你要到 2027 年夏才能全职入职，建议 2027 年 3–5 月再投，或申请时直接问能否延后到毕业后入职。",term:"按学期或季度聘任，需问清是否有 2027 秋的名额。",unknown:"启事里没查到入职时间，需打开链接确认。"};
const startL = k => isEn() ? enOf("start",k,"") : START[k];
const startNoteL = k => isEn() ? enOf("startNote",k,"") : START_NOTE[k];
function startKind(j){ const t=String(j.start||""); const m=/^(20\d\d-\d\d)/.exec(t); if(m){ const ym=m[1]; if(ym<"2027-06") return "spring"; if(ym<="2027-07") return "summer"; return "fall"; } if(/滚动/.test(t)) return "asap"; if(/按/.test(t)) return "term"; return "unknown"; }
const isEarly = j => startKind(j)==="spring";
const hasDate = j => /^20\d\d/.test(j.start||"");
const startCell = j => { const k=startKind(j); return '<span class="pill '+({summer:"ok",fall:"ok",asap:"soon",term:"soon",spring:"risk"}[k]||"")+'">'+startL(k)+'</span>'+(hasDate(j)?'<small class="mono">'+esc(j.start)+'</small>':''); };
const REFMAP = {
 "harvard-prec":["letters",3,"列 3–5 位推荐人，至少 3 封到齐申请才算完整"],
 "harvard-lect":["letters",3,"列 3–5 位推荐人，至少 3 封到齐申请才算完整"],
 "cmu-atp":["letters",3,"至少 3 封，其中至少 2 封谈教学"],
 "tcnj-lect":["letters",3,"3 封，其中至少 2 封谈教学"],
 "smu-lect":["letters",2,"至少 2 封，其中 1 封专门谈教学"],
 "bucknell-atf":["letters",3,"3 封，至少 1 封谈教学（不能只引用学生评价）"],
 "williams-vap":["letters",3,"3 封，至少 1 封谈教学"],
 "middlebury-vap":["letters",3,"3 封，至少 2 封谈教学"],
 "trinity-vap":["letters",3,"至少 3 封，其中 1 封谈教学成效"],
 "ucsd-pool":["letters",1,"1–4 封，其中 1 封必须专门谈教学"],
 "ucf-lect":["none",0,"申请材料里没有推荐信；只要 CV、求职信、教学理念和授课清单"],
 "umn-crookston":["none",0,"只要求职信、CV 和成绩单"],
 "gasou-lect":["contacts",3,"至少 3 位推荐人的姓名和联系方式，不用先交信"],
 "tamiu-lect":["contacts",3,"3 位推荐人的姓名和联系方式"],
 "berkeley-pool":["contacts",2,"2–3 位推荐人的联系方式"],
 "nyit-tap":["contacts",0,"交一份推荐人名单即可"]
};
const refOf = j => {
  if(j.refKind) return [j.refKind, j.refN||0, X(j,"refNote")||""];
  const r=REFMAP[j.id];
  if(r) return [r[0], r[1], isEn() ? enOf("refmap",j.id,"") : r[2]];
  return ["unknown",0,t("启事里没查到推荐信要求，需打开链接确认","The posting doesn't state reference requirements; check the official page.")];
};
const refLabel = j => { const r=refOf(j), n=(j.id==="ucsd-pool"?"1–4":r[1]);
  if(r[0]==="letters") return t("需 "+n+" 封推荐信", n+" letter"+(n===1?"":"s")+" required");
  if(r[0]==="contacts") return t("只需推荐人联系方式","Referee contacts only");
  if(r[0]==="none") return t("申请时不需要推荐信","No letters to apply");
  return t("推荐信待核实","References TBC"); };
const refCell = j => { const r=refOf(j); return '<span class="pill '+({letters:"soon",contacts:"good",none:"ok"}[r[0]]||"")+'">'+refLabel(j)+'</span>'; };
const MATCH = {strong:"Strong match",good:"较合适",check:"需自行判断"};
const matchL = k => isEn() ? enOf("match",k,"") : MATCH[k];
const MJ="https://www.mathjobs.org/jobs/list", CHR="https://jobs.chronicle.com/jobs/mathematics/united-states/", CHRNJ="https://jobs.chronicle.com/jobs/mathematics/new-jersey/";

