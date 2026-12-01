/* Radar Swing – enregistrement automatique des signaux (GitHub Actions). Même moteur et mêmes règles que l'application. */
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {pathToFileURL,fileURLToPath} from "node:url";
const here=new URL(".",import.meta.url),loc=f=>existsSync(new URL(f,here))?new URL(f,here):new URL("../"+f,here); // fichiers à côté du script, sinon dans le dossier parent
const {prep,at,trendAt,BT,HTF}=new Function(readFileSync(loc("core.js"),"utf8")+";return{prep,at,trendAt,BT,HTF}")();
const COINS=["BTC","ETH","BNB","SOL","XRP","ADA","DOGE","AVAX","LINK","DOT","LTC"],TFS=["1h","4h","1d","1w"];
// data-api.binance.vision : api.binance.com refuse les serveurs américains de GitHub (erreur 451)
const HOSTS=["https://data-api.binance.vision","https://api.binance.com"];
async function klines(sym,iv,limit){let err;for(const H of HOSTS){try{const r=await fetch(`${H}/api/v3/klines?symbol=${sym}USDT&interval=${iv}&limit=${limit}`);if(!r.ok)throw new Error("HTTP "+r.status);return await r.json()}catch(e){err=e}}throw err}

/* Met à jour les signaux ouverts, puis enregistre le signal de la dernière bougie close (copie de journalSym de l'application) */
export function record(J,sym,tf,k,hk){const S=prep(k.slice(0,-1));if(S.n<210)return;
  const r=at(S,S.n-1),H=hk?prep(hk.slice(0,-1)):null,ht=H?trendAt(H,H.n-1):null;let sig=r.sig;
  if(ht&&sig==="ACHAT"&&ht==="down")sig="ACHAT À SURVEILLER";else if(ht&&sig==="VENTE / ÉVITER"&&ht==="up")sig="BAISSIER, ÉVITER";
  const actionable=sig==="ACHAT"||sig==="VENTE / ÉVITER",T=S.T[S.n-1];
  for(const e of J){if(e.s!==sym||e.tf!==tf||e.st!=="open")continue;
    const i=S.T.indexOf(e.T);if(i<0){if(S.n&&e.T<S.T[0])e.st="lost";continue}
    const cost=2*(BT.fee+BT.slip)*e.px/e.risk,last=Math.min(i+BT.hold,S.n-1);e.b=S.n-1-i;
    for(let j=i+1;j<=last;j++){
      if(e.d===1?S.l[j]<=e.stop:S.h[j]>=e.stop){e.st="stop";e.R=-1-cost;break}
      if(e.d===1?S.h[j]>=e.tp:S.l[j]<=e.tp){e.st="tp";e.R=2-cost;break}}
    if(e.st==="open"&&S.n-1-i>=BT.hold){e.st="time";e.R=e.d*(S.c[last]-e.px)/e.risk-cost}}
  if(actionable&&r.risk>0){const d=sig==="ACHAT"?1:-1,key=`${sym}|${tf}|${T}`;
    if(!J.some(e=>e.k===key||(e.s===sym&&e.tf===tf&&e.d===d&&e.st==="open")))J.push({k:key,s:sym,tf,d,T,px:r.px,stop:r.stop,tp:r.tp1,risk:r.risk,st:"open",b:0})}}

async function main(file="journal.json"){let J=[];try{if(existsSync(file))J=JSON.parse(readFileSync(file,"utf8"));if(!Array.isArray(J))J=[]}catch(e){J=[]}
  const before=JSON.stringify(J);let fail=0;
  for(const tf of TFS)for(const sym of COINS){try{const cfg=HTF[tf],k=await klines(sym,tf,1000),hk=cfg?await klines(sym,cfg[0],300).catch(()=>null):null;record(J,sym,tf,k,hk)}catch(e){fail++;console.error(sym,tf,e.message)}}
  J.sort((a,b)=>a.T-b.T);if(J.length>2000)J=J.slice(-2000);const out=JSON.stringify(J);
  if(out!==before)writeFileSync(file,out);console.log(`${J.length} signaux au journal, ${fail} échec(s)`);
  if(fail>=TFS.length*COINS.length)process.exit(1)}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(fileURLToPath(loc("journal.json")));
