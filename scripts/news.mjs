// Collects headlines from public news feeds and writes news.json. GitHub runs this on a schedule (.github/workflows/news.yml).
// Only headlines, short summaries and links are kept. To add a site, add a line to FEEDS: [name, feed address, topic].
import fs from 'node:fs';
const nasdaq=c=>`https://www.nasdaq.com/feed/rssoutbound?category=${c}`,cnbc=n=>`https://www.cnbc.com/id/${n}/device/rss/rss.html`;
const FEEDS=[
  ['CNBC',cnbc(100003114)],['CNBC',cnbc(20910258)],['CNBC',cnbc(15839069)],['CNBC',cnbc(15839135),'earnings'],
  ['MarketWatch','https://feeds.content.dowjones.io/public/rss/mw_topstories'],['MarketWatch','https://feeds.content.dowjones.io/public/rss/mw_marketpulse'],
  ['Nasdaq',nasdaq('Options'),'options'],['Nasdaq',nasdaq('Markets')],['Nasdaq',nasdaq('Earnings'),'earnings'],
  ['Yahoo Finance','https://finance.yahoo.com/news/rssindex'],
  ['BBC','https://feeds.bbci.co.uk/news/business/rss.xml'],['The Guardian','https://www.theguardian.com/us/business/rss'],
  ['NPR','https://feeds.npr.org/1006/rss.xml'],['Federal Reserve','https://www.federalreserve.gov/feeds/press_monetary.xml'],
];
const NAMED={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',rsquo:'’',lsquo:'‘',ldquo:'“',rdquo:'”',ndash:'–',mdash:'—',hellip:'…'};
const decode=s=>s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi,(m,e)=>{if(e[0]!=='#')return NAMED[e.toLowerCase()]??m;const n=/^#x/i.test(e)?parseInt(e.slice(2),16):+e.slice(1);return n>31&&n<0x110000?String.fromCodePoint(n):' '});
const strip=s=>s.replace(/<[^>]*>/g,' ');
const clean=s=>strip(decode(strip(decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1'))))).replace(/\s+/g,' ').trim();
const tag=(x,n)=>(x.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`,'i'))||[])[1]||'';
const short=(s,n)=>s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+'…':s;
export function parse(xml,src,topic){
  return[...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([x])=>{
    let url='';try{const u=new URL(clean(tag(x,'link')));if(/^https?:$/.test(u.protocol)){u.protocol='https:';url=u.href}}catch{}
    return{h:short(clean(tag(x,'title')),220),sum:short(clean(tag(x,'description')),320),url,t:Date.parse(clean(tag(x,'pubDate')||tag(x,'dc:date'))),src,...(topic?{topic}:{})}
  }).filter(x=>x.h&&x.url&&x.t);
}
export function pick(items,now){
  const seen=new Set(),count={};
  return items.filter(x=>x.t<=now+36e5&&now-x.t<4*864e5).sort((a,b)=>b.t-a.t).filter(x=>{
    const k=x.h.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),g=x.src+(x.topic||'');
    if(seen.has(k)||seen.has(x.url)||(count[g]=(count[g]||0)+1)>25)return false;seen.add(k);seen.add(x.url);x.t=Math.min(x.t,now);return true});
}
if(process.argv[2]){
  const lists=await Promise.all(FEEDS.map(async([src,url,topic])=>{
    try{const r=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0 (compatible; news-feed-reader)',Accept:'application/rss+xml, application/xml, text/xml, */*'},signal:AbortSignal.timeout(20000)});
      const l=r.ok?parse(await r.text(),src,topic):[];console.log(r.status,l.length,src,url);return l}
    catch(e){console.log('failed',src,url,e.message);return[]}}));
  const items=pick(lists.flat(),Date.now());console.log('kept',items.length);
  if(items.length<10){console.error('Too few stories, so the last good list stays in place.');process.exit(1)}
  fs.writeFileSync(process.argv[2],JSON.stringify({at:Date.now(),items}));
}
