// The covered call suitability rating on "Check a stock". Rules only, no page or network code. Same inputs always give the same score.
const Fit=(()=>{
const DEFAULTS={good:75,med:50,capHi:10,capMid:2,pCap:8,pCapMid:4,pNi:8,pFcf:8,pRev:6,bankFcf:1,dMin:.2,dMax:.3,y7Hi:.35,y7Lo:.15,y14Hi:.7,y14Lo:.3,y30Hi:1.5,y30Lo:.65,y45Hi:2.25,y45Lo:1,y60Hi:3,y60Lo:1.3,y90Hi:4.5,y90Lo:1.95,pY:25,
  ivLo:25,ivHi:50,ivLo2:15,ivHi2:65,pIv:10,rkLo:50,rkHi:80,rkLo2:25,pRk:5,hvLo:1.05,hvHi:1.5,hvLo2:.85,hvHi2:2,pHv:5,pTr:6,steep:20,bear:10,rsiLo:45,rsiHi:65,rsiLo2:35,rsiHi2:75,pRsi:4,pMa:5,
  spG:5,spM:10,pSp:6,oiHi:500,oiLo:100,pOi:2,voHi:100,voLo:20,pVo:2,spCap:15,capEarn:1,capNews:1,capBear:1,burn:12};
// [heading, [[key, label, 1 for a checkbox], ...]]
const FIELDS=[['Rating',[['good','Good fit from (points)'],['med','Medium fit from (points)']]],
['Company quality',[['capHi','Large company, from ($ billions)'],['capMid','Mid-size company, from ($ billions)'],['pCap','Points: large company'],['pCapMid','Points: mid-size company'],['pNi','Points: positive earnings'],['pFcf','Points: positive free cash flow'],['pRev','Points: growing revenue'],['bankFcf','Leave cash flow out for banks and insurers',1]]],
['Premium yield',[['dMin','Delta, minimum'],['dMax','Delta, maximum'],['y7Hi','7 days, full points from (%)'],['y7Lo','7 days, half points from (%)'],['y14Hi','14 days, full points from (%)'],['y14Lo','14 days, half points from (%)'],['y30Hi','30 days, full points from (%)'],['y30Lo','30 days, half points from (%)'],['y45Hi','45 days, full points from (%)'],['y45Lo','45 days, half points from (%)'],['y60Hi','60 days, full points from (%)'],['y60Lo','60 days, half points from (%)'],['y90Hi','90 days, full points from (%)'],['y90Lo','90 days, half points from (%)'],['pY','Points: premium yield']]],
['Volatility',[['ivLo','IV, full points from (%)'],['ivHi','IV, full points to (%)'],['ivLo2','IV, half points from (%)'],['ivHi2','IV, half points to (%)'],['pIv','Points: IV'],['rkLo','IV rank, full points from'],['rkHi','IV rank, full points to'],['rkLo2','IV rank, half points from'],['pRk','Points: IV rank'],['hvLo','IV/HV, full points from'],['hvHi','IV/HV, full points to'],['hvLo2','IV/HV, half points from'],['hvHi2','IV/HV, half points to'],['pHv','Points: IV/HV']]],
['Price trend',[['steep','Strongly bullish: up more than (%) in 3 months'],['bear','Strongly bearish: down at least (%) in 3 months'],['pTr','Points: trend'],['rsiLo','RSI, full points from'],['rsiHi','RSI, full points to'],['rsiLo2','RSI, half points from'],['rsiHi2','RSI, half points to'],['pRsi','Points: RSI'],['pMa','Points: moving averages']]],
['Options liquidity',[['spG','Bid-ask gap, full points below (%)'],['spM','Bid-ask gap, half points to (%)'],['pSp','Points: bid-ask gap'],['oiHi','Open contracts, full points from'],['oiLo','Open contracts, half points from'],['pOi','Points: open contracts'],['voHi','Daily volume, full points from'],['voLo','Daily volume, half points from'],['pVo','Points: daily volume']]],
['Limits',[['spCap','Limit to Medium when the gap is over (%)'],['burn','Distress: months of cash left, under'],['capEarn','Limit to Medium for earnings before expiration',1],['capNews','Limit to Medium for serious negative news',1],['capBear','Limit to Medium for a strongly bearish trend',1]]]];
// Days until expiration covered by each length of time. The yield needed for 45 to 90 days keeps the 30-day pace.
const TERMS={7:[4,10],14:[11,21],30:[22,37],45:[38,52],60:[53,75],90:[76,100]};
const BADNEWS=/\b(bankruptcy|chapter 11|going concern|delist\w*|accounting (fraud|irregularit\w*|probe)|restat(es?|ing|ement) (of )?(its )?(financ|earnings|results)|sec (charges|probe|investigat\w*|sues)|doj (charges|probe|investigat\w*|sues)|criminal (charges|probe|investigation)|fraud (charges|probe|investigation)|indict\w*|subpoena\w*|default(s|ed)? on|credit downgrade|(slashes|cuts|withdraws|lowers) (its |full.year |annual )*(guidance|outlook|forecast)|profit warning|short.seller report)\b/i,SPAM=/law firm|shareholder alert|investor alert|class action|investors? (who|with|are)|deadline|lost money|rosen|pomerantz|levi & korsinsky/i;
const P=(v,d=0)=>(v*100).toFixed(d)+'%',big=v=>'$'+(Math.abs(v)>=1e12?(Math.abs(v)/1e12).toFixed(2)+' trillion':Math.abs(v)>=1e9?(Math.abs(v)/1e9).toFixed(1)+' billion':(Math.abs(v)/1e6).toFixed(0)+' million');
const r6=v=>Math.round(v*1e6)/1e6; // Keeps tiny rounding errors from moving a value across a cutoff.
const bank=x=>/finance|financial/i.test(x.sec||'')||/bank|insur/i.test(x.ind||'');
// Full, half or no points for a value inside a range.
const band=(v,lo,hi,lo2,hi2)=>v>=lo&&v<=hi?1:v>=lo2&&v<=hi2?.5:0;
// Price trend from the 50-day and 200-day averages and the three-month change.
function trend(px,t,R){
  if(!t||t.s50==null||t.m3==null)return null;const m=r6(t.m3*100),chg=`${m>=0?'up':'down'} ${Math.abs(m).toFixed(0)}% in 3 months`;
  if(t.s200!=null&&px<t.s200&&t.s50<t.s200&&m<=-R.bear)return{f:0,k:'bear',n:'Strongly bearish',why:`below its 200-day average and ${chg}`};
  if(m>R.steep)return{f:.5,k:'steep',n:'Strongly bullish',why:`${chg}, so it may run past your strike`};
  if(Math.abs(m)<=8&&(t.s200==null||px>=t.s200*.97))return{f:1,k:'side',n:'Sideways',why:chg};
  if(m>0&&px>t.s50&&(t.s200==null||px>t.s200))return{f:1,k:'up',n:'Moderately bullish',why:chg};
  return{f:.5,k:'mixed',n:m<0?'Mildly bearish':'Mixed',why:chg};
}
// Distressed: negative equity with losses, or losing money and burning cash with less than a year of cash left.
function distress(x,R){
  if(x.etf)return'';if(x.eq<0&&x.ni<0)return'it owes more than it owns and is losing money';
  if(!bank(x)&&x.ni<0&&x.fcf<0&&x.cash!=null&&x.cash/-x.fcf*12<R.burn)return`it is losing money and has about ${Math.round(x.cash/-x.fcf*12)} months of cash at its current spending`;return'';
}
const badNews=x=>(x.news||[]).filter(n=>BADNEWS.test(n.h)&&!SPAM.test(n.h));
function item(n,of,f,why,miss){return{n,of,got:f==null?0:of*f,f,why:f==null?(miss||'not available, so no points'):why}}
function rate(x,R){
  const t=x.t||{},miss=[],hard=[];
  // Company
  let co;if(x.etf)co=[];else{
    co=[item('Market value',R.pCap,x.cap==null?null:x.cap>=R.capHi*1e9?1:x.cap>=R.capMid*1e9?R.pCapMid/(R.pCap||1):0,x.cap==null?'':big(x.cap)),
      item('Earnings, 12 months',R.pNi,x.ni==null?null:x.ni>0?1:0,x.ni==null?'':(x.ni>0?'positive':'negative')),
      item('Free cash flow, 12 months',R.pFcf,x.fcf==null?null:x.fcf>0?1:0,x.fcf==null?'':(x.fcf>0?'positive':'negative')),
      item('Revenue growth',R.pRev,x.g==null?null:x.g>0?1:0,x.g==null?'':`${x.g>=0?'up':'down'} ${Math.abs(x.g*100).toFixed(0)}% from a year earlier`)];
    if(bank(x)&&R.bankFcf)co.splice(2,1);
  }
  // Volatility
  const iv=x.iv==null?null:r6(x.iv*100),ratio=x.iv&&t.hv21?r6(x.iv/t.hv21):null,rk=x.ivr?.rank==null?null:Math.round(x.ivr.rank),rsi=t.rsi==null?null:Math.round(t.rsi);
  const vo=[item('Implied volatility',R.pIv,iv==null?null:band(iv,R.ivLo,R.ivHi,R.ivLo2,R.ivHi2),iv==null?'':iv.toFixed(1)+'%'),item('IV rank',R.pRk,rk==null?null:rk>=R.rkLo&&rk<=R.rkHi?1:rk>=R.rkLo2?.5:0,rk==null?'':rk.toFixed(0)+' out of 100'),
    item('IV against actual movement',R.pHv,ratio==null?null:band(ratio,R.hvLo,R.hvHi,R.hvLo2,R.hvHi2),ratio==null?'':`${ratio.toFixed(2)} times the past month's ${P(t.hv21)}`)];
  // Trend
  const tr=trend(x.px,t,R),up=[t.s50,t.s200].map(s=>s==null?null:x.px>s),ab=up.filter(Boolean).length;
  const te=[item('Price trend',R.pTr,tr?tr.f:null,tr?tr.n.toLowerCase()+', '+tr.why:''),item('RSI',R.pRsi,rsi==null?null:band(rsi,R.rsiLo,R.rsiHi,R.rsiLo2,R.rsiHi2),rsi==null?'':String(rsi)),
    item('Moving averages',R.pMa,up.includes(null)?null:ab/2,ab===2?'above both the 50-day and 200-day':ab===0?'below both the 50-day and 200-day':`above only the ${up[0]?'50':'200'}-day`)];
  const news=badNews(x),dis=distress(x,R);
  if(dis)hard.push(['bad',`This looks financially distressed: ${dis}.`]);
  if(R.capNews&&news.length>=2&&!x.newsOk)hard.push(['mid',`${news.length} recent headlines point to serious trouble, such as "${news[0].h}". Read them and decide if this still matters.`,'news']);
  if(R.capBear&&tr?.k==='bear')hard.push(['mid',`The stock is in a strongly bearish trend: ${tr.why}.`]);
  const cat=(n,p,want)=>{const of=p.reduce((s,q)=>s+q.of,0),got=p.reduce((s,q)=>s+q.got,0);return{n,p,of:want,got:of?got/of*want:0}},full={co:R.pCap+R.pNi+R.pFcf+R.pRev,vo:R.pIv+R.pRk+R.pHv,te:R.pTr+R.pRsi+R.pMa,li:R.pSp+R.pOi+R.pVo};
  // One contract
  const contract=(c,w)=>{
    const y=r6(c.bid/x.px*100),hi=R[`y${w}Hi`],lo=R[`y${w}Lo`],m=(c.bid+c.ask)/2,sp=r6((c.ask-c.bid)/m*100);
    const cats=[...(x.etf?[]:[cat('Company quality',co,full.co)]),cat('Premium yield',[item(`Yield for about ${w} days`,R.pY,y>=hi?1:y>=lo?.5:0,`${y.toFixed(2)}% at the bid`)],R.pY),cat('Volatility',vo,full.vo),cat('Price trend',te,full.te),
      cat('Options liquidity',[item('Bid-ask gap',R.pSp,sp<R.spG?1:sp<=R.spM?.5:0,sp.toFixed(1)+'% of the midpoint'),item('Open contracts',R.pOi,c.oi==null?null:c.oi>=R.oiHi?1:c.oi>=R.oiLo?.5:0,c.oi==null?'':c.oi.toLocaleString('en-US')),item('Traded that day',R.pVo,c.vol==null?null:c.vol>=R.voHi?1:c.vol>=R.voLo?.5:0,c.vol==null?'':c.vol.toLocaleString('en-US'))],full.li)];
    const of=cats.reduce((s,q)=>s+q.of,0)||1,raw=cats.reduce((s,q)=>s+q.got,0)/of*100,lim=[...hard];
    if(R.capEarn&&x.er&&x.er>=x.today&&x.er<=c.exp)lim.push(['mid',`Earnings are listed for ${x.er}, before this call expires on ${c.exp}. The stock can jump or drop sharply.`]);
    if(sp>R.spCap)lim.push(['mid',`The bid-ask gap of ${sp.toFixed(0)}% is over the ${R.spCap}% limit.`]);
    return{w,c,cats,raw,sp,...level(raw,lim,R),lim};
  };
  const E={},all=[],calls=(x.calls||[]).filter(c=>c.k>x.px&&c.bid>0&&c.ask>=c.bid);
  for(const w in TERMS){const l=calls.filter(c=>c.dte>=TERMS[w][0]&&c.dte<=TERMS[w][1]&&c.delta!=null&&c.delta>=R.dMin-1e-9&&c.delta<=R.dMax+1e-9);if(!l.length)continue;
    const d=[...new Set(l.map(c=>c.dte))].sort((a,b)=>Math.abs(a-w)-Math.abs(b-w)||a-b)[0],z=l.filter(c=>c.dte===d).map(c=>contract(c,+w)).sort(better);E[w]=z[0];all.push(...z)}
  all.sort(better);
  const crit=[];if(!(t.n>=60))crit.push('enough price history');if(!x.etf&&(x.cap==null||(x.ni==null&&x.fcf==null&&x.g==null)))crit.push('company figures');if(calls.length&&(x.iv==null||calls.every(c=>c.delta==null)))crit.push('implied volatility and delta');
  let best=all[0]||null;
  if(!best){const cats=[...(x.etf?[]:[cat('Company quality',co,full.co)]),cat('Premium yield',[item('Yield',R.pY,0,'no call to score')],R.pY),cat('Volatility',vo,full.vo),cat('Price trend',te,full.te),cat('Options liquidity',[item('Contracts',full.li,0,'none to score')],full.li)],of=cats.reduce((s,q)=>s+q.of,0)||1,raw=cats.reduce((s,q)=>s+q.got,0)/of*100,lim=[...hard,['bad',calls.length?`No call with a buyer has a delta of ${R.dMin} to ${R.dMax} in the next 3 months.`:'No covered call contracts with a buyer were found for the next 3 months.']];best={w:0,c:null,cats,raw,...level(raw,lim,R),lim}}
  for(const q of best.cats.flatMap(k=>k.p))if(q.f===null)miss.push(q.n);
  return{best,E,all,miss,crit,trend:tr,distress:dis,news,ratio,na:crit.length>0};
}
const better=(a,b)=>b.score-a.score||b.raw-a.raw||a.sp-b.sp||Math.abs(a.c.delta-.25)-Math.abs(b.c.delta-.25);
function level(raw,lim,R){const r=Math.round(raw);let s=r;if(lim.some(l=>l[0]==='mid'))s=Math.min(s,R.good-1);if(lim.some(l=>l[0]==='bad'))s=Math.min(s,R.med-1);return{score:s,held:s<r,lv:s>=R.good?'good':s>=R.med?'mid':'bad'}}
// Plain-language reasons, from the same points.
function factors(x,F,R){
  const up=[],down=[],add=(a,s)=>a.push(s);
  for(const k of F.best.cats)for(const q of k.p){if(q.n==='Contracts')continue;const s=`${q.n}: ${q.why}`;if(q.f==null)add(down,s);else if(q.f>=.99)add(up,s);else add(down,`${s}${q.f>0?' (part of the points)':''}`)}
  const warn=[];
  if(!x.etf&&!bank(x)&&x.debt!=null&&x.cfo!=null){const net=x.debt-(x.cash||0);if(net>0&&(x.cfo<=0||net/x.cfo>4))warn.push(`Debt is heavy: ${big(net)} after cash${x.cfo>0?`, about ${(net/x.cfo).toFixed(1)} years of operating cash flow`:', with no operating cash flow to pay it'}.`)}
  else if(!x.etf&&!bank(x)&&x.lev>.9)warn.push(`Debt is heavy: everything it owes equals ${P(x.lev)} of what it owns.`);
  if(x.g<-.05)warn.push(`Revenue fell ${P(-x.g)} from a year earlier.`);if(x.ni!=null&&x.nip>0&&x.ni<x.nip*.75)warn.push(x.ni>0?`Profit fell ${P(1-x.ni/x.nip)} from a year earlier.`:'It went from a profit to a loss over the past year.');
  if(x.iv>.5||F.ratio>1.5){const why=[];if(x.er&&x.er>=x.today)why.push(`earnings on ${x.er}`);if(x.div)why.push(`an ex-dividend date on ${x.div.d}`);const h=(x.news||[])[0];if(h)why.push(`recent news such as "${h.h}"`);warn.push(`Volatility is unusually high (${P(x.iv)}${x.t?.hv21?` against ${P(x.t.hv21)} of actual movement`:''}). ${why.length?'Possible reasons: '+why.join(', ')+'.':'No clear reason showed up in the data this page can see.'}`)}
  const c=F.best.c;if(x.div&&c&&x.div.d<=c.exp)warn.push(`It goes ex-dividend on ${x.div.d}${x.div.amt?`, paying $${x.div.amt} a share`:''}. If the stock is above your strike the day before, the buyer may take your shares early to collect it.`);
  return{up,down,warn};
}
return{DEFAULTS,FIELDS,TERMS,rate,factors,trend,distress,badNews,bank,big};
})();
if(typeof module!=='undefined')module.exports=Fit;
