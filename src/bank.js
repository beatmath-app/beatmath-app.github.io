const E=require('./engine2.js'); const fs=require('fs');
const [,,out,...jobs]=process.argv; // jobs like easy:40 hard:20（スター・トレックは trk:easy:10 のように set を前に付ける）
for(const j of jobs){ const parts=j.split(':'); const set=parts.length===3?parts[0]:'fdn'; const [lv,n]=parts.slice(-2);
  for(let i=0;i<+n;i++){ const p=E.generateRead(lv,240000,false,set); if(p){ fs.appendFileSync(out, JSON.stringify(p)+'\n'); console.log(set,lv,i,p.tries,p.ms); } }
}
