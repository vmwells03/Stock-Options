// Accounts. Each person signs in with an email and password, and their trades, watchlist and settings follow them.
// Sign-in and storage run on Google Firebase. The two values in FB are public identifiers, not secrets: firestore.rules is what
// keeps people out of each other's data. No page code here.
const Account=(()=>{
const FB={key:'AIzaSyBll-HLPQQyh2F-xyfeCCRR_Q5_CK5TnfE',project:'covered-call-check-288e1'};
const URLS={auth:'https://identitytoolkit.googleapis.com/v1',token:'https://securetoken.googleapis.com/v1/token',db:'https://firestore.googleapis.com/v1'};
// Everything that belongs to a person. SECRET is encrypted in the browser before it is saved. Nothing else on the site is sent.
const DATA=['trades','watch','folders','fit','rules','list','src','horizon','range','newsok'],SECRET=['alpaca','mdtoken'],LISTS=['trades','watch','folders'];
const LS=localStorage,raw=k=>{try{return LS.getItem('ccc-'+k)}catch{return null}},put=(k,v)=>{try{v==null?LS.removeItem('ccc-'+k):LS.setItem('ccc-'+k,v)}catch{}},read=k=>{try{return JSON.parse(raw(k))}catch{return null}},write=(k,v)=>put(k,v==null?null:JSON.stringify(v));
let me=read('me'),idt=null,idtEnd=0,aes=null,state={at:0,err:'',locked:false},tell=()=>{};
const ready=()=>!!(FB.key&&FB.project),fail=(m,code)=>Object.assign(Error(m),{code});

const SAY={EMAIL_EXISTS:'There is already an account with that email. Sign in instead.',INVALID_LOGIN_CREDENTIALS:'That email and password do not match an account.',EMAIL_NOT_FOUND:'That email and password do not match an account.',INVALID_PASSWORD:'That email and password do not match an account.',INVALID_EMAIL:'That does not look like a full email address.',MISSING_EMAIL:'Type your email address first.',WEAK_PASSWORD:'Use a longer password.',PASSWORD_DOES_NOT_MEET_REQUIREMENTS:'Use a longer password.',USER_DISABLED:'This account has been turned off.',TOO_MANY_ATTEMPTS_TRY_LATER:'Too many tries. Wait a few minutes and try again.',OPERATION_NOT_ALLOWED:'Email sign-in is not turned on for this site yet.',CREDENTIAL_TOO_OLD_LOGIN_AGAIN:'For safety, sign out, sign in again, and then delete the account.'};
async function call(url,opt){
  let r;try{r=await fetch(url,opt)}catch{throw fail('Could not reach the account service. Check your internet connection.','offline')}
  const j=await r.json().catch(()=>({}));if(r.ok)return j;
  const e=j.error||{},c=String(e.message||e||'').split(/[ :]/)[0];throw Object.assign(fail(SAY[c]||`The account service had a problem (${c||r.status}). Try again in a minute.`,c),{http:r.status,kind:e.status});
}
const post=(path,body)=>call(`${URLS.auth}/accounts:${path}?key=${FB.key}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
async function token(){
  if(idt&&Date.now()<idtEnd)return idt;
  try{const j=await call(`${URLS.token}?key=${FB.key}`,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',refresh_token:me.rt})});
    idt=j.id_token;idtEnd=Date.now()+(j.expires_in-300)*1e3;if(me&&j.refresh_token!==me.rt){me={...me,rt:j.refresh_token};write('me',me)}return idt}
  catch(e){if(/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN/.test(e.code)&&me){me={...me,expired:true};write('me',me);throw fail('Please sign in again.','expired')}throw e}
}

// ---- Encrypting the data keys. The encryption key is made from the password and never leaves the browser.
const idb=(mode,fn)=>new Promise(res=>{let q;try{q=indexedDB.open('ccc',1)}catch{return res(null)}q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onerror=()=>res(null);q.onsuccess=()=>{try{const db=q.result,t=db.transaction('k',mode),r=fn(t.objectStore('k'));t.oncomplete=()=>{db.close();res(r.result??null)};t.onerror=t.onabort=()=>{db.close();res(null)}}catch{res(null)}}});
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),enc=new TextEncoder();
async function derive(pw,uid){
  const k=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('covered-call-check:'+uid),iterations:600000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
const lock=async s=>{const iv=crypto.getRandomValues(new Uint8Array(12));return b64(iv)+'.'+b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},aes,enc.encode(s)))};
const unlock=async s=>{const[i,c]=s.split('.');return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(i)},aes,un64(c)))};
// Both secrets as one string, or '' when there are none.
const secret=()=>{const o={};for(const k of SECRET)if(read(k))o[k]=read(k);return Object.keys(o).length?JSON.stringify(o):''};
const setSecret=s=>{const o=s?JSON.parse(s):{};for(const k of SECRET)write(k,o[k]??null)};

// ---- Saving. Three copies are compared: this browser, the account, and what both held last time (base).
function merge(k,L,S,B,first){
  // A page opened before folders existed saves without them. That is not the same as deleting them.
  if(k==='folders'&&S==null)return L;if(L===S||S===B)return L;if(L===B)return S;
  if(LISTS.includes(k))try{const l=JSON.parse(L)||[],s=JSON.parse(S)||[],b=JSON.parse(B)||[],id=x=>JSON.stringify(x),has=(a,x)=>a.some(y=>id(y)===id(x));
    return JSON.stringify([...s.filter(x=>!has(b,x)||has(l,x)),...l.filter(x=>!has(b,x)&&!has(s,x))])}catch{}
  return first&&S!=null?S:L;
}
const where=()=>`${URLS.db}/projects/${FB.project}/databases/(default)/documents/users/${me.uid}`;
async function once(){
  const t=await token(),H={Authorization:'Bearer '+t,'Content-Type':'application/json'},uid=me.uid;let doc=null;
  try{doc=await call(where(),{headers:H})}catch(e){if(e.http!==404)throw e}
  const sd=doc?.fields?.d?.mapValue?.fields||{},cipher=doc?.fields?.sec?.stringValue||'',base=read('sync')?.uid===uid?read('sync'):{uid,d:{},sec:'',cipher:'',first:true};
  aes??=await idb('readonly',s=>s.get(uid));
  let theirs=null,locked=cipher?!!base.locked:false,unsent=false;if(cipher&&cipher!==base.cipher){try{theirs=await unlock(cipher);locked=false}catch{locked=true}}
  if(me?.uid!==uid)return{pulled:false};
  // From here to the write below nothing waits, so an edit cannot slip in between.
  const d={};let pulled=false,dirty=!doc;
  for(const k of DATA){const L=raw(k),S=sd[k]?.stringValue??null,M=merge(k,L,S,base.d[k]??null,base.first);if(M!==L){put(k,M);pulled=true}if(M!==S)dirty=true;if(M!=null)d[k]=M}
  let sec=secret(),out=cipher;
  if(theirs!=null&&theirs!==sec&&(sec===base.sec||!sec)){setSecret(theirs);sec=theirs;pulled=true}
  const send=sec!==(theirs!=null?theirs:base.sec)||(locked&&sec);
  if(send){if(sec&&!aes)unsent=true;else{locked=false;out=sec?await lock(sec):'';dirty=true}}
  if(dirty){
    const f={d:{mapValue:{fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{stringValue:v}]))}},sec:{stringValue:out}};
    // Refused if another device saved in between. Then sync() reads again and retries.
    await call(where().replace(/\/users\/[^/]*$/,':commit'),{method:'POST',headers:H,body:JSON.stringify({writes:[{update:{name:where().slice(URLS.db.length+1),fields:f},currentDocument:doc?{updateTime:doc.updateTime}:{exists:false}}]})});
  }
  if(me?.uid===uid){write('sync',{uid,d,sec:unsent?base.sec:sec,cipher:out,locked});state.locked=locked}
  return{pulled};
}
let running=null,again=false,timer=0;
// Returns true when the account held something newer than this browser, so the page should be drawn again.
function sync(){
  if(!ready()||!me||me.expired)return Promise.resolve(false);if(running){again=true;return running}
  clearTimeout(timer);timer=0;
  return running=(async()=>{let pulled=false;
    try{for(let i=0;;i++){again=false;try{pulled=(await once()).pulled||pulled}catch(e){if(i<4&&/FAILED_PRECONDITION|ALREADY_EXISTS|ABORTED/.test(e.kind))continue;throw e}if(!again||i>4)break}state={...state,at:Date.now(),err:''}}
    catch(e){state={...state,err:e.message}}finally{running=null}
    tell();return pulled})();
}
const changed=k=>{if(me&&!me.expired&&(DATA.includes(k)||SECRET.includes(k))){clearTimeout(timer);timer=setTimeout(sync,1200)}};

// ---- Signing in and out
const ALL=[...DATA,...SECRET],stash=()=>Object.fromEntries(ALL.map(k=>[k,raw(k)]).filter(x=>x[1]!=null)),clear=()=>ALL.forEach(k=>put(k,null));
// What is in this browser but not in any account.
function guest(){if(me)return null;const n=k=>(read(k)||[]).length||0,o={trades:n('trades'),watch:n('watch'),keys:!!secret()};return o.trades||o.watch||o.keys||raw('fit')||raw('rules')?o:null}
async function enter(j,pw,keep){
  const uid=j.localId,same=me?.uid===uid;
  if(me&&!same)throw fail('This browser still holds data for '+me.email+'.');
  aes=await derive(pw,uid);await idb('readwrite',s=>s.put(aes,uid));
  if(!same&&!keep){if(guest())write('guest',stash());clear()}
  idt=j.idToken;idtEnd=Date.now()+(j.expiresIn-300)*1e3;me={uid,email:j.email,rt:j.refreshToken};write('me',me);await sync();if(state.err)throw fail('You are signed in, but your data could not be loaded yet. '+state.err,'later');
}
const signUp=async(email,password,keep)=>{const j=await post('signUp',{email,password,returnSecureToken:true});post('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:j.idToken}).catch(()=>0);await enter(j,password,keep)};
const signIn=async(email,password,keep)=>enter(await post('signInWithPassword',{email,password,returnSecureToken:true}),password,keep);
// Says the same thing whether or not the email has an account.
const reset=email=>post('sendOobCode',{requestType:'PASSWORD_RESET',email}).catch(e=>{if(e.code!=='EMAIL_NOT_FOUND')throw e});
async function leave(){const u=me?.uid;clearTimeout(timer);me=idt=aes=null;clear();write('me',null);write('sync',null);const g=read('guest');if(g)for(const k in g)put(k,g[k]);write('guest',null);if(u)await idb('readwrite',s=>s.delete(u))}
// Saves first. Without force it stops when something could not be saved.
async function signOut(force){if(!force){await sync();if(state.err||me?.expired)throw fail('Your latest changes could not be saved to your account yet.','unsaved')}await leave()}
async function remove(password){
  const j=await post('signInWithPassword',{email:me.email,password,returnSecureToken:true});idt=j.idToken;idtEnd=Date.now()+3e6;
  clearTimeout(timer);if(running)await running;
  await call(where(),{method:'DELETE',headers:{Authorization:'Bearer '+idt}});await post('delete',{idToken:idt});await leave();
}
return{FB,URLS,DATA,ready,sync,changed,guest,signUp,signIn,reset,signOut,remove,merge,get me(){return me},get state(){return state},set onchange(f){tell=f}};
})();
if(typeof module!=='undefined')module.exports=Account;
