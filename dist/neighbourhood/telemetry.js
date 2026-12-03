export function trackNeighbourhood(event, details = {}) {
  try {
    if (localStorage.getItem('bb-near-consent') !== 'true') return;
    const visitor = JSON.parse(localStorage.getItem('bb-near-visitor')) || crypto.randomUUID();
    const session = sessionStorage.getItem('bb-near-session') || crypto.randomUUID();
    localStorage.setItem('bb-near-visitor', JSON.stringify(visitor));
    sessionStorage.setItem('bb-near-session', session);
    const localeRegion = new Intl.Locale(navigator.language).region;
    fetch('/api/neighbourhood/event', {
      method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,
      body:JSON.stringify({consent:true,visitor,session,event,localeRegion,...details}),
    }).catch(() => {});
  } catch {}
}
