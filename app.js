const places=[
 ['Austin','Central Texas',30.267,-97.743],['Inks Lake','Hill Country',30.737,-98.374],
 ['Dallas','North Texas',32.777,-96.797],['Houston','Gulf Coast',29.760,-95.370],
 ['Corpus Christi','Coastal Bend',27.801,-97.396],['Amarillo','Panhandle',35.222,-101.831],
 ['Fort Davis','West Texas',30.588,-103.894],['El Paso','Far West Texas',31.762,-106.485]
];
let selected=0,seq=0,cache=new Map(), dataShown=null, plotDate=null, metric="cloud", nearby=null;
const customIndex=places.length;
const $=id=>document.getElementById(id);
let guideArea=true;
function renderTrails(){
 const area=selected===customIndex?nearby:selected;
 const matches=guideArea&&area===null?[]:TrailGuide.filterTrails(guideArea?area:null,$('trailLength').value);
 $('areaTrails').setAttribute('aria-pressed',guideArea);
 $('allTrails').setAttribute('aria-pressed',!guideArea);
 $('trailCount').textContent=matches.length+' '+(matches.length===1?'route':'routes')+' · '+(guideArea?(area===null?'No nearby area in this curated Texas guide':places[area][0]+' area'):'Statewide');
 $('trailList').innerHTML=matches.length?matches.map(([i,name,location,distance,route,terrain,estimate,info,url])=>
  '<details class="trailItem"><summary><span class="trName"><strong>'+name+'</strong></span><span class="trMiles">'+distance+' mi</span><span class="trailWhere">'+location+' · '+route+'</span><span aria-hidden="true" class="bar-bg"><span class="bar-fill" style="width:'+distance*10+'%"></span></span></summary><div class="trailInfo"><p class="detailLine">'+terrain+(estimate?' · Park estimate: '+estimate:'')+'</p><p>'+info+'</p><a href="'+url+'" target="_blank" rel="noopener noreferrer">Official trail details and access</a></div></details>'
 ).join('') : '<p class="details">'+(guideArea&&area===null?'Your forecast is local, but the trail guide only covers selected Texas areas. Try All Texas.':'None in this range. Change the length filter or try All Texas.')+'</p>';
}
$('areaTrails').onclick=()=>{guideArea=true;renderTrails();};
$('allTrails').onclick=()=>{guideArea=false;renderTrails();};
$('trailLength').onchange=renderTrails;

