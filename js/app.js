// Kind Skies: forecast, search, units, and drawing the page.
// Loaded as a plain script; it shares names like $ and state with the other files.

// ---------- Small helpers ----------
const $ = id => document.getElementById(id);
const state = { unit: 'F', data: null, live: true };
try { const u = localStorage.getItem('ks-unit'); if (u === 'C' || u === 'F') state.unit = u; } catch (e) {}

const toUnit = c => state.unit === 'F' ? c * 9 / 5 + 32 : c;
const deg = c => Math.round(toUnit(c)) + '°';
const windNum = kmh => Math.round(state.unit === 'F' ? kmh * 0.621 : kmh);
const wind = kmh => windNum(kmh) + (state.unit === 'F' ? ' mph' : ' km/h');
// Wind direction is where the wind comes FROM; the arrow points where it's blowing TO.
const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const windArrow = from => `<svg class="arrow" viewBox="0 0 12 12" role="img" aria-label="Wind from the ${COMPASS[Math.round(from / 45) % 8]}" style="transform:rotate(${from + 180}deg)"><path d="M6 1l3.5 9L6 8 2.5 10z" fill="currentColor"/></svg>`;
const hourLabel = d => d.toLocaleTimeString([], { hour: 'numeric' }).replace(':00', '');
const dayLabel = (d, i) => i === 0 ? 'Today' : d.toLocaleDateString([], { weekday: 'short' });

// ---------- Weather codes → words, sky color, gentle message ----------
// Open-Meteo uses WMO weather codes. Each group gets a label, a sky theme and a kind word.
function describe(code, isDay = 1) {
  const g =
    code === 0 ? 'clear' : code <= 2 ? 'partly' : code === 3 ? 'cloud' :
    code <= 48 ? 'fog' : code <= 67 || (code >= 80 && code <= 82) ? 'rain' :
    code <= 77 || code === 85 || code === 86 ? 'snow' : 'storm';
  const info = {
    clear:  { label: isDay ? 'Clear and bright' : 'Clear night', sky: 'clear',
              msg: isDay ? 'A bright one today. If you can, step outside and let the sun find you for a minute.' : 'A clear, quiet night. A good one for looking up at the stars.' },
    partly: { label: 'Partly sunny', sky: 'clear',
              msg: 'Sun and clouds taking turns. There is room for a little of everything today.' },
    cloud:  { label: 'Soft and cloudy', sky: 'cloud',
              msg: 'A soft gray sky. A good day for something warm to drink and an easy pace.' },
    fog:    { label: 'Misty', sky: 'cloud',
              msg: 'The world is wrapped in mist. Take it slow, and things will clear in time.' },
    rain:   { label: 'Rainy', sky: 'rain',
              msg: 'Rain is watering everything today. Bring an umbrella and enjoy the sound of it.' },
    snow:   { label: 'Snowy', sky: 'snow',
              msg: 'Snow is falling. Bundle up, go easy on the roads, and enjoy the hush.' },
    storm:  { label: 'Stormy', sky: 'storm',
              msg: 'A stormy stretch. It is a fine day to stay in, stay safe, and let it pass.' }
  }[g];
  return { group: g, ...info, sky: (!isDay && g !== 'rain' && g !== 'snow' && g !== 'storm') ? 'night' : info.sky };
}

