const $ = id => document.getElementById(id);
const names = {essentials:'Essential Services',lifestyle:'Lifestyle & Entertainment',recreation:'Recreation & Wellness',
  connectivity:'Connectivity',work:'Work & Business',culture:'Community & Culture'};
const missionNames = ['Everyday Essentials','Family First','Lifestyle Explorer','Connected Living','Work-Life Balance'];
let token = '', data;
const settings = $('settings').elements;
const place = $('place').elements;
const report = message => { $('status').textContent = message; };
const addOption = (select,value,label) => {
  const item = document.createElement('option');
  item.value = value;
  item.textContent = label;
  select.append(item);
};
async function api(payload) {
  const response = await fetch('/api/neighbourhood/admin',{
    method:payload ? 'POST' : 'GET',headers:{Authorization:'Bearer ' + token,'Content-Type':'application/json'},
    body:payload ? JSON.stringify(payload) : undefined,signal:AbortSignal.timeout(55000),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Management requires the neighbourhood backend.');
  return result;
}
for (const [key,name] of Object.entries(names)) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = key;
  label.append(input,name);
  $('categories').append(label);
  addOption(place.category,key,name);
}
for (const [index,name] of missionNames.entries()) {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = index;
  label.append(input,name);
  $('quest-settings').append(label);
}
function showOptions(previous = '') {
  const select = $('places');
  const query = $('filter').value.toLowerCase().trim();
  select.replaceChildren();
  addOption(select,'','Add a manual destination');
  const results = data.places.filter(p => p.name.toLowerCase().includes(query) || p.id === previous)
    .sort((a,b) => Number(Boolean(b.priority))-Number(Boolean(a.priority)) || a.name.localeCompare(b.name));
  for (const p of results) addOption(select,p.id,p.name + ' · ' + names[p.category] + (p.hidden ? ' · hidden' : ''));
  select.value = previous;
  populatePlace();
}
function populatePlace() {
  const p = data.places.find(row => row.id === $('places').value);
  $('place').reset();
  $('manual').hidden = Boolean(p && !p.id.startsWith('manual:'));
  $('manual').disabled = $('manual').hidden;
  $('provenance').textContent = p ? [p.source,p.status,p.verifiedAt?.slice(0,10)].filter(Boolean).join(' · ') : '';
  for (const key of ['name','category','kind','address','sourceUrl','description','residentValue','label','image','imageCredit']) {
    if (p?.[key]) place[key].value = p[key];
  }
  if (p?.point) [place.lon.value,place.lat.value] = p.point;
  for (const key of ['featured','hidden','priority']) place[key].checked = Boolean(p?.[key]);
  place.imageApproved.checked = Boolean(p?.image);
}
function render(result, selected) {
  data = result;
  $('admin').hidden = false;
  $('login').hidden = true;
  [settings.lon.value,settings.lat.value] = data.origin;
  settings.radius.value = data.radius;
  settings.journeys.value = (data.journeys || []).join('\n');
  for (const input of $('categories').querySelectorAll('input')) input.checked = data.categories.includes(input.value);
  for (const input of $('quest-settings').querySelectorAll('input')) input.checked = !data.disabledMissions?.includes(Number(input.value));
  showOptions(selected);
  const analytics = $('analytics');
  analytics.replaceChildren();
  if (!data.analytics?.length) {
    analytics.textContent = 'No consented discovery events have been recorded.';
    return;
  }
  if (data.funnel?.[0]) {
    const summary = document.createElement('p');
    const [sessions, opened, drafts] = data.funnel;
    summary.textContent = sessions + ' discovery sessions · ' + (opened || 0) + ' enquiry opens · ' + (drafts || 0) + ' enquiry drafts prepared';
    analytics.append(summary);
  }
  const interests = document.createElement('p');
  interests.textContent = (data.interests?.[0] || 0) + ' school, hospital or park detail views · ' +
    (data.interests?.[1] || 0) + ' lifestyle detail views';
  analytics.append(interests);
  if (data.regions?.length) {
    const heading = document.createElement('h3');
    heading.textContent = 'Category views by browser locale region';
    const list = document.createElement('ul');
    for (const [region,category,count] of data.regions) {
      const item = document.createElement('li');
      item.textContent = region + ' · ' + (names[category] || category) + ' · ' + count + ' views';
      list.append(item);
    }
    analytics.append(heading,list);
  }
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const label of ['Interaction','Destination or filter','Count']) {
    const heading = document.createElement('th');
    heading.scope = 'col';
    heading.textContent = label;
    head.append(heading);
  }
  const body = table.createTBody();
  for (const [event,subject,count] of data.analytics) {
    const row = body.insertRow();
    const [key, mode] = subject.split(' · ');
    const name = [data.places.find(p => p.id === key)?.name || names[key] || key, mode].filter(Boolean).join(' · ');
    for (const field of [event.replaceAll('_',' '),name,count]) row.insertCell().textContent = field;
  }
  analytics.append(table);
}
async function submit(payload, message, selected = $('places').value) {
  const controls = [...$('admin').querySelectorAll('button')];
  controls.forEach(button => { button.disabled = true; });
  report('Working…');
  try {
    const result = await api(payload);
    const added = payload.action === 'place' && !payload.id && result.places.find(p =>
      p.id.startsWith('manual:') && !data.places.some(old => old.id === p.id));
    render(result,added ? added.id : selected);
    report(message);
  } catch (error) { report(error.message); }
  finally { controls.forEach(button => { button.disabled = false; }); }
}
$('login').onsubmit = async event => {
  event.preventDefault();
  token = $('token').value;
  try {
    render(await api());
    $('token').value = '';
    report('Management is ready.');
  } catch (error) { report(error.message); }
};
$('settings').onsubmit = event => {
  event.preventDefault();
  submit({action:'settings',origin:[settings.lon.valueAsNumber, settings.lat.valueAsNumber],radius:Number(settings.radius.value),
    categories:[...$('categories').querySelectorAll(':checked')].map(input => input.value),
    journeys:settings.journeys.value.split('\n').map(value => value.trim()),
    disabledMissions:[...$('quest-settings').querySelectorAll('input:not(:checked)')].map(input => Number(input.value)),verified:settings.verified.checked},'Settings saved.');
};
$('refresh').onclick = () => submit({action:'refresh'},'OpenStreetMap catalogue refreshed.');
$('filter').oninput = () => showOptions($('places').value);
$('places').onchange = populatePlace;
$('place').onsubmit = async event => {
  event.preventDefault();
  const values = {};
  for (const key of ['name','category','kind','address','sourceUrl','description','residentValue','label','image','imageCredit']) values[key] = place[key].value;
  for (const key of ['featured','hidden','priority','verified','imageApproved']) values[key] = place[key].checked;
  const file = place.file.files[0];
  if (file) {
    if (file.size > 1_500_000 || !values.imageApproved || !values.imageCredit.trim()) {
      report('Choose an approved JPEG, PNG or WebP under 1.5 MB and enter its credit.');
      return;
    }
    const reader = new FileReader();
    values.upload = await new Promise((resolve,reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    }).catch(() => null);
    if (!values.upload) { report('This image could not be read.'); return; }
  }
  submit({action:'place',id:$('places').value,point:[place.lon.valueAsNumber,place.lat.valueAsNumber],...values},'Destination saved.');
};
