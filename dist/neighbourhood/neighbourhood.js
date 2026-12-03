import { trackNeighbourhood } from './telemetry.js';
import { circle,distance,format,date,human,matchPlace,rings } from './catalog.js';
const $ = id => document.getElementById(id);
const categories = {
  essentials: ['Essential Services', '✚', '#91efd0', 'Access to healthcare, education and everyday services.'],
  lifestyle: ['Lifestyle & Entertainment', '✦', '#ffcc8d', 'Options for shopping, dining and entertainment.'],
  recreation: ['Recreation & Wellness', '❋', '#b5ea7e', 'Space for outdoor time, exercise or recreation.'],
  connectivity: ['Connectivity', '◆', '#8ddaff', 'An option for planning journeys around the city.'],
  work: ['Work & Business', '▦', '#c6b4ff', 'A reference point when evaluating a commute or workspace.'],
  culture: ['Community & Culture', '◈', '#f6b6db', 'A place to get to know the surrounding community.'],
};
const journeys = [
  ['Everyday Essentials', 'Explore essential services within 3 km', p => p.category === 'essentials' && p.km <= 3],
  ['Family First', 'Explore schools, hospitals and parks', p => ['school','hospital','park'].includes(p.kind)],
  ['Lifestyle Explorer', 'Explore shopping, dining and entertainment', p => p.category === 'lifestyle'],
  ['Connected Living', 'Explore metro, railway and airport connectivity', p => ['metro','station','aerodrome'].includes(p.kind)],
  ['Work-Life Balance', 'Explore business destinations and recreation', p => ['work','recreation'].includes(p.category)],
];
const element = (tag, value, className) => {
  const node = document.createElement(tag);
  if (value != null) node.textContent = value;
  if (className) node.className = className;
  return node;
};
const button = (label, fn) => {
  const b = element('button', label);
  b.type = 'button';
  b.onclick = fn;
  return b;
};
const link = (label, href) => {
  const a = element('a', label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
};
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('bb-near-' + key)) ?? fallback; }
  catch { return fallback; }
};
const store = (key, value) => {
  try { localStorage.setItem('bb-near-' + key, JSON.stringify(value)); } catch {}
};
const get = async path => {
  const response = await fetch(path, {signal: AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error('Request unavailable');
  return response.json();
};
function ring(origin,km) {
  return feature('LineString',circle(origin,km,96),{km});
}
const collection = features => ({type:'FeatureCollection', features});
const feature = (type, coordinates, properties = {}) => ({type:'Feature', geometry:{type, coordinates}, properties});

let locationData, data, places = [], map, selected, mission = -1, mode, maxRadius = 20;
let enabled = new Set(Object.keys(categories)), activeRings = new Set(rings);
let saved = new Set(read('saved', [])), visited = new Set(read('visited', []));
let completed = new Set(read('completed', [])), compared = new Set(), routeCache = new Map();
const pendingRoutes = new Map();
let query = '', savedOnly = false, viewportFilter = false, api = false, routeRequest = 0, searchTimer;
let consent = read('consent', false), lastMapEvent = -Infinity;
let activeSince = document.hidden ? null : performance.now();
let activeTime = 0;
document.addEventListener('visibilitychange', () => {
  const timestamp = performance.now();
  if (document.hidden) {
    if (activeSince !== null) activeTime += timestamp-activeSince;
    activeSince = null;
  } else activeSince = timestamp;
});
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const styleMatch = ['match', ['get','category'], ...Object.entries(categories).flatMap(([key, c]) => [key,c[2]]), '#fff'];
const radius = () => Number($('radius').value);
const visible = () => places.filter(p => enabled.has(p.category) && p.km <= radius() && (!savedOnly || saved.has(p.id)) &&
  matchPlace(p,query));
const byId = id => places.find(p => p.id === id);
const missionPlaces = index => places.filter(journeys[index][2]).slice(0,5);
const routeKey = p => p.id + ':' + mode;

function track(event, p, details = {}) {
  if (!consent || !api) return;
  const band = p ? rings.find(km => km >= p.km) : null;
  const context = p ? {poiId:p.id, category:p.category, kind:p.kind, distanceBand:band ? 'Within ' + band + ' km' : 'Beyond 20 km'} : {};
  const durationMs = Math.round(activeTime + (activeSince === null ? 0 : performance.now()-activeSince));
  trackNeighbourhood(event, {durationMs, ...context, ...details});
}

function setupMap() {
  const sources = {
    satellite: {type:'image', url:'../' + locationData.region.image, coordinates:locationData.region.corners},
    streets: {type:'raster', tiles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize:256, maxzoom:19,
      attribution:'<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'},
    context: {type:'geojson', data:'../' + locationData.context},
    parcel: {type:'geojson', data:'../' + locationData.boundary},
    rings: {type:'geojson', data:collection([...activeRings].map(km => ring(data.origin, km)))},
    route: {type:'geojson', data:collection([])},
    places: {type:'geojson', data:collection(pointFeatures(visible())), cluster:true, clusterRadius:35, clusterMaxZoom:13},
    highlight: {type:'geojson', data:collection([])},
  };
  map = new maplibregl.Map({container:'map', center:data.origin, zoom:12.3, minZoom:8, maxZoom:18,
    attributionControl:{customAttribution:'Contains modified Copernicus Sentinel data (2025)'},
    style:{version:8, sources, layers:[
      {id:'background',type:'background',paint:{'background-color':'#142938'}},
      {id:'satellite',type:'raster',source:'satellite',paint:{'raster-brightness-max':.58,'raster-saturation':-.45}},
      {id:'streets',type:'raster',source:'streets',paint:{'raster-opacity':.8,'raster-brightness-max':.7,'raster-saturation':-.65}},
      {id:'local-roads',type:'line',source:'context',filter:['has','highway'],paint:{
        'line-color':['match',['get','highway'],'motorway','#eec58d','trunk','#eec58d','primary','#c9c7ac','#92aeb6'],
        'line-opacity':.64,'line-width':['interpolate',['linear'],['zoom'],10,.45,15,1.65]}},
      {id:'parcel',type:'line',source:'parcel',paint:{'line-color':'#baf4f9','line-width':2,'line-opacity':.9}},
      {id:'rings',type:'line',source:'rings',paint:{'line-color':'#78dfed','line-opacity':.72,'line-width':1.6,'line-dasharray':[3,2]}},
      {id:'route',type:'line',source:'route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#84efff','line-width':5}},
      {id:'clusters',type:'circle',source:'places',filter:['has','point_count'],paint:{
        'circle-radius':['step',['get','point_count'],9,20,13,60,17],'circle-color':'#337a94','circle-stroke-width':2,'circle-stroke-color':'#abebfa'}},
      {id:'points',type:'circle',source:'places',filter:['!', ['has','point_count']],paint:{
        'circle-radius':['case',['get','mission'],8,['get','priority'],7,5.5],'circle-color':styleMatch,'circle-stroke-width':2,'circle-stroke-color':'#102536'}},
      {id:'selected',type:'circle',source:'highlight',paint:{'circle-radius':12,'circle-color':styleMatch,'circle-stroke-width':3,'circle-stroke-color':'#fff'}},
    ]}});
  map.addControl(new maplibregl.NavigationControl({showCompass:false}), 'top-right');
  map.addControl(new maplibregl.ScaleControl({unit:'metric'}), 'bottom-left');
  const homePin = button('Home base', goHome);
  homePin.className = 'home-pin';
  const badge = element('span',null,'home-building');
  badge.setAttribute('aria-hidden','true');
  homePin.prepend(badge);
  new maplibregl.Marker({element:homePin,anchor:'bottom'}).setLngLat(data.origin).addTo(map);
  map.on('style.load', () => { updateMap(); });
  map.on('idle', () => { $('map').dataset.ready = 'true'; });
  map.on('click','points', event => select(byId(event.features[0].properties.id)));
  map.on('click','clusters', async event => {
    const item = event.features[0];
    try {
      const zoom = await map.getSource('places').getClusterExpansionZoom(item.properties.cluster_id);
      map.easeTo({center:item.geometry.coordinates, zoom, duration:reduced ? 0 : 450});
    } catch {}
  });
  for (const layer of ['points','clusters']) {
    map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
  }
  map.on('moveend', e => {
    viewportFilter = true;
    updateMap();
    if (e.originalEvent && performance.now()-lastMapEvent > 1500) {
      lastMapEvent = performance.now();
      track('neighbourhood_map_explored', null, {distanceBand:'Within ' + radius() + ' km'});
    }
  });
}
function pointFeatures(items) {
  const match = new Set(mission >= 0 ? missionPlaces(mission).map(p => p.id) : []);
  return items.map(p => feature('Point',p.point,{id:p.id, category:p.category, mission:match.has(p.id), priority:Boolean(p.priority)}));
}
function updateMap() {
  const source = map?.getSource('places');
  if (!source) return;
  const bounds = map.getBounds();
  const delta = 0.16;
  const inView = point => point[0] >= bounds.getWest()-delta && point[0] <= bounds.getEast()+delta &&
    point[1] >= bounds.getSouth()-delta && point[1] <= bounds.getNorth()+delta;
  source.setData(collection(pointFeatures(visible().filter(p => !viewportFilter || inView(p.point)))));
  map.getSource('rings').setData(collection([...activeRings].map(km => ring(data.origin, km))));
  map.getSource('highlight').setData(collection(selected ? [feature('Point', selected.point, {category:selected.category})] : []));
}
function goHome() {
  selected = null;
  renderDetail();
  updateMap();
  map?.flyTo({center:data.origin,zoom:12.3,duration:reduced ? 0 : 650});
}
function renderControls() {
  const counts = {};
  places.filter(p => p.km <= radius()).forEach(p => { counts[p.category] = (counts[p.category] || 0) + 1; });
  for (const [key, label] of Object.entries(categories)) {
    const item = $('categories').querySelector('[data-key="' + key + '"]');
    item.hidden = Array.isArray(data.categories) && !data.categories.includes(key);
    item.lastChild.textContent = counts[key] || 0;
    item.setAttribute('aria-pressed', enabled.has(key));
    item.style.setProperty('--color', label[2]);
  }
  $('saved').setAttribute('aria-pressed', savedOnly);
}
function showList() {
  const all = visible();
  const list = $('list');
  list.replaceChildren();
  if (!all.length) list.append(element('p','No destinations match these filters.','quiet'));
  let displayed = 0;
  const more = button('Show more destinations', append);
  function append() {
    more.remove();
    for (const p of all.slice(displayed, displayed + 45)) {
      const row = button('', () => select(p));
      row.className = 'place-row';
      row.append(element('span', p.name + ' · ' + human(p)), element('span', format(p.km)));
      list.append(row);
    }
    displayed += 45;
    if (displayed < all.length) list.append(more);
  }
  append();
  $('map-status').textContent = (all.length ? all.length + ' mapped destinations' : 'No matching destinations') +
    (api || data.updatedAt ? '' : ' · Catalogue unavailable') + (map ? '' : ' · Interactive map unavailable');
}
function renderStats() {
  const specs = [
    ['Hospitals',5,p => p.kind === 'hospital'], ['Schools',5,p => p.kind === 'school'],
    ['Shopping destinations',5,p => ['mall','supermarket'].includes(p.kind)],
    ['Parks and recreation',5,p => p.category === 'recreation'], ['Metro stations',10,p => p.kind === 'metro'],
    ['Major connectivity points',20,p => ['metro','station','aerodrome','motorway_junction'].includes(p.kind)],
  ];
  const supported = [];
  for (const [label, km, predicate] of specs) {
    const count = places.filter(p => p.km <= km && predicate(p)).length;
    if (!count) continue;
    const row = element('div',null,'stats');
    row.append(element('span',label + ' within ' + km + ' km'),element('b',count));
    $('stats').append(row);
    supported.push(label.toLowerCase());
  }
  $('stats').prepend(element('p',supported.length ? 'The catalogue maps ' + new Intl.ListFormat('en').format(supported) + ' around Plot 20.' :
    'Nearby statistics will appear when sourced destinations are available.', 'quiet'));
  $('updated').textContent = data.updatedAt ? 'Provider data as of ' + date(data.updatedAt) : 'Provider update unavailable';
  if (data.coverage) $('updated').append(document.createElement('br'),document.createTextNode(data.coverage));
  if (places.some(p => p.source === 'OpenStreetMap')) $('updated').append(document.createElement('br'), link('© OpenStreetMap contributors','https://www.openstreetmap.org/copyright'));
}
function renderMissions() {
  document.querySelector('.quest').hidden = data.disabledMissions?.length === journeys.length;
  const container = $('missions');
  container.replaceChildren();
  $('quest-description').textContent = mission < 0 ? '' : journeys[mission][1] + '.';
  journeys.forEach(([label, description], index) => {
    if (data.disabledMissions?.includes(index)) return;
    const targets = missionPlaces(index);
    const count = targets.filter(p => visited.has(p.id)).length;
    const done = targets.length > 0 && targets.length === count;
    const item = button(data.journeys?.[index] || label, () => {
      mission = mission === index ? -1 : index;
      if (mission >= 0) {
        track('neighbourhood_quest_started', null, {journey:label});
        enabled = new Set([...enabled, ...targets.map(p => p.category)]);
        const needed = Math.max(...targets.map(p => p.km));
        if (needed > radius()) $('radius').value = rings.find(r => r >= needed && r <= maxRadius) || maxRadius;
        query = $('search').value = '';
        savedOnly = false;
        if (map && targets.length > 1) {
          const bounds = new maplibregl.LngLatBounds(data.origin, data.origin);
          targets.forEach(p => bounds.extend(p.point));
          map.fitBounds(bounds,{padding:55,maxZoom:14,duration:reduced ? 0 : 650});
        }
        refresh();
      } else updateMap();
      renderMissions();
      container.querySelector('[data-mission="' + index + '"]')?.focus();
    });
    item.title = description;
    item.dataset.mission = index;
    item.disabled = !targets.length;
    item.setAttribute('aria-pressed', mission === index);
    const progress = element('progress');
    progress.max = targets.length || 1;
    progress.value = count;
    progress.setAttribute('aria-label', description);
    item.append(progress, element('small', !targets.length ? 'No destinations available' : done ? '✦ Quest completed' : count + ' / ' + targets.length + ' discovered'));
    container.append(item);
  });
}
function select(p, featured = false) {
  if (!p) return;
  selected = p;
  visited.add(p.id);
  store('visited', [...visited]);
  track('poi_selected', p);
  track('poi_details_viewed', p);
  if (featured) track('featured_destination_viewed', p);
  journeys.forEach(([label], i) => {
    if (data.disabledMissions?.includes(i)) return;
    const targets = missionPlaces(i);
    const key = label + ':' + targets.map(item => item.id).join('|');
    if (!completed.has(key) && targets.some(item => item.id === p.id) && targets.every(item => visited.has(item.id))) {
      completed.add(key);
      store('completed', [...completed]);
      track('neighbourhood_quest_completed', p, {journey:label});
    }
  });
  map?.flyTo({center:p.point,zoom:Math.max(map.getZoom(),14),duration:reduced ? 0 : 700});
  updateMap();
  renderDetail(true);
  renderMissions();
}
function photo(p) {
  const image = element('img',null,'place-photo');
  image.alt = p.name;
  image.loading = 'lazy';
  image.src = p.image;
  image.onerror = () => { image.hidden = true; };
  return image;
}
function imageCredit(p) {
  const credit = element('p',p.imageSource ? null : p.imageCredit,'quiet');
  if (p.imageSource) credit.append(link(p.imageCredit,p.imageSource));
  return credit;
}
function distanceLine(p) {
  return format(p.km) + ' straight line from Plot 20';
}
function routeLine(r, currentMode) {
  return currentMode + ' · ' + format(r.distance / 1000) + ' by route · about ' + Math.max(1,Math.round(r.duration / 60)) + ' min';
}
function drawRoute(geometry) {
  map?.getSource('route')?.setData(collection(geometry ? [{type:'Feature',geometry,properties:{}}] : []));
}
async function estimate(p, currentMode) {
  const key = p.id + ':' + currentMode;
  if (routeCache.has(key)) return routeCache.get(key);
  if (!pendingRoutes.has(key)) {
    const params = new URLSearchParams({id:p.id, mode:currentMode});
    pendingRoutes.set(key, get('/api/neighbourhood/route?' + params)
      .then(route => { routeCache.set(key, route); return route; })
      .finally(() => pendingRoutes.delete(key)));
  }
  return pendingRoutes.get(key);
}
function renderDetail(focus = false) {
  routeRequest++;
  const panel = $('detail');
  panel.replaceChildren();
  $('life').hidden = Boolean(selected);
  panel.hidden = !selected;
  drawRoute(null);
  if (!selected) return;
  const p = selected;
  const heading = element('div',null,'detail-heading');
  const close = button('Close', () => {
    selected = null;
    renderDetail();
    updateMap();
    ($('list').hidden ? $('map-view') : $('list-view')).focus();
  });
  heading.append(element('h2',p.name), close);
  panel.append(heading, element('p',human(p) + ' · ' + categories[p.category][0], 'quiet'));
  if (p.image) panel.append(photo(p), imageCredit(p));
  panel.append(element('p', distanceLine(p)));
  if (p.address) panel.append(element('p',p.address,'quiet'));
  if (p.description) panel.append(element('p',p.description));
  panel.append(element('p',p.residentValue || categories[p.category][3], 'quiet'));
  const routeStatus = element('p',mode ? 'Choose a route preview for an estimate.' : 'Route information unavailable.', 'quiet');
  routeStatus.setAttribute('role','status');
  if (mode) {
    const controls = element('div',null,'route-controls');
    const label = element('label','Travel mode');
    const selectMode = element('select');
    data.routeModes.forEach(value => {
      const option = element('option',value);
      option.value = value;
      selectMode.append(option);
    });
    selectMode.value = mode;
    selectMode.onchange = () => {
      mode = selectMode.value;
      track('travel_mode_selected',p,{mode});
      renderDetail();
      $('detail').querySelector('select').focus();
    };
    label.append(selectMode);
    const preview = button('Preview route', async () => {
      const request = ++routeRequest;
      const currentMode = mode;
      routeStatus.textContent = 'Retrieving route estimate…';
      try {
        const route = await estimate(p,currentMode);
        if (request !== routeRequest) return;
        display(route);
        track('poi_route_previewed',p,{mode:currentMode});
        if (map) {
          const bounds = new maplibregl.LngLatBounds(data.origin,data.origin);
          route.geometry.coordinates.forEach(coord => bounds.extend(coord));
          map.fitBounds(bounds,{padding:55,maxZoom:15,duration:reduced ? 0 : 650});
        }
      } catch {
        if (request === routeRequest) routeStatus.textContent = 'Route information unavailable.';
      }
    });
    function display(route) {
      drawRoute(route.geometry);
      routeStatus.textContent = routeLine(route,mode) + ' · Estimated ' + date(route.estimatedAt) + ' · ';
      routeStatus.append(link('openrouteservice','https://openrouteservice.org/'));
      renderCompare();
    }
    controls.append(label, preview);
    panel.append(controls);
    const cached = routeCache.get(routeKey(p));
    const request = routeRequest;
    const currentMode = mode;
    function showEstimate(route) {
      if (request !== routeRequest) return;
      routeStatus.textContent = routeLine(route,currentMode) + ' · Estimated ' + date(route.estimatedAt) + ' · ';
      routeStatus.append(link('openrouteservice','https://openrouteservice.org/'));
      renderCompare();
    }
    if (cached) showEstimate(cached);
    else {
      routeStatus.textContent = 'Retrieving travel estimate…';
      estimate(p,currentMode).then(showEstimate).catch(() => {
        if (request === routeRequest) routeStatus.textContent = 'Route information unavailable.';
      });
    }
  }
  panel.append(routeStatus);
  const actions = element('div',null,'detail-actions');
  const save = button(saved.has(p.id) ? 'Saved' : 'Save', () => {
    if (saved.delete(p.id)) save.textContent = 'Save';
    else {
      saved.add(p.id);
      save.textContent = 'Saved';
      track('destination_saved',p);
    }
    save.setAttribute('aria-pressed',saved.has(p.id));
    store('saved',[...saved]);
    refresh();
  });
  save.setAttribute('aria-pressed',saved.has(p.id));
  const compare = button(compared.has(p.id) ? 'Added to comparison' : 'Compare', () => {
    if (!compared.delete(p.id)) {
      if (compared.size >= 3) { routeStatus.textContent = 'Remove a place from comparison before adding another.'; return; }
      compared.add(p.id);
    }
    compare.textContent = compared.has(p.id) ? 'Added to comparison' : 'Compare';
    compare.setAttribute('aria-pressed',compared.has(p.id));
    renderCompare();
  });
  compare.setAttribute('aria-pressed',compared.has(p.id));
  const share = button('Share', async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('poi',p.id);
    try {
      if (navigator.share) await navigator.share({title:p.name,text:distanceLine(p),url:url.href});
      else { await navigator.clipboard.writeText(url.href); routeStatus.textContent = 'Destination link copied.'; }
      track('destination_shared',p);
    } catch (error) {
      if (error.name !== 'AbortError') {
        routeStatus.replaceChildren(element('span','Copy this destination link '),link(url.href,url.href));
      }
    }
  });
  actions.append(save, compare, share);
  panel.append(actions);
  const external = 'https://www.openstreetmap.org/?mlat=' + p.point[1] + '&mlon=' + p.point[0] + '#map=17/' + p.point[1] + '/' + p.point[0];
  const source = element('p',null,'quiet');
  source.append(link(p.source, p.sourceUrl || external), document.createTextNode(' · ' + p.status + ' · ' + date(p.verifiedAt)));
  if (p.coordinateType) source.append(document.createTextNode(' · ' + p.coordinateType));
  panel.append(source, link('Open external map',external));
  if (/^https?:\/\//i.test(p.website || '')) panel.append(document.createElement('br'),link('Destination website',p.website));
  if (focus) {
    panel.parentElement.scrollTop = 0;
    panel.scrollTop = 0;
    close.focus({preventScroll:true});
  }
}

function renderCompare() {
  const root = $('compare');
  root.replaceChildren();
  if (!compared.size) root.append(element('p','Choose up to three places from their destination cards.','quiet'));
  for (const id of compared) {
    const p = byId(id);
    const row = element('div',null,'stats');
    const text = element('span',p.name);
    const cached = routeCache.get(routeKey(p));
    text.append(document.createElement('br'),element('small', distanceLine(p) + (cached ? ' · ' + routeLine(cached,mode) : '')));
    row.append(text, button('Remove',() => { compared.delete(id); renderCompare(); if (selected?.id === id) renderDetail(); }));
    root.append(row);
  }
}
function renderFeatured() {
  const pins = places.filter(p => p.featured);
  if (!pins.length) {
    $('featured').append(element('p','Featured destinations appear here when pinned by the property team.','quiet'));
    return;
  }
  pins.sort((a,b) => Number(Boolean(b.priority))-Number(Boolean(a.priority)) || a.km-b.km);
  for (const p of pins) {
    const card = element('article');
    if (p.image) card.append(photo(p),imageCredit(p));
    if (p.label) card.append(element('p',p.label,'eyebrow'));
    card.append(element('h3',p.name),element('p',human(p) + ' · ' + distanceLine(p),'quiet'));
    if (p.description) card.append(element('p',p.description));
    const travel = element('p',mode ? 'Driving estimate available in the destination card.' : 'Route information unavailable.','quiet');
    if (data.routeModes.includes('Driving') && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        estimate(p,'Driving').then(route => {
          travel.textContent = routeLine(route,'Driving') + ' · openrouteservice';
        }).catch(() => { travel.textContent = 'Route information unavailable.'; });
      });
      observer.observe(card);
    }
    card.append(element('p',p.residentValue || categories[p.category][3],'quiet'), travel,
      button('Explore destination',() => { select(p,true); $('workspace').scrollIntoView({behavior:reduced ? 'auto' : 'smooth'}); }));
    $('featured').append(card);
  }
}
function refresh() {
  renderControls();
  showList();
  updateMap();
}
function setView(list) {
  $('map').hidden = list;
  $('list').hidden = !list;
  $('map-view').setAttribute('aria-pressed',!list);
  $('list-view').setAttribute('aria-pressed',list);
  if (!list) map?.resize();
}
$('ask').onsubmit = async event => {
  event.preventDefault();
  const input = $('question').value.toLowerCase();
  const matchers = [
    [/hospital/,p => p.kind === 'hospital'], [/school/,p => p.kind === 'school'],
    [/clinic/,p => p.kind === 'clinic'], [/pharmac/,p => p.kind === 'pharmacy'],
    [/shop|mall/,p => ['mall','supermarket'].includes(p.kind)],
    [/metro/,p => p.kind === 'metro'], [/rail/,p => p.kind === 'station'], [/airport/,p => p.kind === 'aerodrome'],
    [/park|recreat/,p => p.category === 'recreation'],
    [/coffee|caf[eé]|restaurant|din(ing|ner)/,p => ['cafe','restaurant'].includes(p.kind)],
    [/weekend/,p => ['recreation','culture','lifestyle'].includes(p.category)],
    [/family/,p => ['school','hospital','park'].includes(p.kind)],
  ];
  const rules = matchers.filter(([expression]) => expression.test(input));
  const km = Number(input.match(/(\d+(?:\.\d+)?)\s*km\b/)?.[1] || maxRadius);
  const minutes = Number(input.match(/(\d+)\s*min/)?.[1] || 0);
  const requested = /walk/.test(input) ? 'Walking' : /cycl|bike/.test(input) ? 'Cycling' : 'Driving';
  const candidates = places.filter(p => p.km <= km && (rules.some(([,rule]) => rule(p)) || (!rules.length && minutes)));
  const answer = $('answer');
  const token = Symbol();
  answer.requestToken = token;
  if (!candidates.length || (minutes && !data.routeModes.includes(requested))) {
    answer.textContent = minutes && !data.routeModes.includes(requested) ? 'Travel-time estimates are unavailable for this question.' :
      'The catalogue has no matches for this question. Try a place type such as schools, hospitals, parks or metro stations.';
    return;
  }
  answer.textContent = minutes ? 'Checking routes for the closest mapped candidates…' : 'Finding mapped destinations…';
  const count = /nearest|closest/.test(input) ? 1 : 5;
  const result = [];
  for (const p of candidates.slice(0,minutes ? 8 : count)) {
    const route = data.routeModes.includes(requested) ? await estimate(p, requested).catch(() => null) : null;
    if (answer.requestToken !== token) return;
    if (!minutes || (route && route.duration <= minutes * 60)) result.push([p,route]);
    if (result.length === count) break;
  }
  answer.replaceChildren();
  if (!result.length) answer.textContent = 'No matching travel-time estimate was available among the closest checked destinations.';
  if (result.length) {
    const list = element('ul');
    for (const [p,r] of result) {
      const row = element('li');
      row.append(button(p.name,() => { select(p); $('workspace').scrollIntoView(); }),
        document.createTextNode(' · ' + distanceLine(p) + ' · ' + (r ? routeLine(r,requested) : 'Travel time unavailable') + ' · '));
      row.append(link(p.source,p.sourceUrl),document.createTextNode(' · ' + date(p.verifiedAt)));
      list.append(row);
    }
    answer.append(list);
    if (minutes) answer.append(element('p','Travel-time results cover the closest checked mapped candidates.','quiet'));
  }
};