// ---------- Simple, friendly icons drawn with SVG ----------
function icon(code, isDay = 1) {
  const g = describe(code, isDay).group;
  const sun = '<circle cx="24" cy="22" r="9" fill="#F7B267"/>' +
    [0,45,90,135,180,225,270,315].map(a => `<line x1="24" y1="7" x2="24" y2="10" stroke="#F7B267" stroke-width="2.5" stroke-linecap="round" transform="rotate(${a} 24 22)"/>`).join('');
  const moon = '<path d="M28 10a12 12 0 1 0 10 18 10 10 0 0 1-10-18z" fill="#F4D88A"/>';
  const cloud = (y = 0, fill = '#FFFFFF', stroke = '#9C97B4') => `<path d="M14 ${38+y}h20a7 7 0 0 0 0-14 9 9 0 0 0-17 2 6 6 0 0 0-3 12z" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
  const drops = '<g stroke="#5B8BC9" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="42" x2="16" y2="46"/><line x1="25" y1="42" x2="23" y2="46"/><line x1="32" y1="42" x2="30" y2="46"/></g>';
  const flakes = '<g fill="#8DB6E3"><circle cx="17" cy="44" r="2"/><circle cx="25" cy="45" r="2"/><circle cx="33" cy="44" r="2"/></g>';
  const bolt = '<path d="M25 38l-4 7h4l-2 5 6-8h-4l2-4z" fill="#F7B267"/>';
  const body = {
    clear: isDay ? sun : moon,
    partly: (isDay ? '<g transform="translate(-6 -6)">' + sun + '</g>' : '<g transform="translate(-8 -6) scale(.8)">' + moon + '</g>') + cloud(0),
    cloud: '<g opacity=".6">' + cloud(-8, '#E6E1EE') + '</g>' + cloud(0),
    fog: cloud(-6) + '<g stroke="#9C97B4" stroke-width="2" stroke-linecap="round"><line x1="12" y1="38" x2="36" y2="38"/><line x1="15" y1="43" x2="33" y2="43"/></g>',
    rain: cloud(-4) + drops,
    snow: cloud(-4) + flakes,
    storm: cloud(-4, '#D9D3E8') + bolt
  }[g];
  return `<svg viewBox="0 0 48 52" role="img" aria-label="${describe(code, isDay).label}">${body}</svg>`;
}

// ---------- Getting the data ----------
// Live data: Open-Meteo's free geocoding + forecast APIs (no key needed).
const STATES = Object.fromEntries(('AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|' +
  'FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|' +
  'MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|' +
  'NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|' +
  'TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming').split('|').map(s => [s.slice(0, 2), s.slice(3)]));
// "Kentucky" → "KY". Anything that isn't a US state comes back empty.
function stateCode(area) {
  if (/^Washington,? D\.? ?C/i.test(area || '')) return 'DC';
  return Object.keys(STATES).find(k => STATES[k] === area) || '';
}
// "Nicholasville, KY" in the US, "Paris, Île-de-France" elsewhere.
const placeName = (town, area, cc) => [town, (cc === 'US' && stateCode(area)) || area].filter(Boolean).join(', ');

// How well a search result fits what was typed after the comma: 3 exact, 2 the start of it, 1 loosely, 0 not at all.
function fit(x, hint) {
  const h = hint.toLowerCase(), area = (x.admin1 || '').toLowerCase(), country = (x.country || '').toLowerCase();
  const code = x.country_code === 'US' ? stateCode(x.admin1).toLowerCase() : '', cc = (x.country_code || '').toLowerCase();
  if (h === code || h === area) return 3;
  if (h === country || h === cc || (cc === 'us' && /^(usa|u\.s\.(a\.)?|america)$/.test(h)) || (cc === 'gb' && h === 'uk')) return 2.5;
  if (code.startsWith(h) || area.startsWith(h) || country.startsWith(h)) return 2;
  return h.length > 2 && (area.includes(h) || country.includes(h)) ? 1 : 0;
}
// Every place matching what was typed, best first. The search matches city names only, so "Dayton, OH"
// searches "Dayton" and then keeps the results in Ohio. If none fit, they are all kept.
async function findPlaces(text) {
  const [city, ...hints] = text.split(',').map(s => s.trim()).filter(Boolean);
  if (!city) return [];
  const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=' + (hints.length ? 100 : 20) + '&name=' + encodeURIComponent(city));
  let found = (await r.json()).results || [];
  // No comma? "Dayton OH" means the same thing.
  const m = !found.length && !hints.length && city.match(/^(.+)\s+([a-z]{2})$/i);
  if (m && STATES[m[2].toUpperCase()]) return findPlaces(m[1] + ', ' + m[2]);
  const towns = found.filter(x => /^PPL/.test(x.feature_code || ''));   // towns, rather than airports and parks
  if (towns.length) found = towns;
  const score = x => hints.reduce((sum, h) => { const f = fit(x, h); return f && sum !== null ? sum + f : null; }, 0);
  const fitting = found.filter(x => score(x) !== null).sort((a, b) => score(b) - score(a));
  return (fitting.length ? fitting : found).map(x => ({
    name: placeName(x.name, x.admin1 || x.country, x.country_code), lat: x.latitude, lon: x.longitude, cc: x.country_code,
    county: x.admin2 || '', country: x.admin1 ? x.country || '' : '' }));
}
async function geocode(name) {
  const [best] = await findPlaces(name);
  if (!best) throw new Error('notfound');
  return best;
}
async function forecast(place) {
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + place.lat + '&longitude=' + place.lon +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
    '&hourly=temperature_2m,weather_code,precipitation_probability,is_day,wind_speed_10m,wind_gusts_10m,wind_direction_10m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset' +
    '&forecast_days=11&timezone=auto';
  const j = await (await fetch(url)).json();
  // Reshape the API's column-style arrays into friendly lists of objects.
  const hourly = j.hourly.time.map((t, i) => ({ time: new Date(t), temp: j.hourly.temperature_2m[i], code: j.hourly.weather_code[i], pop: j.hourly.precipitation_probability[i], isDay: j.hourly.is_day[i], wind: j.hourly.wind_speed_10m?.[i], gust: j.hourly.wind_gusts_10m?.[i], windDir: j.hourly.wind_direction_10m?.[i] }));
  const nowIdx = Math.max(0, hourly.findIndex(h => h.time > new Date(j.current.time)) - 1);
  return {
    place: place.name, lat: place.lat, lon: place.lon, cc: place.cc,
    current: { temp: j.current.temperature_2m, feels: j.current.apparent_temperature, humidity: j.current.relative_humidity_2m, code: j.current.weather_code, wind: j.current.wind_speed_10m, isDay: j.current.is_day },
    hourly: hourly.slice(nowIdx, nowIdx + 24),
    daily: j.daily.time.slice(0, 10).map((t, i) => ({ date: new Date(t + 'T12:00'), code: j.daily.weather_code[i], max: j.daily.temperature_2m_max[i], min: j.daily.temperature_2m_min[i], pop: j.daily.precipitation_probability_max[i], sunrise: new Date(j.daily.sunrise[i]), sunset: new Date(j.daily.sunset[i]) }))
  };
}

// Your own location, from the phone or browser. Only asked for when someone taps "Use my location".
// Coordinates are rounded to about a kilometer: plenty for weather, and kinder to privacy.
function locate() {
  const fail = why => Object.assign(new Error('nolocation'), { why });
  const lookUp = ' You can look up your city instead.';
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) return reject(fail('Your location can only be shared when Kind Skies is on a secure (https) website.' + lookUp));
    if (!navigator.geolocation) return reject(fail('This browser can’t share your location.' + lookUp));
    navigator.geolocation.getCurrentPosition(resolve, e => reject(fail(
      e.code === 1 ? 'Kind Skies doesn’t have permission to see your location. That’s okay.' + lookUp + ' You can also allow location in your browser’s settings.'
      : e.code === 3 ? 'Finding your location is taking a while. Try again in a moment, or look up your city instead.'
      : 'Your location couldn’t be found just now.' + lookUp)),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 });
  }).then(async pos => {
    const lat = +pos.coords.latitude.toFixed(2), lon = +pos.coords.longitude.toFixed(2);
    // A town name for the coordinates, from BigDataCloud's free, keyless lookup. It also tells us
    // the country, which picks the radar and alerts. If it fails, the forecast still works.
    try {
      const j = await (await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en&latitude=' + lat + '&longitude=' + lon)).json();
      const town = j.city || j.locality, area = j.principalSubdivision || j.countryName;
      return { name: placeName(town, area, j.countryCode) || 'Your location', lat, lon, cc: j.countryCode || null };
    } catch (e) { return { name: 'Your location', lat, lon, cc: null }; }
  });
}

// A first guess at where someone is, from their internet connection, so no permission prompt is needed.
// BigDataCloud does this when it's called without coordinates. The guess can be a town or two off (or
// further, on a VPN), so load() says it's a guess. No quick answer? Start with the default city instead.
async function nearby() {
  try {
    const r = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=en', { signal: AbortSignal.timeout(4000) });
    const j = await r.json(), town = j.city || j.locality;
    if (!r.ok || !town || !Number.isFinite(j.latitude) || !Number.isFinite(j.longitude)) throw new Error('noguess');
    return { name: placeName(town, j.principalSubdivision || j.countryName, j.countryCode),
      lat: +j.latitude.toFixed(2), lon: +j.longitude.toFixed(2), cc: j.countryCode || null, guess: true };
  } catch (e) { return geocode(DEFAULT_CITY); }
}

// Sample data: a made-up autumn forecast, used when live data can't be reached.
function sampleData() {
  const now = new Date(); now.setMinutes(0, 0, 0);
  const codeAt = h => h < 9 ? 2 : h < 15 ? 1 : h < 19 ? 2 : 3;
  const hourly = Array.from({ length: 24 }, (_, i) => {
    const t = new Date(now.getTime() + i * 3600e3), h = t.getHours();
    const temp = 12 + 6 * Math.cos((h - 15) / 24 * 2 * Math.PI);
    const windKmh = 9 + 7 * Math.sin((h - 9) / 24 * 2 * Math.PI) + (i > 16 ? 6 : 0);
    return { time: t, temp, code: i > 18 ? 61 : codeAt(h), pop: i > 16 ? 35 + (i - 16) * 6 : 5, isDay: h >= 8 && h < 19 ? 1 : 0,
      wind: windKmh, gust: windKmh * 1.6, windDir: (200 + i * 3) % 360 };
  });
  const days = [[1, 18, 7, 10], [61, 15, 9, 70], [3, 13, 6, 20], [0, 16, 4, 0], [2, 17, 6, 10], [1, 19, 8, 5], [80, 14, 8, 60], [3, 12, 5, 25], [0, 13, 3, 0], [2, 15, 5, 10]];
  const daily = days.map(([code, max, min, pop], i) => {
    const d = new Date(); d.setDate(d.getDate() + i); d.setHours(12);
    const sr = new Date(d); sr.setHours(7, 58); const ss = new Date(d); ss.setHours(18, 31);
    return { date: d, code, max, min, pop, sunrise: sr, sunset: ss };
  });
  const c = hourly[0];
  return { place: 'Sample town', lat: 38.05, lon: -84.5, cc: 'US', current: { temp: c.temp, feels: c.temp - 1.5, humidity: 62, code: c.code, wind: 11, isDay: c.isDay }, hourly, daily };
}

// ---------- Drawing the page ----------
function bestHour(hours) {
  // The kindest hour to be outside: daylight, low rain chance, warmest.
  const ok = hours.filter(h => h.isDay && (h.pop ?? 0) < 30);
  return ok.length ? ok.reduce((a, b) => b.temp > a.temp ? b : a) : null;
}

function render() {
  const d = state.data; if (!d) return;
  const c = d.current, info = describe(c.code, c.isDay), today = d.daily[0];
  globe.update(d.lat, d.lon);
  radar.show(d.lat, d.lon, d.cc);
  const alertKey = [d.lat, d.lon, state.live].join();
  if (alertKey !== render.alertKey) { render.alertKey = alertKey; alerts.show(d.lat, d.lon, d.cc, d.place, state.live); }
  $('sky').className = 'sky ' + info.sky;
  $('place').textContent = d.place;
  $('when').textContent = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  $('big-icon').innerHTML = icon(c.code, c.isDay);
  $('temp').textContent = deg(c.temp);
  $('cond').textContent = info.label;
  $('hilo').textContent = 'High ' + deg(today.max) + ' · Low ' + deg(today.min);
  $('message').textContent = info.msg;
  const t = d2 => d2.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('facts').innerHTML = [['Feels like', deg(c.feels)], ['Humidity', c.humidity + '%'], ['Wind', wind(c.wind)], ['Sunrise', t(today.sunrise)], ['Sunset', t(today.sunset)]]
    .map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');

  const best = bestHour(d.hourly);
  const rainSoon = d.hourly.slice(0, 12).find(h => h.pop >= 50);
  let tip = best ? `Your nicest hour outside looks like <b>${hourLabel(best.time)}</b>, around ${deg(best.temp)}. Maybe a short walk?` : 'Today is a cozy indoor kind of day. That counts as a good day too.';
  if (rainSoon) tip += ` Rain is likely around ${hourLabel(rainSoon.time)}, so keep an umbrella close.`;
  $('tip').innerHTML = `<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="16" fill="var(--accent-soft)"/><path d="M17 25s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 24 16c0 4.7-7 9-7 9z" fill="var(--accent)"/></svg><p>${tip}</p>`;

  $('hours').innerHTML = d.hourly.map((h, i) => `
    <div class="hour${i === 0 ? ' now-h' : ''}${best && h.time.getTime() === best.time.getTime() ? ' best' : ''}">
      <div class="t">${i === 0 ? 'Now' : hourLabel(h.time)}</div>
      ${icon(h.code, h.isDay)}
      <div class="v">${deg(h.temp)}</div>
      <div class="p">${h.pop >= 20 ? h.pop + '%' : ''}</div>
      ${h.wind == null ? '' : `<div class="w">${h.windDir == null ? '' : windArrow(h.windDir)}${wind(h.wind)}</div>`}
      ${h.gust == null ? '' : `<div class="g">gusts ${windNum(h.gust)}</div>`}
    </div>`).join('');

  // Range bars all share one scale: the week's coldest low to warmest high.
  const lo = Math.min(...d.daily.map(x => x.min)), hi = Math.max(...d.daily.map(x => x.max)), span = (hi - lo) || 1;
  $('days').innerHTML = d.daily.map((x, i) => `
    <div class="day">
      <div class="name">${dayLabel(x.date, i)}</div>
      ${icon(x.code, 1)}
      <div class="lo">${deg(x.min)}</div>
      <div class="track" aria-label="Low ${deg(x.min)}, high ${deg(x.max)}"><div class="fill" style="left:${(x.min - lo) / span * 100}%;right:${(hi - x.max) / span * 100}%"></div></div>
      <div class="hi">${deg(x.max)}</div>
      <div class="p">${x.pop >= 20 ? x.pop + '%' : ''}</div>
    </div>`).join('');
}

// Notices are built as text, never HTML, since they can include what someone typed.
function showNotice(text, lead) {
  const n = $('notice');
  n.replaceChildren();
  if (lead) { const s = document.createElement('strong'); s.textContent = lead; n.append(s, ' '); }
  n.append(text || '');
  n.hidden = !text && !lead;
}

// Pass a city name, a place picked from the suggestions, HERE to use the phone's or browser's own location, or NEARBY for a first guess.
const HERE = '@here', NEARBY = '@nearby', DEFAULT_CITY = 'Nicholasville, KY';
async function load(cityName) {
  const here = cityName === HERE, btn = $('locate'), mine = load.latest = (load.latest || 0) + 1;
  document.querySelector('.wrap').classList.add('loading');
  if (here) { btn.classList.add('busy'); btn.setAttribute('aria-busy', 'true'); }
  try {
    let place, note = '';
    if (here) {
      try { place = await locate(); }
      catch (e) {
        if (state.data || !e.why) throw e;
        // Very first load and no location: carry on with a best guess, and say why.
        note = e.why; place = await nearby();
      }
    } else if (cityName === NEARBY) {
      place = await nearby();
      if (place.guess) note = 'This is our best guess at where you are. If it’s a little off, look up your city or tap “Use my location”.';
    } else place = cityName.name ? cityName : await geocode(cityName);
    const data = await forecast(place);
    if (mine !== load.latest) return;   // someone picked another place while this one was loading
    state.data = data;
    state.live = true;
    showNotice(note);
    btn.classList.toggle('on', here && !note);
    // Only remember places people chose, so a first guess is made fresh each visit.
    if (!note && cityName !== NEARBY) try {
      if (here) localStorage.setItem('ks-where', 'here');
      else { localStorage.setItem('ks-city', cityName.name ? JSON.stringify(cityName) : cityName); localStorage.removeItem('ks-where'); }
    } catch (e) {}
  } catch (err) {
    if (mine !== load.latest) return;
    if (err.message === 'notfound' && cityName !== NEARBY) {
      showNotice(`We couldn't find “${cityName}”. Try adding the state or country, like “Dayton, OH”.`);
    } else if (err.why) {
      showNotice(err.why);   // location trouble: keep showing the forecast we already have
    } else {
      state.live = false;
      if (!state.data) state.data = sampleData();
      showNotice('Live weather can’t load in this preview. Open the HTML file in your browser to see real forecasts for any city.', 'Showing a sample forecast.');
    }
  }
  // Nothing to show yet (say, the very first city wasn't found): fall back to the sample.
  if (!state.data) { state.data = sampleData(); state.live = false; }
  render();
  document.querySelector('.wrap').classList.remove('loading', 'booting');
  btn.classList.remove('busy'); btn.removeAttribute('aria-busy');
}

