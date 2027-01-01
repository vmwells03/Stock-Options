// The sample list on Find ideas, for visitors without a data key. Every company and number here is made up.
// It has the same shape as a real scan, so the page scores and filters it with the same rules.
const Sample=(()=>{
const DAY=864e5,add=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*DAY).toISOString().slice(0,10),dow=d=>new Date(d+'T12:00:00Z').getUTCDay();
// name, sector, price, implied volatility, year's change, company value, yearly profit, free cash flow, revenue ($ billions), growth, IV rank, bid-ask gap, days to earnings (0 for none)
const ROWS=[['Example Chipmaker','Information Technology',142,.43,.16,210,14,12,48,.18,66,.02,0],['Example Software','Information Technology',88,.36,.09,64,4,5,15,.12,58,.03,0],['Example Bank','Financials',54,.29,.07,92,9,null,38,.05,61,.02,0],
  ['Example Retailer','Consumer Discretionary',46,.38,.05,28,1.9,1.4,32,.04,72,.04,0],['Example Drugmaker','Health Care',71,.31,.04,118,8,7,29,.06,54,.03,0],['Example Airline','Industrials',33,.46,-.04,19,1.1,-.6,41,.03,48,.06,38],['Example Oil','Energy',97,.33,.1,135,11,9,88,-.07,63,.03,0],
  ['Example Streaming','Communication Services',126,.55,.34,58,2.2,1.8,17,.21,69,.05,24],['Example Foods','Consumer Staples',62,.26,.03,44,2.8,2.5,26,.02,52,.04,0],['Example Machines','Industrials',175,.34,.08,77,5,4,31,.07,57,.03,0],['Example Carmaker','Consumer Discretionary',29,.52,-.22,31,-1.2,-.9,58,-.06,44,.07,0],['Example Cloud','Information Technology',210,.48,.12,96,3.1,3.6,12,.24,74,.04,51]];
const rng=n=>{let h=n*7919+17;return()=>(h=(h*1664525+1013904223)>>>0)/4294967296};
// A year of prices that ends at the given price.
function path(dates,end,vol,year,r){let x=0;const w=dates.map(()=>x+=vol/Math.sqrt(252)*(r()+r()+r()+r()+r()+r()-3)*1.41),n=w.length-1;return w.map((v,i)=>end*Math.exp(v-w[n]*i/n-w[0]*(1-i/n)-Math.log(1+year)*(1-i/n)))}
function scan(today){
  const dates=[];for(let d=add(today,-366);d<today;d=add(d,1))if(dow(d)%6)dates.push(d);
  const bars=c=>c.map((v,i)=>({d:dates[i],h:v*1.008,l:v*.992,c:v})),spy=bars(path(dates,500,.13,.1,rng(99)));
  const ex=[14,30,45,60,90].map(w=>{let d=add(today,w-3);while(dow(d)!==5)d=add(d,1);return[d,Math.round((Date.parse(d)-Date.parse(today))/DAY)]});
  const list=ROWS.map(([n,sec,px,iv,year,cap,ni,fcf,rev,g,rank,gap,er],i)=>{
    const c=path(dates,px,iv*.8,year,rng(i+1)),cs=[],step=px<50?1:px<100?2.5:5;
    for(const[exp,dte]of ex)for(let k=Math.ceil(px/step)*step;k<px*1.5;k+=step){if(k<=px)continue;const p=s=>Ideas.callPrice(s,k,dte/365,iv),v=p(px),delta=(p(px*1.001)-p(px*.999))/(px*.002);if(delta<.12||delta>.33)continue;
      const bid=+(v*(1-gap/2)).toFixed(2),ask=+Math.max(bid+.01,v*(1+gap/2)).toFixed(2);if(bid>0)cs.push({k,exp,dte,bid,ask,iv,delta:+delta.toFixed(4),oi:Math.round(900+delta*6000-gap*9000),vol:Math.round(200+delta*900)})}
    return{s:'DEMO '+(i+1),n,sec,ind:'',cur:'USD',px,pd:dates.at(-1),cap:cap*1e9,sh:cap*1e9/px,adv:8e6,ni:ni*1e9,fcf:fcf==null?null:fcf*1e9,cfo:(fcf??ni)*1.2e9,rev:rev*1e9,g,debt:rev*.2e9,cash:rev*.15e9,eq:cap*.3e9,lev:.5,end:dates.at(-60),er:er?add(today,er):null,t:Ideas.tech(bars(c),spy),cl:c.map(v=>+v.toFixed(2)),ds:[dates[0],dates.at(-1)],iv,ivr:{rank,pctl:rank},cs,div:null,divOk:true,news:[],qt:0}});
  return{demo:1,v:4,at:0,facts:0,cal:true,n:{all:list.length,pass:list.length},dates,notes:[],list};
}
return{scan};
})();
