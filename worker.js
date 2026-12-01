/* Radar Swing – worker.js : backtest (calcul hors de l'écran) */
importScripts("core.js");
const GROUPS=["base","watch","buy","buyF","buyB","buyA","buyBA","buyU","buyUA","baseS","sell","sellF","sellB","sellA","sellBA","sellD","sellDA"];
/* Dernière bougie de l'unité supérieure déjà clôturée à l'instant T (aucune vue sur l'avenir) */
function htfAt(H,T){let a=0,b=H.n-1,j=-1;while(a<=b){const m=(a+b)>>1;if(H.T[m]<=T){j=m;a=m+1}else b=m-1}return j<0?null:trendAt(H,j)}
onmessage=e=>{const data=e.data.data,G={};GROUPS.forEach(g=>G[g]=[]);
  const cs=data.map(([sym,k,hk])=>({sym,S:prep(k.slice(0,-1)),H:hk&&hk.length>3?prep(hk.slice(0,-1)):null}));
  const B=cs.find(c=>c.sym==="BTC"),bm=new Map();if(B)B.S.T.forEach((t,i)=>bm.set(t,i));
  let nbars=0;
  cs.forEach((c,ci)=>{const{sym,S,H}=c,n=S.n;nbars=Math.max(nbars,n);
    if(n>WARM+BT.hold){const oosFrom=Math.floor(n*.7),free={};
      const add=(g,d,i,r)=>{if(i<(free[g]||0))return;const t=simTrade(S,i,d,r.risk);if(!t)return;free[g]=t.end;G[g].push({R:t.R,c:t.c,res:t.res,oos:i>=oosFrom})};
      for(let i=WARM;i<=n-2;i++){const r=at(S,i);if(!(r.risk>0))continue;
        add("base",1,i,r);add("baseS",-1,i,r);
        const d=r.sig==="ACHAT"?1:r.sig==="VENTE / ÉVITER"?-1:0;if(!d)continue;
        const ht=H?htfAt(H,S.T[i]):null,bj=B?bm.get(S.T[i]):undefined,bt=sym==="BTC"||bj===undefined?null:trendAt(B.S,bj);
        const bs=sym==="BTC"?trendAt(S,i):bt,                    // tendance de Bitcoin pour les filtres stricts
          contre=d===1?"down":"up",avec=d===1?"up":"down",       // « contre » / « dans le même sens »
          htfOk=ht!==contre,btcOk=bt!==contre,adxOk=!Number.isFinite(r.adx)||r.adx>=ADX_MIN,strict=bs===avec;
        const[buy,watch,F,Bt,A,BA,U,UA]=d===1?["buy","watch","buyF","buyB","buyA","buyBA","buyU","buyUA"]:["sell",null,"sellF","sellB","sellA","sellBA","sellD","sellDA"];
        add(buy,d,i,r);if(htfOk)add(F,d,i,r);else if(watch)add(watch,d,i,r);
        if(btcOk)add(Bt,d,i,r);if(adxOk)add(A,d,i,r);if(btcOk&&adxOk&&htfOk)add(BA,d,i,r);
        if(strict)add(U,d,i,r);if(strict&&adxOk&&htfOk)add(UA,d,i,r)}}
    postMessage({p:ci+1,of:cs.length})});
  postMessage({done:true,G,nbars})};