// ---------- Hourly strip: mouse wheel and drag scroll it sideways ----------
const hoursEl = $('hours');
hoursEl.addEventListener('wheel', e => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { hoursEl.scrollLeft += e.deltaY; e.preventDefault(); }
}, { passive: false });
let drag = null;
hoursEl.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse') return;
  drag = { x: e.clientX, left: hoursEl.scrollLeft };
  hoursEl.classList.add('dragging');
});
window.addEventListener('pointermove', e => { if (drag) hoursEl.scrollLeft = drag.left - (e.clientX - drag.x); });
window.addEventListener('pointerup', () => { drag = null; hoursEl.classList.remove('dragging'); });

// ---------- Controls ----------
function setUnit(u, animate) {
  $('units').classList.toggle('c', u === 'C');
  if (animate && u !== state.unit && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const wrap = document.querySelector('.wrap');
    wrap.classList.add('swapping');
    setTimeout(() => { applyUnit(u); wrap.classList.remove('swapping'); }, 200);
    return;
  }
  applyUnit(u);
}
function applyUnit(u) {
  state.unit = u;
  $('unit-f').setAttribute('aria-pressed', u === 'F'); $('unit-c').setAttribute('aria-pressed', u === 'C');
  try { localStorage.setItem('ks-unit', u); } catch (e) {}
  render();
}
$('unit-f').addEventListener('click', () => setUnit('F', true));
$('unit-c').addEventListener('click', () => setUnit('C', true));
$('search-form').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('city').value.trim(); if (v) load(v);
});
$('locate').addEventListener('click', () => { if (!$('locate').classList.contains('busy')) load(HERE); });

