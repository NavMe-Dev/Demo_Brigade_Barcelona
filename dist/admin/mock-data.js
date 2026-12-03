// Deterministic fictional activity. This module is loaded only after demo sign-in.
export const SCORE={visit:1,apartment:3,plan:5,tour:5,amenity:2,shortlist:8,compare:10,enquiry:15,callback:20};
export const intent=score=>score>=45?'Very high':score>=25?'High':score>=10?'Medium':'Low';
export const categories={essentials:'Essential Services',lifestyle:'Lifestyle & Entertainment',recreation:'Recreation & Wellness',connectivity:'Connectivity',work:'Work & Business',culture:'Community & Culture'};
const countries=['India','United States','United Kingdom','UAE','Saudi Arabia','Singapore','Australia','Canada','Qatar','Other'];
const countryWeights=[63,8,6,6,4,3,3,3,2,2];
export const sources=['Google Ads','Instagram','Facebook','Direct website','Organic search','Referral traffic','Other campaigns'];
export const representatives=['Aisha Rao','Karan Mehta','Mira Shah','Dev Patel'];
const first=['Aarav','Maya','Isha','Rohan','Zara','Neha','Arjun','Tara','Kabir','Leah','Nikhil','Samira','Vihaan','Anya','Rehan','Nora'];
const last=['Shah','Rao','Mehta','Kapoor','Menon','Khan','Iyer','Patel','Varma','Das','Sen','Ali'];
let seed=20261027;
const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const pick=items=>items[Math.floor(random()*items.length)];
const weighted=(items,weights)=>{let n=random()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<items.length;i++){n-=weights[i];if(n<0)return items[i]}return items.at(-1)};
const day=ms=>new Date(ms).toISOString().slice(0,10);
export async function loadMockData(){
  seed=20261027;
  const [units,amenityData,placesData]=await Promise.all([
    fetch('/data/unit-layouts.json').then(r=>r.json()),
    fetch('/assets/amenity-plans.json').then(r=>r.json()),
    fetch('/data/neighbourhood.json').then(r=>r.json()),
  ]);
  const apartments=units.layouts.map(u=>({id:u.code,tower:u.wing,configuration:`${u.bedrooms} bedroom${u.has_study?' + study':''}`,floors:[2,4,6,8,10,12,14,16,18,20,22,24]}));
  const amenities=amenityData.sections.filter(s=>s.id!=='masterplan').flatMap(s=>s.features.map(f=>({id:s.id+':'+f.id,name:f.name||f.title,section:s.title}))).filter(a=>a.name);
  const destinations=placesData.places.filter(p=>Object.hasOwn(categories,p.category));
  const end=new Date();end.setHours(23,59,59,999);
  const start=end.getTime()-89*86400000;
  const visitors=[],sessions=[],events=[],leads=[];
  for(let i=0;i<420;i++){
    const id=`V${String(i+1).padStart(4,'0')}`;
    const country=weighted(countries,countryWeights),source=weighted(sources,[27,16,12,17,17,8,3]);
    const device=weighted(['Desktop','Mobile','Tablet'],[42,49,9]);
    const count=weighted([1,2,3,4,5],[48,29,13,7,3]);
    const visitor={id,country,source,device,sessionIds:[]};visitors.push(visitor);
    const baseDay=Math.floor(random()*90);
    for(let j=0;j<count;j++){
      const date=day(start+((baseDay+j*11+Math.floor(random()*8))%90)*86400000);
      const sid=`S${String(sessions.length+1).padStart(5,'0')}`;
      const duration=90+Math.floor(random()*960)+(j?120:0);
      const hour=Math.floor(random()*24);
      const session={id:sid,visitorId:id,date,hour,duration,country,source,device,landing:weighted(['Home','Apartments','Amenities','Neighbourhood'],[48,24,16,12])};
      sessions.push(session);visitor.sessionIds.push(sid);
      const record=(type,meta={})=>events.push({id:`E${events.length+1}`,visitorId:id,sessionId:sid,date,type,...meta});
      record('visit');
      let viewedUnit=null;
      if(random()<.78){const unit=pick(apartments),floor=pick(unit.floors);viewedUnit={apartmentId:unit.id,tower:unit.tower,floor,configuration:unit.configuration};record('apartment',viewedUnit);
        if(random()<.53)record('plan',{apartmentId:unit.id,tower:unit.tower,floor});
        if(random()<.28)record('tour',{apartmentId:unit.id,tower:unit.tower,floor});
        if(random()<.34)record('shortlist',{apartmentId:unit.id,tower:unit.tower,floor});
        if(random()<.21)record('compare',{apartmentId:unit.id,tower:unit.tower,floor});
      }
      if(random()<.62){const amenity=pick(amenities);record('amenity',{amenityId:amenity.id,amenityName:amenity.name,amenitySection:amenity.section});}
      if(random()<.55){const p=pick(destinations);record('neighbourhood',{destinationId:p.id,destination:p.name,category:p.category,radius:pick([1,3,5,10,20])});if(random()<.42)record('destination_search',{destinationId:p.id,destination:p.name,category:p.category});if(random()<.12)record('destination_share',{destinationId:p.id,destination:p.name,category:p.category});}
      if(random()<.19){record('enquiry',viewedUnit||{});if(random()<.32)record('callback',viewedUnit||{});if(random()<.21)record('site_visit',viewedUnit||{});if(random()<.07)record('booking',viewedUnit||{});}
    }
    const activity=events.filter(e=>e.visitorId===id);
    const score=activity.reduce((sum,e)=>sum+(SCORE[e.type]||0),0);
    const enquiry=activity.find(e=>e.type==='enquiry');
    if(enquiry){const apartment=activity.filter(e=>e.apartmentId).at(-1)?.apartmentId||pick(apartments).id;const unit=apartments.find(a=>a.id===apartment);
      const leadId=`L${String(leads.length+1).padStart(3,'0')}`;
      leads.push({id:leadId,visitorId:id,name:`${first[i%first.length]} ${last[Math.floor(i/first.length)%last.length]}`,email:`demo.${leadId.toLowerCase()}@example.com`,country,source,apartmentId:apartment,tower:unit.tower,configuration:unit.configuration,visits:visitor.sessionIds.length,duration:visitor.sessionIds.reduce((s,x)=>s+sessions.find(a=>a.id===x).duration,0),score,intent:intent(score),status:pick(['New','Qualified','Contacted','Follow-up','Site visit','Booked']),representative:pick(representatives),date:enquiry.date});
    }
  }
  return {visitors,sessions,events,leads,apartments,amenities,destinations,start:day(start),end:day(end.getTime())};
}
export const countBy=(items,key)=>Object.entries(items.reduce((out,row)=>{const label=typeof key==='function'?key(row):row[key];if(label!=null)out[label]=(out[label]||0)+1;return out},{})).sort((a,b)=>b[1]-a[1]);
export const sum=(items,key)=>items.reduce((n,row)=>n+(row[key]||0),0);