const dateLabel=d=>new Intl.DateTimeFormat('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const hour=(ts,z)=>new Intl.DateTimeFormat('en-US',{timeZone:z,hour:'numeric',minute:'2-digit'}).format(ts*1000);
const metrics={
 cloud:{label:'Cloud cover',unit:'%',color:'#a5edc9',limit:100},
 rain:{label:'Rain chance',unit:'%',color:'#9ed3ff',limit:100},
 gust:{label:'Wind gusts',unit:' mph',color:'#ffd094'}
};
function renderChart(){
 const chart=$('chart'), keys=$('nightPicker'), legend=$('chartKey');
 document.querySelectorAll('.mode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===metric));
 if(!dataShown){chart.innerHTML='';chart.setAttribute('aria-label','Hourly forecast unavailable');legend.textContent='';keys.replaceChildren();return;}
 const z=dataShown.zone;
 const set=dataShown.groups;
 if(!set.some(g=>g.d===plotDate))plotDate=(dataShown.best||set.find(g=>g.hours.length)||set[0]).d;
 keys.replaceChildren(...set.map(g=>{
   const b=document.createElement('button');
   b.textContent=dateLabel(g.d).split(',')[0];
   b.setAttribute('aria-label',dateLabel(g.d));
   b.setAttribute('aria-pressed',g.d===plotDate);
   b.onclick=()=>{plotDate=g.d;renderChart();[...keys.children].find(c=>c.getAttribute('aria-pressed')==='true')?.focus();};
   return b;
 }));
 const g=set.find(k=>k.d===plotDate),items=g.hours, def=metrics[metric];
 if(!items.length){chart.textContent='No forecast hours remaining for this night.';chart.setAttribute('aria-label',chart.textContent);legend.textContent='';return;}
 const max=def.limit||Math.max(20,Math.ceil(Math.max(...items.map(x=>x[metric]))/20)*20);
 const W=680,H=244,X=60,Y=196,T=22,R=655;
 const first=items[0].t,last=items.at(-1).t+3600;
 const xx=t=>X+(R-X)*(t-first)/(last-first);
 const yy=v=>Y-(Y-T)*v/max;
 const lum=items.map((x,i)=>(i?'L':'M')+xx(x.t).toFixed(1)+' '+yy(x[metric]).toFixed(1)).join(' ');
 const area=lum+' L'+xx(items.at(-1).t).toFixed(1)+' '+Y+' L'+X+' '+Y+' Z';
 const grids=[0,.25,.5,.75,1].map(f=>{const y=yy(max*f);return '<path d="M'+X+' '+y+'H'+R+'" stroke="#385057"/><text x="51" y="'+(y+5)+'" text-anchor="end">'+Math.round(max*f)+def.unit+'</text>';}).join('');
 const ticks=items.map((v,i)=>i%2===0?'<text class="'+(i%4===0?'':'desktopTick')+'" x="'+xx(v.t)+'" y="224" text-anchor="middle">'+hour(v.t,z).replace(':00','')+'</text>':'').join('');
 const dots=items.map(v=>'<circle cx="'+xx(v.t)+'" cy="'+yy(v[metric])+'" r="3.2" fill="'+def.color+'"><title>'+hour(v.t,z)+': '+Math.round(v[metric])+def.unit+'</title></circle>').join('');
 const w=g.best;
 const band=w?'<rect x="'+xx(w.start)+'" y="'+T+'" width="'+(xx(w.end)-xx(w.start))+'" height="'+(Y-T)+'" fill="#49826d" opacity=".35"/>':'';
 chart.setAttribute('aria-label',def.label+' for '+dateLabel(plotDate)+': '+items.map(x=>hour(x.t,z)+' '+Math.round(x[metric])+def.unit).join(', '));
 chart.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="'+def.color+'" stop-opacity=".31"/><stop offset="1" stop-color="'+def.color+'" stop-opacity=".03"/></linearGradient></defs>'+band+'<g fill="#b8cbc8">'+grids+ticks+'</g><path d="'+area+'" fill="url(#area)"/><path d="'+lum+'" fill="none" stroke="'+def.color+'" stroke-width="3" stroke-linejoin="round"/>'+dots+'</svg>';
 legend.textContent=w?'Shaded: best two-hour window for this night. Times are local to '+places[selected][0]+'.':'Times are local to '+places[selected][0]+'.';
}
const tile=(name,region,i)=>{
 const b=document.createElement('button');
 b.innerHTML='<strong>'+name+'</strong><small>'+region+'</small>';
 b.setAttribute('aria-pressed',i===selected);
 b.onclick=()=>load(i);
 return b;
};
places.forEach(([n,r],i)=>$('places').append(tile(n,r,i)));
async function load(i,{reload=false}={}){
 selected=i;const version=++seq;dataShown=null;plotDate=null;renderChart();renderTrails();
 $('day-title').textContent='Daylight weather · '+places[i][0];
 $('day-weather').textContent='Loading forecast…';
 [...$('places').children].forEach((b,k)=>b.setAttribute('aria-pressed',i===k));
 $('fresh').textContent='Loading '+places[i][0]+' forecast…';
 $('pick').textContent='Looking for clear skies…';
 for(const id of ['metrics','nights','hourly'])$(id).textContent='';
 $('warning').hidden=true;
 try{
   let record=cache.get(i);
   if(reload||!record||Date.now()-record.time>20*60*1000){
     const [,,latitude,longitude]=places[i];
     const params=new URLSearchParams({latitude,longitude,timezone:'auto',timeformat:'unixtime',past_days:'1',forecast_days:'5',temperature_unit:'fahrenheit',wind_speed_unit:'mph',hourly:'temperature_2m,cloud_cover,precipitation_probability,wind_gusts_10m,is_day'});
     const response=await fetch('https://api.open-meteo.com/v1/forecast?'+params,{signal:AbortSignal.timeout(12000)});
     if(!response.ok)throw new Error('Forecast could not load');
     record={raw:await response.json(),time:Date.now()};
     cache.set(i,record);
   }
   if(version!==seq)return;
   const data=Sky.analyze(record.raw),z=data.zone;dataShown=data;renderChart();
   const day=TrailGuide.daylight(record.raw);
   const dFmt=new Intl.DateTimeFormat('en-US',{timeZone:z,weekday:'short'});
   $('day-weather').textContent=day?
     dFmt.format(day.start*1000)+' · '+hour(day.start,z)+(day.count>1?'–'+hour(day.end,z):'')+' local · '+day.low+(day.high!==day.low?'–'+day.high:'')+'°F · up to '+day.rain+'% rain and '+day.gust+' mph gusts':
     'No upcoming daylight hours available.';
   $('fresh').textContent=places[i][0]+' · refreshed '+hour(record.time/1000,z)+' local';
   $('nights').innerHTML=data.groups.map(g=>'<div class="row"><strong>'+dateLabel(g.d)+'</strong><span>'+
      (g.best?hour(g.best.start,z)+'–'+hour(g.best.end,z)+' local':'No full two-hour window left')+
      '</span><strong class="score">'+(g.best?g.best.score+'/100':'')+'</strong></div>').join('');
   if(!data.best){$('pick').textContent='No complete window found';return;}
   const g=data.best,w=g.best;
   $('pick').textContent=dateLabel(g.d)+' · '+hour(w.start,z)+'–'+hour(w.end,z);
   $('metrics').textContent=w.score+'/100 · '+w.cloud+'% avg cloud · '+w.rain+'% peak rain chance · '+w.gust+' mph peak gusts · '+w.temp+'°F avg';
   if(w.score<65){$('warning').hidden=false;$('warning').textContent='This is your best available window, but conditions still look mixed.';}
   $('hourly').innerHTML=g.hours.map(x=>'<div class="hour" data-band="'+(x.score>=80?'high':x.score>=60?'mid':'low')+'"><strong>'+hour(x.t,z)+'</strong><span>'+x.cloud+'% cloud</span><span>'+Math.round(x.temp)+'°F</span></div>').join('');
 }catch(e){
   if(version!==seq)return;
   $('fresh').textContent='Forecast unavailable';
   $('day-weather').textContent='Forecast unavailable. Trail details are still available.';
   $('pick').textContent='Couldn’t load the forecast';
   $('metrics').textContent='Try Refresh forecast or choose another location. No forecast is shown until data loads.';
 }
}
document.querySelectorAll('.mode button').forEach(b=>b.onclick=()=>{metric=b.dataset.m;renderChart();});
$('refresh').onclick=()=>load(selected,{reload:true});
$('geo').onclick=()=>{
 const g=$('geo'),note=$('geo-note');
 if(!navigator.geolocation){note.textContent='Location is unavailable in this browser. Pick a city instead.';return;}
 const at=seq;g.disabled=true;note.textContent='Waiting for permission to use your location…';
 navigator.geolocation.getCurrentPosition(({coords})=>{
   g.disabled=false;
   const lat=Number(coords.latitude.toFixed(2)),lon=Number(coords.longitude.toFixed(2));
   const km=(x,y)=>{
     const rad=Math.PI/180, a=Math.sin((x-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(x*rad)*Math.sin((y-lon)*rad/2)**2;
     return 12742*Math.asin(Math.min(1,Math.sqrt(a)));
   };
   const candidates=places.slice(0,customIndex).map((p,i)=>[i,km(p[2],p[3])]).sort((a,b)=>a[1]-b[1]);
   nearby=candidates[0][1]<=80?candidates[0][0]:null;
   places[customIndex]=['My location','Approximate forecast',lat,lon];cache.delete(customIndex);
   if(!$('places').children[customIndex])$('places').append(tile('My location','Approximate forecast',customIndex));
   note.textContent='Local forecast uses approximate coordinates. The trail guide still shows curated Texas routes.';
   if(at===seq||selected===customIndex)load(customIndex);
 },error=>{
   g.disabled=false;
   note.textContent=(error.code===1?'Location access is off.':'Could not get your location.')+' Pick any Texas city instead.';
 },{enableHighAccuracy:false,timeout:9000,maximumAge:60000});
};load(0);
