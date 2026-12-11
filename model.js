(function(root){
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const score=x=>Math.round(clamp(100-.80*x.cloud-.33*x.rain-.75*Math.max(0,x.gust-10),0,100));
const stamp=(t,zone)=>new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(t).reduce((a,p)=>(a[p.type]=p.value,a),{});
const iso=(p)=>[p.year,p.month,p.day].join('-');
function analyze(raw,now=Date.now()){
 if(!raw?.hourly?.time?.length || !raw.timezone)throw new Error('Missing weather data');
 const h=raw.hourly,zone=raw.timezone;
 const next=new Date(now);const today=stamp(next,zone);
 const ref=Date.parse(iso(today)+'T00:00:00Z')-(Number(today.hour)<12?86400000:0);
 const allowed=Array.from({length:3},(_,i)=>new Date(ref+i*86400000).toISOString().slice(0,10));
 const rows=h.time.flatMap((t,i)=>{
   const vals=[h.cloud_cover?.[i],h.precipitation_probability?.[i],h.wind_gusts_10m?.[i],h.temperature_2m?.[i]];
   if(h.is_day?.[i]!==0 || !vals.every(Number.isFinite))return [];
   const p=stamp(new Date(t*1000),zone);
   const d=new Date(Date.parse(iso(p)+'T00:00:00Z')-(Number(p.hour)<12?86400000:0)).toISOString().slice(0,10);
   if(!allowed.includes(d))return [];
   const x={t,cloud:vals[0],rain:vals[1],gust:vals[2],temp:vals[3],d,
     fullDark:h.is_day?.[i-1]===0&&h.is_day?.[i+1]===0};
   return [{...x,score:score(x)}];
 });
 const groups=allowed.map(d=>{
   const hours=rows.filter(r=>r.d===d&&r.t*1000>=Math.floor(now/3600000)*3600000);
   const pairs=hours.flatMap((x,i)=>{
     const y=hours[i+1];
     if(!x.fullDark||!y?.fullDark||x.t*1000<now||y.t-x.t!==3600)return [];
     return [{start:x.t,end:y.t+3600,score:Math.round((x.score+y.score)/2),cloud:Math.round((x.cloud+y.cloud)/2),rain:Math.max(x.rain,y.rain),gust:Math.round(Math.max(x.gust,y.gust)),temp:Math.round((x.temp+y.temp)/2)}];
   });
   return {d,hours,best:pairs.sort((a,b)=>b.score-a.score||a.start-b.start)[0]};
 });
 return {zone,groups,best:groups.filter(g=>g.best).sort((a,b)=>b.best.score-a.best.score||a.best.start-b.best.start)[0]};
}
root.Sky={score,analyze};
})(typeof module==='undefined'?globalThis:module.exports);
