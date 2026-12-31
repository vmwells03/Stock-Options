// Gathers company facts for the "Stocks to watch" screen. GitHub runs this on a schedule (.github/workflows/screen.yml).
// Company size and list: Nasdaq's stock list. Profit, cash flow, debt and revenue: SEC filings. Earnings dates: Nasdaq's calendar.
// Prices and options are not gathered here. The page reads those live with the visitor's own Alpaca keys.
import fs from 'node:fs';
const DAY=864e5,wait=ms=>new Promise(r=>setTimeout(r,ms)),day=t=>new Date(t).toISOString().slice(0,10),days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY);
async function get(url,headers={},tries=3){
  for(let i=1;;i++){let why;try{const r=await fetch(url,{headers:{'User-Agent':'covered-call-check-site/1.0',Accept:'application/json',...headers},signal:AbortSignal.timeout(40000)});if(r.ok)return await r.json();why=r.status;if(r.status===404||r.status===403)throw Object.assign(Error(why),{stop:1})}catch(e){if(e.stop)throw e;why=e.message}
    if(i>=tries)throw Error(why);await wait(2500*i)}
}
// All reported values for the first tag names that have data, newest first. One currency per company.
function facts(F,tags,cur){
  let best=[];for(const t of tags){const u=F['us-gaap']?.[t]?.units||F['ifrs-full']?.[t]?.units;const l=u&&(u[cur]||[]);if(!l?.length)continue;const m=new Map();for(const x of l)m.set((x.start||'')+x.end,x);const a=[...m.values()].sort((x,y)=>x.end<y.end?1:-1);if(!best.length||days(best[0].end,a[0].end)>40)best=a}
  return best;
}
// Trailing 12 months = last full year + this year so far - same part of last year.
export function trailing(l){
  const len=x=>days(x.start,x.end),yr=l.filter(x=>x.start&&len(x)>=350&&len(x)<=380);if(!yr.length)return null;
  const calc=(A)=>{const y=l.filter(x=>x.start&&x.end>A.end&&Math.abs(days(A.end,x.start))<=7&&len(x)<350).sort((a,b)=>a.end<b.end?1:-1)[0];if(!y)return{v:A.val,end:A.end};
    const p=l.find(x=>x.start&&Math.abs(days(A.start,x.start))<=7&&Math.abs(len(x)-len(y))<=8);return p?{v:A.val+y.val-p.val,end:y.end}:{v:A.val,end:A.end}};
  const now=calc(yr[0]),B=yr.find(x=>Math.abs(days(x.end,yr[0].end)-365)<=10);let prev=null;
  if(B){const y=l.filter(x=>x.start&&Math.abs(days(yr[0].start,x.start))<=7&&len(x)<350&&Math.abs(days(x.end,now.end)-365)<=10)[0];
    if(now.end===yr[0].end)prev=B.val;else if(y){const p=l.find(x=>x.start&&Math.abs(days(B.start,x.start))<=7&&Math.abs(len(x)-len(y))<=8);if(p)prev=B.val+y.val-p.val}}
  return{...now,prev:prev??null,yr:yr[0].val,yrPrev:B?.val??null};
}
// Some companies switch tags between yearly and quarterly reports. Take the tag with the most recent 12 months, or join the tags when that is more recent.
function newest(F,tags,cur){
  const all=new Map();for(const t of[...tags].reverse())for(const x of F['us-gaap']?.[t]?.units?.[cur]||F['ifrs-full']?.[t]?.units?.[cur]||[])all.set((x.start||'')+x.end,x);
  const c=[...tags.map(t=>trailing(facts(F,[t],cur))),trailing([...all.values()].sort((x,y)=>x.end<y.end?1:-1))].filter(Boolean);
  return c.reduce((a,b)=>!a||days(a.end,b.end)>40?b:a,null);
}
const T={
  ni:['NetIncomeLoss','ProfitLoss','NetIncomeLossAvailableToCommonStockholdersBasic','ProfitLossAttributableToOwnersOfParent'],
  cfo:['NetCashProvidedByUsedInOperatingActivities','NetCashProvidedByUsedInOperatingActivitiesContinuingOperations','CashFlowsFromUsedInOperatingActivities'],
  cap:['PaymentsToAcquirePropertyPlantAndEquipment','PaymentsToAcquirePropertyPlantAndEquipmentAndIntangibleAssets','PaymentsToAcquireOtherProductiveAssets','PaymentsForProceedsFromProductiveAssets','PaymentsToDevelopSoftware','PaymentsToExploreAndDevelopOilAndGasProperties','PaymentsToAcquireOilAndGasPropertyAndEquipment','PaymentsToAcquireProductiveAssets','PaymentsForCapitalImprovements','PaymentsToAcquireMachineryAndEquipment','PaymentsToAcquireBuildings','PaymentsToAcquireOtherPropertyPlantAndEquipment','PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities','PurchaseOfPropertyPlantAndEquipmentIntangibleAssetsOtherThanGoodwillInvestmentPropertyAndOtherNoncurrentAssets'],
  rev:['Revenues','RevenueFromContractWithCustomerExcludingAssessedTax','RevenueFromContractWithCustomerIncludingAssessedTax','RevenuesNetOfInterestExpense','SalesRevenueNet','Revenue','RevenueFromContractsWithCustomers'],
  debt:['DebtLongtermAndShorttermCombinedAmount','LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities','LongTermDebt','Borrowings'],
  debtN:['LongTermDebtNoncurrent','LongTermDebtAndCapitalLeaseObligations','LongtermBorrowings','SeniorNotes','NoncurrentPortionOfNoncurrentBorrowings'],debtC:['LongTermDebtCurrent','DebtCurrent','LongTermDebtAndCapitalLeaseObligationsCurrent','ShorttermBorrowings','CurrentPortionOfNoncurrentBorrowings'],
  cash:['CashAndCashEquivalentsAtCarryingValue','CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents','CashAndCashEquivalents'],eq:['StockholdersEquity','StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest','EquityAttributableToOwnersOfParent','Equity'],
};
export function company(F){
  const cnt={};for(const g of['us-gaap','ifrs-full'])for(const t of T.ni.concat(T.rev))for(const u in F[g]?.[t]?.units||{}){const e=F[g][t].units[u].at(-1)?.end||'';if(/^[A-Z]{3}$/.test(u)&&e>(cnt[u]||''))cnt[u]=e}
  const cur=Object.keys(cnt).sort((a,b)=>cnt[a]<cnt[b]?1:a==='USD'?-1:1)[0];if(!cur)return null;
  const f=k=>facts(F,T[k],cur),ni=trailing(f('ni')),cfo=newest(F,T.cfo,cur),cap=newest(F,T.cap,cur),o={cur};
  // Companies tag revenue in different ways. Take the most recent, and the largest when several are equally recent.
  const rv=T.rev.map(t=>trailing(facts(F,[t],cur))).filter(x=>x&&x.v>0),top=rv.map(x=>x.end).sort().at(-1),rev=rv.filter(x=>days(x.end,top)<40).sort((a,b)=>b.v-a.v)[0];
  const fresh=x=>x&&days(x.end,day(Date.now()))<500,near=(a,ref)=>a[0]&&Math.abs(days(a[0].end,ref))<200?a[0].val:null;
  if(fresh(ni)){o.ni=ni.v;o.end=ni.end;o.nip=ni.prev??undefined}if(fresh(cfo)){o.cfo=cfo.v;if(fresh(cap)&&Math.abs(days(cap.end,cfo.end))<200)o.fcf=cfo.v-Math.abs(cap.v)}
  if(fresh(rev)&&rev.v>0){o.rev=rev.v;const a=rev.prev??rev.yrPrev,b=rev.prev!=null?rev.v:rev.yr;if(a>0)o.g=b/a-1}
  const ref=o.end||day(Date.now()),d=near(f('debt'),ref),n=near(f('debtN'),ref),c=near(f('debtC'),ref);o.debt=n!=null?Math.max(n+(c||0),d||0):d;o.cash=near(f('cash'),ref);o.eq=near(f('eq'),ref);
  const as=near(facts(F,['Assets'],cur),ref),li=near(facts(F,['Liabilities'],cur),ref);if(as>0&&(li!=null||o.eq!=null))o.lev=(li??as-o.eq)/as;
  for(const k in o)if(o[k]==null)delete o[k];else if(typeof o[k]==='number')o[k]=k==='g'||k==='lev'?+o[k].toFixed(4):Math.round(o[k]);return o;
}
if(process.argv[2]){
  // items: every company, for Check a stock. big: the larger ones the Stocks to watch screen can use.
  const items={},big=s=>items[s].cap>=7e9&&items[s].px>=(/^(F|HOOD|PLTR|COIN)$/.test(s)?1:12),RAW='https://raw.githubusercontent.com/vmwells03/Stock-Options/screen/';
  for(const x of['nasdaq','nyse','amex'])for(const r of await get(`https://raw.githubusercontent.com/rreichel3/US-Stock-Symbols/main/${x}/${x}_full_tickers.json`)){
    const s=r.symbol.trim().replace('/','.'),px=+String(r.lastsale).replace(/[$,]/g,''),cap=+r.marketCap;
    if(!/^[A-Z]+(\.[A-Z])?$/.test(s)||!(cap>=5e7)||!(px>=1)||/\b(warrants?|rights?|units?|preferred|notes|debentures?|ETF|ETN|fund)\b|depositary shares.*(interest|series)|%/i.test(r.name))continue;
    items[s]={n:r.name,cap,px,ex:{nyse:'NYSE',nasdaq:'Nasdaq',amex:'NYSE American'}[x],sh:Math.round(cap/px),sec:r.sector,ind:r.industry};
  }
  const old={};for(const l of'ABCDEFGHIJKLMNOPQRSTUVWXYZ')Object.assign(old,await fetch(RAW+`facts/${l}.json`).then(r=>r.ok?r.json():{}).then(j=>j.items||{}).catch(()=>({})));
  // Filings are read again daily for large companies and weekly for the rest.
  const RULES=Date.parse('2026-12-31T04:55:00Z'); // Update this when the way figures are read changes, so older ones are gathered again.
  const NOW=Date.now(),FIG=['cur','ni','nip','end','cfo','fcf','rev','g','debt','cash','eq','lev','got'];let reused=0;
  for(const s in items)if(!big(s)&&old[s]?.got>Math.max(NOW-6.5*DAY,RULES)){for(const k of FIG)if(old[s][k]!=null)items[s][k]=old[s][k];reused++}
  const syms=Object.keys(items).filter(s=>!items[s].got).sort((a,b)=>items[b].cap-items[a].cap);console.log('reused',reused);console.log('companies',syms.length);
  const cik=new Map(Object.values(await get('https://www.sec.gov/files/company_tickers.json')).map(x=>[x.ticker.replace('-','.'),String(x.cik_str).padStart(10,'0')]));
  cik.set('XOM','0000034088'); // Its new parent company has no filing history yet.
  let ok=0,dbg=0,miss=[],i=0;const seen=new Map();
  const one=async()=>{while(i<syms.length){const s=syms[i++],c=cik.get(s),t=Date.now();if(!c){miss.push(s);continue}
    try{if(!seen.has(c))seen.set(c,get(`https://data.sec.gov/api/xbrl/companyfacts/CIK${c}.json`).then(j=>{const o=company(j.facts);if((o?.ni==null||o.fcf==null)&&big(s)&&dbg++<45){const G=j.facts['us-gaap']||j.facts['ifrs-full']||{},z=t=>Object.entries(G[t]?.units||{}).map(([u,l])=>u+' '+l.slice(-2).map(x=>x.start+'>'+x.end)).join();console.log('look',s,o?.ni,o?.cfo,o?.fcf,'|',T.cfo.concat(T.cap).filter(t=>G[t]).map(t=>t+' '+z(t)).join('; ').slice(0,700),'|',Object.keys(G).filter(k=>/capital(expend|add)|propertyplant.*(purchas|acqui|addition)|additionsto/i.test(k)).slice(0,8).join())}return o}));const f=await seen.get(c);items[s].got=NOW;if(f){Object.assign(items[s],f);if(f.ni!=null)ok++;else miss.push(s)}else miss.push(s)}catch(e){miss.push(s+':'+e.message)}
    await wait(Math.max(0,700-(Date.now()-t)))}};
  await Promise.all([one(),one(),one(),one()]);console.log('with filings',ok,'missing',miss.length,miss.slice(0,40).join(' '));
  let n=0,bad=0;for(let k=0;k<=60;k++){const d=day(Date.now()+k*DAY-5*36e5),w=new Date(d+'T12:00:00Z').getUTCDay();if(!w||w===6)continue;
    try{const j=await get('https://api.nasdaq.com/api/calendar/earnings?date='+d,{'Accept-Language':'en-US'},2);for(const r of j.data?.rows||[]){const o=items[r.symbol?.replace('/','.')];if(o&&!o.er){o.er=d;o.et=/pre/.test(r.time)?'before open':/after/.test(r.time)?'after close':'';n++}}}catch(e){bad++;if(bad===1)console.log('calendar',e.message);if(bad>5)break}await wait(400)}
  console.log('earnings dates',n,'failed days',bad);
  if(ok<200)throw Error('Too little data, so the last good file stays in place.');
  const by={},scr={};for(const s in items){const{cap,px,...o}=items[s];(by[s[0]]??={})[s]=o;if(big(s)&&o.ex!=='NYSE American'){const{got,nip,...z}=o;scr[s]=z}}
  fs.writeFileSync(process.argv[2],JSON.stringify({at:NOW,cal:bad<=5,items:scr}));fs.mkdirSync('facts',{recursive:true});for(const l in by)fs.writeFileSync(`facts/${l}.json`,JSON.stringify({at:NOW,cal:bad<=5,items:by[l]}));console.log('written',Object.keys(items).length,Object.keys(scr).length);
}
