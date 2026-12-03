export const categories = {
  essentials: ['Essential Services', '✚', '#287153', 'Access to healthcare, education and everyday services.'],
  lifestyle: ['Lifestyle & Entertainment', '✦', '#a85a23', 'Options for shopping, dining and entertainment.'],
  recreation: ['Recreation & Wellness', '❋', '#536c29', 'Space for outdoor time, exercise or recreation.'],
  connectivity: ['Connectivity', '◆', '#285e7e', 'An option for planning journeys around the city.'],
  work: ['Work & Business', '▦', '#654588', 'A reference point when evaluating a commute or workspace.'],
  culture: ['Community & Culture', '◈', '#923b60', 'A place to get to know the surrounding community.'],
};
export const rings = [1, 3, 5, 10, 20];
export const earth = 6371.0088;
const radians = value => value * Math.PI / 180;
const degrees = value => value * 180 / Math.PI;

export function distance([lon1, lat1], [lon2, lat2]) {
  const h = Math.sin(radians(lat2-lat1)/2)**2 + Math.cos(radians(lat1))*Math.cos(radians(lat2))*Math.sin(radians(lon2-lon1)/2)**2;
  return 2 * earth * Math.asin(Math.sqrt(Math.min(1,h)));
}
export function circle([lon,lat], km, segments = 120) {
  const a = radians(lat), arc = km / earth;
  return Array.from({length:segments+1}, (_,i) => {
    const bearing = (i % segments) * 2 * Math.PI / segments;
    const b = Math.asin(Math.sin(a)*Math.cos(arc) + Math.cos(a)*Math.sin(arc)*Math.cos(bearing));
    const c = Math.atan2(Math.sin(bearing)*Math.sin(arc)*Math.cos(a), Math.cos(arc)-Math.sin(a)*Math.sin(b));
    return [lon + degrees(c), degrees(b)];
  });
}
const url = path => new URL(path,import.meta.url);
async function read(path, signal = AbortSignal.timeout(10000)) {
  const response = await fetch(path,{signal});
  if (!response.ok) throw new Error('Neighbourhood data unavailable');
  return response.json();
}
let cached;
export function loadCatalogue(origin) {
  if (!cached) cached = read('/api/neighbourhood/catalog').catch(async () => {
    const [snapshot,featured] = await Promise.all([read(url('../data/neighbourhood.json')),read(url('../data/neighbourhood-featured.json'))]);
    return {...snapshot, places:snapshot.places.map(p=>({...p,...featured[p.id]}))};
  }).then(data => ({...data,origin:data.origin || origin,places:data.places.map(p=>({
    ...p,km:distance(data.origin || origin,p.point),
  })).sort((a,b)=>a.km-b.km)})).catch(error=>{cached=null;throw error;});
  return cached;
}
export const format = km => km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km';
export const human = p => p.kind.replaceAll('_',' ').replace(/^./, c => c.toUpperCase());
export const date = value => new Date(value).toLocaleString('en-IN', {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}) + ' IST';
export function matchPlace(p,query) {
  return !query || [p.name,human(p),categories[p.category][0],p.address].join(' ').toLowerCase().includes(query);
}
export const statistics = [
  ['Hospitals',5,p=>p.kind==='hospital'],['Schools',5,p=>p.kind==='school'],
  ['Shopping destinations',5,p=>['mall','supermarket'].includes(p.kind)],
  ['Parks and recreation',5,p=>p.category==='recreation'],['Metro stations',10,p=>p.kind==='metro'],
  ['Major connectivity points',20,p=>['metro','station','aerodrome','motorway_junction'].includes(p.kind)],
];
export async function loadRoute(p,mode,signal) {
  return read('/api/neighbourhood/route?' + new URLSearchParams({id:p.id,mode}),signal);
}
export const journeys = [
  ['Everyday Essentials',p=>p.category==='essentials'&&p.km<=3],
  ['Family First',p=>['school','hospital','park'].includes(p.kind)],
  ['Lifestyle Explorer',p=>p.category==='lifestyle'],
  ['Connected Living',p=>['metro','station','aerodrome'].includes(p.kind)],
  ['Work-Life Balance',p=>['work','recreation'].includes(p.category)],
];

const questionKinds = [
  [/hospital/,['hospital']], [/school/,['school']], [/clinic/,['clinic']], [/pharmac/,['pharmacy']],
  [/shop|mall/,['mall','supermarket']], [/metro/,['metro']], [/rail/,['station']], [/airport/,['aerodrome']],
  [/park|recreat/,['park','garden','sports_centre','golf_course','fitness_centre']],
  [/coffee|caf[eé]|restaurant|dining/,['cafe','restaurant']], [/family/,['school','hospital','park']],
];
export function questionPlaces(places,question,max) {
  const input=question.toLowerCase();
  const radius=Number(input.match(/(\d+(?:\.\d+)?)\s*km\b/)?.[1]||max);
  const minutes=Number(input.match(/(\d+)\s*min/)?.[1]||0);
  const accepted=questionKinds.flatMap(([pattern,kinds])=>pattern.test(input)?kinds:[]);
  return {
    minutes,
    mode:/walk/.test(input)?'Walking':/cycl|bike/.test(input)?'Cycling':'Driving',
    places:places.filter(p=>p.km<=radius&&(accepted.includes(p.kind)||
      (/weekend/.test(input)&&['culture','lifestyle','recreation'].includes(p.category))||
      (!accepted.length&&minutes))).slice(0,/nearest|closest/.test(input)?1:minutes?8:5),
  };
}
