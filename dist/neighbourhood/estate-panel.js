import {categories,rings,loadCatalogue,format,human,date,matchPlace,statistics,loadRoute,journeys,questionPlaces} from './catalog.js';
import {makeLayer} from './scene-layer.js';
import {trackNeighbourhood} from './telemetry.js';

const el=(tag,text,cls)=>{
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(cls)node.className=cls;
  return node;
};
const button=(text,fn,cls='estate-action')=>{
  const node=el('button',text,cls);node.type='button';node.onclick=fn;return node;
};
const check=(name,checked,change)=>{
  const label=el('label'),input=el('input');input.type='checkbox';input.checked=checked;input.onchange=()=>change(input.checked);
  label.append(input,document.createTextNode(name));return label;
};
const readSet=key=>{
  try{return new Set(JSON.parse(localStorage.getItem('bb-near-'+key))||[]);}catch{return new Set();}
};
const saveSet=(key,value)=>{try{localStorage.setItem('bb-near-'+key,JSON.stringify([...value]));}catch{}};

export async function mountNeighbourhood({host,site,origin,poi,radius,returnHome,signal,changeLink}) {
  try{localStorage.removeItem('bb-near-consent');localStorage.removeItem('bb-near-visitor');sessionStorage.removeItem('bb-near-session');}catch{}
  host.append(el('p','Discover everything around your future home.','panel-copy'));
  const markerKey=el('p',null,'neighbourhood-marker-key');
  const markerSymbol=el('span','⋯');markerSymbol.setAttribute('aria-hidden','true');
  markerKey.append(markerSymbol,document.createTextNode('Grouped places · select to zoom in'));
  host.append(markerKey);
  let layer;
  const back=button('Return to Property',returnHome,'neighbourhood-home');back.setAttribute('aria-label','Return to Property');
  const tools=el('div',null,'neighbourhood-panel-tools');
  const sheet=button('Expand panel',()=>{
    const panel=host.closest('.estate-panel');
    const next=panel.dataset.neighbourhoodSheet==='expanded'?'partial':'expanded';
    panel.dataset.neighbourhoodSheet=next;
    sheet.textContent=next==='expanded'?'Shrink panel':'Expand panel';
    sheet.setAttribute('aria-expanded',String(next==='expanded'));layer?.invalidate();
  },'estate-action neighbourhood-sheet-size');
  sheet.setAttribute('aria-expanded','false');
  tools.append(back,sheet);host.prepend(tools);
  const status=el('p','Loading mapped destinations…','panel-note');status.setAttribute('role','status');host.append(status);
  async function getCatalogue(){
    while(!signal.aborted){
      status.textContent='Loading mapped destinations…';
      try{return await loadCatalogue(origin);}catch{
        if(signal.aborted)return null;
        const retry=button('Retry',()=>{},'neighbourhood-retry');
        status.replaceChildren(document.createTextNode('Nearby destinations are unavailable. '),retry);
        await new Promise(resolve=>{retry.onclick=resolve;signal.addEventListener('abort',resolve,{once:true});});
      }
    }
    return null;
  }
  const data=await getCatalogue();
  if(!data||signal.aborted)return;
  layer=site.attachNeighbourhood(context=>makeLayer(context,data.origin,selectPlace));
  const allowed=new Set(data.categories||Object.keys(categories));
  const selectedKinds=new Map([...allowed].map(key=>[key,new Set(data.places.filter(p=>p.category===key).map(p=>p.kind))]));
  const expanded=new Set(),activeRings=new Set(rings);
  const visited=readSet('visited'),completed=readSet('completed');
  const max=data.radius||20;
  let km=rings.includes(radius)&&radius<=max?radius:Math.min(5,max);
  if(poi){const shared=data.places.find(p=>p.id===poi);if(shared?.km>km)km=rings.find(r=>r>=shared.km&&r<=max)||max;}
  let selected=null,search='',limit=24,routeAbort=null,searchTimer,mission=-1,results=[];
  const routes=new Map();
  const opened=performance.now();
  let lastExplore=-Infinity;
  document.querySelector('#estateCanvas canvas')?.addEventListener('pointerdown',()=>{
    const now=performance.now();
    if(now-lastExplore<1500)return;
    lastExplore=now;trackNeighbourhood('neighbourhood_map_explored',{durationMs:Math.round(now-opened),distanceBand:'Within '+km+' km'});
  },{signal});
  const meta=p=>({poiId:p.id,category:p.category,kind:p.kind,distanceBand:'Within '+km+' km'});
  signal.addEventListener('abort',()=>{
    clearTimeout(searchTimer);routeAbort?.abort();site.detachNeighbourhood(layer);
  },{once:true});
  const filters=el('div',null,'neighbourhood-filters');
  const searchLabel=el('label','Find a destination');
  const input=el('input');input.type='search';input.placeholder='Name, category or address';searchLabel.append(input);
  input.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{search=input.value.trim().toLowerCase();limit=24;refresh();},140);};
  const radiusLabel=el('label','Discovery radius');
  const range=el('select');range.ariaLabel='Discovery radius';for(const band of rings.filter(r=>r<=max))range.add(new Option(band+' km',band));
  range.value=km;
  range.onchange=()=>{
    km=Number(range.value);limit=24;
    trackNeighbourhood('distance_ring_selected',{distanceBand:'Within '+km+' km'});
    if(selected?.km>km)selectPlace(null,false);
    changeLink(selected?.id,km);refresh();if(!selected)layer?.overview(km);
  };
  const clear=button('Clear filters',()=>{
    clearTimeout(searchTimer);search=input.value='';
    selectedKinds.clear();for(const key of allowed)selectedKinds.set(key,new Set(data.places.filter(p=>p.category===key).map(p=>p.kind)));
    mission=-1;limit=24;km=max;range.value=km;changeLink(selected?.id,km);refresh(true);
    if(!selected)layer?.overview(km);
  });
  filters.append(searchLabel);
  const categoryHost=el('div',null,'neighbourhood-categories');
  const dropdown=el('details',null,'neighbourhood-category-dropdown');
  const dropdownSummary=el('summary','All categories');
  const dropdownBody=el('div',null,'neighbourhood-category-menu');
  const clearCategories=button('Clear All',()=>{selectedKinds.clear();refresh();},'neighbourhood-clear-categories');
  dropdownBody.append(clearCategories,categoryHost);dropdown.append(dropdownSummary,dropdownBody);
  const statDetails=el('details'),stats=el('div');statDetails.append(el('summary','Life Around Your Home'),stats);
  const detail=el('section',null,'neighbourhood-destination');
  const list=el('div',null,'neighbourhood-results');
  const extra=el('div',null,'neighbourhood-extras');
  host.append(filters,dropdown,statDetails,list,extra);
  const canvas=document.querySelector('#estateCanvas canvas');
  canvas?.addEventListener('click',()=>{if(selected)selectPlace(null,false);},{signal});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&selected)selectPlace(null,false);},{signal});
  const rangeButtons=el('div',null,'neighbourhood-radius-buttons');
  radiusLabel.append(rangeButtons);
  for(const band of rings.filter(r=>r<=max)){
    const choice=button(band+' km',()=>{range.value=band;range.dispatchEvent(new Event('change'));},'neighbourhood-radius-button');
    choice.dataset.radius=band;rangeButtons.append(choice);
  }
  const categoryHeading=el('h3','Explore by category','neighbourhood-section-label');
  dropdown.before(categoryHeading);
  filters.append(radiusLabel);
  dropdown.after(clear);
  const selections=new Map();
  for(const key of allowed){
    if(!categories[key])continue;
    const section=el('section',null,'neighbourhood-category-group');
    const heading=el('div',null,'neighbourhood-category-row');
    const parent=el('input');parent.type='checkbox';parent.setAttribute('aria-label','Select '+categories[key][0]);
    const expand=button('',()=>{if(expanded.delete(key)){body.hidden=true;expand.setAttribute('aria-expanded','false');}else{expanded.add(key);body.hidden=false;expand.setAttribute('aria-expanded','true');}},'neighbourhood-category-expand');
    expand.setAttribute('aria-label',categories[key][0]);expand.setAttribute('aria-expanded','false');
    const name=el('span',categories[key][1]+'  '+categories[key][0]);
    const count=el('span',null,'neighbourhood-category-count');
    expand.append(name,count,el('span','⌄','neighbourhood-chevron'));
    const body=el('div',null,'neighbourhood-subcategories');body.hidden=true;
    parent.onchange=()=>{
      if(parent.checked)selectedKinds.set(key,new Set(data.places.filter(p=>p.category===key).map(p=>p.kind)));
      else selectedKinds.delete(key);
      trackNeighbourhood('poi_category_selected',{category:key});refresh();
    };
    heading.append(parent,expand);section.append(heading,body);categoryHost.append(section);
    selections.set(key,{parent,count,body});
  }
  function paint(){layer?.update(results,selected,[...activeRings].sort((a,b)=>a-b));}
  function refresh(reset=false){
    const inRange=data.places.filter(p=>p.km<=km&&allowed.has(p.category));
    const matches=inRange.filter(p=>matchPlace(p,search));
    const targets=mission<0?null:missionPlaces(mission);
    results=matches.filter(p=>selectedKinds.get(p.category)?.has(p.kind)&&(!targets||targets.includes(p)));
    if(selected&&!results.includes(selected))selectPlace(null,false);
    let selectedCount=0,availableCount=0,selectedLabel='';
    for(const [key,{parent,count,body}] of selections){
      const scoped=matches.filter(p=>p.category===key);
      count.textContent=scoped.length;
      const subtypes=new Map();
      for(const p of scoped)subtypes.set(p.kind,(subtypes.get(p.kind)||0)+1);
      const selected=selectedKinds.get(key);
      const allKinds=new Set(data.places.filter(p=>p.category===key).map(p=>p.kind));
      const chosenCount=[...allKinds].filter(kind=>selected?.has(kind)).length;
      parent.checked=allKinds.size>0&&chosenCount===allKinds.size;
      parent.indeterminate=chosenCount>0&&chosenCount<allKinds.size;
      selectedCount+=chosenCount;availableCount+=allKinds.size;
      if(chosenCount)selectedLabel=categories[key][0];
      const focused=document.activeElement?.dataset.neighbourhoodKind;
      body.replaceChildren();
      if(!subtypes.size)body.append(el('p','No matching destinations.','panel-note'));
      for(const [kind,count] of [...subtypes].sort()){
        const label=check(human({kind})+' · '+count,Boolean(selected?.has(kind)),state=>{
          if(!selectedKinds.has(key))selectedKinds.set(key,new Set());
          if(state)selectedKinds.get(key).add(kind);else selectedKinds.get(key).delete(kind);
          if(!selectedKinds.get(key).size)selectedKinds.delete(key);
          refresh();
        });
        label.firstElementChild.dataset.neighbourhoodKind=key+'/'+kind;
        body.append(label);
        if(focused===key+'/'+kind)label.firstElementChild.focus({preventScroll:true});
      }
    }
    dropdownSummary.textContent=selectedCount===availableCount?'All categories':selectedCount===0?'No categories selected':selectedCount===1?selectedLabel:selectedCount+' filters selected';
    clearCategories.hidden=selectedCount===0;
    status.textContent=results.length+' places within '+km+' km · straight-line distance';
    for(const choice of rangeButtons.children)choice.setAttribute('aria-pressed',String(Number(choice.dataset.radius)===km));
    if(!layer)status.append(document.createTextNode(' · Live terrain unavailable'));
    stats.replaceChildren();
    for(const [label,band,test] of statistics){
      const count=results.filter(p=>p.km<=band&&test(p)).length;
      if(count)stats.append(el('p',label+' within '+Math.min(band,km)+' km · '+count,'panel-copy'));
    }
    if(!stats.children.length)stats.append(el('p','No matching statistics for these filters.','panel-note'));
    if(data.updatedAt)stats.append(el('p','Source data as of '+date(data.updatedAt),'panel-note'));
    if(search)dropdown.before(list);else statDetails.after(list);
    list.replaceChildren(el('h3',search?'Matching destinations':'Nearby destinations'));
    for(const p of results.slice(0,limit))list.append(button(p.name+' · '+format(p.km),()=>selectPlace(p),'neighbourhood-result'));
    if(results.length>limit)list.append(button('Show more destinations',()=>{limit+=24;refresh();}));
    paint();renderExtras();
  }
  function selectPlace(p,motion=true){
    routeAbort?.abort();routeAbort=null;layer?.route([]);
    selected=p;changeLink(p?.id,km);paint();renderDetail();
    if(!p)return;
    visited.add(p.id);saveSet('visited',visited);
    trackNeighbourhood('poi_selected',meta(p));trackNeighbourhood('poi_details_viewed',meta(p));
    journeys.forEach(([title],i)=>{
      const places=missionPlaces(i);
      const key=title+':'+places.map(item=>item.id).join('|');
      if(!data.disabledMissions?.includes(i)&&!completed.has(key)&&places.includes(p)&&places.every(item=>visited.has(item.id))){
        completed.add(key);saveSet('completed',completed);trackNeighbourhood('neighbourhood_quest_completed',{...meta(p),journey:title});
      }
    });
    if(motion)layer?.focus(p);
    renderExtras();
  }
  function renderDetail(){
    detail.replaceChildren();
    if(!selected){layer?.setPopup(null);return;}
    const p=selected;
    const top=el('div',null,'neighbourhood-panel-tools');
    const close=button('×',()=>selectPlace(null,false),'neighbourhood-close');close.setAttribute('aria-label','Close destination');
    top.append(el('h3',p.name),close);
    detail.append(top,el('p',human(p)+' · '+categories[p.category][0],'panel-note'));
    if(p.image){
      const img=el('img');img.alt=p.name;img.loading='lazy';
      img.src=p.image.startsWith('../neighbourhood/')?new URL(p.image,import.meta.url):p.image;
      detail.append(img,el('p',p.imageCredit,'panel-note'));
    }
    detail.append(el('p',format(p.km)+' straight line from Brigade Barcelona','panel-copy'));
    if(p.description)detail.append(el('p',p.description,'panel-copy'));
    layer?.setPopup(detail);
  }
  const missionPlaces=i=>data.places.filter(p=>p.km<=max&&journeys[i][1](p)).slice(0,5);
  const quest=el('details'),questList=el('div');quest.append(el('summary','Neighbourhood Quest'),questList);
  const featured=el('details');featured.append(el('summary','Places Worth Exploring'));
  for(const p of data.places.filter(p=>p.featured))featured.append(button(p.name+' · '+format(p.km),()=>{
    if(p.km>km){km=rings.find(r=>r>=p.km&&r<=max)||max;range.value=km;refresh();}
    trackNeighbourhood('featured_destination_viewed',meta(p));selectPlace(p);
  },'neighbourhood-result'));
  const ask=el('details',null,'neighbourhood-ask'),form=el('form'),label=el('label','Your question'),question=el('input'),answer=el('div');
  question.type='search';question.required=true;question.maxLength=180;question.placeholder='Show schools within 5 km';
  label.append(question);answer.setAttribute('aria-live','polite');
  const submit=el('button','Ask','estate-action');submit.type='submit';
  form.append(label,submit);ask.append(el('summary','Ask About Your Neighbourhood'),form,answer);
  let answerRequest=0;
  form.onsubmit=async event=>{
    event.preventDefault();const token=++answerRequest;
    const result=questionPlaces(data.places,question.value,max);
    answer.replaceChildren();
    if(!result.places.length){answer.textContent='No matching mapped places. Try a place type such as schools, hospitals or parks.';return;}
    if(result.minutes&&!data.routeModes?.includes(result.mode)){answer.textContent='Travel-time estimates are unavailable.';return;}
    if(result.minutes)answer.textContent='Checking provider estimates for the nearest matching places…';
    const rows=[];
    for(const p of result.places){
      let route=routes.get(p.id+':'+result.mode);
      if(result.minutes&&!route){
        try{route=await loadRoute(p,result.mode,AbortSignal.any([signal,AbortSignal.timeout(6000)]));}catch{}
      }
      if(signal.aborted||token!==answerRequest)return;
      if(result.minutes&&(!route||route.duration>result.minutes*60))continue;
      const line=el('p',null,'panel-note');
      line.append(button(p.name,()=>selectPlace(p),'neighbourhood-result'),
       document.createTextNode(format(p.km)+' straight line · '+(route?result.mode+' about '+Math.max(1,Math.round(route.duration/60))+' min':'Travel time unavailable')+' · '+p.source));
      rows.push(line);
    }
    answer.replaceChildren(...rows);
    if(!rows.length)answer.textContent='No qualifying travel-time estimate among the nearest checked destinations.';
  };
  extra.append(ask);
  function renderExtras(){
    questList.replaceChildren();
    journeys.forEach(([title],i)=>{
      if(data.disabledMissions?.includes(i))return;
      const targets=missionPlaces(i),count=targets.filter(p=>visited.has(p.id)).length;
      const row=button((data.journeys?.[i]||title)+' · '+count+'/'+targets.length,()=>{
        mission=mission===i?-1:i;
        if(mission>=0){
          trackNeighbourhood('neighbourhood_quest_started',{journey:title});
          search=input.value='';km=max;range.value=km;onlySaved=false;savedLabel.firstElementChild.checked=false;
          selectedKinds.clear();for(const key of allowed)selectedKinds.set(key,new Set(data.places.filter(p=>p.category===key).map(p=>p.kind)));layer?.overview(km);
        }
        refresh(true);
      },'neighbourhood-result');
      row.disabled=!targets.length;row.setAttribute('aria-pressed',String(i===mission));questList.append(row);
    });
  }
  refresh();trackNeighbourhood('neighbourhood_opened');
  if(poi)selectPlace(data.places.find(p=>p.id===poi)||null);
  if(!selected)layer?.overview(km);
}
