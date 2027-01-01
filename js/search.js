// Kind Skies: gentle suggestions under the search box while someone types.
// A plain script that uses findPlaces(), load() and $ from app.js.
// If suggestions can't load, the box simply works as it always has: type a city and press Go.
(() => {
  const form = $('search-form'), input = $('city'), list = $('city-list');
  let places = [], active = -1, timer = 0, request = 0, pressing = false;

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
    input.blur();   // tucks the phone keyboard away, so the forecast is in view
    $('place').textContent = place.name; $('when').textContent = 'Finding your forecast…';   // render() fills in the rest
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
  // Hold the list still from press to release. If it refreshed or closed in between, the tap would be lost.
  list.addEventListener('pointerdown', () => { pressing = true; clearTimeout(timer); request++; });
  list.addEventListener('mousedown', e => e.preventDefault());   // keep the cursor in the box
  // On touch screens, choose as the finger lifts: a slow press never becomes a click. A finger that moved is scrolling.
  let start = null;
  list.addEventListener('touchstart', e => { const t = e.touches[0]; start = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  list.addEventListener('touchend', e => {
    const t = e.changedTouches[0], li = e.target.closest('li'), i = [...list.children].indexOf(li);
    if (!start || i < 0 || Math.hypot(t.clientX - start.x, t.clientY - start.y) > 12) return;
    if (e.cancelable) e.preventDefault();   // no second, late click on whatever is underneath
    choose(places[i]);
  });
  const release = () => setTimeout(() => {   // after the click has had its turn
    if (!pressing) return;
    pressing = false;
    if (document.activeElement !== input) close();
  });
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  input.addEventListener('blur', () => { if (!pressing) close(); });
  form.addEventListener('submit', close);
})();