// ---------- Start ----------
// Runs once every script file (globe.js, radar.js, alerts.js) has loaded.
// The page starts in a quiet "booting" state (see index.html) until the first forecast is ready.
// If someone chose "Use my location" before, start there, but only if the browser already allows it,
// so a permission prompt never pops up before the page has loaded.
document.addEventListener('DOMContentLoaded', async () => {
  setUnit(state.unit);
  // Kind Skies used to start in Lexington and save it as if it had been chosen. Forget that once per browser,
  // so those visitors get a guess near them. Anyone who looks up Lexington after this keeps it.
  try {
    if (!localStorage.getItem('ks-tidied')) {
      if (localStorage.getItem('ks-city') === 'Lexington, Kentucky') localStorage.removeItem('ks-city');
      localStorage.setItem('ks-tidied', '1');
    }
  } catch (e) {}
  let startCity = NEARBY, wantsHere = false;
  try { startCity = localStorage.getItem('ks-city') || startCity; wantsHere = localStorage.getItem('ks-where') === 'here'; } catch (e) {}
  // A place picked from the suggestions is saved whole, so the same Springfield comes back next time.
  try { const p = JSON.parse(startCity); if (p.name && Number.isFinite(p.lat) && Number.isFinite(p.lon)) startCity = p; } catch (e) {}
  if (wantsHere) {
    try { if ((await navigator.permissions.query({ name: 'geolocation' })).state === 'granted') startCity = HERE; } catch (e) {}
  }
  load(startCity);
});
