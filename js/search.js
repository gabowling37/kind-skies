// Kind Skies: gentle suggestions under the search box while someone types.
// A plain script that uses findPlaces(), load() and $ from app.js.
// If suggestions can't load, the box simply works as it always has: type a city and press Go.
(() => {
  const form = $('search-form'), input = $('city'), list = $('city-list');
  let places = [], active = -1, timer = 0, request = 0;

  function close() {
    clearTimeout(timer); request++;   // also ignores any answer still on its way
    places = []; active = -1;
    list.hidden = true; list.replaceChildren();
    input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
  }
  function highlight(i) {
    active = i;
    [...list.children].forEach((li, n) => li.setAttribute('aria-selected', n === i));
    if (i < 0) return input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-activedescendant', list.children[i].id);
    list.children[i].scrollIntoView({ block: 'nearest' });
  }
  function choose(place) {
    input.value = place.name;
    close();
    load(place);
  }
  function show(found) {
    places = found; active = -1;
    input.removeAttribute('aria-activedescendant');
    // Two places can share a name and state, so those also show their county.
    const label = p => p.name + (p.cc === 'US' || !p.country ? '' : ', ' + p.country);
    const labels = found.map(label);
    list.replaceChildren(...found.map((p, i) => {
      const li = document.createElement('li');
      li.id = 'city-option-' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
      li.textContent = labels[i];
      if (p.county && labels.filter(x => x === labels[i]).length > 1) {
        const small = document.createElement('small'); small.textContent = ' ' + p.county; li.append(small);
      }
      li.addEventListener('click', () => choose(p));
      return li;
    }));
    list.hidden = !found.length;
    input.setAttribute('aria-expanded', String(!!found.length));
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    const text = input.value.trim(), mine = ++request;
    if (text.length < 2) return close();
    // A short pause, so we ask once per thought rather than once per letter.
    timer = setTimeout(async () => {
      let found = [];
      try { found = (await findPlaces(text)).slice(0, 6); } catch (e) {}
      if (mine === request) show(found);
    }, 200);
  });
  input.addEventListener('keydown', e => {
    if (list.hidden || e.isComposing) return;
    const n = places.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1 < n ? active + 1 : 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active > 0 ? active - 1 : n - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(places[active]); }
  });
  list.addEventListener('pointerdown', e => e.preventDefault());   // keep the cursor in the box while tapping
  list.addEventListener('mousedown', e => e.preventDefault());
  input.addEventListener('blur', close);
  form.addEventListener('submit', close);
})();
