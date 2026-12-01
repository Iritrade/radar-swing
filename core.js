/* Radar Swing – core.js : moteur de signaux (version reconstruite) */
const BT={fee:0.001,slip:0.0005,hold:30};          // frais et glissement par côté, sortie au temps après 30 bougies
const ADX_MIN=20,STOP_ATR=2,WARM=210;               // STOP_ATR : distance du stop en multiples d'ATR (1R)
const HTF={"1h":["4h","4 heures"],"4h":["1d","journalière"],"1d":["1w","hebdomadaire"]}; // unité supérieure (aucune pour l'hebdo)

/* ---------- Indicateurs ---------- */
function emaS(a,p){const n=a.length,o=new Float64Array(n).fill(NaN);let s=0;while(s<n&&!Number.isFinite(a[s]))s++;
  if(s+p>n)return o;let m=0;for(let i=s;i<s+p;i++)m+=a[i];o[s+p-1]=m/p;const k=2/(p+1);
  for(let i=s+p;i<n;i++)o[i]=a[i]*k+o[i-1]*(1-k);return o}
function rsiS(c,p=14){const n=c.length,o=new Float64Array(n).fill(NaN);if(n<=p)return o;let g=0,l=0;
  for(let i=1;i<=p;i++){const d=c[i]-c[i-1];if(d>0)g+=d;else l-=d}g/=p;l/=p;o[p]=l===0?100:100-100/(1+g/l);
  for(let i=p+1;i<n;i++){const d=c[i]-c[i-1];g=(g*(p-1)+(d>0?d:0))/p;l=(l*(p-1)+(d<0?-d:0))/p;o[i]=l===0?100:100-100/(1+g/l)}return o}
function trS(h,l,c,i){return Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]))}
function atrS(h,l,c,p=14){const n=c.length,o=new Float64Array(n).fill(NaN);if(n<=p)return o;let a=0;
  for(let i=1;i<=p;i++)a+=trS(h,l,c,i);a/=p;o[p]=a;for(let i=p+1;i<n;i++)o[i]=a=(a*(p-1)+trS(h,l,c,i))/p;return o}
function adxS(h,l,c,p=14){const n=c.length,o=new Float64Array(n).fill(NaN);if(n<2*p+1)return o;let t=0,pd=0,md=0,sum=0,a=0;
  for(let i=1;i<n;i++){const up=h[i]-h[i-1],dn=l[i-1]-l[i],tr=trS(h,l,c,i),P=up>dn&&up>0?up:0,M=dn>up&&dn>0?dn:0;
    if(i<=p){t+=tr;pd+=P;md+=M}else{t+=tr-t/p;pd+=P-pd/p;md+=M-md/p}
    if(i>=p){const pi=t?100*pd/t:0,mi=t?100*md/t:0,dx=pi+mi?100*Math.abs(pi-mi)/(pi+mi):0;
      if(i<2*p-1)sum+=dx;else if(i===2*p-1){sum+=dx;a=sum/p;o[i]=a}else{a=(a*(p-1)+dx)/p;o[i]=a}}}
  return o}

/* Prépare une série de bougies Binance (brutes ou allégées : [ouverture, o, h, l, c, volume, clôture]) */
function prep(k){const n=k.length,T=new Array(n),op=new Float64Array(n),h=new Float64Array(n),l=new Float64Array(n),c=new Float64Array(n),v=new Float64Array(n);
  for(let i=0;i<n;i++){const x=k[i];T[i]=+x[6];op[i]=+x[1];h[i]=+x[2];l[i]=+x[3];c[i]=+x[4];v[i]=+x[5]}
  const e12=emaS(c,12),e26=emaS(c,26),line=new Float64Array(n);for(let i=0;i<n;i++)line[i]=e12[i]-e26[i];
  const sg=emaS(line,9),hist=new Float64Array(n);for(let i=0;i<n;i++)hist[i]=line[i]-sg[i];
  const vr=new Float64Array(n).fill(NaN);let s=0;
  for(let i=0;i<n;i++){if(i>=20)vr[i]=s>0?v[i]/(s/20):1;s+=v[i];if(i>=20)s-=v[i-20]}
  return{n,T,o:op,h,l,c,v,e20:emaS(c,20),e50:emaS(c,50),e200:emaS(c,200),rsi:rsiS(c),atr:atrS(h,l,c),adx:adxS(h,l,c),hist,vr}}