async function initialize() {
  if (matchMedia('(max-width: 790px)').matches) $('discovery-options').open = false;
  locationData = await get('../data/location.json');
  try {
    data = await get('/api/neighbourhood/catalog');
    api = true;
  } catch {
    const [catalogue, editorial] = await Promise.all([
      get('../data/neighbourhood.json').catch(() => ({places:[],origin:locationData.projectCenter,radius:20})),
      get('../data/neighbourhood-featured.json').catch(() => ({})),
    ]);
    data = {...catalogue, places:catalogue.places.map(p => ({...p,...editorial[p.id]}))};
  }
  data.routeModes ||= [];
  places = data.places.map(p => ({...p,km:distance(data.origin,p.point)})).sort((a,b) => a.km-b.km);
  maxRadius = data.radius || 20;
  $('radius').value = Math.min(20,maxRadius);
  for (const option of $('radius').options) option.hidden = Number(option.value) > maxRadius;
  mode = data.routeModes[0];
  for (const [key,[name,icon]] of Object.entries(categories)) {
    const b = button('',() => {
      if (!enabled.delete(key)) enabled.add(key);
      track('poi_category_selected',null,{category:key});
      refresh();
    });
    b.className = 'category';
    b.dataset.key = key;
    const mark = element('span',icon);
    mark.setAttribute('aria-hidden','true');
    b.append(mark,element('span',name),element('b'));
    $('categories').append(b);
  }
  for (const km of rings) {
    const b = button(km + ' km',() => {
      if (!activeRings.delete(km)) activeRings.add(km);
      b.setAttribute('aria-pressed',activeRings.has(km));
      track('distance_ring_selected',null,{distanceBand:'Within ' + km + ' km'});
      updateMap();
    });
    b.setAttribute('aria-pressed','true');
    $('rings').append(b);
  }
  $('home').onclick = goHome;
  $('map-view').onclick = () => setView(false);
  $('list-view').onclick = () => setView(true);
  $('fullscreen').hidden = !$('workspace').requestFullscreen || !document.fullscreenEnabled;
  $('fullscreen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await $('workspace').requestFullscreen();
    } catch { $('map-status').textContent = 'Full screen is unavailable in this browser.'; }
  };
  document.addEventListener('fullscreenchange',() => {
    $('fullscreen').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
    map?.resize();
  });
  $('search').oninput = () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { query = $('search').value.trim().toLowerCase(); refresh(); }, 160);
  };
  $('radius').onchange = () => {
    refresh();
    track('distance_ring_selected',null,{distanceBand:'Within ' + radius() + ' km'});
  };
  $('saved').onclick = () => {savedOnly = !savedOnly; refresh(); setView(true);};
  $('consent').hidden = !api;
  $('consent').parentElement.hidden = !api;
  $('consent').checked = consent;
  $('consent').onchange = () => {
    consent = $('consent').checked;
    store('consent',consent);
    if (consent) track('neighbourhood_opened');
    else {
      localStorage.removeItem('bb-near-visitor');
      sessionStorage.removeItem('bb-near-session');
    }
  };
  $('enquire').onclick = () => track('neighbourhood_enquiry_opened',selected);
  try { setupMap(); } catch { setView(true); $('map-view').disabled = true; }
  refresh();
  renderStats();
  renderMissions();
  renderFeatured();
  track('neighbourhood_opened');
  const shared = byId(new URLSearchParams(window.location.search).get('poi'));
  if (shared) select(shared);
}
initialize().catch(() => { $('map-status').textContent = 'The project location could not be loaded. Reload to try again.'; });
