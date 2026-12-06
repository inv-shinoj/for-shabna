/* Builds the birthday story from content.js and runs the scroll animation.
   Everything you'd want to change lives in content.js, not here. */
{
  const story = document.getElementById('story');
  const C = window.BIRTHDAY;
  const loader = document.getElementById('loader');
  const fail = () => {
    story.innerHTML = '<p class="oops">The page could not read content.js. This is usually a missing comma or quote near the last change. Fix it and reload.</p>';
    if (loader) loader.remove();
  };

  const ext = src => String(src).split(/[?#]/)[0].split('.').pop().toLowerCase();
  const ICONS = ['cube', 'scooter', 'burger', 'heart'];
  const iconSrc = v => /[./]/.test(String(v || '')) ? String(v) : `assets/road/${ICONS.includes(v) ? v : 'heart'}.svg`;

  /* ── the loader ──────────────────────────────────────────
     Every picture, video and font is fetched before the page starts, so nothing pops in or stalls later. Pictures
     and videos are kept as copies in memory (blob: links), which the page then uses in place of the files: even a
     phone that would fetch a video only once it plays has the whole of it. A file that can't be fetched (missing,
     or the page opened straight from disk) is left to the page, which loads it, or says it's missing, as before. */
  const BLOB = new Map(), ORIG = new Map();   // a file → its copy in memory, and back
  const asset = src => BLOB.get(String(src)) || String(src);
  const orig = src => ORIG.get(String(src)) || String(src);
  const TYPES = { svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
  const GUESS = { mp4: 3e6, m4v: 3e6, webm: 3e6, mov: 3e6, jpg: 2e5, jpeg: 2e5, png: 3e5, webp: 1.5e5, avif: 1e5, gif: 5e5 };   // bytes, until the server says
  const FACES = ['500 16px Caveat', '700 16px Caveat', '400 16px Fraunces', '500 16px Fraunces', '600 16px Fraunces', '400 16px Nunito', '600 16px Nunito', '700 16px Nunito', '800 16px Nunito'];
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // every file content.js names, in the order the page shows them, so the first screens are ready first
  function filesOf(C) {
    const out = [], add = v => { const src = v && (typeof v === 'object' ? v.src : v); if (src && !out.includes(String(src))) out.push(String(src)); };
    add(C.flyer);
    if (C.road && Array.isArray(C.road.stops)) C.road.stops.forEach(st => st && add(iconSrc(st.icon)));
    C.memories.forEach(m => {
      if (!m) return;
      [m, ...(Array.isArray(m.panels) ? m.panels : [])].forEach(p => {
        if (!p) return;
        add(p.scene); add(p.clip);
        if (Array.isArray(p.cutouts)) p.cutouts.forEach(add);
      });
      if (Array.isArray(m.ride) && m.ride.length) { m.ride.forEach(p => p && add(p.picture)); add(m.scooter || 'assets/ride/scooter-front.svg'); }
    });
    if (Array.isArray(C.photos)) C.photos.forEach(add);
    return out;
  }

  async function load(C) {
    if (!loader) return;
    const bar = loader.querySelector('.ld-bar'), pc = loader.querySelector('.ld-pc'), skip = loader.querySelector('.ld-skip');
    const name = String(C.name || '').trim() || 'you';
    loader.querySelector('.ld-line').textContent = String(C.loading ?? 'Blowing up the balloons…').replace(/\{name\}/g, name).replace(/\{from\}/g, String(C.from || '').trim());
    if (!window.fetch || !window.Blob || !window.URL || !URL.createObjectURL) return;

    // how far along: bytes in over bytes in all, where a file not yet started counts at a guess of its size
    const items = filesOf(C).map(src => ({ src, size: GUESS[ext(src)] || 4e4, got: 0 })), fonts = { size: 1.5e5, got: 0 }, all = [...items, fonts];
    let goal = 0, shown = 0, prev = 0;
    const count = () => {
      let size = 0, got = 0;
      all.forEach(it => { size += it.size; got += Math.min(it.got, it.size); });
      goal = Math.max(goal, size ? got / size : 1);
    };
    const paint = t => {   // the bar glides after the bytes, and never goes back
      if (loader.classList.contains('done')) return;
      const dt = prev ? Math.min(.1, (t - prev) / 1000) : .016;
      prev = t;
      shown += (goal - shown) * Math.min(1, dt * 6);
      if (goal - shown < .002) shown = goal;
      loader.style.setProperty('--p', shown.toFixed(4));
      const n = Math.floor(shown * 100);
      pc.textContent = n + '%';
      bar.setAttribute('aria-valuenow', n);
      requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);

    const ctl = window.AbortController ? new AbortController() : null;
    const one = async it => {
      try {
        const res = await fetch(it.src, ctl ? { signal: ctl.signal } : {});
        if (!res.ok) return;
        const n = +res.headers.get('content-length');
        if (n > 0) { it.size = n; count(); }
        const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        const type = !ct || ct === 'application/octet-stream' ? TYPES[ext(it.src)] || ct : ct;
        let blob;
        if (res.body && res.body.getReader) {
          const rd = res.body.getReader(), parts = [];
          for (;;) {
            const { done, value } = await rd.read();
            if (done) break;
            parts.push(value);
            it.got += value.length;
            if (it.got > it.size) it.size = it.got;
            count();
          }
          blob = new Blob(parts, { type });
        } else blob = new Blob([await res.blob()], { type });
        if (!/^(image|video)\//.test(type)) return;   // a Lottie animation, say: fetched, so the browser has it to hand
        const url = URL.createObjectURL(blob);
        if (type.startsWith('image/')) {   // a picture the browser can show (a HEIC photo isn't, on most)? Unpack it now
          const im = new Image();
          const ok = await new Promise(r => { im.onload = () => r(true); im.onerror = () => r(false); im.src = url; });
          if (!ok) { URL.revokeObjectURL(url); return; }
          if (im.decode) await im.decode().catch(() => {});
        }
        BLOB.set(it.src, url);
        ORIG.set(url, it.src);
      } catch (e) {
        // not fetched: the page loads it itself
      } finally {
        it.got = it.size;
        count();
      }
    };
    let next = 0;
    const lane = async () => { while (next < items.length) await one(items[next++]); };
    const files = Promise.all(Array.from({ length: Math.min(6, items.length) }, lane));

    // the fonts: once their stylesheet is in, each face the page uses (and no waiting forever on a font service that's blocked)
    const link = document.querySelector('link[href*="fonts.googleapis"]');
    const faces = (async () => {
      if (link && !link.dataset.done) await new Promise(r => { link.addEventListener('load', r); link.addEventListener('error', r); });
      if (document.fonts && document.fonts.load) await Promise.all(FACES.map(f => document.fonts.load(f).catch(() => {})));
    })();
    // they wait for the pictures, but once those are all in, a slow font service gets only a moment more
    const ready = Promise.race([faces, files.then(() => wait(1500))]).then(() => files).then(() => { fonts.got = fonts.size; count(); });

    // on a slow connection, a way in after a while: what has arrived is used, and the rest loads with the page
    const late = setTimeout(() => { skip.hidden = false; }, 15000);
    const skipped = new Promise(r => skip.addEventListener('click', () => { shown = goal = 1; r(); }));
    await Promise.race([ready, skipped]);
    clearTimeout(late);
    if (ctl) ctl.abort();
    goal = 1;
    while (shown < 1) await wait(40);   // the bar reaches the end
    await wait(150);
  }

  function reveal() {
    if (!loader) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {   // once the page under it has been drawn
      loader.classList.add('done');
      setTimeout(() => loader.remove(), 1400);
    }));
  }

  if (!C || !Array.isArray(C.memories)) fail();
  else {
    load(C).catch(err => console.error(err)).then(() => {
      try { run(C); } catch (err) { console.error(err); fail(); return; }
      reveal();
    });
  }

  function run(C) {
    const doc = document.documentElement;
    const worldEl = document.getElementById('world');
    const dotsEl = document.getElementById('dots');
    const fsBtn = document.getElementById('fs');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const NAME = String(C.name || '').trim() || 'you';
    const FROM = String(C.from || '').trim();
    const fill = s => String(s ?? '').replace(/\{name\}/g, NAME).replace(/\{from\}/g, FROM);
    const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
    const lerp = (a, b, t) => a + (b - a) * t;
    const ease = t => t * t * (3 - 2 * t);
    const ratio = r => { const [a, b] = String(r).split(/[/:x]/).map(Number); const n = b ? a / b : a; return n > 0 ? clamp(n, .4, 2.5).toFixed(4) : '.8'; };
    let seed = 1;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

    document.title = fill(C.title || 'For {name}');

    /* ── drawings ─────────────────────────────────────────── */
    const SPRITE = `<svg class="sprite" aria-hidden="true" focusable="false"><defs>
      <clipPath id="blnc"><ellipse cx="60" cy="62" rx="50" ry="58"/></clipPath>
      <symbol id="bln" viewBox="0 0 120 150">
        <g clip-path="url(#blnc)">
          <rect width="120" height="124" style="fill:var(--c)"/>
          <rect width="120" height="124" fill="#3a2b45" opacity=".16"/>
          <ellipse cx="53" cy="55" rx="47" ry="55" style="fill:var(--c)"/>
        </g>
        <ellipse cx="38" cy="36" rx="9" ry="17" fill="#fff" opacity=".55" transform="rotate(26 38 36)"/>
        <path d="M53 118h14l-4 9h-6z" style="fill:var(--c)"/>
        <path d="M53 118h14l-4 9h-6z" fill="#3a2b45" opacity=".14"/>
      </symbol></defs></svg>`;

    // balloons carrying a sealed envelope (first screen)
    const GIFT = `<svg viewBox="0 0 400 560" aria-hidden="true" focusable="false">
      <g fill="none" stroke="#3a2b45" stroke-opacity=".38" stroke-width="2">
        <path d="M251 166C248 250 205 320 200 390"/><path d="M123 194C128 270 190 330 200 390"/>
        <path d="M296 254C290 310 215 350 200 390"/><path d="M180 277C182 320 198 350 200 390"/>
      </g>
      <use href="#bln" x="176" y="6" width="150" height="187.5" style="--c:#ffe09a" transform="rotate(10 251 166)"/>
      <use href="#bln" x="48" y="34" width="150" height="187.5" style="--c:#f7b6c8" transform="rotate(-12 123 194)"/>
      <use href="#bln" x="232" y="118" width="128" height="160" style="--c:#b8e8d2" transform="rotate(16 296 254)"/>
      <use href="#bln" x="110" y="128" width="140" height="175" style="--c:#cbb8f0" transform="rotate(-5 180 277)"/>
      <g transform="rotate(-5 200 452)">
        <rect x="112" y="393" width="176" height="118" rx="10" fill="#fbd3df"/>
        <path d="M112 503L186 447Q200 437 214 447L288 503" fill="none" stroke="#efa9bf" stroke-width="2.5"/>
        <path d="M114 398L190 457Q200 465 210 457L286 398Z" fill="#f7c1d1"/>
        <path d="M112 455H288V501Q288 511 278 511H122Q112 511 112 501Z" fill="#3a2b45" opacity=".05"/>
        <path d="M0 6C-10-2-8-12-2-11C0-11 0-9 0-8C0-9 0-11 2-11C8-12 10-2 0 6Z" transform="translate(200 452) scale(1.7)" fill="#d9416f"/>
      </g>
      <g fill="#d9416f">
        <ellipse cx="187" cy="390" rx="13" ry="7" transform="rotate(-22 187 390)"/>
        <ellipse cx="213" cy="390" rx="13" ry="7" transform="rotate(22 213 390)"/>
        <circle cx="200" cy="392" r="5.5"/>
      </g>
    </svg>`;

    // the opened envelope behind the letter
    const ENVELOPE = `<svg viewBox="0 0 300 230" aria-hidden="true" focusable="false">
      <path d="M8 86L150 6L292 86Z" fill="#f6b9cb"/>
      <rect x="8" y="84" width="284" height="140" rx="10" fill="#f9c8d6"/>
      <path d="M8 92L150 170L292 92V214Q292 224 282 224H18Q8 224 8 214Z" fill="#fcd7e1"/>
      <path d="M8 224L128 152M292 224L172 152" stroke="#f3b0c4" stroke-width="2.5"/>
      <path d="M150 170L292 92V214Q292 224 282 224H150Z" fill="#3a2b45" opacity=".05"/>
    </svg>`;

    // a little postage stamp with a cake on it
    const STAMP = (() => {
      let holes = '';
      for (let x = 4; x <= 60; x += 8) holes += `<circle cx="${x}" cy="0" r="3"/><circle cx="${x}" cy="78" r="3"/>`;
      for (let y = 6; y <= 72; y += 8) holes += `<circle cx="0" cy="${y}" r="3"/><circle cx="64" cy="${y}" r="3"/>`;
      return `<svg viewBox="0 0 64 78" aria-hidden="true" focusable="false">
        <rect width="64" height="78" fill="#fff"/><g fill="#fffaf6">${holes}</g>
        <rect x="6" y="6" width="52" height="66" rx="2" fill="#fde3ec"/>
        <rect x="13" y="57" width="38" height="3" rx="1.5" fill="#e7afc2"/>
        <rect x="16" y="42" width="32" height="15" rx="3" fill="#ffd9a6"/>
        <rect x="21" y="31" width="22" height="12" rx="3" fill="#f7b6c8"/>
        <path d="M16 46q4 4 8 0t8 0t8 0t8 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        <rect x="30.5" y="21" width="3" height="10" rx="1" fill="#cbb8f0"/>
        <path d="M32 13c3 4 3.5 6.5 0 8c-3.5-1.5-3-4 0-8z" fill="#ffb15c"/>
      </svg>`;
    })();

    const CHEVRON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const DOODLE = '<svg class="doodle" viewBox="0 0 48 40" aria-hidden="true"><path d="M24 36C10 26 4 18 6 11C8 4 17 3 21 9C22 11 23 12 24 14C26 9 30 4 37 5C45 7 44 18 34 27C31 30 27 33 24 36Z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    /* ── screens ──────────────────────────────────────────── */
    const DAWN = ['#e8d8f6', '#f9d2e1', '#ffe5d1'];
    const DUSK = ['#8a86c7', '#c6a4d6', '#f5c1c8'];
    const DAY = [
      ['#fbd6e3', '#ffe2d2', '#fff1d7'],
      ['#ffe4cf', '#fff0d3', '#e5f4e8'],
      ['#d6ebf7', '#e7f4ed', '#fff2dd'],
      ['#dcd8f5', '#f6dbea', '#ffe4d5'],
      ['#fadfeb', '#f0e3f7', '#dbeef5']
    ];

    // A memory told in panels becomes a run of screens, one per panel, like a comic strip.
    // Each panel brings its own picture and words; only the first shows the title and the date.
    const NOPIC = { scene: null, clip: null, cutouts: null, focus: null, alt: null, ratio: null, label: null };
    // A ride is a run of screens as well: one for each place along its road, then one for the signpost at the end.
    const NIGHT = ['#3b3870', '#5d4f8c', '#8d6fa6'];
    const told = C.memories.filter(Boolean).flatMap((m, mi) => {   // mi: which memory this is, counting from 0
      const places = (Array.isArray(m.ride) ? m.ride : []).map(p => typeof p === 'string' ? { name: p } : p).filter(p => p && (p.name || p.picture));
      if (places.length) return [...places, null].map((p, j) => ({ ...m, ...NOPIC, alt: m.alt, panels: null, ride: places, at: j, cont: j > 0, mi }));
      const panels = Array.isArray(m.panels) ? m.panels.filter(Boolean) : [];
      if (!panels.length) return [{ ...m, ride: null, mi }];
      return panels.map((p, j) => ({ ...m, ...NOPIC, ...(j ? { when: null } : {}), ...p, panels: null, ride: null, part: j + 1, parts: panels.length, cont: j > 0 && !p.title, mi }));
    });
    const mems = told.map((m, i) => {
      const cutouts = (Array.isArray(m.cutouts) ? m.cutouts : []).map(c => typeof c === 'string' ? { src: c } : c || {}).filter(c => c.src);
      const kind = m.ride ? 'ride' : m.scene ? 'scene' : m.clip ? 'clip' : cutouts.length ? 'cutout' : 'plain';
      const side = m.note === 'left' || m.note === 'right' ? m.note : (kind === 'ride' || i % 2 === 0 ? 'left' : 'right');
      const sky = Array.isArray(m.sky) && m.sky.length === 3 ? m.sky : kind === 'ride' ? NIGHT : DAY[i % DAY.length];
      const here = kind === 'ride' ? m.ride[m.at] : null;   // the place this screen stops at; none on a ride's last screen
      const label = (fill(m.title) || 'Memory ' + (i + 1)) + (kind === 'ride' ? ': ' + (here ? fill(here.name) || 'Stop ' + (m.at + 1) : fill(m.end) || 'The end of the road')
        : m.parts > 1 ? ` (${m.part} of ${m.parts})` : '');
      return { kind, m, cutouts, side, sky, id: 'memory-' + (i + 1), label, cont: !!m.cont };
    });
    // the road so far: a little map of the years between the first screen and the memories
    const road = C.road && typeof C.road === 'object' ? C.road : null;
    // Our photos, after the memories: shuffled afresh on every visit, then hung two to a screen. Over these
    // screens the night sky brightens into sunrise (dawn runs from 0 on the first of them to 1 on the last).
    const pics = (Array.isArray(C.photos) ? C.photos : []).map(p => typeof p === 'string' ? { src: p } : p || {}).filter(p => p.src).map((p, n) => ({ ...p, n }));
    for (let i = pics.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pics[i], pics[j]] = [pics[j], pics[i]]; }
    const PN = Math.ceil(pics.length / 2);
    const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const mixHex = (a, b, t) => '#' + hex(a).map((x, i) => Math.round(lerp(x, hex(b)[i], t)).toString(16).padStart(2, '0')).join('');
    const SUNRISE = [['#45417d', '#735d9d', '#cf94ae'], ['#8d88cf', '#e4a7c5', '#ffc9a7'], ['#a8cdf0', '#ffdccb', '#ffe7a6']];   // before dawn, dawn, sunrise
    const sunrise = t => { const u = clamp(t) * 2, i = Math.min(1, Math.floor(u)); return SUNRISE[i].map((c, j) => mixHex(c, SUNRISE[i + 1][j], u - i)); };
    const photoScreens = Array.from({ length: PN }, (_, j) => {
      const dawn = PN > 1 ? j / (PN - 1) : 1;
      return { kind: 'photos', id: 'photos-' + (j + 1), label: 'Photos' + (PN > 1 ? ` (${j + 1} of ${PN})` : ''), pics: pics.slice(2 * j, 2 * j + 2), pj: j, dawn, sky: sunrise(dawn), cont: j > 0 };
    });
    const S = [
      { kind: 'intro', id: 'intro', label: 'Start', sky: DAWN },
      ...(road ? [{ kind: 'road', id: 'road', label: fill(road.title) || 'The road so far', sky: ['#f0dcf3', '#fcd8e2', '#ffead6'] }] : []),
      ...mems,
      ...photoScreens,
      { kind: 'letter', id: 'letter', label: 'A letter for you', sky: DUSK }
    ];
    const N = S.length;
    S.forEach((s, k) => {
      const t = k / (N - 1);
      s.k = k;
      s.sunX = 78 - 60 * t;                       // the sun crosses the sky as the day goes by
      s.sunY = 64 - 50 * Math.sin(Math.PI * t);
      s.night = s.kind === 'letter' || s.kind === 'ride' ? 1 : 0;
      s.stars = s.kind === 'intro' ? .55 : s.night;
      s.bank = { intro: 0, road: 5, cutout: 1, plain: 0, clip: 3, scene: 11, ride: 16, photos: 10, letter: 2 }[s.kind];
      s.lift = s.kind === 'intro' ? 46 : s.kind === 'scene' ? 4 : 8;
      if (s.kind === 'photos') {   // the stars fade, and the sun comes up between the photos
        s.night = 1 - s.dawn;
        s.stars = .9 * clamp(1 - s.dawn * 1.35);
        s.sunX = 50;
        s.sunY = lerp(118, 58, ease(s.dawn));
      }
    });
    const photoSs = S.filter(s => s.kind === 'photos');
    S.forEach(s => { if (s.dawn == null) s.dawn = photoSs.length && s.k > photoSs[0].k ? 1 : 0; });

    const other = side => side === 'left' ? 'right' : 'left';
    const mediaHTML = (src, alt, preload = 'auto') => {   // preload 'metadata': a video fetches only its size and first frame until it plays
      const o = orig(src), x = ext(o), u = esc(asset(o)), label = alt ? ` aria-label="${esc(alt)}"` : '';   // its copy in memory, if the loader made one
      if (['mp4', 'webm', 'm4v', 'mov'].includes(x)) return `<video src="${u}" muted loop playsinline preload="${preload}"${label}></video>`;
      if (x === 'json') return `<div class="lottie" data-src="${u}" role="img"${label}></div>`;
      return `<img src="${u}" alt="${esc(alt)}" decoding="async" draggable="false">`;
    };
    const backHTML = s => {
      const m = s.m;
      if (s.kind === 'scene') return `<div class="full" style="--focus:${esc(m.focus || '50% 50%')}"><div class="kb">${mediaHTML(m.scene, m.alt)}</div></div>`;
      if (s.kind === 'clip') return `<figure class="polaroid ${other(s.side)}"${m.ratio ? ` style="--ar:${ratio(m.ratio)}"` : ''}><span class="tape" aria-hidden="true"></span><div class="media">${mediaHTML(m.clip, m.alt)}</div>${m.label ? `<figcaption>${esc(fill(m.label))}</figcaption>` : DOODLE}</figure>`;
      if (s.kind === 'cutout') return `<div class="cast ${other(s.side)}" style="--n:${s.cutouts.length}">${s.cutouts.map((c, i) => `<img class="actor" src="${esc(asset(c.src))}" alt="${esc(c.alt)}" style="--i:${i};--sz:${clamp(+c.size || 1, .3, 1.5)}" decoding="async" draggable="false">`).join('')}</div>`;
      return '';
    };
    // a later panel of the same memory carries on without repeating the title (screen readers still hear it)
    const noteHTML = s => `<article class="note ${s.side}${s.cont ? ' cont' : ''}"><span class="tape" aria-hidden="true"></span>
      <h2 class="${s.cont ? 'sr' : 'rv'}" id="${s.id}-t">${esc(s.cont ? s.label : fill(s.m.title))}</h2>
      ${s.m.text ? `<p class="txt rv" style="--rv:1">${esc(fill(s.m.text))}</p>` : ''}
      ${s.m.when ? `<p class="when rv" style="--rv:2">${esc(fill(s.m.when))}</p>` : ''}</article>`;

    // the letter, split into letters so it can write itself
    const lines = (Array.isArray(C.letter) ? C.letter : [C.letter]).filter(Boolean).map(fill);
    const L = (() => {
      const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
      const split = w => seg ? Array.from(seg.segment(w), x => x.segment) : Array.from(w);
      // Latin-script words (with dashes, curly quotes and ellipses) write a letter at a time
      const latin = w => Array.from(w).every(ch => { const c = ch.codePointAt(0); return (c > 0x20 && c < 0x250) || (c >= 0x2010 && c <= 0x2027); });
      const STEP = 20;
      let t = 0, html = '';
      for (const line of lines) {
        const words = line.split(/\s+/).filter(Boolean).map(word => {
          let inner;
          if (latin(word)) {
            inner = split(word).map(ch => {
              const span = `<span class="ch" style="--t:${t}">${esc(ch)}</span>`;
              t += /[.,!?;:]/.test(ch) ? STEP + 170 : STEP;
              return span;
            }).join('');
          } else {
            // other scripts and emoji appear a word at a time so their letters stay joined
            inner = `<span class="ch" style="--t:${t}">${esc(word)}</span>`;
            t += STEP * Math.max(3, split(word).length);
          }
          t += STEP;
          return `<span class="w">${inner}</span>`;
        });
        html += `<p>${words.join(' ')}</p>`;
        t += 380;
      }
      return { html, total: t, plain: lines.map(l => `<p>${esc(l)}</p>`).join('') };
    })();
    const HBT = L.total + 300;

    seed = 41;
    const HUES = ['#f7b6c8', '#ffe09a', '#cbb8f0', '#b8e8d2', '#ffc9a8', '#bfe0f7'];
    let risers = '';
    for (let k = 0; k < 9; k++) {
      risers += `<svg class="rb" viewBox="0 0 120 262" aria-hidden="true" focusable="false" style="--x:${(3 + k * 10.6 + rnd() * 4).toFixed(1)}%;--w:${(52 + rnd() * 46).toFixed(0)}px;--t:${(13 + rnd() * 9).toFixed(1)}s;--dl:${((k % 3) * 1.7 + rnd() * 2.2).toFixed(2)}s"><use href="#bln" width="120" height="150" style="--c:${HUES[k % HUES.length]}"/><path d="M60 127c-9 30 9 62 0 96s8 30 0 38" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/></svg>`;
    }

    const intro = C.intro || {};
    const introHTML = `
      <div class="layer back"><div class="gift">${GIFT}</div></div>
      <div class="layer front">
        <div class="hello-wrap">
          <h1 class="hello rv" id="intro-t">${esc(fill(intro.hello || 'Hey {name},'))}</h1>
          ${intro.line ? `<p class="lede rv" style="--rv:1">${esc(fill(intro.line))}</p>` : ''}
          ${C.sample ? '<p class="sample rv" style="--rv:2">Sample memories and art. Swap in your own in content.js.</p>' : ''}
        </div>
        <div class="hint"><p class="rv" style="--rv:3"><span class="mouse">Scroll down, slowly</span><span class="touch">Swipe up, slowly</span>${CHEVRON}</p></div>
      </div>`;

    const letterHTML = `
      <div class="layer back"><div class="rise">${risers}</div></div>
      <div class="layer front">
        <div class="lwrap">
          <div class="envelope">${ENVELOPE}</div>
          <article class="card" aria-labelledby="letter-t">
            <h2 class="sr" id="letter-t">A letter for ${esc(NAME)}</h2>
            <div class="ink" aria-hidden="true"><div class="stamp">${STAMP}</div>${L.html}</div>
            <div class="sr">${L.plain}</div>
            <p class="hb" style="--hbt:${HBT}">${esc(fill(C.wish || 'Happy Birthday, {name}!'))}</p>
            <div class="foot">
              <p class="sign" style="--hbt:${HBT}">${esc(fill(C.signoff || 'With love,'))}${FROM ? '<br>' + esc(FROM) : ''}</p>
              <button class="again" type="button">${UP}Back to the start</button>
            </div>
          </article>
        </div>
      </div>`;

    /* ── the road so far ──────────────────────────────────── */
    // A little paper map, 800 × 720 map units. The road comes up out of its bottom-left corner, winds past
    // a stop for some of the memories, and runs off into the mist at the top right, past a signpost.
    const SEGS = [[60, 760, 80, 680, 140, 600, 210, 592], [210, 592, 330, 578, 560, 566, 584, 470], [584, 470, 604, 388, 430, 316, 250, 302],
      [250, 302, 120, 292, 120, 170, 300, 150], [300, 150, 420, 136, 520, 132, 620, 120], [620, 120, 700, 110, 760, 84, 830, 50]];
    const ROAD_D = `M${SEGS[0][0]} ${SEGS[0][1]}` + SEGS.map(g => 'C' + g.slice(2).join(' ')).join('');
    const track = [[SEGS[0][0], SEGS[0][1], 0]];   // points along the road, each with how far along it is
    SEGS.forEach(([x0, y0, x1, y1, x2, y2, x3, y3]) => {
      for (let i = 1; i <= 60; i++) {
        const t = i / 60, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t, p = track[track.length - 1];
        const x = a * x0 + b * x1 + c * x2 + d * x3, y = a * y0 + b * y1 + c * y2 + d * y3;
        track.push([x, y, p[2] + Math.hypot(x - p[0], y - p[1])]);
      }
    });
    const LEN = track[track.length - 1][2];
    const along = f => {
      const s = clamp(f) * LEN, i = Math.max(1, track.findIndex(p => p[2] >= s)), p = track[i - 1], q = track[i];
      return [lerp(p[0], q[0], (s - p[2]) / (q[2] - p[2] || 1)), lerp(p[1], q[1], (s - p[2]) / (q[2] - p[2] || 1))];
    };
    // The road draws itself in 2.6 s, easing in and out like cubic-bezier(.5, 0, .3, 1) in the CSS.
    // reach(f) is the moment it gets a fraction f of the way, so each stop pops up as the road arrives.
    const reach = f => {
      const bz = (u, p1, p2) => 3 * (1 - u) * (1 - u) * u * p1 + 3 * (1 - u) * u * u * p2 + u * u * u;
      let lo = 0, hi = 1;
      for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (bz(mid, 0, 1) < f) lo = mid; else hi = mid; }
      return .35 + 2.6 * bz(lo, .5, .3);
    };
    const stops = road && Array.isArray(road.stops) ? road.stops.filter(Boolean) : [];
    const stopAt = i => stops.length < 2 ? .34 : lerp(.1252, .5541, i / (stops.length - 1));   // the stops share the first half of the road
    const PINS = [['#ffd36e', '#fff3cf'], ['#8fd8b5', '#e2f5ea'], ['#bba6ee', '#efe8fb'], ['#f7a3bc', '#fde6ee']];

    const MIST = '<circle cx="668" cy="126" r="15"/><circle cx="694" cy="106" r="26"/><circle cx="694" cy="136" r="14"/><circle cx="728" cy="120" r="30"/><circle cx="752" cy="84" r="40"/><circle cx="722" cy="58" r="26"/><circle cx="772" cy="28" r="40"/><circle cx="800" cy="70" r="54"/><circle cx="806" cy="140" r="36"/>';
    const MAP = `<svg viewBox="0 0 800 720" aria-hidden="true" focusable="false"><defs>
      <path id="rd-path" d="${ROAD_D}"/>
      <mask id="rd-mask" maskUnits="userSpaceOnUse" x="-60" y="-60" width="920" height="880"><path class="rd-draw" d="${ROAD_D}" fill="none" stroke="#fff" stroke-width="84" pathLength="1" stroke-dasharray="1 2" stroke-dashoffset="1"/></mask>
      <linearGradient id="rd-hill" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#ece3f7"/><stop offset="1" stop-color="#ece3f7" stop-opacity="0"/></linearGradient>
      <linearGradient id="rd-hill2" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#e3d7f1"/><stop offset="1" stop-color="#e3d7f1" stop-opacity="0"/></linearGradient>
      <radialGradient id="rd-fog"><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <g id="rd-tree"><ellipse cx="3" cy="1" rx="19" ry="5" fill="#4a2f5c" opacity=".08"/><rect x="-3.5" y="-18" width="7" height="19" rx="3" fill="#d2ab86"/><circle cy="-35" r="19" fill="#a6d9b5"/><circle cx="-7" cy="-41" r="8" fill="#c7ebd0"/></g>
      <g id="rd-bush"><ellipse cx="2" cy="1" rx="17" ry="4" fill="#4a2f5c" opacity=".07"/><circle cx="-8" cy="-7" r="9" fill="#b7e1c2"/><circle cx="6" cy="-10" r="11" fill="#a6d9b5"/><circle cx="3" cy="-14" r="4.5" fill="#cdeed5"/></g>
      <g id="rd-fl"><circle r="3.4" fill="#f7b6c8"/><circle cx="9" cy="4" r="3" fill="#cbb8f0"/><circle cx="4" cy="-7" r="2.8" fill="#f7b6c8"/><g fill="#ffe09a"><circle r="1.3"/><circle cx="9" cy="4" r="1.1"/><circle cx="4" cy="-7" r="1.1"/></g></g>
      <path id="rd-spark" d="M0 -9L2.2 -2.2L9 0L2.2 2.2L0 9L-2.2 2.2L-9 0L-2.2 -2.2Z"/>
    </defs>
    <rect x="12" y="12" width="776" height="696" rx="16" fill="none" stroke="#ecdacb" stroke-width="3.2" stroke-dasharray="0 11" stroke-linecap="round"/>
    <path d="M110 150C150 104 200 92 252 112C292 74 352 60 412 90C462 60 532 54 592 92C632 76 682 82 712 112L720 168H110Z" fill="url(#rd-hill)"/>
    <path d="M190 160C230 126 280 120 322 138C372 108 442 104 492 132C532 116 582 118 616 140L620 176H190Z" fill="url(#rd-hill2)"/>
    <path d="M424 58q6 -7 12 0q6 -7 12 0M462 44q4.5 -5 9 0q4.5 -5 9 0" fill="none" stroke="#b9a9d2" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="#e9f4e1">
      <path d="M296 424C314 368 410 352 474 380C536 408 540 470 500 512C452 552 342 544 310 502C290 476 288 450 296 424Z"/>
      <path d="M28 384C58 340 140 350 162 400C182 452 152 522 100 534C48 544 18 502 18 452C18 422 20 402 28 384Z"/>
      <path d="M336 624C378 600 522 600 560 630C592 656 562 704 500 708H362C318 702 308 642 336 624Z"/>
      <path d="M380 196C420 174 540 178 562 208C576 238 540 262 480 264C420 264 370 242 380 196Z"/>
    </g>
    <g transform="translate(674 630)">
      <ellipse rx="78" ry="38" fill="#d2e9f6" stroke="#bad8ec" stroke-width="3"/>
      <path d="M-50 -8q18 -8 36 0M8 12q14 -6 28 0" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" opacity=".85"/>
      <ellipse cx="38" cy="-10" rx="13" ry="7" fill="#a6d9b5"/><path d="M38 -10L52 -15V-6Z" fill="#d2e9f6"/><circle cx="33" cy="-13" r="3.2" fill="#f7b6c8"/>
      <g transform="translate(-12 8)"><ellipse rx="10" ry="6.5" fill="#ffe09a"/><circle cx="7" cy="-7" r="5.2" fill="#ffe09a"/><path d="M11.5 -7.5L17 -6L11.5 -4.5Z" fill="#f7a36b"/><circle cx="8.2" cy="-8.4" r="1.1" fill="#3a2b45"/></g>
      <path d="M-72 -12V-34M-64 -18V-46M-56 -16V-32" stroke="#9fd0ac" stroke-width="3" stroke-linecap="round"/>
    </g>
    <use href="#rd-tree" x="58" y="452"/><use href="#rd-tree" x="104" y="484"/><use href="#rd-bush" x="70" y="526"/><use href="#rd-bush" x="50" y="262"/>
    <use href="#rd-tree" x="366" y="470"/><use href="#rd-bush" x="430" y="500"/><use href="#rd-tree" x="462" y="430"/>
    <use href="#rd-tree" x="486" y="236"/><use href="#rd-bush" x="534" y="250"/><use href="#rd-bush" x="668" y="342"/><use href="#rd-tree" x="730" y="396"/>
    <use href="#rd-tree" x="770" y="572"/><use href="#rd-bush" x="584" y="690"/>
    <use href="#rd-fl" x="330" y="648"/><use href="#rd-fl" x="440" y="676"/><use href="#rd-fl" x="262" y="476"/><use href="#rd-fl" x="414" y="232"/><use href="#rd-fl" x="122" y="400"/><use href="#rd-fl" x="700" y="470"/><use href="#rd-fl" x="216" y="680"/>
    <g transform="translate(72 86)">
      <circle r="30" fill="#fff" stroke="#ecdacb" stroke-width="2"/>
      <path d="M0 -24L5 -5L24 0L5 5L0 24L-5 5L-24 0L-5 -5Z" fill="#e6dbf3"/>
      <path d="M0 -24L5 -5H-5Z" fill="#d9416f"/>
      <circle r="3" fill="#3a2b45"/>
    </g>
    <text class="rd-n" x="72" y="46" text-anchor="middle">N</text>
    <g mask="url(#rd-mask)">
      <use href="#rd-path" fill="none" stroke="#d3c5e4" stroke-width="58" stroke-linejoin="round"/>
      <use href="#rd-path" fill="none" stroke="#ece5f5" stroke-width="46" stroke-linejoin="round"/>
      <use href="#rd-path" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="16 16" stroke-linecap="round"/>
    </g>
    <g class="rd-mist">
      <circle cx="770" cy="76" r="130" fill="url(#rd-fog)"/>
      <g fill="#4a2f5c" fill-opacity=".07" transform="translate(6 6)">${MIST}</g>
      <g fill="#fff">${MIST}</g>
    </g>
    <g fill="#ffd36e"><use href="#rd-spark" class="rd-tw" x="704" y="38"/><use href="#rd-spark" class="rd-tw" x="760" y="160" style="--dl:-1.3s"/><use href="#rd-spark" class="rd-tw" x="646" y="70" style="--dl:-2.2s"/></g>
    </svg>`;

    // the road screen is built once the screens are counted, so each stop knows which screen to jump to
    const roadHTML = () => {
      const first = mi => S.findIndex(s => s.m && s.m.mi === mi);
      const items = stops.map((st, i) => {
        const [x, y] = along(stopAt(i)), [ring, tint] = PINS[i % PINS.length];
        const k = first(Math.round(+st.memory) - 1), title = k >= 0 ? fill(S[k].m.title) : '', label = fill(st.label);
        const inner = `<span class="pin" aria-hidden="true"><img src="${esc(asset(iconSrc(st.icon)))}" alt="" draggable="false"></span>${label ? `<span class="lbl b">${esc(label)}</span>` : ''}`;
        const style = `--x:${(x / 8).toFixed(2)}%;--y:${(y / 7.2).toFixed(2)}%;--c:${ring};--t:${tint};--d:${(reach(stopAt(i)) - .04).toFixed(2)}`;
        return `<li style="${style}">${k >= 0
          ? `<button class="stop" type="button" data-go="${k}">${inner}${title ? `<span class="sr">, ${esc(title)}</span>` : ''}</button>`
          : `<span class="stop">${inner}</span>`}</li>`;
      }).join('');
      const years = road.years != null && road.years !== '' && Number.isFinite(+road.years) ? Math.max(0, Math.round(+road.years)) : null;
      const counter = esc(fill(road.counter || 'years of friendship and counting'));
      const next = fill(road.next);
      return `
      <div class="layer front">
        <div class="road-text">
          <h2 class="rv" id="road-t">${esc(fill(road.title || 'The road so far'))}</h2>
          ${road.line ? `<p class="lead rv" style="--rv:1">${esc(fill(road.line))}</p>` : ''}
          ${years === null ? '' : `<p class="count rv" style="--rv:2"><span class="sr">${years} ${counter}</span><span class="num" aria-hidden="true" data-to="${years}">${years}</span><span class="unit" aria-hidden="true">${counter}</span></p>`}
        </div>
      </div>
      <div class="layer back">
        <div class="map-wrap">
          <div class="map">
            <div class="paper">${MAP}</div>
            <span class="tape" aria-hidden="true"></span>
            <ol class="stops">${items}</ol>
            ${next ? `<p class="signpost" style="--d:${reach(.87).toFixed(2)}"><span class="board">${esc(next)}</span></p>` : ''}
          </div>
        </div>
      </div>`;
    };

    /* ── a ride ───────────────────────────────────────────── */
    // One long night road. Unlike the other screens it is not a fixed layer: the whole road lies in the page
    // and scrolls with it, a screen for each place, while the scooter keeps its spot in the window. So the
    // road slides by beneath the wheels and the scooter rides from place to place. The road itself is drawn
    // by fitRide, once the window's size is known. All of it hangs from the ride's first screen.
    const rideHTML = s => {
      const m = s.m, n = m.ride.length, here = m.ride[m.at];
      if (m.at) return `<div class="layer back"></div><div class="layer front"><h2 class="sr" id="${s.id}-t">${esc(s.label)}</h2></div>`;
      const places = m.ride.map(p => `<figure class="place${p.picture ? '' : ' bare'}">${p.picture ? `<img src="${esc(asset(p.picture))}" alt="" decoding="async" draggable="false">` : ''}${p.name ? `<figcaption class="plate">${esc(fill(p.name))}</figcaption>` : ''}</figure>`).join('');
      const end = fill(m.end) || 'The road goes on…';
      return `<div class="layer back"></div>
        <div class="layer front">${noteHTML(s)}
          ${m.alt ? `<p class="sr">${esc(fill(m.alt))}</p>` : ''}${here.name ? `<p class="sr">First: ${esc(fill(here.name))}</p>` : ''}
        </div>
        <div class="ride-world" aria-hidden="true" style="--rn:${n + 1}">
          <svg class="ride-road" focusable="false"></svg>
          ${places}
          <p class="ride-end"><span class="board">${esc(end)}</span></p>
          <div class="cam"><div class="bike"><img src="${esc(asset(m.scooter || 'assets/ride/scooter-front.svg'))}" alt="" draggable="false"></div></div>
        </div>`;
    };

    /* ── our photos: floating islands at sunrise ───────────── */
    // A little floating island, 240 units wide: a hump of grass on top, bands of rock tapering away beneath it,
    // a tree or two, perhaps a waterfall spilling off one edge, and perhaps a post for the fairy lights,
    // on its left (post: -1) or right (post: 1). It returns the drawing, and where the top of the post is.
    function isleSVG(sd, o = {}) {
      seed = sd;
      const r = (a, b) => a + rnd() * (b - a), f1 = q => q.toFixed(1), lip = 96;
      const depth = r(86, 124), tipX = r(104, 136), fallLen = r(130, 190);
      const smooth = pts => pts.map((p, i) => {   // a curve through the points
        if (!i) return `M${f1(p[0])} ${f1(p[1])}`;
        const a = pts[Math.max(0, i - 2)], b = pts[i - 1], c = pts[Math.min(pts.length - 1, i + 1)];
        return `C${f1(b[0] + (p[0] - a[0]) / 6)} ${f1(b[1] + (p[1] - a[1]) / 6)} ${f1(p[0] - (c[0] - b[0]) / 6)} ${f1(p[1] - (c[1] - b[1]) / 6)} ${f1(p[0])} ${f1(p[1])}`;
      }).join('');
      const tops = [10, 46, 84, 120, 156, 194, 230].map((x, i, a) => [x, lip - (i === 0 || i === a.length - 1 ? 3 : r(15, 27) * Math.pow(Math.sin(Math.PI * x / 240), .6))]);
      const ground = x => { const i = clamp(tops.findIndex(p => p[0] >= x), 1, tops.length - 1), a = tops[i - 1], b = tops[i]; return lerp(a[1], b[1], clamp((x - a[0]) / (b[0] - a[0]))) + 2; };
      const rock = [[14, lip], [28, lip + depth * r(.25, .35)], [50, lip + depth * r(.5, .6)], [76, lip + depth * r(.7, .8)], [tipX - r(8, 14), lip + depth * r(.9, .96)], [tipX, lip + depth],
        [tipX + r(8, 16), lip + depth * r(.84, .92)], [166, lip + depth * r(.6, .7)], [194, lip + depth * r(.38, .48)], [214, lip + depth * r(.18, .26)], [226, lip]];
      const rockD = smooth(rock) + 'Z';
      let scallops = '';
      for (let x = 230; x > 10; x -= 22) { const nx = Math.max(10, x - 22); scallops += `Q${f1((x + nx) / 2)} ${f1(lip + r(10, 17))} ${f1(nx)} ${lip}`; }
      const grassD = smooth(tops) + `L230 ${lip}` + scallops + 'Z';
      const band = (k, col) => `<path d="${rockD}" fill="${col}" transform="translate(${f1(tipX)} ${f1(lip + depth)}) scale(${k}) translate(${f1(-tipX)} ${f1(-lip - depth)})"/>`;
      // the post goes near one end, the waterfall near the other, and the trees wherever is left
      const postX = o.post ? (o.post > 0 ? r(190, 202) : r(38, 50)) : null, fallX = o.fall ? (o.fall > 0 ? r(186, 200) : r(40, 54)) : null;
      const free = x => (postX == null || Math.abs(x - postX) > 26) && (fallX == null || Math.abs(x - fallX) > 24);
      let things = '', trees = 0;
      for (const x of [r(58, 84), r(104, 136), r(150, 180)].sort(() => rnd() - .5)) {
        if (!free(x) || trees >= (o.trees ?? 2)) continue;
        const y = ground(x) + 1, kind = rnd();
        if (kind < .55) {   // a round tree, green or in blossom
          const cr = r(15, 21), cy = y - 16 - cr * .8, [c1, c2] = rnd() < .3 ? ['#f5b9cb', '#fcdbe5'] : ['#9ad3ae', '#c2e8cb'];
          things += `<rect x="${f1(x - 3.5)}" y="${f1(y - 18)}" width="7" height="19" rx="3" fill="#d2ab86"/><circle cx="${f1(x)}" cy="${f1(cy)}" r="${f1(cr)}" fill="${c1}"/><circle cx="${f1(x - cr * .36)}" cy="${f1(cy - cr * .32)}" r="${f1(cr * .4)}" fill="${c2}"/>`;
        } else if (kind < .8) {   // a little pine
          const h = r(40, 54);
          things += `<rect x="${f1(x - 3)}" y="${f1(y - 12)}" width="6" height="13" rx="2" fill="#c99d78"/><path d="M${f1(x)} ${f1(y - h)}L${f1(x + 15)} ${f1(y - 9)}H${f1(x - 15)}Z" fill="#7fc39c"/><path d="M${f1(x)} ${f1(y - h)}L${f1(x + 4)} ${f1(y - 9)}H${f1(x - 15)}Z" fill="#9dd6b3"/>`;
        } else {   // a bush
          things += `<circle cx="${f1(x - 8)}" cy="${f1(y - 7)}" r="9" fill="#a9dcb8"/><circle cx="${f1(x + 6)}" cy="${f1(y - 10)}" r="11" fill="#95cfa8"/><circle cx="${f1(x + 3)}" cy="${f1(y - 14)}" r="4.5" fill="#c7ebd0"/>`;
        }
        trees++;
      }
      let flowers = '';
      for (let i = 0; i < 4; i++) {
        const x = r(24, 216);
        if (free(x)) flowers += `<circle cx="${f1(x)}" cy="${f1(ground(x) - 1)}" r="2.6" fill="${['#f7b6c8', '#ffe09a', '#cbb8f0', '#fff'][i]}"/>`;
      }
      let vines = '';
      for (const x of [r(30, 70), r(150, 200)]) if (fallX == null || Math.abs(x - fallX) > 20) vines += `<path d="M${f1(x)} ${lip + 6}q4 14 -2 ${f1(r(18, 30))}q-4 9 3 ${f1(r(10, 16))}" fill="none" stroke="#86c49a" stroke-width="2.6" stroke-linecap="round"/>`;
      let post = '', ax = 0, ay = 0;
      if (postX != null) {
        const y = ground(postX) + 2;
        ax = postX; ay = y - 34;
        post = `<rect x="${f1(postX - 3)}" y="${f1(ay)}" width="6" height="36" rx="2" fill="#c99a74"/><rect x="${f1(postX - 3)}" y="${f1(ay)}" width="2.4" height="36" rx="1.2" fill="#ddb894"/><circle cx="${f1(postX)}" cy="${f1(ay)}" r="4.6" fill="#b98762"/>`;
      }
      let fall = '';
      if (fallX != null) {
        const y = ground(fallX), id = 'wf' + sd, b = lip + fallLen;
        fall = `<linearGradient id="${id}" x1="0" y1="${f1(y)}" x2="0" y2="${f1(b)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#e6f6ff"/><stop offset=".45" stop-color="#cbe7fa" stop-opacity=".9"/><stop offset="1" stop-color="#cbe7fa" stop-opacity="0"/></linearGradient>
          <ellipse cx="${f1(fallX - o.fall * 8)}" cy="${f1(y + 1)}" rx="13" ry="3.6" fill="#cfeaf9"/>
          <path d="M${f1(fallX - 6)} ${f1(y)}H${f1(fallX + 6)}L${f1(fallX + 9)} ${f1(b)}H${f1(fallX - 9)}Z" fill="url(#${id})"/>
          <path class="wf" d="M${f1(fallX - 2.5)} ${f1(y + 4)}V${f1(b - fallLen * .25)}M${f1(fallX + 3)} ${f1(y + 10)}V${f1(b - fallLen * .3)}" stroke="#fff" stroke-opacity=".85" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="9 13"/>
          <g fill="#fff" fill-opacity=".4"><circle cx="${f1(fallX - 8)}" cy="${f1(b - fallLen * .22)}" r="9"/><circle cx="${f1(fallX + 7)}" cy="${f1(b - fallLen * .18)}" r="11"/></g>`;
      }
      const h = Math.ceil(lip + Math.max(depth, fallX != null ? fallLen : 0) + 14);
      const svg = `<svg viewBox="0 0 240 ${h}" aria-hidden="true" focusable="false">
        <g fill="#4a2f5c" fill-opacity=".12" transform="translate(6 8)"><path d="${grassD}"/><path d="${rockD}"/></g>
        <path d="${rockD}" fill="#ebcfba"/>${band(.68, '#d8afab')}${band(.38, '#b995b4')}
        ${vines}<path d="${grassD}" fill="#8ccaa0"/><path d="${smooth(tops)}L230 ${lip - 1}H10Z" fill="#acdfba"/>
        <ellipse cx="${f1(r(70, 100))}" cy="${f1(lip - 14)}" rx="${f1(r(16, 26))}" ry="4" fill="#c4eacf"/>
        ${fall}${things}${flowers}${post}</svg>`;
      return { svg, h, ax, ay };
    }

    // Each photo screen has six islands; the layout picks which to show, and where (see fitPhotos).
    // 0 and 1 hold the fairy lights on the left and right; on a phone 2 and 3 hold a second string lower
    // down; 4 and 5 only float by, where there is room for them.
    const ISLES = [{ post: 1 }, { post: -1 }, { post: 1 }, { post: -1 }, { trees: 1 }, { trees: 1 }];
    photoSs.forEach(s => {
      const odd = s.pj % 2;
      s.isles = ISLES.map((o, i) => isleSVG(300 + s.pj * 10 + i, { ...o, fall: [odd ? 0 : -1, odd ? 1 : 0, -1, 0, odd ? 0 : 1, odd ? -1 : 0][i] }));
    });
    const CAMERA = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="13" width="38" height="27" rx="7" fill="none" stroke="currentColor" stroke-width="3"/><path d="M17 13l3-5h8l3 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="26.5" r="7.5" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
    const photoName = p => p.alt ? fill(p.alt) : 'Photo ' + (p.n + 1);
    const photosHTML = s => `<div class="layer back"></div><div class="layer front"><h2 class="sr" id="${s.id}-t">${esc(s.label)}</h2></div>
      <div class="line" style="--lit:${lerp(.64, 1, s.dawn).toFixed(3)};--sat:${lerp(.74, 1, s.dawn).toFixed(3)}">
        ${s.isles.map(is => `<div class="isle" hidden>${is.svg}</div>`).join('')}
        <svg class="lights" aria-hidden="true" focusable="false"></svg>
        ${s.pics.map(p => `<button class="pf" type="button" data-p="${pics.indexOf(p)}" aria-label="${esc(photoName(p))}. Show it bigger"><span class="pm">${mediaHTML(p.src, '', 'metadata')}</span><span class="peg" aria-hidden="true"></span></button>`).join('')}
      </div>`;

    story.innerHTML = S.map(s => {
      if (s.kind === 'intro') return `<section class="screen intro" id="intro" aria-labelledby="intro-t">${introHTML}</section>`;
      if (s.kind === 'road') return `<section class="screen road" id="road" aria-labelledby="road-t">${roadHTML()}</section>`;
      if (s.kind === 'ride') return `<section class="screen ride" id="${s.id}" aria-labelledby="${s.id}-t">${rideHTML(s)}</section>`;
      if (s.kind === 'photos') return `<section class="screen photos" id="${s.id}" aria-labelledby="${s.id}-t">${photosHTML(s)}</section>`;
      if (s.kind === 'letter') return `<section class="screen letter" id="letter" aria-labelledby="letter-t">${letterHTML}</section>`;
      return `<section class="screen memory ${s.kind}" id="${s.id}" aria-labelledby="${s.id}-t"><div class="layer back">${backHTML(s)}</div><div class="layer front">${noteHTML(s)}</div></section>`;
    }).join('');
    [...story.children].forEach((el, k) => { S[k].el = el; S[k].back = el.querySelector('.back'); S[k].front = el.querySelector('.front'); });

    // the flyer: a character who glides from memory to memory as you scroll
    const flyerSrc = typeof C.flyer === 'string' ? C.flyer : C.flyer && C.flyer.src;
    let flyer = null;
    if (flyerSrc) {
      flyer = document.createElement('div');
      flyer.className = 'flyer';
      flyer.setAttribute('aria-hidden', 'true');
      flyer.innerHTML = mediaHTML(flyerSrc, '');
      story.after(flyer);
    }

    /* ── the world: sky, sun, moon, stars, clouds ─────────── */
    seed = 7;
    let stars = '';
    for (let k = 0; k < 44; k++) {
      const big = rnd() < .3, size = big ? 7 + rnd() * 9 : 2 + rnd() * 3;
      stars += `<b class="star${big ? '' : ' dot'}" style="left:${(rnd() * 100).toFixed(2)}%;top:${(rnd() * 58).toFixed(2)}%;--s:${size.toFixed(1)}px;--d:${(2.2 + rnd() * 3.2).toFixed(2)}s;--dl:${(-rnd() * 5).toFixed(2)}s"></b>`;
    }
    const orbs = [[14, 22], [82, 30], [30, 72], [72, 86]].map(([x, y], k) => `<b class="orb" style="left:${x}%;top:${y}%;animation-delay:${-k * 6}s"></b>`).join('');

    const puffSVG = () => {
      const n = 3 + Math.floor(rnd() * 3);
      let c = '';
      for (let k = 0; k < n; k++) {
        const edge = k === 0 || k === n - 1, r = edge ? 22 + rnd() * 12 : 30 + rnd() * 20;
        c += `<circle cx="${40 + k * 44}" cy="${(90 - r * .55).toFixed(0)}" r="${r.toFixed(0)}"/>`;
      }
      const w = 90 + (n - 1) * 44;
      c += `<rect x="18" y="74" width="${w - 36}" height="30" rx="15"/>`;
      return `<svg viewBox="0 0 ${w} 116" aria-hidden="true"><g fill="#3a2b45" fill-opacity=".1" transform="translate(5 6)">${c}</g><g fill="#fff">${c}</g></svg>`;
    };
    // little clouds sail across the sky; each starts in its own slice of it so they never begin in a heap
    seed = 19;
    let puffs = '';
    const PUFFS = 5;
    for (let k = 0; k < PUFFS; k++) {
      const w = 8 + rnd() * 9, t = 110 + rnd() * 70;
      const x = (k + .25 + rnd() * .5) / PUFFS * 100 - w / 2;   // where it sits at the start, in vw
      const p = (x + w + 2) / (104 + w);                          // how far along its trip that is
      puffs += `<div class="puff" style="--x:${x.toFixed(1)}vw;--y:${(3 + rnd() * 22).toFixed(1)}vh;--w:${w.toFixed(1)}vw;--t:${t.toFixed(0)}s;--dl:${(-p * t).toFixed(1)}s">${puffSVG()}</div>`;
    }

    // three paper layers of cloud along the bottom; their tops are rows of overlapping circles
    const bankSVG = (h, base, r0, r1, sd) => {
      seed = sd;
      let c = '', x = -60;
      while (x < 1680) {
        const r = r0 + rnd() * (r1 - r0);
        c += `<circle cx="${x.toFixed(0)}" cy="${(base + r * .35 + (rnd() - .5) * 16).toFixed(0)}" r="${r.toFixed(0)}"/>`;
        x += r * (.9 + rnd() * .5);
      }
      c += `<rect x="-100" y="${base + 20}" width="1800" height="${h}"/>`;
      return `<svg viewBox="0 0 1600 ${h}" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><g fill="#4a2f5c" fill-opacity=".13" transform="translate(9 7)">${c}</g><g fill="#fff">${c}</g></svg>`;
    };
    const BANKS = [
      { cls: 'far', svg: bankSVG(440, 70, 46, 76, 5), k: .45, rise: 4 },
      { cls: 'mid', svg: bankSVG(330, 84, 60, 98, 9), k: .7, rise: 7 },
      { cls: 'near', svg: bankSVG(220, 104, 78, 128, 13), k: 1, rise: 12 }
    ];

    const skyHTML = S.map(s => `<i style="background-image:var(--noise),linear-gradient(180deg,${esc(s.sky[0])} 0%,${esc(s.sky[1])} 52%,${esc(s.sky[2])} 100%)"></i>`).join('');
    worldEl.innerHTML = `<div class="sky">${skyHTML}</div>${orbs}<div class="stars">${stars}</div><div class="sun"></div><div class="moon"></div><div class="drift">${puffs}</div>`;
    document.body.insertAdjacentHTML('beforeend', BANKS.map(b => `<div class="bank ${b.cls}" aria-hidden="true">${b.svg}</div>`).join('') + SPRITE);

    // While the photos go by, more islands float further off, behind the clouds: two layers of them, drifting
    // past slower the further away they are. Each layer is tall enough to keep some in view all the way through.
    let islesEl = null, isleLayers = [], isleLook = '';
    if (photoSs.length) {
      const DEPTHS = [{ k: .16, w: [8, 12], op: .5, step: 40, bands: [[-6, 20], [30, 60], [74, 92]] }, { k: .36, w: [13, 19], op: .8, step: 33, bands: [[-8, 18], [72, 94]] }];
      seed = 77;
      const spots = DEPTHS.map(d => {
        const out = [];
        for (let y = -26 - d.k * 100 + rnd() * 10, i = 0; y < 96 + PN * d.k * 100; y += d.step * (.8 + rnd() * .4), i++) {
          const [a, b] = d.bands[i % d.bands.length];
          out.push({ x: a + rnd() * (b - a), y, w: d.w[0] + rnd() * (d.w[1] - d.w[0]), fall: rnd() < .4 ? (rnd() < .5 ? -1 : 1) : 0, dl: -rnd() * 9 });
        }
        return out;
      });
      let sd = 600;
      const layers = DEPTHS.map((d, li) => `<div class="d" style="opacity:${d.op}">${spots[li].map(p => `<div class="fi" style="left:${p.x.toFixed(1)}%;top:${p.y.toFixed(1)}vh;width:${p.w.toFixed(1)}vmin;--dl:${p.dl.toFixed(1)}s">${isleSVG(sd++, { fall: p.fall, trees: 2 }).svg}</div>`).join('')}</div>`).join('');
      document.body.insertAdjacentHTML('beforeend', `<div class="isles" aria-hidden="true">${layers}</div>`);
      islesEl = document.querySelector('.isles');
      isleLayers = [...islesEl.children].map((el, i) => ({ el, k: DEPTHS[i].k }));
    }

    const skyEls = [...worldEl.querySelectorAll('.sky i')];
    const sunEl = worldEl.querySelector('.sun'), moonEl = worldEl.querySelector('.moon');
    const starsEl = worldEl.querySelector('.stars'), driftEl = worldEl.querySelector('.drift');
    const bankEls = [...document.querySelectorAll('.bank')];

    dotsEl.innerHTML = S.map(s => `<button type="button" aria-label="${esc(s.label)}"${s.cont ? ' class="cont"' : ''}></button>`).join('');
    dotsEl.style.setProperty('--dw', (N - .375 * S.filter(s => s.cont).length).toFixed(2));   // how many dots' worth of room the column needs
    const dots = [...dotsEl.children];
    dots.forEach((d, k) => d.addEventListener('click', () => go(k)));

    /* ── pictures: frame shape, missing files, Lottie ─────── */
    story.querySelectorAll('.polaroid').forEach(fig => {
      if (fig.style.getPropertyValue('--ar')) return;
      const m = fig.querySelector('.media > img, .media > video');
      if (!m) return;
      const setAR = (w, h) => { if (w && h) fig.style.setProperty('--ar', ratio(w / h)); };
      if (m.tagName === 'VIDEO') m.addEventListener('loadedmetadata', () => setAR(m.videoWidth, m.videoHeight));
      else if (m.complete) setAR(m.naturalWidth, m.naturalHeight);
      else m.addEventListener('load', () => setAR(m.naturalWidth, m.naturalHeight));
    });

    const missing = (el, src) => {
      console.warn('Picture not found:', src);
      const p = document.createElement('p');
      p.className = 'missing';
      p.textContent = 'Picture not found: ' + src;
      el.replaceWith(p);
      refit();
    };
    // A photo may be there under another ending than the one listed (1.jpeg, 1.PNG, or a video, 1.mp4): those are
    // tried in turn. One that isn't in assets/photos at all leaves an empty frame, with the file's name on it.
    const ALTS = ['jpg', 'jpeg', 'png', 'webp', 'JPG', 'JPEG', 'PNG', 'mp4', 'MP4', 'mov', 'MOV', 'webm'];
    const emptyFrame = (el, src) => {
      const b = el.closest('.pf'), pm = el.closest('.pm'), base = String(b.dataset.src || src).replace(/\.[^./]*$/, '');
      const tried = (b.dataset.tried || ext(src)).split(','), next = ALTS.find(x => !tried.includes(x));
      if (!b.dataset.src) b.dataset.src = src;
      if (next) {
        b.dataset.tried = [...tried, next].join(',');
        pm.innerHTML = mediaHTML(base + '.' + next, '', 'metadata');
        const vd = pm.querySelector('video');
        if (vd && b.closest('.is-active')) { vd.muted = true; const pr = vd.play(); if (pr && pr.catch) pr.catch(() => {}); }
        return;
      }
      src = b.dataset.src;
      console.warn('Photo not found:', src);
      b.classList.add('empty');
      b.disabled = true;
      b.setAttribute('aria-label', photoName(pics[+b.dataset.p]) + ' is not here yet');
      el.closest('.pm').innerHTML = `<span class="ph">${CAMERA}<span>${esc(String(src).split('/').pop())}</span></span>`;
    };
    const onError = e => {
      const el = e.target;
      if (el.tagName !== 'IMG' && el.tagName !== 'VIDEO') return;
      const src = orig(el.getAttribute('src'));   // the file's own name, not its copy in memory
      if (el.closest('.pf')) emptyFrame(el, src);
      else missing(el, src);
    };
    story.addEventListener('error', onError, true);
    if (flyer) {
      flyer.addEventListener('error', onError, true);
      flyer.querySelectorAll('video').forEach(vd => { vd.muted = true; vd.autoplay = true; const p = vd.play(); if (p && p.catch) p.catch(() => {}); });
    }

    const lotties = [...document.querySelectorAll('.lottie')];
    if (lotties.length) {
      const sc = document.createElement('script');
      sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js';
      sc.onload = () => lotties.forEach(el => {
        const anim = window.lottie.loadAnimation({ container: el, renderer: 'svg', loop: true, autoplay: false, path: el.dataset.src, rendererSettings: { preserveAspectRatio: 'xMidYMid slice' } });
        el.anim = anim;
        anim.addEventListener('data_failed', () => missing(el, el.dataset.src));
        anim.addEventListener('DOMLoaded', () => {
          const fig = el.closest('.polaroid'), d = anim.animationData;
          if (fig && !fig.style.getPropertyValue('--ar') && d && d.w && d.h) { fig.style.setProperty('--ar', ratio(d.w / d.h)); refit(); }
          if (el.closest('.is-active, .flyer')) anim.play();
        });
      });
      document.head.appendChild(sc);
    }

    /* ── the letter ───────────────────────────────────────── */
    const letterEl = S[N - 1].el, card = letterEl.querySelector('.card');
    let started = false, timers = [];
    function startLetter() {
      if (started) return;
      started = true;
      if (reduce) return finishLetter();
      card.classList.add('writing');
      timers.push(setTimeout(() => letterEl.classList.add('celebrate'), HBT + 600));
      timers.push(setTimeout(finishLetter, HBT + 2600));
    }
    function finishLetter() {
      timers.forEach(clearTimeout);
      timers = [];
      card.classList.add('done');
      letterEl.classList.add('celebrate');
    }
    // a tap on the letter finishes the writing straight away
    card.addEventListener('click', e => { if (!e.target.closest('button') && started && !card.classList.contains('done')) finishLetter(); });
    card.querySelector('.again').addEventListener('click', () => go(0));

    /* ── the road: the years count up each time it comes into view, and each stop jumps to its memory ── */
    const roadS = S.find(s => s.kind === 'road');
    const numEl = roadS && roadS.el.querySelector('.num');
    let countRaf = 0;
    function startCount() {
      if (!numEl) return;
      const to = +numEl.dataset.to;
      cancelAnimationFrame(countRaf);
      numEl.classList.remove('landed');
      if (reduce) { numEl.textContent = to; return; }
      numEl.textContent = '0';
      const t0 = performance.now() + 500, dur = 300 + Math.min(to, 12) * 150;
      const step = now => {
        const p = clamp((now - t0) / dur), n = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (numEl.textContent !== n) numEl.textContent = n;
        if (p < 1) countRaf = requestAnimationFrame(step);
        else numEl.classList.add('landed');
      };
      countRaf = requestAnimationFrame(step);
    }
    if (roadS) roadS.el.querySelectorAll('.stop[data-go]').forEach(b => b.addEventListener('click', () => go(+b.dataset.go)));

    /* ── the photos: a tap shows one big, whole and uncropped; then step through the rest, or swipe ── */
    let lb = null;
    if (photoSs.length) {
      const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
      const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5L8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      lb = document.createElement('dialog');
      lb.className = 'lb';
      lb.setAttribute('aria-label', 'Photo');
      lb.innerHTML = `<figure class="lb-fig"><div class="lb-media"></div></figure>
        <button class="lb-x" type="button" aria-label="Close">${CROSS}</button>
        <button class="lb-go prev" type="button" aria-label="Previous photo">${ARROW}</button>
        <button class="lb-go next" type="button" aria-label="Next photo">${ARROW}</button>`;
      document.body.appendChild(lb);
      const box = lb.querySelector('.lb-media');
      let at = 0, x0 = null, swiped = false;
      const frames = () => [...story.querySelectorAll('.pf:not(:disabled)')];
      const show = i => {
        const fs = frames();
        if (!fs.length) return lb.close();
        at = (i + fs.length) % fs.length;
        const p = pics[+fs[at].dataset.p], shown = fs[at].querySelector('.pm > img, .pm > video');   // the file found, whatever its ending
        box.innerHTML = mediaHTML(shown ? shown.getAttribute('src') : p.src, photoName(p));
        const vd = box.querySelector('video');
        if (vd) { vd.controls = true; vd.muted = true; const pr = vd.play(); if (pr && pr.catch) pr.catch(() => {}); }
        lb.querySelectorAll('.lb-go').forEach(b => { b.hidden = fs.length < 2; });
      };
      story.addEventListener('click', e => {
        const b = e.target.closest('.pf');
        if (!b || b.disabled) return;
        lb.showModal();
        show(frames().indexOf(b));
      });
      lb.querySelector('.lb-x').addEventListener('click', () => lb.close());
      lb.querySelector('.prev').addEventListener('click', () => show(at - 1));
      lb.querySelector('.next').addEventListener('click', () => show(at + 1));
      lb.addEventListener('click', e => { if (e.target === lb && !swiped) lb.close(); });
      lb.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(at + (e.key === 'ArrowLeft' ? -1 : 1)); }
        else if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) e.preventDefault();   // the page stays put behind it
      });
      lb.addEventListener('wheel', e => e.preventDefault(), { passive: false });
      lb.addEventListener('touchmove', e => { if (!e.target.closest('video')) e.preventDefault(); }, { passive: false });
      lb.addEventListener('pointerdown', e => { x0 = e.clientX; swiped = false; });
      lb.addEventListener('pointerup', e => {
        if (x0 === null) return;
        const dx = e.clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 50 && e.pointerType !== 'mouse') { swiped = true; show(at + (dx > 0 ? -1 : 1)); }
      });
      // closing goes back to the screen of the photo last shown, with its frame in focus
      lb.addEventListener('close', () => {
        box.innerHTML = '';
        const f = frames()[at], s = f && S.find(q => q.el.contains(f));
        if (!s) return;
        if (s.k !== Math.round(target)) go(s.k);
        f.focus({ preventScroll: true });
      });
    }

    /* ── the rides: each has its road, its places, the signpost at its end and its scooter ── */
    const BIKE = 300 / 360;   // the scooter picture's shape, width over height
    const rides = S.map((s, k) => s.kind === 'ride' && !s.m.at ? k : -1).filter(k => k >= 0).map(k0 => {
      const world = S[k0].el.querySelector('.ride-world');
      return { k0, n: S[k0].m.ride.length, first: S[k0].side === 'left' ? 1 : -1, world, svg: world.querySelector('.ride-road'), places: [...world.querySelectorAll('.place')],
        end: world.querySelector('.ride-end'), bike: world.querySelector('.bike'), key: '', x: () => 0, stops: [], anchor: 0, bw: 0, bh: 0 };
    });
    const rideOf = k => rides.find(r => k >= r.k0 && k <= r.k0 + r.n);

    /* ── scrolling: the page snaps a screen at a time, and the pictures glide after it ── */
    let H = 1, W = 1, VH = 1, target = 0, v = 0, vel = 0, raf = 0, last = 0, active = -1, want = -1;
    let FW = 0, FH = 0, flyFace = 1, flyFaceT = 1, enterP = reduce ? 1 : 0;   // the flyer's size, which way she faces, how far she has flown in
    let px = 0, py = 0, tpx = 0, tpy = 0, ppx = null, ppy = null;
    const measure = () => { H = S[0].el.offsetHeight || innerHeight; W = innerWidth; VH = innerHeight; };
    const readScroll = () => clamp(scrollY / H, 0, N - 1);

    function damp(cur, to, speed, time, dt) {
      const o = 2 / time, x = o * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
      const ch = cur - to, tmp = (speed + o * ch) * dt;
      return [to + (ch + tmp) * e, (speed - o * tmp) * e];
    }
    function setVis(el, o) {
      if (el._o !== o) { el.style.opacity = o.toFixed(3); el._o = o; }
      const on = o > .003;
      if (el._on !== on) { el.style.visibility = on ? 'visible' : 'hidden'; el._on = on; }
    }
    function playMedia(s, on) {
      s.el.querySelectorAll('video').forEach(vd => {
        if (!on) return vd.pause();
        vd.muted = true;
        const p = vd.play();
        if (p && p.catch) p.catch(() => {});
      });
      s.el.querySelectorAll('.lottie').forEach(el => {
        if (!el.anim) return;
        if (on) el.anim.play(); else el.anim.pause();
      });
    }
    function activate(k) {
      if (k === active) return;
      const prev = S[active];
      if (prev) { prev.el.classList.remove('is-active'); playMedia(prev, false); }
      if (prev && prev.kind === 'road') cancelAnimationFrame(countRaf);
      active = k;
      S[k].el.classList.add('is-active');
      playMedia(S[k], true);
      dots.forEach((d, j) => {
        if (j === k) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
        d.classList.toggle('past', j < k);
      });
      if (S[k].kind === 'letter') startLetter();
      if (S[k].kind === 'road') startCount();
      // on a ride, the place we have pulled up at lights up and shows its name
      rides.forEach(r => {
        r.places.forEach((p, i) => p.classList.toggle('here', k === r.k0 + i));
        r.end.classList.toggle('here', k === r.k0 + r.n);
      });
    }

    function render() {
      const i0 = clamp(Math.floor(v), 0, N - 1), i1 = Math.min(N - 1, i0 + 1);
      const f = clamp(v - i0), e = ease(f), A = S[i0], B = S[i1];
      skyEls.forEach((el, k) => setVis(el, k === i0 ? 1 : k === i1 ? e : 0));
      const night = lerp(A.night, B.night, e);
      sunEl.style.transform = `translate3d(${(lerp(A.sunX, B.sunX, e) * W / 100).toFixed(1)}px,${(lerp(A.sunY, B.sunY, e) * VH / 100).toFixed(1)}px,0)`;
      sunEl.style.opacity = (1 - night).toFixed(3);
      moonEl.style.opacity = night.toFixed(3);
      starsEl.style.opacity = lerp(A.stars, B.stars, e).toFixed(3);
      // between screens the clouds swell up, as if we dip through them
      const swell = reduce ? 0 : Math.sin(Math.PI * f), down = lerp(A.bank, B.bank, e);
      bankEls.forEach((el, k) => { el.style.transform = `translate3d(0,${(down * BANKS[k].k - swell * BANKS[k].rise).toFixed(2)}vh,0)`; });
      driftEl.style.transform = `translate3d(0,${(-swell * 3).toFixed(2)}vh,0)`;
      if (islesEl) {   // the far islands: they come into view with the photos, drift by at their own depths, and catch the sunrise
        const a = photoSs[0].k, b = photoSs[photoSs.length - 1].k, o = clamp(1 - Math.max(a - v, v - b, 0));
        setVis(islesEl, o);
        islesEl.classList.toggle('on', o > 0);   // their waterfalls only run while they can be seen
        if (o > 0) {
          if (!reduce) isleLayers.forEach(L => { L.el.style.transform = `translate3d(0,${(-(v - a) * L.k * 100).toFixed(2)}vh,0)`; });
          const d = lerp(A.dawn, B.dawn, e), look = `brightness(${lerp(.64, 1, d).toFixed(2)}) saturate(${lerp(.74, 1, d).toFixed(2)})`;
          if (look !== isleLook) { islesEl.style.filter = look; isleLook = look; }
        }
      }
      S.forEach((s, k) => {
        const d = v - k, ad = Math.abs(d);
        if (ad > 1.5) {
          if (!s.far) { setVis(s.back, 0); setVis(s.front, 0); s.far = true; }
          return;
        }
        s.far = false;
        setVis(s.back, clamp(1 - ad * 1.25));
        setVis(s.front, clamp(1 - ad * 2.1));
        if (!reduce) {
          const sc = s.kind === 'scene' ? 1 + Math.min(ad, 1) * .07 : 1;
          s.back.style.transform = `translate3d(0,${(-d * s.lift).toFixed(2)}vh,0) scale(${sc.toFixed(4)})`;
          s.front.style.transform = `translate3d(0,${(-d * 12).toFixed(2)}vh,0)`;
        }
      });
      if (ppx !== px || ppy !== py) {
        doc.style.setProperty('--px', px.toFixed(4));
        doc.style.setProperty('--py', py.toFixed(4));
        ppx = px; ppy = py;
      }
      if (flyer && A.fly && B.fly) flyTo(A.fly, B.fly, f, e);
      steer();
      const k = Math.round(v);
      if (Math.abs(v - k) < .14) activate(k);
      doc.classList.toggle('night', night > .5);
    }

    // The scooter keeps its place in the window while the road scrolls by beneath it. Here it steers to stay on
    // the road, leaning into each bend. This follows the page's real position, not the glide of the layers.
    function steer() {
      rides.forEach(r => {
        const top = scrollY - r.k0 * H;
        if (top < -1.5 * H || top > (r.n + 1.5) * H) return;   // out of sight
        const y = clamp(top, 0, r.n * H) + r.anchor, x = r.x(y);
        const lean = reduce ? 0 : clamp((r.x(y + 8) - r.x(y - 8)) * 1.5, -9, 9);
        r.bike.style.transform = `translate3d(${(x - r.bw / 2).toFixed(1)}px,${(r.anchor - r.bh).toFixed(1)}px,0) rotate(${lean.toFixed(2)}deg)`;
      });
    }

    // Between two resting spots she swoops like a swallow, down towards the clouds and up again,
    // facing the way she flies and leaning into the dive.
    function flyTo(a, b, f, e) {
      // On a ride she is on the scooter, so her spot there is unseen (o: 0): she flies down to the scooter and is
      // gone as she lands, and takes off from it again afterwards. She fades late going in, and early coming out.
      const ao = a.o ?? 1, bo = b.o ?? 1;
      let x, y, tilt = 0, op = lerp(ao, bo, bo < ao ? clamp((e - .55) / .4) : clamp(e / .4)), sc = lerp(a.s, b.s, e);
      if (reduce) {
        const near = f < .5 ? a : b;
        x = near.x; y = near.y; flyFaceT = near.face; sc = near.s;
        op = clamp(Math.abs(f - .5) * 2.5) * (near.o ?? 1);   // no flight: she fades out here and in there
      } else {
        const low = Math.min(VH * .78, Math.max(a.y, b.y) + VH * .2);
        const p1 = lerp(a.x, b.x, .2), p2 = lerp(a.x, b.x, .8), u = 1 - e;
        x = u * u * u * a.x + 3 * u * u * e * p1 + 3 * u * e * e * p2 + e * e * e * b.x;
        y = u * u * u * a.y + 3 * u * e * low + e * e * e * b.y;
        const dx = 3 * u * u * (p1 - a.x) + 6 * u * e * (p2 - p1) + 3 * e * e * (b.x - p2);
        const dy = 3 * u * u * (low - a.y) + 3 * e * e * (b.y - low);
        const flying = f > .015 && f < .985;
        flyFaceT = flying && Math.abs(b.x - a.x) > 24 ? Math.sign(b.x - a.x) : f < .5 ? a.face : b.face;
        tilt = clamp(Math.atan2(dy, Math.abs(dx) + 1) * 57.3, -32, 32) * Math.sin(Math.PI * f);
        if (enterP < 1) {   // the first time, she flies in from the left
          const k = ease(enterP);
          x = lerp(-FW, x, k); y = lerp(y + VH * .12, y, k); flyFaceT = 1; tilt = (1 - k) * -12;
        }
        x -= px * 20; y -= py * 12;
      }
      flyer.style.opacity = op.toFixed(3);
      flyer.style.transform = `translate3d(${(x - FW / 2).toFixed(1)}px,${(y - FH / 2).toFixed(1)}px,0) rotate(${(tilt * Math.sign(flyFace)).toFixed(2)}deg) scale(${(sc * flyFace).toFixed(3)},${sc.toFixed(3)})`;
    }

    function tick(now) {
      const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
      last = now;
      [v, vel] = damp(v, target, vel, reduce ? .08 : .34, dt);
      if (fine) {
        const a = 1 - Math.exp(-dt * 5);
        px += (tpx - px) * a;
        py += (tpy - py) * a;
      }
      if (flyer) {
        if (enterP < 1) enterP = Math.min(1, enterP + dt / 1.9);
        flyFace += (flyFaceT - flyFace) * (1 - Math.exp(-dt * (reduce ? 60 : 9)));   // turning round takes a moment
      }
      const moving = Math.abs(target - v) > 4e-4 || Math.abs(vel) > 4e-4 || Math.abs(tpx - px) > 1e-3 || Math.abs(tpy - py) > 1e-3
        || (flyer && (enterP < 1 || Math.abs(flyFaceT - flyFace) > .004));
      if (!moving) { v = target; vel = 0; flyFace = flyFaceT; }
      render();
      raf = moving ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

    function go(k) {
      want = clamp(k, 0, N - 1);
      scrollTo({ top: want * H, behavior: reduce ? 'auto' : 'smooth' });
      if (Math.abs(target - want) < .01) want = -1;   // already there: no scroll will come to say so
    }
    const here = () => want >= 0 ? want : Math.round(target);   // the screen the page is on, or on its way to

    function fitCard() {
      const portrait = W <= VH;
      let fs = portrait ? clamp(W * .047, 16, 22) : clamp(Math.min(W * .0152, VH * .029), 17, 30);
      const room = VH * (portrait ? .8 : .86);
      card.style.setProperty('--fs', fs.toFixed(1) + 'px');
      while (card.offsetHeight > room && fs > 13) {
        fs -= 1;
        card.style.setProperty('--fs', fs.toFixed(1) + 'px');
      }
    }

    // Fit each memory to the window. A note too long for its space gets smaller type (it keeps its width,
    // so the words reflow). On a phone the note sits above the picture, and if they would still meet,
    // the picture is scaled down, just enough.
    function fitScreens() {
      const portrait = W <= VH, gap = 16, margin = Math.max(12, VH * .03);
      doc.classList.add('measuring');   // measure everything at rest, without motion or earlier fitting
      fitRoad(portrait);
      const plan = S.filter(s => s.m && !(s.kind === 'ride' && s.m.at)).map(s => {   // of a ride's screens, only the first has a note
        const note = s.front.querySelector('.note'), pic = s.back.querySelector('.polaroid, .cast');
        const centred = portrait ? s.kind === 'plain' : s.kind !== 'scene';
        const roomFor = n => centred ? VH - 2 * margin - (portrait ? 60 : 0)
          : portrait ? VH * (pic ? .56 : .5) - n.top   // a scene keeps at least half the screen for its picture
          : n.bottom - margin;
        let k = 1;
        note.style.removeProperty('--k');
        let n = note.getBoundingClientRect();
        while (n.height > roomFor(n) && k > .66) {
          k -= .04;
          note.style.setProperty('--k', k.toFixed(2));
          n = note.getBoundingClientRect();
        }
        let pf = 1, box = null, parts = [];
        if (pic) {
          const r = pic.getBoundingClientRect(), o = getComputedStyle(pic).transformOrigin.split(' ');
          const ox = r.left + parseFloat(o[0]), oy = r.top + parseFloat(o[1]);
          box = { l: r.left, t: r.top, r: r.right, b: r.bottom };
          if (pic.classList.contains('cast')) {   // the characters themselves, not their boxes
            pic.querySelectorAll('img').forEach(img => {
              const b = img.getBoundingClientRect(), nw = img.naturalWidth, nh = img.naturalHeight;
              const sc = nw && nh ? Math.min(b.width / nw, b.height / nh) : 0;
              const w = sc ? nw * sc : b.width, h = sc ? nh * sc : b.height, cx = (b.left + b.right) / 2;
              parts.push({ l: cx - w / 2, r: cx + w / 2, t: b.bottom - h, b: b.bottom });
            });
            if (parts.length) box = parts.reduce((c, ib) => ({ l: Math.min(c.l, ib.l), t: Math.min(c.t, ib.t), r: Math.max(c.r, ib.r), b: Math.max(c.b, ib.b) }));
          }
          if (portrait) {
            const clear = n.bottom + gap;
            if (box.t < clear) pf = clamp((oy - clear) / (oy - box.t), .4, 1);
          }
          const fit = a => ({ l: ox + (a.l - ox) * pf, r: ox + (a.r - ox) * pf, t: oy + (a.t - oy) * pf, b: oy + (a.b - oy) * pf });
          if (pf < 1) { box = fit(box); parts = parts.map(fit); }
          if (!parts.length) parts = [box];
        }
        s.noteBox = { l: n.left, t: n.top, r: n.right, b: n.bottom };
        s.picBox = box;
        s.picParts = parts;   // each character on its own, so she can rest in a gap between them
        return [pic, pf];
      });
      fitRide(portrait);   // after the notes: the road keeps clear of the note on a ride's first screen
      fitPhotos(portrait);
      placeFlyer(portrait);
      doc.classList.remove('measuring');
      plan.forEach(([pic, pf]) => {
        if (!pic) return;
        if (pf < .995) pic.style.setProperty('--fit', pf.toFixed(3)); else pic.style.removeProperty('--fit');
      });
    }

    // The road screen. On a phone the map sits under the words. Each stop's name goes on whichever side of
    // its pin keeps it off the road, inside the map, and clear of the other stops and the signpost.
    // Everything here is in map units (the map is 800 wide), so it holds at any size and tilt.
    function fitRoad(portrait) {
      if (!roadS) return;
      const el = roadS.el, mapEl = el.querySelector('.map');
      if (portrait) roadS.back.style.setProperty('--mt', Math.ceil(el.querySelector('.road-text').getBoundingClientRect().bottom + 10) + 'px');
      else roadS.back.style.removeProperty('--mt');
      const u = 800 / (mapEl.offsetWidth || 800);
      const area = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
      const taken = [];
      const sign = el.querySelector('.signpost');
      if (sign) {
        const b = { l: sign.offsetLeft * u, t: sign.offsetTop * u, r: (sign.offsetLeft + sign.offsetWidth) * u, b: (sign.offsetTop + sign.offsetHeight) * u };
        taken.push(b, { l: b.l + (b.r - b.l) * .14, r: b.l + (b.r - b.l) * .32, t: b.b, b: b.b + (b.b - b.t) * 1.5 });   // the board, and its post
      }
      const pins = [...el.querySelectorAll('.stops li')].map(li => {
        const x = parseFloat(li.style.getPropertyValue('--x')) * 8, y = parseFloat(li.style.getPropertyValue('--y')) * 7.2;
        const r = li.querySelector('.stop').offsetWidth * u / 2;
        taken.push({ l: x - r, t: y - r, r: x + r, b: y + r });
        return { li, x, y, r };
      });
      const SIDES = { b: 0, r: 5, br: 7, bl: 7, l: 9, t: 14, tr: 16, tl: 16 };   // below the pin reads best
      pins.forEach(({ li, x, y, r }) => {
        const lbl = li.querySelector('.lbl');
        if (!lbl) return;
        const w = lbl.offsetWidth * u, h = lbl.offsetHeight * u, g = parseFloat(getComputedStyle(lbl).fontSize) * .35 * u, d = r * .6;
        const at = { b: [x - w / 2, y + r + g], t: [x - w / 2, y - r - g - h], r: [x + r + g, y - h / 2], l: [x - r - g - w, y - h / 2],
          br: [x + d, y + d], bl: [x - d - w, y + d], tr: [x + d, y - d - h], tl: [x - d - w, y - d - h] };
        let best = 'b', bestScore = Infinity;
        for (const side in SIDES) {
          const [l, t] = at[side], box = { l, t, r: l + w, b: t + h };
          let score = SIDES[side] + 6 * (Math.max(0, 10 - l) + Math.max(0, 10 - t) + Math.max(0, box.r - 790) + Math.max(0, box.b - 710));
          for (let i = 0; i < track.length; i += 2) {   // the road is 58 wide: keep a little clear of its edge
            const [px, py] = track[i], dd = Math.hypot(Math.max(l - px, 0, px - box.r), Math.max(t - py, 0, py - box.b));
            if (dd < 34) score += 34 - dd;
          }
          taken.forEach(o => { score += area(box, o) / 40; });
          if (score < bestScore) { bestScore = score; best = side; }
        }
        lbl.className = 'lbl ' + best;
        const [l, t] = at[best];
        taken.push({ l, t, r: l + w, b: t + h });
      });
      roadS.blocks = taken;
      // the flyer may cross the road, but she'd rather not rest on it; the end of it, in the mist, is hers to hover over
      roadS.ways = track.filter(([x, y], i) => i % 6 === 0 && x > 0 && x < 800 && y > 0 && y < 720 && !(x > 660 && y < 150));
    }

    // A ride's road, drawn to fit the window. Everything is in pixels of the ride's own world, which is as wide
    // as the window and a screen tall for each place, plus one for the signpost. The road is a wave: by each
    // stop it has swung away from that stop's place, to leave the place room, and there the scooter stands upright.
    function fitRide(portrait) {
      rides.forEach(r => {
        const n = r.n, note = S[r.k0].noteBox;
        const shapes = r.places.map(el => { const im = el.querySelector('img'); return im && im.naturalWidth && im.naturalHeight ? clamp(im.naturalWidth / im.naturalHeight, .5, 2.4) : 1.2; });
        const key = [W, H, portrait, note ? [note.l, note.r].map(Math.round) : '', shapes.map(a => a.toFixed(2))].join('|');
        if (key === r.key) return;   // nothing has changed size since the last time
        r.key = key;

        const bh = portrait ? clamp(Math.min(H * .17, W * .39), 60, 200) : clamp(H * .25, 60, 290), bw = bh * BIKE;   // the scooter
        const rw = bw * (portrait ? .95 : 1.02), anchor = H * (portrait ? .66 : .68);   // the road's width, and how far down the window the wheels meet it
        const c = W / 2, A = W * (portrait ? .175 : .07), pad = clamp(W * .012, 6, 16);
        const side = i => (i % 2 ? -r.first : r.first);   // which side of the road a place is on: 1 right, -1 left
        let x0 = c - r.first * A;
        // where the note sits beside the road, the road keeps to the note's far side
        if (!portrait && note) x0 = r.first > 0 ? Math.max(x0, note.r + pad * 1.6 + rw / 2) : Math.min(x0, note.l - pad * 1.6 - rw / 2);
        const X = i => i ? c - side(i) * A : x0;   // where the road is at each stop
        const roadX = y => { const t = (y - anchor) / H, i = Math.floor(t); return lerp(X(i), X(i + 1), (1 - Math.cos(Math.PI * (t - i))) / 2); };
        const edge = (y, sd) => sd * roadX(y) + rw / 2;   // how far the road reaches towards one side, measured towards that side
        Object.assign(r, { x: roadX, anchor, bw, bh, stops: Array.from({ length: n + 1 }, (_, i) => X(i)) });
        r.bike.style.setProperty('--bw', bw.toFixed(1) + 'px');

        // the places: each stands beside the road at its stop, clear of wherever the road comes nearest as it swings by
        const ml = portrait ? 8 : Math.max(12, W * .02), mr = portrait ? 8 : Math.max(8, W * .01) + 52;   // the dots run down the right edge
        const lim = sd => sd > 0 ? W - mr : -ml;   // the furthest a place may reach on its side
        r.places.forEach((el, i) => {
          const sd = side(i), y = anchor + i * H, ar = shapes[i], plate = el.querySelector('.plate');
          let pw = portrait ? Math.min(W * .5, H * .26 * ar) : Math.min(W * .27, H * .42 * ar);
          const near = Math.max(edge(y - pw / ar, sd), edge(y, sd), edge(y + (plate ? plate.offsetHeight + 12 : 0), sd)) + pad;
          pw = Math.max(40, Math.min(pw, lim(sd) - near));
          el.style.cssText = `--x:${(sd * (near + pw / 2)).toFixed(1)}px;--y:${y.toFixed(1)}px;--pw:${pw.toFixed(1)}px;--ph:${(pw / ar).toFixed(1)}px`;
        });
        // the signpost stands by the road at the last stop, pointing on down it
        {
          const sd = side(n), y = anchor + n * H, near = Math.max(edge(y - bh, sd), edge(y, sd)) + pad * 1.5;
          r.end.classList.toggle('r', sd > 0);
          r.end.classList.toggle('l', sd < 0);
          r.end.style.cssText = `--x:${(sd * near).toFixed(1)}px;--y:${y.toFixed(1)}px;--mw:${Math.max(90, lim(sd) - near - 10).toFixed(0)}px`;
        }

        // the road: it fades in at the top of the first screen, never over the memory before it, and fades away below the signpost, as it runs on
        const hw = (n + 1) * H, top = 0, span = hw - top, id = 'ride' + r.k0, f1 = q => q.toFixed(1);
        let d = '';
        for (let y = top; y <= hw; y += 8) d += (d ? 'L' : 'M') + f1(roadX(y)) + ' ' + y.toFixed(0);
        const stopsAt = [0, .25 * H / span, 1 - .3 * H / span, 1 - .05 * H / span].map(o => o.toFixed(4));
        const paint = (name, col) => `<linearGradient id="${id}-${name}" gradientUnits="userSpaceOnUse" x1="0" y1="${f1(top)}" x2="0" y2="${f1(hw)}"><stop offset="${stopsAt[0]}" stop-color="${col}" stop-opacity="0"/><stop offset="${stopsAt[1]}" stop-color="${col}"/><stop offset="${stopsAt[2]}" stop-color="${col}"/><stop offset="${stopsAt[3]}" stop-color="${col}" stop-opacity="0"/></linearGradient>`;
        // a street lamp half-way between each pair of stops, on the side the road is leaving
        let lamps = '';
        for (let j = -1; j < n; j++) {
          const sd = side(j), y = anchor + (j + .5) * H, bx = sd * (edge(y, sd) + rw * .1), hx = bx - sd * rw * .24, hy = y - rw * .66;
          lamps += `<ellipse cx="${f1(roadX(y) + sd * rw * .16)}" cy="${f1(y)}" rx="${f1(rw * .5)}" ry="${f1(rw * .26)}" fill="url(#${id}-pool)"/>`
            + `<path d="M${f1(bx)} ${f1(y)}V${f1(hy + rw * .1)}Q${f1(bx)} ${f1(hy)} ${f1(hx)} ${f1(hy)}" fill="none" stroke="#2c2757" stroke-width="${f1(Math.max(2, rw * .03))}" stroke-linecap="round"/>`
            + `<circle cx="${f1(hx)}" cy="${f1(hy + rw * .03)}" r="${f1(rw * .42)}" fill="url(#${id}-halo)"/>`
            + `<ellipse cx="${f1(hx)}" cy="${f1(hy + rw * .03)}" rx="${f1(rw * .075)}" ry="${f1(rw * .05)}" fill="#fff6d6"/>`;
        }
        const edgeW = Math.max(3, rw * .045);
        r.svg.setAttribute('width', W);
        r.svg.setAttribute('height', hw);
        r.svg.setAttribute('viewBox', `0 0 ${W} ${hw}`);
        r.svg.innerHTML = `<defs><path id="${id}-p" d="${d}"/>${paint('shade', '#1b1638')}${paint('kerb', '#cfc5f2')}${paint('top', '#6b62a3')}${paint('dash', '#fff1c4')}
          <radialGradient id="${id}-halo"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".7"/><stop offset=".35" stop-color="#ffe9a8" stop-opacity=".22"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
          <radialGradient id="${id}-pool"><stop offset="0" stop-color="#fff0c4" stop-opacity=".5"/><stop offset=".6" stop-color="#fff0c4" stop-opacity=".16"/><stop offset="1" stop-color="#fff0c4" stop-opacity="0"/></radialGradient></defs>
          <g fill="none" stroke-linejoin="round">
            <use href="#${id}-p" transform="translate(${f1(rw * .03)} ${f1(rw * .09)})" stroke="url(#${id}-shade)" stroke-opacity=".3" stroke-width="${f1(rw)}"/>
            <use href="#${id}-p" stroke="url(#${id}-kerb)" stroke-width="${f1(rw)}"/>
            <use href="#${id}-p" stroke="url(#${id}-top)" stroke-width="${f1(rw - 2 * edgeW)}"/>
            <use href="#${id}-p" stroke="url(#${id}-dash)" stroke-width="${f1(Math.max(2.5, rw * .035))}" stroke-dasharray="${f1(rw * .16)} ${f1(rw * .2)}" stroke-linecap="round"/>
          </g>${lamps}`;
      });
      steer();
    }

    // The photo screens, fitted to the window. Each photo hangs from a peg on a string of fairy lights tied to posts
    // on two islands. In a wide window both photos share one string; in a tall one they hang one above the other,
    // each on its own string. Each frame takes its photo's own shape (an upright 9:16 until the photo has loaded).
    // Everything here is in pixels of the screen, as it stands when the page stops there.
    function fitPhotos(portrait) {
      if (!photoSs.length) return;
      const U = Math.min(W, H), m = portrait ? 8 : Math.max(12, W * .015), right = portrait ? W : W - 64;   // the dots run down the right edge
      // the frame for a photo ph tall and ar wide (width over height): a white border, deeper at the bottom
      const frame = (ph, ar) => { const pad = clamp(ph * .028, 5, 14); return { ph, pad, fw: ph * ar + 2 * pad, fh: ph + pad * 4.2 }; };
      // photos side by side at one height: as tall as fits in fh0, frames included, and no wider together than wmax
      const fit = (ars, fh0, wmax) => {
        let ph = fh0 / 1.12;
        ph *= fh0 / frame(ph, 1).fh;
        let fs = ars.map(a => frame(ph, a));
        const w = fs.reduce((t, f) => t + f.fw, 0);
        if (w > wmax) { ph *= (wmax - 2 * fs.length * fs[0].pad) / (w - 2 * fs.length * fs[0].pad); fs = ars.map(a => frame(ph, a)); }
        return fs;
      };
      const iw = portrait ? clamp(U * .36, 110, 300) : clamp(U * .3, 110, 340);   // an island, the ones with posts
      const COLS = ['#fff1c2', '#ffc2d4', '#ffe08a', '#c8f1da', '#dccbff'], f1 = q => q.toFixed(1);
      photoSs.forEach(s => {
        const els = [...s.el.querySelectorAll('.pf')], n = els.length, odd = s.pj % 2 ? -1 : 1;
        const ars = els.map(b => {   // each photo's shape, once it has loaded; very tall or wide ones are trimmed a little
          const md = b.querySelector('.pm > img, .pm > video'), a = md && (md.naturalWidth / md.naturalHeight || md.videoWidth / md.videoHeight);
          return a ? clamp(a, .42, 1) : .5625;
        });
        const key = [W, H, portrait, ...ars.map(a => a.toFixed(3))].join('|');
        if (key === s.fitKey) return;   // nothing has changed size since the last time
        s.fitKey = key;
        // where each of its six islands goes: [x, y] of the top of its post, or of its top middle; null leaves it out
        let fs, pegs, strings, place, deco = iw * .62;
        if (!portrait) {
          const pegY = H * .25, floor = H * .86, avail = right - m, mid = (m + right) / 2, gap = clamp(avail * .06, 24, 120);
          fs = fit(ars, floor - pegY, avail * (n > 1 ? .52 : .32));
          if (n > 1) {
            const span = fs[0].fw + gap + fs[1].fw;
            pegs = [[mid - span / 2 + fs[0].fw / 2, pegY + odd * H * .01], [mid + span / 2 - fs[1].fw / 2, pegY - odd * H * .01]];
          } else pegs = [[mid, pegY]];
          const zl = pegs[0][0] - fs[0].fw / 2, zr = pegs[n - 1][0] + fs[n - 1].fw / 2;   // the frames take up the middle, from zl to zr
          const cl = Math.max(iw * .22, zl / 2), cr = Math.min(right - iw * .22, (zr + right) / 2);   // the middles of the islands either side
          const L = [Math.min(cl + iw * .3, zl - 12), H * (odd > 0 ? .15 : .19)], R = [Math.max(cr - iw * .3, zr + 12), H * (odd > 0 ? .19 : .15)];
          strings = [[L, ...pegs, R]];
          deco = Math.min(deco, zl - 2 * m, right - zr - 2 * m);
          place = [L, R, null, null, deco < 64 ? null : [zl / 2, H * (odd > 0 ? .56 : .6)], deco < 64 ? null : [(zr + right) / 2, H * (odd > 0 ? .62 : .54)]];
          s.flyAt = [Math.max(zl / 2, W * .1), H * .6];
        } else {
          const pegY = Math.max(52, H * .09), floor = H * .93;
          if (n > 1) {
            // Two ways to hang them: slightly overlapping in height, which suits tall photos, or one clearly above the
            // other, which lets wider photos be wider. Whichever shows more of the photos wins.
            const room = floor - pegY, area = f => f.ph * (f.fw - 2 * f.pad);
            const overlap = ars.map(a => fit([a], room / 1.88, W * .47)[0]), apart = ars.map(a => fit([a], (room - H * .04) / 2, W * .56)[0]);
            fs = area(apart[0]) + area(apart[1]) > area(overlap[0]) + area(overlap[1]) ? apart : overlap;
            const [fa, fb] = fs, spare = Math.max(0, room - fa.fh - fb.fh - H * .05) * .3;   // leftover height, shared out so they don't bunch at top and bottom
            const tip = f => m + f.fh * .06;   // a frame's tilt and sway swing its bottom corners out by up to this much
            const xa = Math.max(tip(fa) + fa.fw / 2, W * .31), xb = Math.min(W - tip(fb) - fb.fw / 2, W * .69), ya = pegY + spare, yb = floor - spare - fb.fh;
            pegs = [[xa, ya], [xb, yb]];
            // the top string runs from an island at the left edge, by the first photo's peg, to an island in the open corner on the right;
            // the lower one from an island under the first photo, by the second photo's peg, to one at the right edge
            const I0 = [Math.max(m, xa - fa.fw / 2 - iw * .04), ya - H * .028], I1 = [clamp(W - iw * .6, xa + fa.fw / 2 + 10, W - 30), ya - H * .045];
            const I2 = [Math.max(iw * .6, xa - fa.fw * .2), Math.max(ya + fa.fh, yb) + H * .02], I3 = [W - 12, yb - H * .04];
            strings = [[I0, pegs[0], I1], [I2, pegs[1], I3]];
            place = [I0, I1, I2, I3, null, null];
            s.flyAt = [(xa + fa.fw / 2 + W) / 2, ya + fa.fh * .55];   // in the open sky beside the top photo
          } else {
            fs = fit(ars, (floor - pegY) * .68, W * .62);
            pegs = [[W / 2, pegY + H * .05]];
            const I0 = [W * .1, pegY + H * .01], I1 = [W * .9, pegY + H * .02];
            strings = [[I0, pegs[0], I1]];
            const below = pegs[0][1] + fs[0].fh + H * .02;
            place = [I0, I1, null, null, [W * .24, below], [W * .76, below + H * .03]];
            s.flyAt = [W * .5, below + H * .08];
          }
        }

        // the islands
        s.isleBoxes = [];
        s.el.querySelectorAll('.isle').forEach((el, i) => {
          const p = place[i], is = s.isles[i];
          el.hidden = !p;
          if (!p) return;
          const w = ISLES[i].post ? iw : deco, sc = w / 240, l = ISLES[i].post ? p[0] - is.ax * sc : p[0] - w / 2, t = ISLES[i].post ? p[1] - is.ay * sc : p[1];
          el.style.cssText = `--x:${f1(l)}px;--y:${f1(t)}px;--w:${f1(w)}px`;
          s.isleBoxes.push({ l: l + 10 * sc, r: l + 230 * sc, t: t + 64 * sc, b: t + 200 * sc });   // the island itself, without the sky above or a waterfall below
        });

        // the photos, each hanging from its peg
        s.frames = [];
        els.forEach((el, i) => {
          const [x, y] = pegs[i], f = fs[i], tilt = (i ? 1.7 : -2.1) * odd;
          el.style.cssText = `--x:${f1(x)}px;--y:${f1(y)}px;--fw:${f1(f.fw)}px;--pad:${f1(f.pad)}px;--ar:${ars[i].toFixed(4)};--r:${tilt}deg;--dl:${(-(s.pj * 2.3 + i * 3.1) % 7).toFixed(1)}s`;
          s.frames.push({ l: x - f.fw / 2, r: x + f.fw / 2, t: y - 6, b: y + f.fh });
        });

        // the fairy lights: each string sags a little between its posts and pegs, with a bulb every so often
        const svg = s.el.querySelector('.lights'), id = 'pl' + s.pj, br = clamp(U * .0062, 2.6, 6.5), sp = br * 6.8;
        let wire = '', bulbs = '', ci = s.pj;
        strings.forEach(pts => pts.slice(1).forEach(([x2, y2], i) => {
          const [x1, y1] = pts[i], len = Math.hypot(x2 - x1, y2 - y1), cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + len * .07, nb = Math.max(1, Math.round(len / sp));
          wire += `M${f1(x1)} ${f1(y1)}Q${f1(cx)} ${f1(cy)} ${f1(x2)} ${f1(y2)}`;
          for (let j = 0; j < nb; j++) {
            const t = (j + .5) / nb, u = 1 - t, x = u * u * x1 + 2 * u * t * cx + t * t * x2, y = u * u * y1 + 2 * u * t * cy + t * t * y2, c = ci++ % COLS.length;
            bulbs += `<g class="bulb" style="--dl:${(-(ci * .61) % 3).toFixed(2)}s"><circle cx="${f1(x)}" cy="${f1(y + br * 1.4)}" r="${f1(br * 3.6)}" fill="url(#${id}-${c})"/>`
              + `<rect x="${f1(x - br * .55)}" y="${f1(y - br * .2)}" width="${f1(br * 1.1)}" height="${f1(br * .9)}" rx="${f1(br * .3)}" fill="#4d4170"/><circle cx="${f1(x)}" cy="${f1(y + br * 1.45)}" r="${f1(br)}" fill="${COLS[c]}"/></g>`;
          }
        }));
        svg.setAttribute('width', W);
        svg.setAttribute('height', H);
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        svg.innerHTML = `<defs>${COLS.map((c, i) => `<radialGradient id="${id}-${i}"><stop offset="0" stop-color="${c}" stop-opacity=".85"/><stop offset=".3" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>
          <path d="${wire}" fill="none" stroke="#3f3560" stroke-opacity=".7" stroke-width="${f1(Math.max(1.2, br * .42))}" stroke-linecap="round"/>${bulbs}`;
      });
    }

    // Where the flyer rests on each screen: the clear patch of sky nearest a spot that suits the layout.
    // She never sits over words, and only over a picture when there is no room anywhere else, even at a smaller size.
    function placeFlyer(portrait) {
      if (!flyer) return;
      FW = flyer.offsetWidth; FH = flyer.offsetHeight;
      const m = Math.max(8, Math.min(W, VH) * .02), top = m, bottom = VH * (portrait ? .9 : .86);
      const R = el => { const r = el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const ink = el => { const g = document.createRange(); g.selectNodeContents(el); const r = g.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const grow = (a, p) => ({ l: a.l - p, t: a.t - p, r: a.r + p, b: a.b + p });
      const over = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
      const controls = [R(dotsEl)];
      if (!fsBtn.hidden) controls.push(R(fsBtn));
      S.forEach((s, k) => {
        if (s.kind === 'ride') {   // she is on the scooter, behind the rider: her spot is there, and unseen
          const r = rideOf(k);
          s.fly = { x: r.stops[s.m.at], y: r.anchor - r.bh * .6, s: clamp(r.bh * .55 / (FH || 1), .2, .7), face: 1, o: 0 };
          return;
        }
        const hard = [...controls], soft = [];
        let ax, ay, peek = null, picked = false, roam = false;
        if (s.kind === 'intro') {
          const words = [...s.el.querySelectorAll('.hello, .lede, .sample')].map(ink);
          words.forEach(w => hard.push(grow(w, 6)));
          hard.push(grow(ink(s.el.querySelector('.hint p')), 6));
          const g = R(s.el.querySelector('.gift')), right = Math.max(...words.map(w => w.r));
          soft.push(g);
          if (portrait) { ax = W * .78; ay = VH * .14; } else { ax = (right + g.l) / 2; ay = VH * .3; }
        } else if (s.kind === 'letter') {
          const c = R(card);
          peek = c;
          soft.push(R(s.el.querySelector('.envelope')));
          if (portrait) { ax = W * .28; ay = (top + c.t) / 2; } else { ax = c.l / 2; ay = VH * .34; }
        } else if (s.kind === 'photos') {   // she keeps off the photos, and would rather not sit on an island either
          s.frames.forEach(b => hard.push(grow(b, 10)));
          soft.push(...s.isleBoxes);
          [ax, ay] = s.flyAt;
        } else if (s.kind === 'road') {
          s.el.querySelectorAll('.road-text h2, .road-text .lead, .road-text .count').forEach(w => hard.push(grow(ink(w), 6)));
          const mapEl = s.el.querySelector('.map'), mr = R(mapEl), mw = mapEl.offsetWidth, mh = mapEl.offsetHeight, k = mw / 800;
          const ox = (mr.l + mr.r - mw) / 2, oy = (mr.t + mr.b - mh) / 2;   // the map's own box, without its slight tilt
          const scr = b => ({ l: ox + b.l * k, t: oy + b.t * k, r: ox + b.r * k, b: oy + b.b * k });
          (s.blocks || []).forEach(b => hard.push(grow(scr(b), 4)));
          (s.ways || []).forEach(([x, y]) => soft.push(scr({ l: x - 22, t: y - 22, r: x + 22, b: y + 22 })));
          // she flies on ahead, to where the road disappears into the mist
          if (portrait) { ax = W * .7; ay = oy + mh + FH * .5; } else { ax = ox + mw - FW * .15; ay = oy + FH * .35; }
        } else {
          const n = s.noteBox, p = s.picBox;
          roam = true;
          hard.push(grow(n, 10));
          soft.push(...s.picParts);
          if (s.kind === 'scene') {   // the focus is the part kept in view on phones, where the people are: she keeps clear of it
            const [fx, fy] = String(s.m.focus || '').split(/\s+/).map(v => parseFloat(v) / 100);
            const cx = (fx >= 0 && fx <= 1 ? fx : .5) * W, cy = (fy >= 0 && fy <= 1 ? fy : .5) * VH, bw = Math.min(W * .7, VH * .55), bh = VH * .3;
            soft.push({ l: cx - bw / 2, r: cx + bw / 2, t: cy - bh / 2, b: cy + bh / 2 });
          }
          if (portrait) { ax = W * .7; ay = n.b + FH / 2 + 14; }
          else if (s.kind === 'scene') { ax = n.l > W / 2 ? W * .17 : W * .83; ay = VH * .22; }
          else if (p) { ax = n.r < p.l ? (n.r + p.l) / 2 : (p.r + n.l) / 2; ay = VH * .28; }
          else { ax = n.l > W / 2 ? W * .2 : W * .8; ay = VH * .3; }
          // a spot picked for this screen in content.js (fly: "30% 50%"), for wide screens, where only a look at the picture shows what's free
          const [wx, wy] = String(s.m.fly || '').split(/\s+/).map(v => parseFloat(v) / 100);
          if (!portrait && wx >= 0 && wx <= 1 && wy >= 0 && wy <= 1) { ax = wx * W; ay = wy * VH; picked = true; }
        }
        // The clear spot nearest (ax, ay). Where there is none at full size, she rests a little smaller, as if further away.
        const search = (ax, ay) => {
          let spot, clean = false;
          for (const sc of [1, .86, .74, .62]) {
            const fw = FW * sc, fh = FH * sc;
            // The letter is in front of her, so she may tuck her feet behind its top edge and peek over.
            const avoid = peek ? [...hard, { l: peek.l - 8, r: peek.r + 8, t: peek.t + fh * .3, b: peek.b + 8 }] : hard;
            let best = [ax, ay], bestScore = Infinity, onWords = 0, onPics = 0;
            for (let i = 0; i <= 24; i++) for (let j = 0; j <= 16; j++) {
              const x = m + fw / 2 + Math.max(0, W - 2 * m - fw) * i / 24, y = top + fh / 2 + Math.max(0, bottom - top - fh) * j / 16;
              // Her drawing is a little smaller than its box. She keeps a wider berth from words than from pictures.
              const box = { l: x - fw * .4, r: x + fw * .4, t: y - fh * .4, b: y + fh * .4 };
              const wide = { l: x - fw * .45, r: x + fw * .45, t: y - fh * .45, b: y + fh * .45 };
              let h = 0, p = 0;
              avoid.forEach(o => { h += over(wide, o); });
              soft.forEach(o => { p += over(box, o); });
              const score = Math.hypot(x - ax, (y - ay) * 1.2) + h * 30 + p * .5;
              if (score < bestScore) { bestScore = score; best = [x, y]; onWords = h; onPics = p; }
            }
            spot = { x: best[0], y: best[1], s: sc, face: best[0] < W / 2 ? 1 : -1 };
            clean = !onWords && onPics <= fw * fh * .15;
            if (clean) break;
          }
          return { spot, clean };
        };
        let rest = search(ax, ay);
        // On a memory she doesn't sit still: if this spot is all but the one on the screen before, she tries the other side.
        const prev = k > 0 ? S[k - 1].fly : null;
        if (roam && !picked && prev && (prev.o ?? 1) > 0 && Math.hypot(rest.spot.x - prev.x, rest.spot.y - prev.y) < FW * .5) {
          const other = search(W - ax, ay);
          if (other.clean && Math.hypot(other.spot.x - prev.x, other.spot.y - prev.y) >= FW * .5) rest = other;
        }
        s.fly = rest.spot;
      });
    }
    let fitQ = 0;
    function refit() { if (!fitQ) fitQ = requestAnimationFrame(() => { fitQ = 0; fitCard(); fitScreens(); kick(); }); }   // kick: so she moves to her new spot even if the page doesn't

    addEventListener('scroll', () => { target = readScroll(); if (want >= 0 && Math.abs(target - want) < .01) want = -1; kick(); }, { passive: true });
    addEventListener('scrollend', () => { want = -1; });   // also when a move is cut short, by a finger or the scrollbar
    addEventListener('touchstart', () => { want = -1; }, { passive: true });
    addEventListener('resize', () => {
      const oldH = H, k = Math.round(target);
      measure();
      if (Math.abs(H - oldH) > 1) scrollTo(0, k * H);
      target = readScroll();
      fitCard();
      fitScreens();
      kick();
    });
    addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || (lb && lb.open)) return;
      const el = e.target;
      if (el && el.closest && el.closest('input, textarea, select, [contenteditable]')) return;
      if ((e.key === ' ' || e.key === 'Enter') && el && el.closest && el.closest('button, a')) return;
      const base = here();
      let to = null;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) to = base + 1;
      else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) to = base - 1;
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = N - 1;
      if (to === null) return;
      e.preventDefault();
      go(to);
    });
    /* One screen per push of the wheel or trackpad, however hard. The browser would move a screen for every click of a
       hard spin and every swipe's glide, so the page moves itself: the first of a push's events moves one screen and the
       rest are swallowed. A new push is a pause, a change of direction, or a glide that was fading and suddenly picks
       up again (a fresh swipe on a trackpad that is still gliding). Phones are left alone: a finger's flick already
       stops at the next screen (scroll-snap-stop in the CSS). */
    let wT = -1e9, wDir = 0, wSum = 0, wMoved = false, wAt = 0, wPeak = 0, wLow = 0;
    const wLast = [];
    addEventListener('wheel', e => {
      if (e.defaultPrevented || e.ctrlKey || (lb && lb.open)) return;   // ctrl: a pinch or a zoom, which is the browser's
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? VH : 1, dy = e.deltaY * unit;
      if (Math.abs(dy) < Math.abs(e.deltaX * unit)) return;   // sideways
      e.preventDefault();
      const t = e.timeStamp, a = Math.abs(dy), dir = Math.sign(dy);
      if (!dir) return;
      if (t - wT > 200 || dir !== wDir) { wDir = dir; wSum = 0; wMoved = false; wLast.length = 0; }
      wT = t;
      wLast.push(a);
      if (wLast.length > 5) wLast.shift();
      const avg = wLast.reduce((x, y) => x + y, 0) / wLast.length;
      if (wMoved) {
        if (avg > wPeak) wPeak = wLow = avg; else wLow = Math.min(wLow, avg);
        if (t - wAt > 350 && wLow < wPeak * .5 && avg > Math.max(wLow * 2.5, 12)) { wMoved = false; wSum = 1e9; }
      }
      wSum += a;
      if (!wMoved && wSum >= 8) {   // a few pixels of a resting finger don't count
        wMoved = true; wAt = t; wPeak = wLow = avg;
        go(here() + dir);
      }
    }, { passive: false });
    if (fine && !reduce) {
      addEventListener('pointermove', e => { tpx = e.clientX / W - .5; tpy = e.clientY / VH - .5; kick(); }, { passive: true });
    }
    if (fsBtn && document.fullscreenEnabled) {
      fsBtn.hidden = false;
      fsBtn.addEventListener('click', () => {
        const p = document.fullscreenElement ? document.exitFullscreen() : doc.requestFullscreen();
        if (p && p.catch) p.catch(() => {});
      });
      document.addEventListener('fullscreenchange', () => fsBtn.setAttribute('aria-label', document.fullscreenElement ? 'Exit full screen' : 'Full screen'));
    }

    /* ── start ────────────────────────────────────────────── */
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    measure();
    const first = Math.max(0, S.findIndex(s => '#' + s.id === location.hash));
    scrollTo(0, first * H);
    target = v = readScroll();
    fitCard();
    fitScreens();
    render();
    if (flyer) kick();   // she flies in
    // pictures and fonts change sizes as they arrive, so fit again each time one does
    story.addEventListener('load', refit, true);
    story.addEventListener('loadedmetadata', refit, true);
    if (document.fonts) {
      if (document.fonts.ready) document.fonts.ready.then(refit);
      if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refit);
    }
  }
}
