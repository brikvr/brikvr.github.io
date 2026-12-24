/* BRIK project page: chapters that arrive and recede with the scroll, avatar clips with their tracking
   signals (assets/clips.js), and the paper's charts. No libraries. */
{
  'use strict';
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, C = window.CLIPS, FPS = 30;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('in')));
  $('#links2').innerHTML = $('.hero .links').innerHTML;

  /* ---------------------------------------------------------------- paper data */
  // Table 1 (GORP hand tracking): MPJPE, MPJVE, Jitter, AUJ at tracking loss, AUJ at recovery
  const RES = [
    ['AvatarPoser', 7.75, 8.03, 1.23, 190.86, 396.52], ['AGRoL', 7.18, 36.74, 10.16, 978.60, 760.19], ['EgoPoser', 8.09, 10.22, 2.02, 318.68, 424.67],
    ['SAGE', 7.14, 11.19, 1.82, 410.99, 660.71], ['AvatarJLM', 6.82, 5.76, .56, 65.22, 150.60], ['HMD-Poser', 6.02, 7.17, .40, 46.18, 102.65],
    ['FABRIK', 9.58, 6.08, .30, 48.43, 169.53], ['RPM-Reactive', 7.64, 5.84, .40, 21.72, 39.22], ['RPM-Smooth', 7.70, 5.59, .21, 6.15, 7.74],
    ['BRIK-Prior', 7.01, 5.31, .21, 8.47, 14.22], ['BRIK', 6.64, 5.00, .26, 20.14, 26.33]];
  // The user-study box plots, read back from the paper's vector figures (tools/extract_boxplots.py):
  // whisker, quartile, median, quartile, whisker, mean, outliers; BRIK, BRIK-Prior, RPM-Smooth
  const BOTH = 'BRIK above both', EMB = [
    ['Embodiment', 'VEQ, overall', BOTH, [1.5, 3.094, 4.063, 5.125, 6.625, 4.047], [1.25, 1.75, 2.5, 2.75, 4, 2.375], [1.125, 1.5, 2, 2.781, 4.625, 2.302]],
    ['Body ownership', 'VEQ subscale', BOTH, [1, 2.25, 3, 4.563, 6.25, 3.438], [1, 1.25, 2, 2.5, 4, 2.042], [1, 1.25, 1.75, 2.563, 4.25, 2.094, 4.75]],
    ['Agency', 'VEQ subscale', BOTH, [1.75, 4, 5, 5.5, 7, 4.656], [1.5, 1.938, 2.625, 3.5, 4.25, 2.708], [1.25, 1.5, 2.25, 3.188, 4.75, 2.511]],
    ['Self-location', 'VEQ+ subscale', BOTH, [1, 2.063, 3.5, 4, 5.75, 3.219], [1, 1, 2.125, 2.813, 4, 2.156], [1, 1.188, 2.125, 3.25, 4.5, 2.281]]];
  const MQ = [
    ['Naturalness', '', BOTH, [1, 2.75, 3, 5, 7, 3.75], [1, 1, 2, 3, 5, 2.292], [1, 1, 1.5, 3, 5, 2.208]],
    ['Realism', '', 'BRIK above RPM-Smooth', [1, 2, 3, 5, 6, 3.542], [1, 1, 2, 3, 5, 2.417], [1, 1, 1.5, 3, 6, 2.167]],
    ['Synchrony', '', BOTH, [1, 3, 5, 5, 7, 4.25], [1, 2, 2.5, 3, 4, 2.5, 5], [1, 1.75, 2, 2.25, 3, 2.083, 5]],
    ['Accuracy', '', BOTH, [1, 2, 3, 4.25, 5, 3.167], [1, 1, 1.5, 2, 3, 1.708], [1, 1, 1, 2, 3, 1.667, 4]],
    ['Latency', '', BOTH, [1, 3.75, 5, 6, 7, 4.625], [1, 1, 3, 4, 5, 2.958], [1, 2, 3, 4.25, 5, 3.083]],
    ['Smoothness', '', 'no significant difference', [1, 2.75, 5, 5, 7, 3.958], [1, 2, 3.5, 5, 6, 3.5], [1, 1.75, 3, 4, 7, 3.083]],
    ['Continuity', '', 'no significant difference', [1, 2.75, 4, 5, 7, 3.9], [1, 2.75, 3.5, 4, 5, 3.45, 6], [1, 2, 3, 4, 7, 3.05]]];
  const METHODS = ['BRIK', 'BRIK-Prior', 'RPM-Smooth'];

  /* ---------------------------------------------------------------- tooltip */
  const tip = $('#tip');
  const showTip = (e, title, body) => {
    tip.innerHTML = `<b>${title}</b>${body}`; tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, e.clientX + 14)) + 'px';
    tip.style.top = (e.clientY - r.height - 14 < 8 ? e.clientY + 18 : e.clientY - r.height - 14) + 'px';
  };
  const hideTip = () => { tip.hidden = true; };
  const tipOn = (el, title, body) => { el.addEventListener('pointermove', (e) => showTip(e, title, body)); el.addEventListener('pointerdown', (e) => showTip(e, title, body)); el.addEventListener('pointerleave', hideTip); };
  addEventListener('scroll', hideTip, { passive: true });

  /* ---------------------------------------------------------------- clips: play in view, hold, dissolve, repeat */
  const clips = {}, RATES = [.5, .75, 1];
  let rate = 1;        // set by the speed slider; the opening clip always runs at 1
  for (const v of $$('video[data-clip]')) {
    const name = v.dataset.clip, c = clips[name] = { v, want: false, frames: [], timer: 0 };
    if (C[name]) v.parentElement.style.setProperty('--r', C[name].w / C[name].h);
    v.muted = true; v.preload = name === 'hero' ? 'auto' : 'none';
    for (const [ext, type] of [['webm', 'video/webm; codecs=vp9'], ['mp4', 'video/mp4']]) {
      const s = document.createElement('source'); s.src = `assets/video/${name}.${ext}`; s.type = type; v.append(s);
    }
    // report the frame that is on the screen (not the clock's), so that the plots and the picture agree
    const n = C[name]?.n || 1, tell = (t) => { const f = Math.min(n - 1, Math.floor(t * FPS + .01)); c.frames.forEach((fn) => fn(f)); };
    if (v.requestVideoFrameCallback) { const next = (_, m) => { tell(m.mediaTime); v.requestVideoFrameCallback(next); }; v.requestVideoFrameCallback(next); }
    else { const tick = () => { tell(v.currentTime); if (!v.paused && !v.ended) requestAnimationFrame(tick); }; v.addEventListener('playing', tick); v.addEventListener('seeked', tick); }
    c.set = (on) => {
      c.want = on; clearTimeout(c.timer);
      if (!on) return v.pause();
      if (calm) return;
      v.playbackRate = v.defaultPlaybackRate = name === 'hero' ? 1 : rate;
      if (v.ended) v.currentTime = 0;
      v.classList.remove('blink'); v.play().catch(() => {});
    };
    v.addEventListener('ended', () => {
      if (!c.want) return;
      c.timer = setTimeout(() => { v.classList.add('blink'); c.timer = setTimeout(() => { if (c.want) { v.currentTime = 0; c.set(true); } }, 320); }, 900);
    });
  }

  /* one speed slider for all avatar clips from the second chapter on */
  {
    const r = $('#rate'), marks = $$('#speed span');
    const put = () => {
      rate = RATES[r.value]; r.setAttribute('aria-valuetext', rate + '×'); r.style.setProperty('--v', r.value / 2);
      marks.forEach((m, i) => m.classList.toggle('now', i === +r.value));
      for (const k in clips) if (k !== 'hero') clips[k].v.playbackRate = clips[k].v.defaultPlaybackRate = rate;
    };
    r.addEventListener('input', put); marks.forEach((m, i) => m.addEventListener('click', () => { r.value = i; put(); })); put();
  }

  /* opening clip: a small label beside each measured hand; a lost hand stays where it was last seen and fades */
  $$('.tag').forEach((el, i) => {
    const { hands: { [i]: at }, valid: { [i]: ok } } = C.hero, box = el.parentElement;
    let was = '';
    clips.hero.frames.push((f) => {
      const [x, y, a] = at[f], s = ok[f];
      if (s !== was) { was = s; el.textContent = s === '1' ? 'Tracked' : 'Lost'; el.classList.toggle('lost', s !== '1'); }
      el.style.transform = `translate(${x * box.clientWidth}px, ${y * box.clientHeight}px)`; el.style.opacity = a;
    });
    clips.hero.frames.at(-1)(0);
  });

  /* live bars at the lower left of every avatar: velocity error and jitter against the ground truth */
  const TINT = { pair: ['#36ae8a', '#ee8a70'], gate: ['#5f8fe8'], q141: ['#9aa1b5', '#36ae8a', '#5f8fe8'] };
  for (const k of ['pair', 'gate', 'q141', 'q000', 'q153']) {
    const { live } = C[k], cmp = k[0] === 'q', top = cmp ? [30, 1.6] : [20, 3];     // full scale of the two bars
    const el = document.createElement('div'); el.className = 'meters'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = live.map((_, i) => `<div class="meter" style="--c:${(TINT[k] || TINT.q141)[i]}"><p>Vel. error <small>cm/s</small></p><div><i></i><b></b></div><p>Jitter <small>10² m/s³</small></p><div><i></i><b></b></div></div>`).join('');
    clips[k].v.parentElement.append(el);
    const bar = $$('i', el), num = $$('b', el);
    const show = (f) => live.forEach((s, i) => s.forEach((v, q) => { bar[i * 2 + q].style.setProperty('--v', clamp(v[f] / top[q])); num[i * 2 + q].textContent = v[f].toFixed(q ? 2 : 1); }));
    clips[k].frames.push(show); show(0);
  }

  /* a strip of tracked / lost bands from a per-frame validity string */
  const bands = (s, w, h, y = 0) => {
    let out = '', a = 0;
    for (let i = 1; i <= s.length; i++) if (i === s.length || s[i] !== s[a]) { out += `<rect class="band${s[a]}" x="${a / s.length * w}" y="${y}" width="${(i - a) / s.length * w}" height="${h}"/>`; a = i; }
    return out;
  };
  const line = (vals, w, y) => { let pen = 'M', d = ''; vals.forEach((v, i) => { if (v == null) pen = 'M'; else { d += `${pen}${(i / (vals.length - 1) * w).toFixed(1)} ${y(v).toFixed(1)}`; pen = 'L'; } }); return d; };

  /* ---------------------------------------------------------------- prior vs. IK: two signals under the clip */
  const spark = (sel, vals, colour, label, note) => {
    const svg = $(sel), { valid } = C.pair, max = Math.max(...vals.map((v) => v || 0)) * 1.12, W = 460, H = 66;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = `${bands(valid[0], W, H)}<path d="${line(vals, W, (v) => H - 3 - v / max * (H - 8))}" fill="none" stroke="${colour}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><line class="ph" y1="0" y2="${H}" stroke="#1d1d1f" vector-effect="non-scaling-stroke"/>`;
    const p = document.createElement('p'); p.className = 'fine'; p.textContent = label; svg.after(p);
    const ph = $('.ph', svg);
    clips.pair.frames.push((f) => { const x = f / (vals.length - 1) * W; ph.setAttribute('x1', x); ph.setAttribute('x2', x); });
  };
  spark('#spark-gap', C.pair.gap, '#1d8567', 'Wrist-to-hand distance');
  spark('#spark-jerk', C.pair.jerk, '#d3402f', 'Wrist jerk');

  /* ---------------------------------------------------------------- the gate: the weight, the ring on the wrist, the scrubber */
  {
    const g = C.gate, svg = $('#gate-plot'), W = 560, top = 26, H = 150, X = (f) => f / (g.n - 1) * W, Y = (w) => top + 8 + (1 - w) * (H - 16);
    const lost = g.valid[0].indexOf('0'), back = g.valid[0].indexOf('1', lost), full = g.ik.indexOf(1, back);
    const mid = (a, b) => (X(a) + X(b)) / 2;
    svg.innerHTML = `<g>${bands(g.valid[0], W, H, top)}</g>
      <text x="${mid(0, lost)}" y="16" text-anchor="middle" font-weight="600" style="fill:#0f6a98">Tracked</text>
      <text x="${mid(lost, back)}" y="16" text-anchor="middle" font-weight="600" style="fill:#c23a2a">Lost</text>
      <text x="${mid(back, g.n)}" y="16" text-anchor="middle" font-weight="600" style="fill:#0f6a98">Recovered</text>
      <path d="${line(g.ik, W, Y)}" fill="none" stroke="#b9c3d6" stroke-width="3"/>
      <path class="lit" d="${line(g.ik, W, Y)}" fill="none" stroke="#1272a2" stroke-width="4" stroke-linejoin="round" clip-path="url(#lit)"/>
      <clipPath id="lit"><rect x="0" y="0" width="0" height="220"/></clipPath>
      <text x="${X(lost)}" y="200">5-frame fade</text><text x="${mid(back, full)}" y="200" text-anchor="middle">50-frame ramp</text>
      <line class="ph" y1="${top}" y2="${top + H}" stroke="#1d1d1f" stroke-width="1.5"/><circle class="pd" r="7" fill="#1272a2" stroke="#fff" stroke-width="3"/>`;
    const ph = $('.ph', svg), pd = $('.pd', svg), lit = $('#lit rect', svg), out = $('#gate-w'), scrub = $('#gate-scrub'), state = $('#gate-state');
    const ring = $('.ring'), arc = $('.w', ring), box = ring.parentElement;
    const TEXT = ['<b>Tracked.</b> The wrist follows the live hand.', '<b>Lost.</b> The last target is held briefly while the correction fades, and the prior takes over.', '<b>Recovered.</b> The live hand gains influence step by step, so the wrist glides back.'];
    let shown = -1;
    const show = (f) => {
      const w = g.ik[f], x = X(f), [rx, ry] = g.wrist[f], s = f < lost ? 0 : f < back ? 1 : f < full ? 2 : 0;
      ph.setAttribute('x1', x); ph.setAttribute('x2', x); pd.setAttribute('cx', x); pd.setAttribute('cy', Y(w)); lit.setAttribute('width', x);
      out.textContent = w.toFixed(2); scrub.value = f;
      ring.style.transform = `translate(${rx * box.clientWidth}px, ${ry * box.clientHeight}px)`;
      arc.style.strokeDasharray = `${w * 100} 100`;
      if (s !== shown) state.innerHTML = TEXT[shown = s];
    };
    scrub.max = g.n - 1; clips.gate.frames.push(show); show(0);
    const fit = () => { svg.style.setProperty('--fs', Math.max(14, 13 * W / svg.clientWidth) + 'px'); show(+scrub.value); };   // labels stay 13 px on a phone
    addEventListener('resize', fit); fit();
    let held = 0;
    scrub.addEventListener('input', () => {
      const f = +scrub.value, v = clips.gate.v;
      clips.gate.set(false); v.classList.remove('blink'); v.currentTime = (f + .5) / FPS; show(f);
      clearTimeout(held); held = setTimeout(() => { if (visible.has('gate')) clips.gate.set(true); }, 1600);
    });
  }

  /* ---------------------------------------------------------------- comparison: three methods, one tracking timeline */
  let seq = 'q141';
  $$('.cmpstage .fit').forEach((f) => f.insertAdjacentHTML('beforeend', '<div class="cmpnames"><span>RPM-Smooth</span><span>BRIK-Prior</span><span><em>BRIK</em></span></div>'));
  const tracks = $$('.tracks svg');
  const drawTracks = () => tracks.forEach((svg, h) => {
    svg.setAttribute('viewBox', '0 0 560 12'); svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = `<g class="solid">${bands(C[seq].valid[h], 560, 12)}</g><line class="ph" y1="0" y2="12" stroke="#1d1d1f" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
    $$('.band1', svg).forEach((r) => { r.style.fill = '#7cc6ec'; }); $$('.band0', svg).forEach((r) => { r.style.fill = '#ea6a5e'; });
  });
  for (const s of ['q141', 'q000', 'q153']) clips[s].frames.push((f) => { if (s === seq) tracks.forEach((svg) => { const p = $('.ph', svg), x = f / (C[s].n - 1) * 560; p.setAttribute('x1', x); p.setAttribute('x2', x); }); });
  drawTracks();
  const segs = (box, attr, fn) => $$('button', box).forEach((b) => b.addEventListener('click', () => {
    $$('button', box).forEach((o) => o.setAttribute('aria-pressed', o === b)); fn(b.dataset[attr]);
  }));
  segs($('.cmp .seg'), 'seq', (s) => {
    clips[seq].set(false); seq = s; drawTracks();
    $$('.cmpstage .fit').forEach((f) => f.classList.toggle('on', f.dataset.seq === s));
    const v = clips[s].v; if (v.readyState) v.currentTime = 0;
    if (visible.has('compare')) clips[s].set(true);
  });

  /* ---------------------------------------------------------------- results: bars and the accuracy–jitter plane */
  const METRIC = { v: { i: 2, name: 'Velocity error', unit: 'MPJVE, cm/s', max: 12, y: [4.6, 8.6], step: 1 }, p: { i: 1, name: 'Position error', unit: 'MPJPE, cm', max: 10.5, y: [5.6, 10], step: 1 } };
  let metric = 'v', resOn = false;
  const barBox = $('#bars');
  barBox.innerHTML = RES.map((r) => `<div class="bar${r[0] === 'BRIK' ? ' brik' : r[0] === 'BRIK-Prior' ? ' prior' : ''}"><span>${r[0]}</span><div><i></i><b></b></div></div>`).join('');
  // the paper's markers (Fig. 4): shape path, fill
  const star = 'M0-9 2.6-3 9-2.6 4.1 1.6 5.6 8 0 4.5-5.6 8-4.1 1.6-9-2.6-2.6-3Z';
  const MARK = {
    AvatarJLM: ['M0-7 7 6-7 6Z', '#76b7b2'], 'HMD-Poser': ['M0 7 7-6-7-6Z', '#59a14f'], FABRIK: ['M0-7 6-3.5 6 3.5 0 7-6 3.5-6-3.5Z', '#9c8a4a'],
    'RPM-Reactive': ['M-2.5-7h5v4.5h4.5v5h-4.5v4.5h-5v-4.5h-4.5v-5h4.5Z', '#e15759'], 'RPM-Smooth': ['M0-3.5 3.5-7 7-3.5 3.5 0 7 3.5 3.5 7 0 3.5-3.5 7-7 3.5-3.5 0-7-3.5-3.5-7Z', '#f28e2b'],
    'BRIK-Prior': [star, '#a0cbe8'], BRIK: [star, '#d1153a'], AvatarPoser: ['M-6.5 0a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0Z', '#7f7f7f'],
    EgoPoser: ['M-6-6H6V6H-6Z', '#b07aa1'], SAGE: ['M0-8 8 0 0 8-8 0Z', '#ff9da7'] };
  const LAB = {   // label offset and anchor beside each marker, per metric
    v: { AvatarJLM: [0, 23, 'middle'], 'HMD-Poser': [13, 4], FABRIK: [12, 0], 'RPM-Reactive': [12, 5], 'RPM-Smooth': [-1, -13, 'middle'], 'BRIK-Prior': [13, -1], BRIK: [15, 9], AvatarPoser: [-13, 4, 'end'] },
    p: { AvatarJLM: [0, 23, 'middle'], 'HMD-Poser': [13, 4], FABRIK: [13, 4], 'RPM-Reactive': [0, 22, 'middle'], 'RPM-Smooth': [13, 1], 'BRIK-Prior': [14, 4], BRIK: [15, 8], AvatarPoser: [-13, 1, 'end'], EgoPoser: [-13, 0, 'end'], SAGE: [-13, 5, 'end'] } };
  const SLIM = { v: { AvatarJLM: [0, -12, 'middle'], 'RPM-Reactive': [0, 22, 'middle'], 'RPM-Smooth': [-9, -13] }, p: { 'RPM-Smooth': [-9, -13] } };   // on a phone
  const S = { x0: 34, x1: 492, y0: 14, y1: 282 }, SX = (j) => S.x0 + (Math.min(j, .7) - .15) / .55 * (S.x1 - S.x0);
  const sc = $('#scatter');
  sc.innerHTML = `<g class="ax"></g><g stroke="#8b8f9b" stroke-width="2" fill="none"><path d="M104 72 L76 96"/><path d="M86 95 L76 96 L79 86"/></g><text x="110" y="74" font-style="italic">better</text>
    ${RES.filter((r) => MARK[r[0]]).sort((a) => a[0] === 'BRIK' ? 1 : -1).map((r) => `<g class="pt" data-m="${r[0]}" style="opacity:0"><circle r="15" fill="transparent"/><path d="${MARK[r[0]][0]}" fill="${MARK[r[0]][1]}" stroke="#16171b" stroke-width="1.3" stroke-linejoin="round" ${r[0] === 'BRIK' ? 'transform="scale(1.35)"' : ''}/><text class="lab${r[0] === 'BRIK' ? ' me' : ''}"></text></g>`).join('')}`;
  const drawRes = () => {
    const wide = $('.resgrid').clientWidth, SW = Math.max(320, Math.min(520, wide < 760 ? wide - 28 : 520)), slim = SW < 440;
    S.x1 = SW - 26; sc.setAttribute('viewBox', `0 0 ${SW} 330`);
    const ROW = wide < 760 ? 26 : Math.max(20, Math.min(32, (innerHeight - 400) / RES.length)); barBox.style.height = RES.length * ROW + 'px';
    const m = METRIC[metric], SY = (v) => S.y1 - (v - m.y[0]) / (m.y[1] - m.y[0]) * (S.y1 - S.y0);
    $('#bars-t').innerHTML = `${m.name} <small>${m.unit}</small>`; $('#sc-t').innerHTML = `${m.name} vs. jitter <small>lower left is better</small>`;
    const order = [...RES].sort((a, b) => a[m.i] - b[m.i]);
    $$('.bar', barBox).forEach((el, k) => {
      const r = RES[k], v = r[m.i], cut = v > m.max;
      el.style.transform = `translateY(${order.indexOf(r) * ROW}px)`; el.classList.toggle('cut', cut);
      $('i', el).style.width = resOn ? `calc((100% - 52px) * ${Math.min(v, m.max) / m.max})` : 0; $('b', el).textContent = v.toFixed(2);
    });
    let ax = '';
    for (let y = Math.ceil(m.y[0]); y <= m.y[1]; y += m.step) ax += `<line class="grid" x1="${S.x0}" x2="${S.x1}" y1="${SY(y)}" y2="${SY(y)}"/><text x="${S.x0 - 9}" y="${SY(y) + 4}" text-anchor="end">${y}</text>`;
    for (let x = 2; x <= 7; x++) ax += `<line class="grid" x1="${SX(x / 10)}" x2="${SX(x / 10)}" y1="${S.y0}" y2="${S.y1}"/><text x="${SX(x / 10)}" y="${S.y1 + 18}" text-anchor="middle">${x === 7 ? '≥ 0.7' : (x / 10).toFixed(1)}</text>`;
    $('.ax', sc).innerHTML = `${ax}<line class="axis" x1="${S.x0}" x2="${S.x1}" y1="${S.y1}" y2="${S.y1}"/><text x="${(S.x0 + S.x1) / 2}" y="${S.y1 + 40}" text-anchor="middle">Jitter, 10² m/s³</text>`;
    const hidden = [];
    $$('.pt', sc).forEach((g) => {
      const r = RES.find((q) => q[0] === g.dataset.m), v = r[m.i], inside = v <= m.y[1], [dx, dy, an] = (slim && SLIM[metric][r[0]]) || LAB[metric][r[0]] || [0, 0];
      if (!inside) hidden.push(r[0]);
      g.style.transform = `translate(${SX(r[3])}px, ${SY(Math.min(v, m.y[1]))}px)`; g.style.opacity = resOn && inside ? 1 : 0; g.style.pointerEvents = inside ? '' : 'none';
      const t = $('text', g); t.setAttribute('x', dx); t.setAttribute('y', dy); t.setAttribute('text-anchor', an || 'start'); t.textContent = r[0] + (r[3] > .7 && !slim ? ` (jitter ${r[3].toFixed(2)})` : '');
    });
    sc.setAttribute('aria-label', `${m.name} against jitter. BRIK: ${RES[10][m.i].toFixed(2)} at jitter 0.26. Beyond the range: ${['AGRoL', ...hidden].join(', ')}.`);
    $('#out').textContent = ['AGRoL', ...hidden].join(', ');
  };
  $$('.pt', sc).forEach((g) => { const r = RES.find((q) => q[0] === g.dataset.m); tipOn(g, r[0], `Velocity ${r[2].toFixed(2)} cm/s · position ${r[1].toFixed(2)} cm<br>Jitter ${r[3].toFixed(2)} · AUJ ${r[4].toFixed(1)} / ${r[5].toFixed(1)}`); });
  drawRes(); addEventListener('resize', () => { if (metric && !$('.resgrid').hidden) drawRes(); });
  {
    const best = [1, 2, 3, 4, 5].map((i) => [...new Set(RES.map((r) => r[i]))].sort((a, b) => a - b));
    $('#table').innerHTML = `<thead><tr><th>Method</th><th>MPJPE<small>cm</small></th><th>MPJVE<small>cm/s</small></th><th>Jitter<small>10² m/s³</small></th><th>AUJ, loss<small>tracked → lost</small></th><th>AUJ, recovery<small>lost → tracked</small></th></tr></thead><tbody>${RES.map((r) =>
      `<tr class="${r[0] === 'BRIK' ? 'brik' : r[0] === 'BRIK-Prior' ? 'line' : ''}"><th scope="row">${r[0]}</th>${r.slice(1).map((v, i) => { const s = v.toFixed(2); return `<td>${v === best[i][0] ? `<b>${s}</b>` : v === best[i][1] ? `<u>${s}</u>` : s}</td>`; }).join('')}</tr>`).join('')}</tbody>`;
  }
  segs($('.res .seg'), 'metric', (m) => {
    $('.resgrid').hidden = $('#outnote').hidden = m === 't'; $('.restable').hidden = m !== 't'; $('.resgrid').style.display = m === 't' ? 'none' : '';
    if (m !== 't') { metric = m; drawRes(); }
  });

  /* ---------------------------------------------------------------- user study: the paper's box plots */
  const COL = ['#5eb1d6', '#70d7af', '#e78b9a'], boxes = $('#boxes');
  let set = EMB, studyOn = false;
  const drawBoxes = () => {
    const wide = set === EMB, W = wide ? 230 : 150, H = 236, Y = (v) => 226 - (v - 1) / 6 * 214;
    boxes.style.setProperty('--n', set.length);
    boxes.innerHTML = set.map(([name, sub, verdict, ...rows]) => {
      let g = ''; for (let v = 1; v <= 7; v++) g += `<line x1="20" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="11" y="${Y(v) + 4}" text-anchor="middle">${v}</text>`;
      const step = (W - 24) / 3, bw = step * .72;
      return `<div><h3>${name}</h3><p>${sub ? sub + '<br>' : ''}${verdict}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${name}: mean ${rows.map((r, i) => `${METHODS[i]} ${r[5].toFixed(2)}`).join(', ')}">${g}${rows.map((r, i) => {
        const cx = 24 + step * (i + .5), x = cx - bw / 2;
        return `<g class="g" style="--o:${Y(r[2])}px;transition-delay:${i * 90}ms" data-i="${i}" data-n="${name}" data-v="${r.slice(0, 6).join()}"><path class="wh" d="M${cx} ${Y(r[0])}V${Y(r[1])}M${cx} ${Y(r[3])}V${Y(r[4])}"/><rect x="${x}" y="${Y(r[3])}" width="${bw}" height="${Y(r[1]) - Y(r[3])}" rx="3" fill="${COL[i]}"/><path class="med" d="M${x} ${Y(r[2])}h${bw}"/>${r.slice(6).map((o) => `<circle cx="${cx}" cy="${Y(o)}" r="2.2" fill="#33353c"/>`).join('')}<circle class="mean" cx="${cx}" cy="${Y(r[5])}" r="4.5"/><rect x="${x - 4}" y="${Y(7)}" width="${bw + 8}" height="${Y(1) - Y(7)}" fill="transparent"/></g>`;
      }).join('')}</svg></div>`;
    }).join('');
    $$('.g', boxes).forEach((g) => { const v = g.dataset.v.split(','); tipOn(g, `${METHODS[g.dataset.i]}, ${g.dataset.n.toLowerCase()}`, `Mean ${(+v[5]).toFixed(2)} · median ${+(+v[2]).toFixed(2)}<br>Quartiles ${+(+v[1]).toFixed(2)} to ${+(+v[3]).toFixed(2)}`); });
    $('#study-note').textContent = '7-point ratings, within-subject. Friedman test with Holm-corrected Wilcoxon comparisons, ' + (wide ? 'p < .01 for every BRIK contrast.' : 'p < .05 where BRIK is marked above.');
    if (studyOn) requestAnimationFrame(() => requestAnimationFrame(() => $$('.g', boxes).forEach((g) => g.classList.add('up'))));
  };
  drawBoxes();
  segs($('.study .seg'), 'set', (s) => { set = s === 'emb' ? EMB : MQ; drawBoxes(); });

  /* on a phone the qualitative figure is stacked per user: label every strip */
  $('.qchips').innerHTML = [12.8, 12.9, 35.4, 48.95, 63.5, 63.6, 86.3, 100].map((t, i) => `<span class="${i % 4 === 1 ? '' : 'up'}" style="top:${t}%">${['User motion', 'Tracking input', '<b>BRIK</b>', 'RPM-Smooth'][i % 4]}</span>`).join('');

  /* ---------------------------------------------------------------- chapters */
  const visible = new Set();
  const enter = { problem: () => clips.pair.set(true), gate: () => clips.gate.set(true), compare: () => clips[seq].set(true), results: () => { resOn = true; drawRes(); }, study: () => { studyOn = true; $$('.g', boxes).forEach((g) => g.classList.add('up')); } };
  const leave = { problem: () => clips.pair.set(false), gate: () => clips.gate.set(false), compare: () => clips[seq].set(false) };
  const io = new IntersectionObserver((es) => es.forEach(({ target: t, isIntersecting: on }) => {
    if (on === visible.has(t.id)) return;
    if (on) { visible.add(t.id); t.classList.add('on'); enter[t.id]?.(); } else { visible.delete(t.id); leave[t.id]?.(); }
    $('#speed').classList.toggle('on', ['problem', 'gate', 'compare'].some((k) => visible.has(k)));
  }), { rootMargin: '-30% 0px -30% 0px' });
  $$('.ch').forEach((c) => io.observe(c));
  new IntersectionObserver(([e]) => clips.hero.set(e.isIntersecting)).observe($('.hero-stage'));

  const parts = $$('[data-name]'), nav = $('.localnav'), dots = $('.dots'), night = $('.night');
  dots.innerHTML = parts.map((p) => `<a href="#${p.id}" aria-label="${p.dataset.name}"><i></i><span>${p.dataset.name}</span></a>`).join('');
  const links = [...dots.children], pins = $$('.ch .pin');
  let queued = false;
  const onScroll = () => {
    queued = false;
    const vh = innerHeight, tops = parts.map((p) => p.getBoundingClientRect().top), past = scrollY > vh * .7;
    let now = 0; tops.forEach((t, i) => { if (t < vh * .45) now = i; });
    const end = now + 1 < tops.length ? tops[now + 1] : parts[now].getBoundingClientRect().bottom - vh * .55;
    links.forEach((a, i) => { a.classList.toggle('now', i === now); a.classList.toggle('done', i < now); });
    links[now].style.setProperty('--p', clamp((vh * .45 - tops[now]) / Math.max(1, end - tops[now])).toFixed(3));
    nav.classList.toggle('on', past); dots.classList.toggle('on', past);
    const dusk = night.getBoundingClientRect().top;
    nav.classList.toggle('dark', dusk < -vh * .2); dots.classList.toggle('dark', dusk < vh * .22);
    $('meta[name=theme-color]').content = dusk < -vh * .2 ? '#0b1026' : '#edf1f7';
    pins.forEach((p) => { const t = p.getBoundingClientRect().top; p.style.setProperty('--out', calm || t >= 0 ? 0 : clamp((-t / vh - .12) / .6).toFixed(3)); });
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); addEventListener('load', queue); onScroll();

  /* ---------------------------------------------------------------- the method figure, enlarged */
  const dlg = $('#zoom');
  $('.zoomer').addEventListener('click', () => { if (innerWidth > 760) dlg.showModal(); });     // the phone version already fills the width
  dlg.addEventListener('click', (e) => { if (e.target.tagName !== 'IMG') dlg.close(); });
}
