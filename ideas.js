// The math behind "Stocks to watch". No page or network code here, so it can be tested on its own.
const Ideas=(()=>{
const DAY=864e5,mean=a=>a.reduce((x,y)=>x+y,0)/a.length,med=a=>{const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length?b.length%2?b[m]:(b[m-1]+b[m])/2:null};
const shift=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*DAY).toISOString().slice(0,10),gap=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/DAY),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ETFS={SPY:'S&P 500 ETF',QQQ:'Nasdaq 100 ETF',IWM:'Russell 2000 ETF'};
const GROUPS={Semiconductors:['NVDA','AMD','AVGO','MU','QCOM'],Technology:['AAPL','MSFT','AMZN','META','GOOGL'],Financials:['JPM','GS','BAC','MS'],'Higher-volatility growth':['TSLA','PLTR','COIN','HOOD'],'Consumer and industrial':['UBER','GM','F','CAT'],ETFs:['SPY','QQQ','IWM']};
const DEFAULTS={cap:10,price:20,adv:2,ivMin:25,ivMax:60,dMin:.15,dMax:.30,spread:10,oi:0,ovol:0,mon:0,beta:0,ivr:0,rsiMin:0,rsiMax:100,profit:0,fcf:0,noEarn:0,wF:30,wP:25,wV:20,wT:15,wL:10};
const WINDOWS={7:[4,10],14:[11,20],30:[21,37],45:[38,52]};

// ---- Price history
function rsi(c,n=14){if(c.length<n+2)return null;let g=0,l=0;for(let i=1;i<=n;i++){const d=c[i]-c[i-1];d>0?g+=d:l-=d}g/=n;l/=n;for(let i=n+1;i<c.length;i++){const d=c[i]-c[i-1];g=(g*(n-1)+Math.max(d,0))/n;l=(l*(n-1)+Math.max(-d,0))/n}return l===0?100:100-100/(1+g/l)}
const rets=c=>c.slice(1).map((x,i)=>Math.log(x/c[i]));
const hv=(c,n)=>{if(c.length<n+1)return null;const r=rets(c.slice(-n-1)),m=mean(r);return Math.sqrt(r.reduce((s,x)=>s+(x-m)**2,0)/(r.length-1)*252)};
const sma=(c,n)=>c.length<n?null:mean(c.slice(-n));
// Support and resistance: turning points of the past six months, grouped when within 2% of each other.
function levels(h,l,px){
  const H=h.slice(-126),L=l.slice(-126),w=5,pts=[];for(let i=w;i<H.length-w;i++){const a=H.slice(i-w,i+w+1),b=L.slice(i-w,i+w+1);if(H[i]===Math.max(...a))pts.push(H[i]);if(L[i]===Math.min(...b))pts.push(L[i])}
  pts.sort((a,b)=>a-b);const g=[];for(const p of pts){const z=g.at(-1);if(z&&p/z[0]-1<.02)z.push(p);else g.push([p])}
  const lv=g.map(z=>({p:mean(z),n:z.length})),pick=a=>a.find(x=>x.n>1)||a[0]||null;
  return{sup:pick(lv.filter(x=>x.p<px*.995).reverse()),res:pick(lv.filter(x=>x.p>px*1.005))};
}
function tech(b,spy){
  const c=b.map(x=>x.c),px=c.at(-1),n=c.length,at=(d)=>{const t=shift(b.at(-1).d,-d);let r=null;for(const x of b)if(x.d<=t)r=x.c;return r?px/r-1:null};
  let beta=null;if(spy){const m=new Map(spy.map(x=>[x.d,x.c])),p=b.map(x=>[x.c,m.get(x.d)]).filter(x=>x[1]);if(p.length>60){const x=rets(p.map(z=>z[0])),y=rets(p.map(z=>z[1])),mx=mean(x),my=mean(y);let cv=0,v=0;x.forEach((q,i)=>{cv+=(q-mx)*(y[i]-my);v+=(y[i]-my)**2});beta=cv/v}}
  const hi=Math.max(...b.map(x=>x.h)),s50=sma(c,50),s200=sma(c,200),r10=n>10?px/c[n-11]-1:null,m3=at(91);
  let tr='mixed';if(s200!=null&&s50!=null){if(px<s200&&s50<s200)tr='down';else if(px>s200&&m3!=null&&m3>.2)tr='steep';else if(px>s50&&s50>s200)tr='up';else if(m3!=null&&Math.abs(m3)<=.08)tr='side'}
  return{n,rsi:rsi(c),s50,s200,hv21:hv(c,21),hv63:hv(c,63),hv1y:hv(c,Math.min(252,n-1)),beta,m1:at(30),m3,m6:at(182),y1:n>=245?px/c[Math.max(0,n-253)]-1:null,dd:1-px/hi,r10,tr,...levels(b.map(x=>x.h),b.map(x=>x.l),px)};
}

