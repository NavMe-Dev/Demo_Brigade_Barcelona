const groups=[
  ['Getting Started','⌂',[
    ['Explore the building','Open the building panel to choose a wing and view the exterior.','Use Explore building, then choose Wing A or Wing B.','overview','.estate-cta',true],
    ['Experience views','Switch between exterior, masterplan, floor plan, dollhouse, walkthrough and guided tour.','Use the view bar along the bottom of the property scene.','towers','#experienceDock',true],
    ['Mobile panels','The panel can expand to show more details without losing the 3D view.','Use its handle or close button; reopen it from the scene.','apartments','#estateSheetHandle',false],
  ]],
  ['3D Navigation','◎',[
    ['Rotate the scene','Inspect the building from different sides.','Drag on the scene to rotate.','overview','#estateCanvas',true],
    ['Zoom','Move closer or farther from the building.','Use the plus and minus controls, scroll on desktop, or pinch on touch screens.','overview','.estate-orbit-tools',true],
    ['Reset the camera','Return to the current section’s intended view.','Choose the circular reset control.','overview','#estateReset',true],
    ['Replay or skip intro','Watch the opening camera movement again, or skip it while it plays.','Use Replay intro; the same control becomes Skip intro during playback.','overview','#introControl',true],
    ['Time of day','Preview the exterior in the available lighting modes.','Open the sun control and choose a time of day.','overview','#estateLight',true],
    ['Fullscreen','Give the 3D view more space.','Select Fullscreen in the bottom view bar.','towers','#experienceDock [data-view="fullscreen"]',true],
  ]],
  ['Apartments','▦',[
    ['Choose a wing','Browse the two documented building wings.','Open Building and choose Wing A or Wing B.','towers','#estatePanelContent .choice-grid',true],
    ['Choose a floor','See the documented floor levels for a wing.','Choose a wing first, then select a floor in the floor list.','towers','#estatePanelContent .choice-grid',false],
    ['Filter designs','Find designs by wing, configuration, floor and area.','Open Apartments and use its filter chips and floor and area filters.','apartments','.residence-filters',true],
    ['Select an apartment','Open the selected design’s information card.','Choose a design card from the matching layouts.','apartments','.layout-cards .layout-pick',true],
    ['Read apartment details','Review configuration, total SBA and carpet area.','Select a design, then read its details card.','apartments','#layoutInfo',true],
    ['Brochure floor plan','Check the original brochure plan before entering 3D.','Select the plan preview in the apartment details card.','apartments','#layoutInfo .design-preview',true],
  ]],
  ['Floor Plans and Interiors','▣',[
    ['Dollhouse mode','View the furnished apartment as a model.','Open a residence in 3D, then choose Dollhouse.','interior','#dollhouseButton',true],
    ['Walkthrough mode','Move through the apartment room by room.','Choose Walkthrough, then use the on-screen movement controls.','interior','#walkButton',true],
    ['Floor Plan mode','Keep the source plan available while exploring.','Choose Floor plan from the interior mode controls.','interior','#planButton',true],
    ['Rooms','Jump to an individual room.','Choose a room from the home details panel.','interior','#roomList',true],
    ['Furnishings','Compare the interior with or without illustrative furniture.','Use Show furnishings in the home details panel.','interior','#furnishedMode',true],
    ['Interior lighting','Preview Morning, Daylight, Sunset and Night.','Choose a lighting mode in Set the Mood.','interior','#lightingModes',true],
    ['Window views','See available window or balcony viewpoints.','Use Window view when it appears for the selected residence.','interior','#windowView',false],
    ['Guided interior tour','Let the experience move through the apartment.','Choose Take a guided tour from the home details panel.','interior','#tourButton',true],
    ['Return to building','Leave the apartment and resume exterior exploration.','Choose Back to building.','interior','#buildingReturn',true],
  ]],
  ['Amenities','✦',[
    ['Open Amenities','Explore the project’s amenity sections.','Choose Amenities from the top navigation.','amenities','#estatePanel',true],
    ['Eco Deck','Inspect the landscaped Eco Deck and its available views.','Choose Eco Deck in the Amenities panel.','amenities','#estatePanelContent',true],
    ['Sky Deck','Inspect the Sky Deck and rooftop views.','Choose Sky Deck in the Amenities panel.','amenities','#estatePanelContent',false],
    ['Clubhouse','Inspect the Clubhouse and rooftop pool views.','Choose Clubhouse in the Amenities panel.','amenities','#estatePanelContent',false],
    ['Amenity plan','Use the plan to locate documented facilities.','Open the amenity plan and select an available feature.','amenities','#estatePanelContent',true],
    ['Masterplan','View the complete site from selected viewpoints.','Choose Masterplan in the bottom view bar.','masterplan','#estatePanel',false],
  ]],
  ['Neighbourhood','◇',[
    ['Open Neighbourhood','Explore nearby destinations on the same 3D map.','Choose Neighbourhood from the top navigation.','neighbourhood','#estatePanel',true],
    ['Search destinations','Find a place by name, category or address.','Enter a search term in Find a destination.','neighbourhood','.neighbourhood-filters input[type="search"]',true],
    ['Category filters','Choose any mix of parent categories and subcategories.','Open the single category dropdown; selections update the map immediately.','neighbourhood','.neighbourhood-category-dropdown',true],
    ['Discovery radius','Set how far from the property to search.','Choose a radius in kilometres under Discovery radius.','neighbourhood','.neighbourhood-radius-buttons',true],
    ['Nearby destinations','Select a listed destination or a map marker.','Choose a result to open its popup. The three-dot markers group nearby places; select one to zoom in.','neighbourhood','.neighbourhood-results',true],
    ['Destination popup','Read the destination details directly on the map.','Select a destination; close the popup when finished.','neighbourhood','.neighbourhood-markers',false],
    ['Return to Property','Bring the camera back to Brigade Barcelona.','Choose Return to Property in the Neighbourhood panel.','neighbourhood','.neighbourhood-home',true],
  ]],
  ['Saved Homes and Comparison','♡',[
    ['Save a home','Keep a preferred residence in this browser.','Open a residence and choose Save apartment or Save home.','apartments','#layoutInfo .estate-aux',true],
    ['Compare apartments','Compare up to three designs side by side.','Add designs from their details card, then open Compare.','compare','#estatePanelContent',true],
    ['Property information','Read the project location and source context.','Choose Property info from the top navigation.','location','#estatePanelContent',true],
  ]],
  ['Enquiries','✉',[
    ['Prepare an enquiry','Write a note about a residence or the property.','Choose Enquire or Create enquiry note.','overview','.enquire-link',true],
    ['Download a draft','Save your enquiry note to share yourself.','Complete the form and choose Download enquiry note. It is not sent automatically.','overview','.enquire-link',false],
  ]],
  ['Troubleshooting','?',[
    ['Slow 3D loading','Large scene assets and map imagery can take time.','Wait for the 3D status to change, or refresh if it remains stuck.','overview','#estateStatus',false],
    ['3D unavailable','A floor plan and residence details remain available if live 3D fails.','Use Open source floor plan in the fallback panel, if shown.','overview','#estateRetry',false],
    ['Map unavailable','Map services can be temporarily unavailable.','Use Retry map when shown, or reopen Neighbourhood.','overview','#mapRetry',false],
    ['Camera disoriented','Return to a familiar viewpoint.','Choose the camera reset control.','overview','#estateReset',false],
    ['Illustrative content','Interiors, lighting, planting and simulated views are illustrative.','Confirm specifications and views with the developer.','overview','#estateStatus',false],
  ]],
];
const entries=groups.flatMap(([group,icon,items])=>items.map(([name,why,how,scene,selector,walk])=>({group,icon,name,why,how,scene,selector,walk})));
const walk=entries.filter(item=>item.walk);
let active=null;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function visible(selector){const el=document.querySelector(selector);if(!el||el.closest('[hidden]')||getComputedStyle(el).display==='none')return null;const r=el.getBoundingClientRect();return r.width>3&&r.height>3?el:null;}
function storage(value){try{localStorage.setItem('brigade-user-guide',value)}catch{}}
export function isGuideSeen(){try{return Boolean(localStorage.getItem('brigade-user-guide'))}catch{return false}}
function stylesheet(){if(document.querySelector('#brigadeGuideCSS'))return;const link=document.createElement('link');link.id='brigadeGuideCSS';link.rel='stylesheet';link.href=new URL('./user-guide.css',import.meta.url).href;document.head.append(link)}
function button(label,fn,cls=''){const node=document.createElement('button');node.type='button';node.textContent=label;node.className=cls;node.onclick=fn;return node}
function make(tag,cls='',text=''){const node=document.createElement(tag);node.className=cls;node.textContent=text;return node}
function rememberedFocus(){return document.activeElement instanceof HTMLElement?document.activeElement:null}
function close(){if(!active)return;const s=active;active=null;s.stepController?.abort();s.controller.abort();s.root.remove();if(s.restore)s.api.restore?.(s.restore);if(s.focus?.isConnected)s.focus.focus()}
function finish(){storage('completed');close()}
function skip(){storage('dismissed');close()}
function shell(api){close();stylesheet();const prior=rememberedFocus();const focus=prior?.closest('dialog')?document.getElementById('estateMenu'):prior;const root=make('div','guide-root');document.body.append(root);const controller=new AbortController();const state={root,controller,api,focus,restore:null,index:0,mode:'welcome',token:0};active=state;document.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();skip()}},{signal:controller.signal});return state}
function heading(root,label,title){root.append(make('p','guide-eyebrow',label),make('h2','guide-title',title))}
function welcome(state){state.mode='welcome';state.root.replaceChildren();const shade=make('div','guide-shade');const card=make('section','guide-welcome');card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-label','User Guide');const closeButton=button('×',skip,'guide-close');closeButton.setAttribute('aria-label','Close User Guide');card.append(closeButton);heading(card,'BRIGADE BARCELONA · USER GUIDE','Welcome to Brigade Barcelona');card.append(make('p','guide-copy','Discover how to explore your future home using our interactive 3D experience.'));const actions=make('div','guide-actions');actions.append(button('Start Interactive Guide',()=>start(state),'guide-primary'),button('Continue Exploring',skip,'guide-secondary'));card.append(actions);state.root.append(shade,card);card.querySelector('.guide-primary')?.focus()}
async function start(state,item){if(!active||active!==state)return;state.restore??=state.api.capture();state.mode='walk';state.index=item?Math.max(0,walk.indexOf(item)):0;await step(state,1)}
async function step(state,direction){if(active!==state)return;state.stepController?.abort();const token=++state.token;let index=state.index;while(index>=0&&index<walk.length){const item=walk[index];if(item.scene!==state.api.current())await state.api.navigate(item.scene);await state.api.prepare?.(item);for(let attempt=0;attempt<24;attempt++){if(active!==state||token!==state.token)return;const target=visible(item.selector);if(target){target.scrollIntoView({block:'nearest',inline:'nearest'});await wait(80);if(active!==state||token!==state.token)return;state.index=index;showStep(state,item,target);return}await wait(120)}index+=direction}finish()}
function clippedRect(target){
  const rect=target.getBoundingClientRect();
  let left=Math.max(0,rect.left),top=Math.max(0,rect.top),right=Math.min(innerWidth,rect.right),bottom=Math.min(innerHeight,rect.bottom);
  let clipLeft=0,clipTop=0,clipRight=innerWidth,clipBottom=innerHeight;
  for(let parent=target.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
    const style=getComputedStyle(parent);
    if(/auto|scroll|hidden|clip/.test(style.overflowX+' '+style.overflowY)){
      const clip=parent.getBoundingClientRect();
      left=Math.max(left,clip.left);top=Math.max(top,clip.top);right=Math.min(right,clip.right);bottom=Math.min(bottom,clip.bottom);
      clipLeft=Math.max(clipLeft,clip.left);clipTop=Math.max(clipTop,clip.top);clipRight=Math.min(clipRight,clip.right);clipBottom=Math.min(clipBottom,clip.bottom);
    }
  }
  return right-left>4&&bottom-top>4?{left,top,right,bottom,width:right-left,height:bottom-top,clipLeft,clipTop,clipRight,clipBottom}:null;
}
function position(state,target){
  const mask=state.root.querySelector('.guide-spotlight'),card=state.root.querySelector('.guide-tip');
  if(!mask||!card)return;
  const r=clippedRect(target);
  if(!r){mask.hidden=true;return}
  mask.hidden=false;
  const pad=6,left=Math.max(5,r.clipLeft,r.left-pad),top=Math.max(5,r.clipTop,r.top-pad),right=Math.min(innerWidth-5,r.clipRight,r.right+pad),bottom=Math.min(innerHeight-5,r.clipBottom,r.bottom+pad);
  Object.assign(mask.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
  if(innerWidth<700){card.classList.toggle('guide-tip-top',r.top>innerHeight*.5);return}
  const width=card.offsetWidth||320,besideRight=r.right+18,besideLeft=r.left-width-18;
  card.style.left=(besideRight+width<innerWidth-16?besideRight:Math.max(16,besideLeft))+'px';
  card.style.top=Math.max(90,Math.min(innerHeight-card.offsetHeight-16,r.top))+'px';
}
function showStep(state,item,target){state.mode='walk';state.root.replaceChildren();const spot=make('div','guide-spotlight');const tip=make('section','guide-tip');tip.setAttribute('role','dialog');tip.setAttribute('aria-label',item.name);tip.append(make('p','guide-eyebrow',`${state.index+1} OF ${walk.length} · ${item.group}`),make('h2','guide-title',item.name),make('p','guide-copy',item.why),make('p','guide-how',item.how));const actions=make('div','guide-actions');const back=button('Back',()=>{state.index--;step(state,-1)},'guide-secondary');back.disabled=state.index===0;actions.append(back,button(state.index===walk.length-1?'Finish':'Next',()=>{if(state.index===walk.length-1)finish();else{state.index++;step(state,1)}},'guide-primary'),button('Skip',skip,'guide-quiet'),button('Close',skip,'guide-quiet'));tip.append(actions);state.root.append(spot,tip);position(state,target);state.stepController=new AbortController();const update=()=>{if(active===state&&state.mode==='walk')position(state,target)};addEventListener('resize',update,{signal:state.stepController.signal});addEventListener('scroll',update,{signal:state.stepController.signal,capture:true});tip.querySelector('.guide-primary')?.focus()}
function catalogue(state,query=''){state.mode='catalogue';state.root.replaceChildren();const shade=make('div','guide-shade');const panel=make('section','guide-catalogue');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','All User Guide features');const head=make('div','guide-catalogue-head'),titleWrap=make('div');heading(titleWrap,'BRIGADE BARCELONA · USER GUIDE','Explore all features');head.append(titleWrap,button('×',skip,'guide-close'));panel.append(head);const search=make('input','guide-search');search.type='search';search.placeholder='Search the guide';search.setAttribute('aria-label','Search the guide');search.value=query;search.oninput=()=>catalogue(state,search.value);panel.append(search);const body=make('div','guide-catalogue-body');const q=query.trim().toLowerCase();let count=0;for(const [name,icon] of groups){const matches=entries.filter(item=>item.group===name&&(!q||(item.name+' '+item.why+' '+item.how).toLowerCase().includes(q)));if(!matches.length)continue;count+=matches.length;const group=make('section','guide-group');group.append(make('h3','',icon+'  '+name));for(const item of matches){const row=make('article','guide-feature');const copy=make('div');copy.append(make('strong','',item.name),make('p','',item.why),make('small','',item.how));row.append(copy);if(item.selector&&item.walk)row.append(button('Show Me',()=>start(state,item),'guide-show'));group.append(row)}body.append(group)}if(!count)body.append(make('p','guide-copy','No matching features. Try another search.'));panel.append(body);const footer=make('div','guide-catalogue-footer');footer.append(button('Start Interactive Guide',()=>start(state),'guide-primary'),button('Continue Exploring',skip,'guide-secondary'));panel.append(footer);state.root.append(shade,panel);search.focus();search.setSelectionRange(query.length,query.length)}
export function openGuide(api){const state=shell(api);welcome(state)}
export function suggestGuide(api){if(active||isGuideSeen()||document.querySelector('.guide-suggestion'))return;stylesheet();const node=make('aside','guide-suggestion');node.setAttribute('aria-label','User Guide suggestion');node.append(make('strong','','New to Brigade Barcelona?'),make('p','','Take a quick tour of the 3D experience.'));node.append(button('Show me',()=>{node.remove();openGuide(api)},'guide-primary'),button('Not now',()=>{storage('dismissed');node.remove()},'guide-quiet'));document.body.append(node)}
