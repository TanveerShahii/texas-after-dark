(function(root){
const inks='https://tpwd.texas.gov/state-parks/inks-lake/trails-info/';
const palo='https://tpwd.texas.gov/state-parks/palo-duro-canyon/trails-info';
const davis='https://tpwd.texas.gov/state-parks/davis-mountains/trails-info/';
const franklin='https://tpwd.texas.gov/state-parks/parks/franklin-mountains/plan-your-visit/';
const trails=[
 [0,'Ann and Roy Butler Trail','Lady Bird Lake',10,'Loop','Urban waterfront','', 'A shared-use route along the lake, with skyline views and a boardwalk. Walk a shorter section if you do not want the full loop.','https://www.austintexas.gov/parks/locations/ann-and-roy-butler-hike-and-bike-trail-and-boardwalk-lady-bird-lake'],
 [1,'Pecan Flats Trail','Inks Lake State Park',1.8,'Listed trail length','Moderate','1½ hr','The first 0.75 mi is wide and level. Past the cutoff the footing gets rougher, with views from the rocky sections.',inks],
 [1,'Valley Spring Creek Trail','Inks Lake State Park',0.9,'Loop','Easy','45 min','Starts at Devil’s Waterhole and follows Spring Creek before returning through woodland.',inks],
 [2,'White Rock Lake Trail','White Rock Lake Park',9.33,'Loop','Shared hike-and-bike path','','A long lakeside option. Share the path with cyclists and use the park page to pick your starting point.','https://dallasparks.org/235/White-Rock-Lake'],
 [2,'Kiest Park Loop Trail','Kiest Park, Oak Cliff',2.8,'Loop','Urban park','','A shorter Dallas option through gardens, recreation areas and historic park features.','https://www.dallasparks.org/408/3154/Loop-Trails'],
 [3,'Seymour Lieberman Trail','Memorial Park',3,'Loop','Pedestrian only','','A wheelchair-accessible loop; the park lists hydration and restrooms along the route. Mile markers start at Eastern Glades.','https://www.memorialparkconservancy.org/visit/places_to_see/seymour-lieberman-trail/'],
 [4,'Grasslands Nature Trail','Padre Island National Seashore',0.75,'Loop','Paved and accessible','','A short loop through coastal prairie just south of the entrance station.','https://www.nps.gov/pais/planyourvisit/accessible-map-guide.htm'],
 [5,'Pioneer Nature Trail','Palo Duro Canyon State Park',0.4,'Loop','Easy','30 min','A short canyon-floor loop down toward the river and back.',palo],
 [5,'Paseo Del Rio','Palo Duro Canyon State Park',1.2,'One way','Easy','1 hr one way','Follows the river by the historic Cowboy Dugout. Plan about 2.4 miles if you return the same way.',palo],
 [6,'Old CCC Trail','Davis Mountains State Park',1.6,'One way','Moderate','1½ hr one way','A historic CCC construction road turned hiking trail. Plan about 3.2 miles if you return the same way.',davis],
 [6,'Sheep Pen Canyon Loop','Davis Mountains State Park',5.6,'Loop','Moderate','3–4 hr','Crosses a mountain plateau with grassland, oak and juniper. The park lists side trails to overlooks and primitive camping.',davis],
 [7,'Nature Walk','Franklin Mountains · Tom Mays',0.75,'Loop','Easy','30 min','Short desert-plant walk with a bird blind near the start.',franklin],
 [7,'Cardiac Road / The Maze','Franklin Mountains · Northeast',3,'Loop','Moderate','2½ hr','A low ridge and a winding return through desert shrub. The park lists an advance day pass for this access point.',franklin]
];
function filterTrails(area,length){
 return trails.filter(t=>(area===null||t[0]===area)&&(length==='all'||(length==='short'?t[3]<=2:t[3]>2))).sort((a,b)=>a[3]-b[3]||a[1].localeCompare(b[1]));
}
function daylight(raw,now=Date.now()){
 const h=raw.hourly;
 const valid=h.time.flatMap((t,i)=>{
   const v=[h.temperature_2m?.[i],h.precipitation_probability?.[i],h.wind_gusts_10m?.[i]];
   return h.is_day?.[i]===1&&t*1000>=now&&v.every(Number.isFinite)?[{t,temp:v[0],rain:v[1],gust:v[2]}]:[];
 });
 const v=valid.filter((x,i)=>i<6&&x.t-valid[0].t===i*3600);
 if(!v.length)return null;
 return {start:v[0].t,end:v.at(-1).t,count:v.length,low:Math.round(Math.min(...v.map(x=>x.temp))),high:Math.round(Math.max(...v.map(x=>x.temp))),rain:Math.max(...v.map(x=>x.rain)),gust:Math.round(Math.max(...v.map(x=>x.gust)))};
}
root.TrailGuide={filterTrails,daylight};
})(typeof module==='undefined'?globalThis:module.exports);
