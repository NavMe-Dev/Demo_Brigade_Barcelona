import * as THREE from 'three';
import {wgs84ToLocal} from '../geo-terrain.js';
import {categories,circle} from './catalog.js';

const vector = new THREE.Vector3();
const matrix = new THREE.Matrix4();

export function makeLayer(context,origin,onSelect) {
  const {host,scene,invalidate,ground,fly,regionReady} = context;
  const root = new THREE.Group();
  root.name = 'Neighbourhood discovery overlay';
  scene.add(root);
  const overlay = document.createElement('div');
  overlay.className = 'neighbourhood-markers';
  host.append(overlay);
  const popup=document.createElement('section');
  popup.className='neighbourhood-map-popup';popup.hidden=true;
  for(const type of ['pointerdown','pointermove','pointerup','wheel','click','dblclick'])popup.addEventListener(type,event=>event.stopPropagation());
  overlay.append(popup);
  const ringMaterial = new THREE.LineBasicMaterial({color:0xead0a1,transparent:true,opacity:.72,depthWrite:false});
  const routeMaterial = new THREE.LineBasicMaterial({color:0xf8c071,depthWrite:false});
  const rings = new THREE.Group(), route = new THREE.Group();
  root.add(rings,route);
  const placeCache = new WeakMap();
  let places=[], selection=null, distances=[], path=[], dirty=true, removed=false, signature='',overviewRadius=5;
  const anchor=wgs84ToLocal(...origin);
  const clear = group => {
    for (const line of [...group.children]) { group.remove(line); line.geometry.dispose(); }
  };
  function drape(points,group,material) {
    const positions=[];
    for(const [i,point] of points.entries()){
      const end=wgs84ToLocal(...point);
      const start=i?wgs84ToLocal(...points[i-1]):end;
      const steps=Math.max(1,Math.ceil(Math.hypot(end[0]-start[0],end[1]-start[1])/48));
      for(let j=i?1:0;j<=steps;j++){
        const t=j/steps,x=start[0]+(end[0]-start[0])*t,z=start[1]+(end[1]-start[1])*t;
        positions.push(x,ground(x,z)+Math.max(2,Math.hypot(x,z)*.0006),z);
      }
    }
    const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    group.add(new THREE.Line(geometry,material));
  }
  function redraw() {
    clear(rings);
    clear(route);
    for(const km of distances)drape(circle(origin,km),rings,ringMaterial);
    if(path.length>1)drape(path,route,routeMaterial);
    dirty=true;
    invalidate();
  }
  regionReady.then(()=>{if(!removed)redraw();});
  const buttons = new Map();
  const ui=[document.getElementById('estatePanel'),document.getElementById('experienceDock'),
    document.querySelector('.estate-orbit-tools')].filter(Boolean);
  function invalidateLayout(){dirty=true;invalidate();}
  const observer=new ResizeObserver(invalidateLayout);
  for(const node of ui)observer.observe(node);
  observer.observe(popup);
  function draw(camera) {
    const width=innerWidth,height=innerHeight;
    const visibleWidth=host.clientWidth,visibleHeight=host.clientHeight;
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const next=matrix.elements.join(',')+':'+width+':'+height;
    if(!dirty&&signature===next)return;
    const occupied=ui.filter(node=>!node.hidden).map(node=>node.getBoundingClientRect());
    signature=next;dirty=false;
    const cells=new Map(),used=new Set();
    const size=camera.position.y>1700?58:42;
    const project = (point,labelHeight=0) => {
      const [x,z]=point;
      vector.set(x,ground(x,z)+labelHeight,z).applyMatrix4(matrix);
      const px=(vector.x+1)*width/2,py=(1-vector.y)*height/2;
      const covered=occupied.some(rect=>px>rect.left-16&&px<rect.right+16&&py>rect.top-16&&py<rect.bottom+16);
      return !covered&&vector.z>=-1&&vector.z<=1&&px>16&&px<width-16&&py>66&&py<height-55?[px,py]:null;
    };
    function pin(key,label,icon,xy,handler,color,selected=false) {
      if(!xy)return;
      used.add(key);
      let b=buttons.get(key);
      if(!b){
        b=document.createElement('button');b.type='button';b.dataset.neighbourhoodMarker=key;
        overlay.append(b);buttons.set(key,b);
      }
      b.ariaLabel=label;b.title=label;b.textContent=icon;b.onclick=handler;
      b.classList.toggle('neighbourhood-cluster',key.startsWith('cluster:'));
      b.style.setProperty('--poi',color);b.style.left=xy[0]+'px';b.style.top=xy[1]+'px';
      b.classList.toggle('selected',selected);
    }
    const position = p => {
      if(!placeCache.has(p))placeCache.set(p,wgs84ToLocal(...p.point));
      return placeCache.get(p);
    };
    const home=project(anchor,160);
    if(home)home[1]-=18;
    const selectedPosition=selection&&project(position(selection),18);
    if(selection&&selectedPosition&&popup.childElementCount){
      const rect=popup.getBoundingClientRect();
      const sidebar=occupied.find(box=>box.width>200&&box.width<visibleWidth*.75&&box.height>100);
      const leftLimit=sidebar&&sidebar.left<width/2?sidebar.right+12:12;
      const rightLimit=sidebar&&sidebar.left>=width/2?sidebar.left-12:visibleWidth-12;
      const popupWidth=rect.width||Math.min(visibleWidth<=900?260:300,visibleWidth-24);
      const x=Math.max(leftLimit+popupWidth/2,Math.min(rightLimit-popupWidth/2,selectedPosition[0]));
      const topLimit=Math.max(58,(document.querySelector('.header')?.getBoundingClientRect().bottom||48)+10);
      const bottomLimit=Math.min(visibleHeight-8,...occupied.filter(box=>box.width>=visibleWidth*.75&&box.top>visibleHeight*.4).map(box=>box.top-10));
      const aboveSpace=selectedPosition[1]-topLimit-28,belowSpace=bottomLimit-selectedPosition[1]-42;
      const above=aboveSpace>=Math.max(130,belowSpace);
      const availableHeight=Math.floor(above?aboveSpace:belowSpace);
      const cap=Math.max(0,Math.min(visibleWidth<=900?280:390,availableHeight));
      popup.style.maxHeight=cap+'px';
      if(popup.firstElementChild)popup.firstElementChild.style.maxHeight=cap+'px';
      const popupHeight=Math.min(rect.height||230,cap);
      const top=above?selectedPosition[1]-popupHeight-27:Math.min(bottomLimit-popupHeight,selectedPosition[1]+28);
      const fits=cap>=130&&rightLimit-leftLimit>=popupWidth&&top>=topLimit&&top+popupHeight<=bottomLimit;
      popup.hidden=!fits;
      if(fits){popup.style.left=x-popupWidth/2+'px';popup.style.top=top+'px';popup.classList.toggle('below',!above);popup.style.setProperty('--pointer-x',Math.max(18,Math.min(popupWidth-18,selectedPosition[0]-x+popupWidth/2))+'px');}
    }else popup.hidden=true;
    for(const p of places){
      if(p===selection)continue;
      const xy=project(position(p),10);
      if(!xy||[home,selectedPosition].some(pos=>pos&&Math.hypot(xy[0]-pos[0],xy[1]-pos[1])<44))continue;
      const key=Math.floor(xy[0]/size)+':'+Math.floor(xy[1]/size);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push({p,xy});
    }
    const placed=[];
    for(const cluster of [...cells.values()].sort((a,b)=>b.length-a.length)){
      const {p,xy}=cluster[0];
      if(placed.some(pos=>Math.hypot(pos[0]-xy[0],pos[1]-xy[1])<37))continue;
      placed.push(xy);
      const theme=categories[p.category];
      if(cluster.length===1)pin(p.id,p.name,theme[1],xy,()=>onSelect(p),theme[2]);
      else pin('cluster:'+p.id,cluster.length+' nearby places · select to zoom in','⋯',xy,()=>{
        const coords=cluster.map(item=>position(item.p));
        const middle=coords.reduce(([x,z],[u,v])=>[x+u/coords.length,z+v/coords.length],[0,0]);
        const span=Math.max(160,...coords.map(([x,z])=>Math.hypot(x-middle[0],z-middle[1])));
        fly(middle,Math.max(span*3,camera.position.y*.42,360));
      },'#613631');
    }
    pin('home','Brigade Barcelona','Brigade Barcelona',home,()=>fly(anchor,2100),'#672b31',true);
    if(selection)pin(selection.id,selection.name,categories[selection.category][1],selectedPosition,()=>onSelect(selection),categories[selection.category][2],true);
    for(const [key,b] of buttons)if(!used.has(key)){b.remove();buttons.delete(key);}
  }
  return {
    draw,invalidate:invalidateLayout,
    setPopup(content){popup.replaceChildren();if(content)popup.append(content);dirty=true;invalidate();},
    metrics(){return {
      places:places.length,markers:buttons.size,clusters:[...buttons.keys()].filter(key=>key.startsWith('cluster:')).length,
      rings:[...distances],routeVertices:route.children[0]?.geometry.attributes.position.count||0,
    };},
    update(items,p,enabledRings){places=items;selection=p;if(enabledRings.join()!==distances.join()){distances=enabledRings;redraw();}else{dirty=true;invalidate();}},
    route(points){path=points;redraw();},
    focus(p){fly(wgs84ToLocal(...p.point),Math.min(3500,Math.max(600,p.km*160)));},
    overview(km=overviewRadius){overviewRadius=km;fly(anchor,Math.max(2300,km*1270));},
    fitRoute(p){
      const [x,z]=wgs84ToLocal(...p.point);
      fly([(anchor[0]+x)/2,(anchor[1]+z)/2],Math.max(2300,p.km*1400));
    },
    destroy(){removed=true;observer.disconnect();overlay.remove();scene.remove(root);clear(rings);clear(route);ringMaterial.dispose();routeMaterial.dispose();},
  };
}