// ---- Implied volatility
const N=x=>{const t=1/(1+.2316419*Math.abs(x)),p=.3989422804*Math.exp(-x*x/2)*t*(.31938153+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));return x>0?1-p:p};
const callPrice=(s,k,t,v,r=.04)=>{const q=v*Math.sqrt(t),d=(Math.log(s/k)+(r+v*v/2)*t)/q;return s*N(d)-k*Math.exp(-r*t)*N(d-q)};
function impVol(p,s,k,t,r=.04){if(!(p>Math.max(0,s-k*Math.exp(-r*t))+.005))return null;let lo=.03,hi=3;if(callPrice(s,k,t,hi,r)<p||callPrice(s,k,t,lo,r)>p)return null;for(let i=0;i<40;i++){const m=(lo+hi)/2;callPrice(s,k,t,m,r)<p?lo=m:hi=m}return(lo+hi)/2}
// Monthly expirations are third Fridays, or the Thursday before when that Friday is a market holiday.
function monthlies(from,to){const out=[];let[y,m]=from.split('-').map(Number);for(;;){const f=new Date(Date.UTC(y,m-1,1)).getUTCDay(),d=new Date(Date.UTC(y,m-1,1+(5-f+7)%7+14)).toISOString().slice(0,10);if(d>to)break;if(d>=from){const a=y%19,b=Math.floor(y/100),c=y%100,e=(19*a+b-(b>>2)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30,g=(32+2*(b%4)+2*(c>>2)-e-(c%4))%7,h=Math.floor((a+11*e+22*g)/451),q=e+g-7*h+114,good=shift(`${y}-${String(Math.floor(q/31)).padStart(2,'0')}-${String(q%31+1).padStart(2,'0')}`,-2);out.push(d===good||d.endsWith('-06-19')?shift(d,-1):d)}m++;if(m>12){m=1;y++}}return out}
const occ=(s,e,k)=>s.replace('.','')+e.slice(2).replace(/-/g,'')+'C'+String(Math.round(k*1000)).padStart(8,'0');
// Which past contracts to read: near-the-money monthly calls 20 to 50 days from expiring. raw = unadjusted daily closes.
function ivPlan(s,raw){
  const plan=[],set=new Set(),ex=monthlies(raw[0].d,shift(raw.at(-1).d,60));
  for(const b of raw){const e=ex.filter(x=>gap(b.d,x)>=20&&gap(b.d,x)<=50).sort((x,y)=>Math.abs(gap(b.d,x)-30)-Math.abs(gap(b.d,y)-30))[0];if(!e)continue;
    const st=b.c<25?1:b.c<100?2.5:b.c<250?5:b.c<600?10:b.c<1500?20:50,k=Math.round(b.c/st)*st;for(const z of[k,b.c>k?k+st:k-st])if(z>0&&Math.abs(z/b.c-1)<=.05){set.add(occ(s,e,z));plan.push([b.d,b.c,e,z])}}
  return{plan,codes:[...set]};
}
function ivSeries(s,plan,bars){
  const px=new Map();for(const k in bars)for(const x of bars[k])px.set(k+x.d,x);const by={};
  for(const[d,c,e,k]of plan){const x=px.get(occ(s,e,k)+d);if(!x)continue;const v=impVol(x.c,c,k,gap(d,e)/365);if(v)(by[d]??=[]).push([Math.abs(k/c-1),v])}
  return Object.keys(by).sort().map(d=>({d,v:by[d].sort((a,b)=>a[0]-b[0])[0][1]}));
}
function ivRank(vals,now){if(!vals||vals.length<100||!now)return null;const a=[...vals].sort((x,y)=>x-y),q=p=>a[Math.round((a.length-1)*p)],lo=q(.01),hi=q(.99);return{rank:hi>lo?clamp((now-lo)/(hi-lo))*100:null,pctl:a.filter(x=>x<now).length/a.length*100,n:a.length,lo,hi}}
// 30-day volatility from calls nearest the stock price, blended between the two closest expirations.
function iv30(cs,px){
  const by={};for(const c of cs)if(c.iv>0&&Math.abs(c.k/px-1)<.06)(by[c.dte]??=[]).push(c);
  const t=Object.keys(by).map(Number).sort((a,b)=>a-b).map(d=>({d,v:by[d].sort((a,b)=>Math.abs(a.k-px)-Math.abs(b.k-px))[0].iv}));if(!t.length)return null;
  const a=t.filter(x=>x.d<=30).at(-1),b=t.find(x=>x.d>=30);if(!a||!b||a===b)return(a||b).v;const va=a.v**2*a.d,vb=b.v**2*b.d;return Math.sqrt((va+(vb-va)*(30-a.d)/(b.d-a.d))/30);
}

// ---- One covered call, per 100 shares. Premium uses the bid.
function calc(px,c){
  const y=c.bid/px,mid=(c.bid+c.ask)/2;
  return{cost:px*100,prem:c.bid*100,premMid:mid*100,y,yMid:mid/px,week:y*7/c.dte,mon:y*30/c.dte,year:y*365/c.dte,otm:c.k/px-1,be:px-c.bid,maxP:(c.k-px+c.bid)*100,maxL:(px-c.bid)*100,called:(c.k-px+c.bid)/px,
    move:c.iv?px*c.iv*Math.sqrt(c.dte/365):null,sp:mid>0?(c.ask-c.bid)/mid:null,
    vs:[-.2,-.1,-.05,0,.05,.1,.2].map(m=>{const s=px*(1+m);return{m,s,hold:(s-px)*100,cc:(Math.min(s,c.k)-px+c.bid)*100}})};
}
const biotech=x=>/biotech|biological/i.test(x.ind||''),financial=x=>/finance|financial/i.test(x.sec||'')||/bank|insur/i.test(x.ind||'');
// Reasons a stock fails the screen before options are looked at.
function gate(x,R){
  const o=[];if(!x.etf){if(!(x.cap>=R.cap*1e9))o.push(x.cap?`market value is ${(x.cap/1e9).toFixed(1)} billion, under your $${R.cap} billion minimum`:'market value is unknown');if(biotech(x)&&!(x.ni>0))o.push('it is a biotech company without a profit');if(R.profit&&!(x.ni>0))o.push(x.ni==null?'its profit is unknown':'it lost money over the past 12 months');if(R.fcf&&!financial(x)&&!(x.fcf>0))o.push(x.fcf==null?'its free cash flow is unknown':'its free cash flow is negative')}
  if(!(x.px>=R.price))o.push(`the share price is under $${R.price}`);if(!(x.adv>=R.adv*1e6))o.push(`it trades ${(x.adv/1e6).toFixed(1)} million shares a day, under your ${R.adv} million minimum`);
  if(R.budget>0&&x.px*100>R.budget)o.push('100 shares cost more than your budget');return o;
}
const okContract=(c,R,x)=>c.k>x.px&&c.bid>0&&c.ask>=c.bid&&c.delta!=null&&c.delta>=R.dMin-1e-9&&c.delta<=R.dMax+1e-9&&(c.ask-c.bid)/((c.ask+c.bid)/2)*100<=R.spread&&(!R.oi||c.oi>=R.oi)&&(!R.ovol||c.vol>=R.ovol)&&(!R.mon||c.bid/x.px*3000/c.dte>=R.mon)&&!(R.noEarn&&x.er&&x.er<=c.exp);
function late(x,R){
  const o=[];if(!x.iv)return['no implied volatility was available'];const v=x.iv*100;
  if(v<R.ivMin)o.push(`its implied volatility of ${v.toFixed(0)}% is under your ${R.ivMin}% minimum`);if(v>R.ivMax)o.push(`its implied volatility of ${v.toFixed(0)}% is over your ${R.ivMax}% maximum`);
  if(R.beta&&!(x.t.beta<=R.beta))o.push('its beta is too high or unknown');if(R.ivr&&!(x.ivr?.rank>=R.ivr))o.push('its IV rank is too low or unknown');if(x.t.rsi!=null&&(x.t.rsi<R.rsiMin||x.t.rsi>R.rsiMax))o.push(`its RSI is ${x.t.rsi.toFixed(0)}`);
  return o;
}

// ---- Score. Each part returns points earned out of points possible. Missing company figures earn nothing and are listed.
function companyScore(x){
  const p=[],miss=[],add=(n,got,of,why)=>p.push({n,got,of,why});const t=x.t;
  if(!x.etf){
    const debtBad=financial(x);
    x.ni==null?(miss.push('12-month profit'),add('Profit',0,8,'not available')):add('Profit',x.ni>0?8:0,8,x.ni>0?'profitable over the past 12 months':'lost money over the past 12 months');
    if(!debtBad){x.fcf==null?(miss.push('free cash flow'),add('Free cash flow',0,7,'not available')):add('Free cash flow',x.fcf>0?7:0,7,x.fcf>0?'positive':'negative');
      if(x.debt==null&&x.lev!=null)add('Debt',x.lev<=.6?5:x.lev<=.8?2.5:0,5,`everything it owes equals ${Math.round(x.lev*100)}% of what it owns`);else if(x.debt==null){miss.push('debt');add('Debt',0,5,'not available')}else{const net=x.debt-(x.cash||0),r=x.cfo>0?net/x.cfo:null;add('Debt',net<=0?5:r==null?0:r<=3?5:r<=5?2.5:0,5,net<=0?'more cash than debt':r==null?'debt without cash flow to cover it':`${r.toFixed(1)} years of operating cash flow to repay`)}}
    x.g==null?(miss.push('revenue growth'),add('Revenue',0,5,'not available')):add('Revenue',x.g>=0?5:x.g>=-.05?2:0,5,`${x.g>=0?'up':'down'} ${Math.abs(x.g*100).toFixed(0)}% from a year earlier`);
  }
  const bp=t.beta==null?0:2.5*clamp((2-t.beta)/.9),dp=2.5*clamp((.4-t.dd)/.3);add('Downside risk',bp+dp,5,`beta ${t.beta==null?'unknown':t.beta.toFixed(1)}, ${(t.dd*100).toFixed(0)}% below its one-year high`);if(t.beta==null)miss.push('beta');
  return{p,miss};
}
function score(x,c,R){
  const t=x.t,k=calc(x.px,c),co=companyScore(x),miss=[...co.miss];
  const pr=[{n:'Monthly yield at the bid',got:25*clamp((k.mon-.004)/.016),of:25,why:`${(k.mon*100).toFixed(2)}% a month`}];
  const v=[],r=t.hv21?x.iv/t.hv21:null;if(r==null)miss.push('historical volatility');v.push({n:'Implied against actual movement',got:r==null?0:8*clamp((r-.9)/.35),of:8,why:r==null?'not available':`options price in ${r.toFixed(2)} times the past month's actual movement`});
  v.push({n:'Preferred range of 30% to 50%',got:x.iv>=.3&&x.iv<=.5?4:x.iv>=.25&&x.iv<=.6?2:0,of:4,why:`implied volatility is ${(x.iv*100).toFixed(0)}%`});
  if(x.ivr?.rank!=null){v.push({n:'IV rank',got:4*clamp(x.ivr.rank/50),of:4,why:x.ivr.rank.toFixed(0)+' out of 100'});v.push({n:'IV percentile',got:4*clamp(x.ivr.pctl/60),of:4,why:x.ivr.pctl.toFixed(0)+' out of 100'})}else miss.push('IV rank and percentile');
  const T=[{n:'Trend',got:{side:6,up:6,mixed:3,steep:2,down:0}[t.tr],of:6,why:TREND[t.tr]},{n:'RSI',got:t.rsi==null?0:t.rsi>=45&&t.rsi<=65?4:t.rsi>=35&&t.rsi<=72?2:0,of:4,why:t.rsi==null?'not available':t.rsi.toFixed(0)},{n:'Moving averages',got:(t.s50!=null&&x.px>t.s50?1.5:0)+(t.s200!=null&&x.px>t.s200?1.5:0),of:3,why:t.s200==null?'not enough history':`${x.px>t.s50?'above':'below'} the 50-day and ${x.px>t.s200?'above':'below'} the 200-day`},{n:'No recent sell-off',got:t.r10>-.08?2:0,of:2,why:`${t.r10>=0?'up':'down'} ${Math.abs(t.r10*100).toFixed(0)}% in 10 trading days`}];
  if(t.s200==null)miss.push('200-day average');
  const L=[{n:'Open contracts',got:c.oi==null?0:c.oi>=500?4:c.oi>=100?2:0,of:4,why:c.oi==null?'not available':c.oi.toLocaleString('en-US')},{n:'Traded that day',got:c.vol==null?0:c.vol>=100?3:c.vol>=25?1:0,of:3,why:c.vol==null?'not available':c.vol.toLocaleString('en-US')},{n:'Bid-ask gap',got:k.sp<=.05?3:k.sp<=.1?1.5:0,of:3,why:(k.sp*100).toFixed(1)+'%'}];
  if(c.oi==null)miss.push('open contracts');
  const part=(n,w,p)=>{const of=p.reduce((s,q)=>s+q.of,0),g=p.reduce((s,q)=>s+q.got,0);return{n,w:+w,s:of?g/of:0,p}},parts=[part('Company and downside risk',R.wF,co.p),part('Premium yield',R.wP,pr),part('Implied volatility',R.wV,v),part('Price trend',R.wT,T),part('Options liquidity',R.wL,L)],W=parts.reduce((s,p)=>s+p.w,0)||1;
  for(const p of parts)p.pts=p.s*p.w*100/W,p.max=p.w*100/W;return{total:parts.reduce((s,p)=>s+p.pts,0),parts,k,miss};
}
const TREND={side:'moving sideways',up:'rising steadily',mixed:'mixed',steep:'rising fast, so it could run past your strike',down:'falling, below its long-term average'};
function risk(x,c){
  const t=x.t,o=[],add=(n,s)=>o.push({n,s});const P=v=>(v*100).toFixed(0)+'%';
  if(x.er&&x.er<=c.exp)add(2,`Earnings are listed for ${x.er}, before this call expires. The stock can jump or drop sharply.`);
  if(x.iv>.5)add(2,`Implied volatility of ${P(x.iv)} is high. Traders expect large moves.`);
  if(t.hv21&&x.iv/t.hv21>1.4)add(1,`Options price in much more movement than the stock has shown lately (${P(x.iv)} against ${P(t.hv21)}). Look for an upcoming event.`);
  if(t.hv21&&x.iv/t.hv21<.9)add(1,`The stock has moved more lately (${P(t.hv21)}) than options price in (${P(x.iv)}), so the premium is thin for the risk.`);
  if(t.beta>1.6)add(1,`Beta of ${t.beta.toFixed(1)} means it tends to move much more than the market.`);
  if(t.tr==='down')add(2,'The stock is in a downtrend, below its 200-day average.');if(t.r10<=-.08)add(1,`It fell ${P(-t.r10)} in the past 10 trading days.`);if(t.dd>.3)add(1,`It is ${P(t.dd)} below its one-year high.`);
  if(t.tr==='steep')add(1,`It rose ${P(t.m3)} in three months. A covered call caps your gain if that continues.`);if(t.rsi>70)add(1,`RSI of ${t.rsi.toFixed(0)} suggests it may have risen too quickly.`);
  if(!x.etf){if(x.ni<=0)add(2,'The company lost money over the past 12 months.');if(!financial(x)&&x.fcf<=0)add(1,'Free cash flow is negative.');if(x.g<-.05)add(1,`Revenue fell ${P(-x.g)} from a year earlier.`)}
  if(x.div&&x.div.d<=c.exp)add(0,`Goes ex-dividend on ${x.div.d} ($${x.div.amt} a share). If the call is above the strike the day before, the buyer may take your shares early to collect it.`);
  const n=o.reduce((s,z)=>s+z.n,0);return{lv:n<=1?'good':n<=3?'mid':'bad',name:n<=1?'Lower risk':n<=3?'Medium risk':'Higher risk',o};
}
function reasons(x,c,S){
  const t=x.t,k=S.k,o=[],P=(v,d=0)=>(v*100).toFixed(d)+'%';
  if(x.etf)o.push('It is a broad fund, so one company cannot sink it.');else{const g=[x.ni>0&&'profitable',!financial(x)&&x.fcf>0&&'producing free cash',x.g>=0&&`growing revenue (up ${P(x.g)})`].filter(Boolean);if(g.length)o.push(`The company is ${g.length>1?g.slice(0,-1).join(', ')+' and '+g.at(-1):g[0]}.`)}
  o.push(`The $${c.k} call pays $${Math.round(k.prem).toLocaleString('en-US')} at the bid, or ${P(k.y,2)} of the stock's cost for ${c.dte} days.`);
  if(t.hv21&&x.iv>t.hv21)o.push(`Options price in more movement (${P(x.iv)}) than the stock has shown over the past month (${P(t.hv21)}), which favors sellers.`);
  if(x.ivr?.rank>50)o.push(`Volatility is high for this stock, with an IV rank of ${x.ivr.rank.toFixed(0)}.`);
  if(t.tr==='side'||t.tr==='up')o.push(`The price is ${TREND[t.tr]}${t.rsi>=45&&t.rsi<=65?`, with a balanced RSI of ${t.rsi.toFixed(0)}`:''}.`);
  if(c.oi>=500&&k.sp<=.05)o.push('The contract is easy to trade, with plenty of open contracts and a small bid-ask gap.');
  o.push(`The stock can rise ${P(k.otm,1)} before your shares would be called away.`);return o;
}
const win=d=>+Object.keys(WINDOWS).find(w=>d>=WINDOWS[w][0]&&d<=WINDOWS[w][1])||0;
// Best contract in each expiration window for one stock, using the current rules.
function best(x,R){const o={};for(const c of x.cs||[]){const w=win(c.dte);if(!w||!okContract(c,R,x))continue;const S=score(x,c,R);if(!o[w]||S.total>o[w].S.total)o[w]={c,S,w}}return o}
return{ETFS,GROUPS,DEFAULTS,WINDOWS,TREND,rsi,hv,tech,levels,impVol,callPrice,monthlies,ivPlan,ivSeries,ivRank,iv30,calc,gate,late,okContract,score,risk,reasons,best,win,biotech,financial,occ,med};
})();
if(typeof module!=='undefined')module.exports=Ideas;