/* Tendance : haussière si prix > EMA 50 > EMA 200, baissière si prix < EMA 50 < EMA 200, sinon neutre */
function trendAt(S,i){const c=S.c[i],a=S.e50[i],b=S.e200[i];if(!(a>0&&b>0))return null;
  return c>a&&a>b?"up":c<a&&a<b?"down":"mixed"}

/* Signal à la clôture de la bougie i : score (−7 à +7) et 5 conditions */
function at(S,i){const c=S.c[i],e20=S.e20[i],e50=S.e50[i],e200=S.e200[i],R=S.rsi[i],A=S.atr[i],M=S.hist[i],Mp=S.hist[i-1],adx=S.adx[i],vr=Number.isFinite(S.vr[i])?S.vr[i]:1;
  const comp=[c>e200,e20>e50,c>e50,M>0,M>Mp,R>50,c>S.c[i-7]],s=comp.reduce((x,b)=>x+(b?1:-1),0);
  const cls=s>=2?"buy":s<=-2?"sell":"wait",side=s>=0?"long":"short",lg=side==="long";
  const C=lg?[["Tendance de fond haussière (EMA 50 > EMA 200)",e50>e200],["Prix au-dessus de l’EMA 50",c>e50],["MACD positif",M>0],["RSI entre 45 et 70 (ni faible, ni suracheté)",R>=45&&R<=70],["Volume d’au moins 80 % de la moyenne",vr>=.8]]
    :[["Tendance de fond baissière (EMA 50 < EMA 200)",e50<e200],["Prix sous l’EMA 50",c<e50],["MACD négatif",M<0],["RSI entre 30 et 55 (ni suracheté, ni épuisé)",R>=30&&R<=55],["Volume d’au moins 80 % de la moyenne",vr>=.8]];
  const ok=C.filter(x=>x[1]).length,full=ok===5;
  const sig=full&&cls==="buy"?"ACHAT":full&&cls==="sell"?"VENTE / ÉVITER":cls==="buy"?"HAUSSIER, INCOMPLET":cls==="sell"?"BAISSIER, INCOMPLET":"ATTENDRE";
  let sup=Infinity,res=-Infinity;for(let j=Math.max(0,i-29);j<=i;j++){if(S.l[j]<sup)sup=S.l[j];if(S.h[j]>res)res=S.h[j]}
  const risk=Number.isFinite(A)?STOP_ATR*A:0,d=lg?1:-1;
  return{s,cls,side,sig,ok,C,px:c,risk,stop:c-d*risk,tp1:c+d*2*risk,tp2:c+d*3*risk,A,R,e20,e50,e200,vr,sup,res,adx}}

/* Trade simulé : entrée à l'ouverture de la bougie suivante, stop 1R, objectif 2R, sortie après BT.hold bougies.
   Stop et objectif dans la même bougie : le stop est compté en premier (hypothèse prudente). Résultats nets de frais. */
function simTrade(S,i,d,risk){const j0=i+1;if(j0>=S.n||!(risk>0))return null;
  const entry=S.o[j0],stop=entry-d*risk,tp=entry+d*2*risk,cost=2*(BT.fee+BT.slip)*entry/risk,last=Math.min(i+BT.hold,S.n-1);
  for(let j=j0;j<=last;j++){
    if(d===1?S.l[j]<=stop:S.h[j]>=stop)return{R:-1-cost,res:"stop",end:j,c:cost};
    if(d===1?S.h[j]>=tp:S.l[j]<=tp)return{R:2-cost,res:"tp",end:j,c:cost}}
  return{R:d*(S.c[last]-entry)/risk-cost,res:"time",end:last,c:cost}}
