// Builds short company profiles: what the company does and its sector. GitHub runs this weekly (.github/workflows/profiles.yml).
// Descriptions come from Wikipedia (CC BY-SA). Sectors come from Wikipedia's S&P index lists, and from Nasdaq's stock list for other companies.
// Output: one file per first letter, {TICKER:{d:description, p:Wikipedia page, s:sector, i:industry, n:1 when the sector is Nasdaq's}}.
import fs from 'node:fs';
const UA={'User-Agent':'covered-call-check-site/1.0 (weekly company profile job)'},wait=ms=>new Promise(r=>setTimeout(r,ms));
const NAMED={amp:'&',lt:'<',gt:'>',quot:'"',nbsp:' ',ndash:'–',mdash:'—'};
const text=h=>h.replace(/<(style|sup)[\s\S]*?<\/\1>/g,'').replace(/<[^>]*>/g,'').replace(/&(#x?[0-9a-f]+|[a-z]+);/gi,(m,e)=>e[0]==='#'?String.fromCodePoint(/^#x/i.test(e)?parseInt(e.slice(2),16):+e.slice(1)):NAMED[e]??m).replace(/\s+/g,' ').trim();
async function get(url,tries=4){
  for(let i=1;;i++){try{const r=await fetch(url,{headers:UA,signal:AbortSignal.timeout(60000)});const j=r.ok?await r.json():null;if(j&&!j.error)return j;const why=j?j.error.code:r.status,ra=+r.headers.get('retry-after')||0;console.log('retry',why,ra,url.slice(8,40));if(i>=tries)throw Error(why);await wait(Math.min(ra?ra+1:4*i,120)*1000)}catch(e){if(i>=tries)throw e;await wait(3000*i)}}
}
const wiki=q=>get('https://en.wikipedia.org/w/api.php?'+new URLSearchParams({format:'json',formatversion:'2',maxlag:'5',...q}));
const words=s=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’.]/g,'').replace(/[^a-z0-9]+/g,' ').trim().split(' ');
const DULL=new Set('the inc corp corporation company co ltd limited plc group holdings holding sa nv ag and of new first american international global'.split(' '));
const key=s=>words(s).filter(w=>w&&!DULL.has(w));
const short=n=>n.replace(/\s*\(.*?\)/g,'').replace(/\s+(Class [A-Z]\b|Common (Stock|Shares?)|Ordinary Shares?|American Depositary|Depositary|Series [A-Z]\b|\$|Shares of Beneficial|Capital Stock|Sponsored|New Common|Each).*$/i,'').replace(/\s+(ADR|ADS)$/,'').replace(/,?\s+(Inc|Corp|Corporation|Co|Company|Ltd|Limited|plc|N\.?V|S\.?A|SE|AG|L\.?P|LLC)\.?$/i,'').trim();
// Splits on sentence ends, but not after Inc., U.S. or an initial.
export function sentences(t){
  const out=[];let from=0;const re=/[.!?]["”)]?\s+(?=["“(]?[A-Z0-9])/g;
  for(let m;(m=re.exec(t));){const before=t.slice(from,m.index);if(/(?:^|[\s(.])(?:[A-Z]|Inc|Corp|Co|Ltd|Bros|St|Mr|Mrs|Dr|Jr|Sr|No|vs|Cos|approx|est|lit|S\.A|N\.V|U\.S|U\.K|d\.b\.a|P\.L\.C)$/.test(before))continue;out.push(t.slice(from,m.index+m[0].trimEnd().length));from=re.lastIndex}
  if(t.slice(from).trim())out.push(t.slice(from).trim());return out;
}
const DOES=/\b(provides?|manufactures?|produces?|sells?|develops?|offers?|operates?|designs?|markets?|distributes?|delivers?|specializ\w+|serves?|makes?|known for|focus(es|ed) on|supplies|invests?|engages?|brands|products (include|are)|services include|divisions|segments)\b/i,ABOUT=/\b(company|corporation|bank|manufacturer|provider|retailer|firm|conglomerate|chain|trust|business|brand|airline|insurer|producer|developer|operator|utility|partnership|holding|multinational|platform|publisher|service|organization|supplier|distributor|maker|startup|subsidiary|group|restaurant|broker\w*|contractor|studio|network|carrier|marketplace|franchis\w+|enterprise|exchange|lender|miner|refiner|automaker|railroad|software|manufacturing|pharmaceutical|biotech\w*|REIT)\b/i;
export function describe(x){
  const t=x.replace(/\s*\((?:[^()]|\([^()]*\))*\)/g,'').replace(/\s+([,.;])/g,'$1').replace(/\s+/g,' ').trim(),s=sentences(t);
  if(!s.length||!ABOUT.test(s[0])||/may refer to|refers to|^In /.test(s[0])||s[0].length<30)return'';
  const rest=s.slice(1,6),HIST=/\b(founded|headquartered|headquarters|was (established|incorporated|formed)|as of|ranked|fortune|listed on|traded|largest .* by|CEO|acquired|merged|lawsuit|criticiz|death|trades|market capitali|performance|declin|regulatory|prompted|years|share of|patents|personally|stock exchange|shareholders|had|was|were)\b/i;
  const fit=rest.filter(y=>DOES.test(y)&&!HIST.test(y)&&y.length<=320),second=fit.find(y=>!/\balso\b/.test(y))||fit[0]||'';
  const d=[s[0],second].filter(Boolean).join(' ');return d.length>520?s[0].slice(0,520):d;
}
if(process.argv[2]){
  const P={};const sets=await Promise.all(['nasdaq','nyse','amex'].map(x=>get(`https://raw.githubusercontent.com/rreichel3/US-Stock-Symbols/main/${x}/${x}_full_tickers.json`)));
  for(const x of sets.flat()){const s=x.symbol.trim().replace(/[/^-]/g,'.');if(!/^[A-Z]+(\.[A-Z])?$/.test(s)||/\b(warrants?|rights?|units?|preferred|notes|debentures?)\b/i.test(x.name)||/blank check/i.test(x.industry))continue;P[s]={name:x.name,s:x.sector&&x.sector!=='Miscellaneous'?x.sector:'',i:x.industry||'',n:1,cap:+x.marketCap||0}}
  console.log('stocks',Object.keys(P).length);
  // S&P lists give the standard sector and the exact Wikipedia page.
  for(const page of['List of S&P 500 companies','List of S&P 400 companies','List of S&P 600 companies']){
    const h=(await wiki({action:'parse',page,prop:'text'})).parse.text;let k=0;
    const tb=(h.match(/<table[\s\S]*?<\/table>/g)||[]).find(t=>/GICS/.test(t.slice(0,3000)))||'',rows=tb.split(/<tr[\s>]/).slice(1),heads=[...rows[0].matchAll(/<th[^>]*>([\s\S]*?)(?=<th|<\/tr|$)/g)].map(m=>text(m[1]).toLowerCase()),at=r=>heads.findIndex(x=>r.test(x));
    const si=at(/symbol|ticker/),ni=at(/security|company/),gi=at(/gics\W*sector/),ii=at(/sub/);
    for(const r of rows.slice(1)){const c=[...r.matchAll(/<t[dh][^>]*>([\s\S]*?)(?=<t[dh][\s>]|<\/tr|$)/g)].map(m=>m[1]);if(c.length<4)continue;
      const s=text(c[si]||'').replace(/-/g,'.');if(!/^[A-Z]+(\.[A-Z])?$/.test(s))continue;const w=((c[ni]||'').match(/href="\/wiki\/([^"#]+)"/)||[])[1],o=P[s]??={name:text(c[ni]||'')};
      Object.assign(o,{s:text(c[gi]||''),i:text(c[ii]||''),n:0});if(w)o.w=decodeURIComponent(w).replace(/_/g,' ');k++}
    console.log(page,k,heads.slice(0,5).join('|'));await wait(500);
  }
  // Wikidata links tickers to pages for many other companies. Names must agree.
  try{
    const q='SELECT ?t ?title WHERE { VALUES ?ex { wd:Q13677 wd:Q82059 } ?c p:P414 ?s . ?s ps:P414 ?ex ; pq:P249 ?t . FILTER NOT EXISTS { ?s pq:P582 ?e } ?a schema:about ?c ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?title }';
    const j=await get('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(q),2);let k=0;
    for(const b of j.results.bindings){const o=P[b.t.value.trim().toUpperCase()];if(!o||o.w)continue;const a=key(o.name),z=key(b.title.value);if(a[0]&&z[0]&&(a[0]===z[0]||a.slice(0,3).join('')===z.slice(0,3).join(''))){o.w=b.title.value;k++}}
    console.log('wikidata',j.results.bindings.length,'used',k);
  }catch(e){console.log('wikidata skipped:',e.message)}
  for(const s in P)if(!P[s].w){P[s].w=short(P[s].name);P[s].guess=1}
  // Largest companies first, and stop after 25 minutes. A later run keeps what an earlier one found. Guessed names are tried only for companies worth $200 million or more.
  const titles=[...new Set(Object.values(P).filter(o=>!o.guess||o.cap>=2e8).sort((a,b)=>(b.cap||0)-(a.cap||0)).map(o=>o.w).filter(Boolean))],X=new Map(),until=Date.now()+25*6e4;console.log('pages to read',titles.length);
  for(let i=0;i<titles.length&&Date.now()<until;i+=20){
    if(i%400===0)console.log('read',i,X.size,new Date().toISOString());
    const j=await wiki({action:'query',prop:'extracts|pageprops',ppprop:'disambiguation',exintro:'1',explaintext:'1',exlimit:'20',redirects:'1',titles:titles.slice(i,i+20).join('|')}).catch(e=>(console.log(e.message),null));
    const q=j?.query;if(q){const to=new Map([...(q.normalized||[]),...(q.redirects||[])].map(x=>[x.from,x.to])),pg=new Map((q.pages||[]).map(p=>[p.title,p]));
      for(const t of titles.slice(i,i+20)){let u=t;for(let n=0;n<4&&to.has(u);n++)u=to.get(u);const p=pg.get(u);if(p?.extract&&!p.pageprops)X.set(t,p)}}
    await wait(250);
  }
  const old={};for(const l of'ABCDEFGHIJKLMNOPQRSTUVWXYZ')Object.assign(old,await fetch(`https://raw.githubusercontent.com/vmwells03/Stock-Options/profiles/profiles/${l}.json`).then(r=>r.ok?r.json():{}).catch(()=>({})));
  const out={};let d=0,g=0,kept=0;
  for(const s in P){const o=P[s],p=X.get(o.w);let t=p?describe(p.extract):'';
    if(t&&o.guess){const a=key(o.name),z=key(p.title+' '+t.slice(0,160)),first=sentences(p.extract)[0]||'';if(!a[0]||!z.includes(a[0])||(a[1]&&!z.includes(a[1])&&a[1].length>3&&!key(short(o.name)).slice(1).every(w=>z.includes(w)))||/\b(was an?|were|defunct|former)\b/.test(first.slice(0,120)))t=''}
    const r={};if(t){r.d=t;r.p=p.title;d++;if(o.guess)g++}else if(!p&&old[s]?.d){r.d=old[s].d;r.p=old[s].p;kept++}if(o.s){r.s=o.s;if(o.i)r.i=o.i;if(o.n)r.n=1}
    if(r.d||r.s)(out[s[0]]??={})[s]=r}
  console.log('described',d,'of',Object.keys(P).length,'from name match',g,'kept from before',kept);
  if(d<1000)throw Error('Too few descriptions, so the last good files stay in place.');
  fs.mkdirSync(process.argv[2],{recursive:true});for(const l in out)fs.writeFileSync(`${process.argv[2]}/${l}.json`,JSON.stringify(out[l]));
}
