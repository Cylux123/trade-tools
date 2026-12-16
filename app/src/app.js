/* Trade Tools app shell: tab bar, shared pop-ups, and the links between the tools and your jobs.
   Needs store.js loaded first. iPhone-only features switch on inside the app. */
(() => {
  const T = window.TT, C = window.Capacitor, native = T.native;
  const cache = {};
  const plug = n => native ? (cache[n] || (cache[n] = C.registerPlugin(n))) : null;
  const $ = id => document.getElementById(id);
  const esc = T.esc;
  const page = location.pathname.split('/').pop() || 'index.html';
  const jobId = T.qs('job');
  const buzz = (style = 'MEDIUM') => native && plug('Haptics').impact({style}).catch(() => {});
  T.buzz = buzz; T.plug = plug;

  /* ---------- document lines and VAT (quotes, invoices, extra work) ---------- */
  const p2 = n => Math.round((+n || 0) * 100) / 100, p4 = n => Math.round((+n || 0) * 1e4) / 1e4;
  /* A line is: what it is (d), how many (qty), the unit (m, sheets, days…), the price for one (price) and the
     line total (amt = qty × price). VAT is per document (vatOn, vatRate) with an optional rate on each line (vat).
     Older lines that only have an amount count as 1 × that amount. */
  T.VAT_RATES = [{rate: 20, name: 'standard'}, {rate: 5, name: 'reduced'}, {rate: 0, name: 'zero-rated'}];
  T.mkLine = (d, qty, unit, price, vat) => { const l = {d: d || '', qty: +qty || 0, unit: unit || '', price: p4(price)}; if (vat != null && vat !== '') l.vat = +vat; l.amt = p2(l.qty * l.price); return l; };
  T.lineAmt = i => (i.qty != null && i.price != null) ? p2((+i.qty || 0) * (+i.price || 0)) : p2(i.amt);
  T.p4 = p4; T.p2 = p2;
  T.fixLines = items => items.forEach(i => { if (i.qty == null || i.price == null) { i.qty = 1; i.price = p4(i.amt); i.unit = i.unit || ''; } i.amt = T.lineAmt(i); });
  T.copyLines = items => items.map(i => { const c = {d: i.d, qty: i.qty, unit: i.unit || '', price: i.price, amt: T.lineAmt(i)}; if (i.vat != null && i.vat !== '') c.vat = +i.vat; if (i.mat) c.mat = true; if (c.qty == null || c.price == null) { c.qty = 1; c.price = p4(i.amt); } return c; });
  T.docRate = d => d.vatRate != null && d.vatRate !== '' ? +d.vatRate : 20;
  T.lineRate = (d, i) => !d.vatOn ? 0 : (i.vat != null && i.vat !== '' ? +i.vat : T.docRate(d));
  T.totals = q => {
    const by = {}; let sub = 0;
    q.items.forEach(i => { const a = T.lineAmt(i); i.amt = a; sub += a; if (q.vatOn) { const r = T.lineRate(q, i); by[r] = (by[r] || 0) + a; } });
    const subtotal = p2(sub), vatBy = Object.keys(by).map(Number).sort((a, b) => b - a).map(r => ({rate: r, net: p2(by[r]), vat: p2(by[r] * r / 100)}));
    const vat = p2(vatBy.reduce((t, g) => t + g.vat, 0));
    return {subtotal, vat, vatBy, total: p2(subtotal + vat)};
  };

  /* ---------- pop-ups ---------- */
  let toastTimer;
  const UI = window.TTUI = {
    toast(msg) {
      document.querySelectorAll('.toast').forEach(n => n.remove());
      const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
      document.body.appendChild(t); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 2600);
    },
    sheet(html) {
      const d = document.createElement('dialog'); d.className = 'sheet'; d.innerHTML = html;
      d.addEventListener('close', () => d.remove());
      d.addEventListener('click', e => { if (e.target === d) d.close(); });
      document.body.appendChild(d); d.showModal(); return d;
    },
    /* Ask which job to use (or start a new one). cb(job) runs on confirm. */
    pickJob({title = 'Save to a job', ok = 'Save'} = {}, cb) {
      const jobs = T.data().jobs.slice().sort((a, b) => b.updated - a.updated);
      const d = UI.sheet(`<h3>${esc(title)}</h3>
<label class="f">Job<select id="pjSel">${jobs.map(j => `<option value="${esc(j.id)}">${esc(T.jobTitle(j))}</option>`).join('')}<option value="new">＋ New job</option></select></label>
<label class="f" id="pjNewL" hidden>New job name<input id="pjNew" type="text" placeholder="e.g. Loft partition, 14 High St"></label>
<div class="row"><button class="btn main grow" id="pjOk" type="button">${esc(ok)}</button><button class="btn" id="pjNo" type="button">Cancel</button></div>`);
      const sel = d.querySelector('#pjSel'), nl = d.querySelector('#pjNewL');
      const sync = () => { nl.hidden = sel.value !== 'new'; };
      if (!jobs.length) sel.value = 'new';
      sel.addEventListener('change', sync); sync();
      d.querySelector('#pjNo').onclick = () => d.close();
      d.querySelector('#pjOk').onclick = () => {
        let job;
        if (sel.value === 'new') {
          const name = d.querySelector('#pjNew').value.trim();
          if (!name) { d.querySelector('#pjNew').focus(); return; }
          job = T.addJob({title: name});
        } else job = T.job(sel.value);
        d.close(); if (job) cb(job);
      };
    }
  };

  /* ---------- looks ---------- */
  const mini = l => `<span class="minimock" aria-hidden="true" style="background:${l.bg};border-color:${l.line}"><i style="left:0;top:0;right:0;height:20px;background:${l.head};border-bottom:1px solid ${l.line}"></i><i style="left:6px;top:7px;width:26px;height:5px;border-radius:2px;background:${l.ink}"></i>
<i style="left:6px;top:26px;width:21px;height:15px;border-radius:3px;background:${l.card};border:1px solid ${l.line}"></i><i style="right:6px;top:26px;width:21px;height:15px;border-radius:3px;background:${l.card};border:1px solid ${l.line}"></i>
<i style="left:6px;right:6px;top:47px;height:12px;border-radius:3px;background:${l.fill}"></i><i style="left:6px;right:6px;top:63px;height:6px;border-radius:2px;background:${l.card};border:1px solid ${l.line}"></i><i style="left:0;right:0;bottom:0;height:9px;background:${l.bar}"></i></span>`;
  /* Fills a container with one radio choice per look. onPick(id) runs when the person chooses one. */
  UI.lookList = (el, current, onPick) => {
    el.innerHTML = T.LOOKS.map(l => `<label class="lookopt">${mini(l)}<span style="flex:1"><b>${esc(l.name)}</b><span class="d">${esc(l.blurb)}</span></span><input type="radio" name="look" value="${l.id}"${l.id === current ? ' checked' : ''}></label>`).join('');
    el.addEventListener('change', e => { if (e.target.name === 'look') onPick(e.target.value); });
  };
  /* The font list in Profile: each name is shown in its own font, with a line of real job text. */
  UI.fontList = (el, current, onPick) => {
    el.innerHTML = T.FONTS.map(f => `<label class="lookopt fontopt"><span class="aa" style="${f.stack ? 'font-family:' + f.stack : ''}" aria-hidden="true">Aa</span><span style="flex:1"><b style="${f.stack ? 'font-family:' + f.stack : ''}">${esc(f.name)}</b><span class="d" style="${f.stack ? 'font-family:' + f.stack : ''}">Loft wall 4200 × 2400 mm · £492.17 owed</span></span><input type="radio" name="font" value="${f.id}"${f.id === current ? ' checked' : ''}></label>`).join('');
    el.addEventListener('change', e => { if (e.target.name === 'font') onPick(e.target.value); });
  };
  /* First launch: the person picks a look before anything else. Choosing one previews it live. */
  if (!T.data().profile.look) {
    const d = document.createElement('dialog'); d.className = 'lookdlg';
    d.innerHTML = `<div class="lookin"><h3>Pick a look</h3><p class="muted" style="margin-bottom:16px">Choose how Trade Tools looks. It changes as you tap, and you can change it any time in Profile.</p><div id="lkList"></div><button class="btn main" id="lkOk" type="button" disabled style="width:100%;margin-top:4px">Pick one to continue</button></div>`;
    d.addEventListener('cancel', e => e.preventDefault());
    let pick = '';
    const open = () => {
      document.body.appendChild(d); d.showModal();
      UI.lookList(d.querySelector('#lkList'), '', id => { pick = id; T.setLook(id, false); const b = d.querySelector('#lkOk'); b.disabled = false; b.textContent = 'Use this look'; });
      d.querySelector('#lkOk').onclick = () => { if (pick) { T.setLook(pick); d.close(); d.remove(); } };
    };
    if (document.body) open(); else document.addEventListener('DOMContentLoaded', open);
  }

  /* ---------- tab bar ---------- */
  const icons = {
    home: '<path d="M4 13 16 4l12 9v14H19v-8h-6v8H4z"/>',
    tools: '<rect x="3" y="12" width="26" height="9" rx="2.5"/><path d="M9 12v4M14 12v5M19 12v4M24 12v5"/>',
    jobs: '<path d="M4 9h9l3 3.5h12V26H4z"/>',
    business: '<rect x="5" y="6" width="22" height="21" rx="2.5"/><path d="M10 12h12M10 17h12M10 22h7"/>',
    profile: '<circle cx="16" cy="11" r="5"/><path d="M5 27c1-6 5-9 11-9s10 3 11 9"/>'
  };
  const tabs = [['index.html', 'Home', 'home'], ['tools.html', 'Tools', 'tools'], ['jobs.html', 'Jobs', 'jobs'], ['business.html', 'Business', 'business'], ['profile.html', 'Profile', 'profile']];
  const group = {
    'index.html': 'index.html', 'tools.html': 'tools.html', 'site-tools.html': 'tools.html', 'cutlist.html': 'tools.html', 'calc.html': 'tools.html',
    'stud-wall-planner.html': 'tools.html', 'jobs.html': 'jobs.html', 'job.html': 'jobs.html', 'business.html': 'business.html',
    'quote.html': 'business.html', 'invoice.html': 'business.html', 'receipt.html': 'business.html', 'prices.html': 'profile.html', 'extra.html': 'jobs.html', 'customers.html': 'business.html', 'profile.html': 'profile.html', 'pro.html': 'profile.html', 'proof.html': 'jobs.html', 'expenses.html': 'business.html', 'insights.html': 'business.html', 'quarterly.html': 'business.html'
  };
  const here = jobId && ['stud-wall-planner.html', 'site-tools.html', 'cutlist.html', 'calc.html'].includes(page) ? 'jobs.html' : (group[page] || 'index.html');
  const nav = document.createElement('nav');
  nav.className = 'tabbar'; nav.setAttribute('aria-label', 'Main');
  nav.innerHTML = tabs.map(([href, label, ic]) =>
    `<a href="${href}"${href === here ? ' aria-current="page"' : ''}><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round">${icons[ic]}</svg>${label}</a>`).join('');
  document.body.appendChild(nav);

  /* a message left by the screen before this one (for example after setting prices) */
  try { const m = sessionStorage.getItem('tt-toast'); if (m) { sessionStorage.removeItem('tt-toast'); setTimeout(() => UI.toast(m), 400); } } catch (e) {}

  /* ---------- the tool pages: back link and the job they belong to ---------- */
  const toolPage = ['stud-wall-planner.html', 'site-tools.html'].includes(page);
  const job = jobId ? T.job(jobId) : null;
  const qj = id => id ? '?job=' + encodeURIComponent(id) : '';
  if (toolPage) {
    const top = document.querySelector('header .wrap');
    if (top) {
      const a = document.createElement('a');
      a.className = 'apphome';
      a.href = job ? 'job.html?id=' + encodeURIComponent(job.id) : 'tools.html';
      a.innerHTML = job ? '‹ Back to job' : '‹ Tools';
      top.prepend(a);
    }
  }

  /* calculators: a shortcut to my prices in the top corner */
  if (['stud-wall-planner.html', 'cutlist.html', 'calc.html'].includes(page)) {
    const hd = document.querySelector('header.top, header.app');
    if (hd) {
      const a = document.createElement('a');
      a.className = 'pricelink'; a.href = 'prices.html?back=' + encodeURIComponent(page + location.search); a.textContent = '£ My prices';
      hd.appendChild(a);
    }
  }

  /* ---------- link a measurement or calculation to a job ---------- */
  const mmText = v => v >= 1000 ? `${Math.round(v).toLocaleString('en-GB')} mm (${(v / 1000).toFixed(2)} m)` : `${Math.round(v)} mm`;
  T.addMeasure = (target, m) => {
    target.measures.unshift(Object.assign({id: T.uid(), at: Date.now(), certain: false}, m));
    T.touch(target); buzz('LIGHT');
    UI.toast(`Saved to “${T.jobTitle(target)}”`);
  };
  function saveMeasure(m) {
    if (job) T.addMeasure(job, m);
    else UI.pickJob({title: 'Save measurement to a job'}, j => T.addMeasure(j, m));
  }

  if (page === 'site-tools.html') {
    const decorate = ul => {
      if (!ul) return;
      ul.querySelectorAll('li[data-mm]').forEach(li => {
        if (li.querySelector('.tt-sv')) return;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'btn small tt-sv'; b.textContent = 'Save to job';
        li.appendChild(b);
      });
    };
    ['plist', 'arList'].forEach(id => {
      const ul = $(id); if (!ul) return;
      new MutationObserver(() => decorate(ul)).observe(ul, {childList: true});
      decorate(ul);
      ul.addEventListener('click', e => {
        const b = e.target.closest('.tt-sv'); if (!b) return;
        const li = b.closest('li');
        const mm = +li.dataset.mm;
        saveMeasure({label: li.dataset.label || 'Measurement', type: id === 'plist' ? 'photo' : 'ar', mm, text: mmText(mm)});
      });
    });
    const lz = $('lzero');
    if (lz) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn'; b.textContent = 'Save reading to job';
      lz.parentElement.appendChild(b);
      b.addEventListener('click', () => {
        const ang = $('lang').textContent, note = $('lmm').textContent;
        if (!/°/.test(ang) || /Waiting|No motion|refused|would not/.test(note)) { UI.toast('Start the level first.'); return; }
        saveMeasure({label: `Level (${$('lmode').value === 'flat' ? 'flat' : 'on edge'})`, type: 'level', text: `${ang} · ${note}`});
      });
    }
  }

  /* ---------- stud wall planner ---------- */
  if (page === 'stud-wall-planner.html') {
    const form = $('form');
    const bar = document.createElement('div');
    bar.className = 'jobbar';
    form.parentElement.insertBefore(bar, form);
    if (job) bar.innerHTML = `<span>Saving into <b>${esc(T.jobTitle(job))}</b></span><a href="job.html?id=${encodeURIComponent(job.id)}">Open job</a>`;
    else {
      bar.innerHTML = '<span>Not attached to a job yet.</span><a href="#" id="attach">Attach to a job</a>';
      $('attach').addEventListener('click', e => {
        e.preventDefault();
        UI.pickJob({title: 'Attach this wall to a job', ok: 'Attach'}, j => {
          try { j.plan = JSON.parse(localStorage.getItem('swp-v1') || '{}'); } catch (err) {}
          T.touch(j); location.href = 'stud-wall-planner.html' + qj(j.id);
        });
      });
    }

    /* every time the plan recalculates, keep a summary in the job for the quote and the order */
    const onPlan = () => {
      if (!job || !window.__plan) return;
      const {s, r, mk, order} = window.__plan, b = r.best;
      /* each line is quantity × price each, so the price, name and quantity can all be changed on the quote */
      const items = [T.mkLine(`Timber ${s.timber}`, +b.metres.toFixed(3), 'm', p2((+s.ppm || 0) * mk))];
      if (r.sheets) items.push(T.mkLine(`Plasterboard ${s.sheet.replace('x', ' × ')}`, r.sheets, 'sheets', p2((+s.bprice || 0) * mk)));
      if (r.boxes) items.push(T.mkLine('Screws and fixings', r.boxes, r.boxes === 1 ? 'box' : 'boxes', p2((+s.boxp || 0) * mk)));
      items.push(T.mkLine('Labour', +s.days || 0, 'days', +s.rate || 0));
      const count = {};
      b.bins.forEach(bin => bin.items.forEach(p => { count[p.len] = (count[p.len] || 0) + 1; }));
      job.planSummary = {
        L: r.L, H: r.H, openings: r.ops.length, studs: r.studs, items, sub: r.sub, vat: r.vat, vatOn: !!s.vat, total: r.total,
        order, stock: b.stock, metres: b.metres, price: +s.ppm || 0,
        pieces: Object.entries(count).map(([len, qty]) => ({len: +len, qty})).sort((x, y) => y.len - x.len),
        at: Date.now()
      };
      job.updated = Date.now(); T.save();
      const q = $('mkQuote'); if (q) q.disabled = false;
      const n = $('quoteMsg2'); if (n) n.textContent = '';
    };
    document.addEventListener('plan', onPlan);
    if (window.__plan) onPlan(); /* the planner may have drawn before this file loaded */

    const row = $('copyQuote') && $('copyQuote').parentElement;
    if (row) {
      const mk = document.createElement('button');
      mk.type = 'button'; mk.id = 'mkQuote'; mk.className = 'btn main'; mk.textContent = 'Create quote for this job';
      row.insertBefore(mk, row.firstChild);
      const msg = document.createElement('p'); msg.className = 'msg'; msg.id = 'quoteMsg2';
      row.parentElement.insertBefore(msg, row.nextSibling);
      mk.addEventListener('click', () => {
        const go = j => {
          if (!j.planSummary) { msg.textContent = 'Fill in the wall first.'; return; }
          const q = T.makeQuote(j);
          location.href = 'quote.html?id=' + encodeURIComponent(q.id);
        };
        if (job) go(job);
        else UI.pickJob({title: 'Create the quote in which job?', ok: 'Create quote'}, j => {
          try { j.plan = JSON.parse(localStorage.getItem('swp-v1') || '{}'); } catch (err) {}
          T.touch(j); location.href = 'stud-wall-planner.html' + qj(j.id) + '#makequote';
        });
      });
      if (location.hash === '#makequote' && job) setTimeout(() => mk.click(), 400);
    }

    if (native) {
      const Share = plug('Share');
      const shareText = async (text, title, m) => {
        try { await Share.share({title, text}); $(m).textContent = ''; }
        catch (e) { if (!/cancel/i.test(String(e && e.message))) $(m).textContent = 'Could not open sharing.'; }
      };
      document.addEventListener('click', e => {
        const b = e.target.closest('#copyOrder, #copyQuote'); if (!b) return;
        e.stopImmediatePropagation(); e.preventDefault();
        if (b.id === 'copyOrder') shareText($('order').textContent, 'Merchant order', 'orderMsg');
        else shareText(window.__quote || '', 'Quote', 'quoteMsg');
      }, true);
      $('copyOrder').textContent = 'Send order';
      $('copyQuote').textContent = 'Send quote text';
    }
  }

  /* ---------- the Apple AR tape measure and the buzz when level (iPhone app only) ---------- */
  if (page === 'site-tools.html' && native) {
    const ARMeasure = plug('ARMeasure'), msg = $('arMsg');
    ARMeasure.isAvailable().then(r => {
      if (msg) msg.textContent = r.available
        ? 'Point the camera at the wall or floor, line up the dot and tap + to drop each point. AR readings are estimates: check critical sizes with a tape.'
        : 'This iPhone has no AR support. Use Photo measure instead.';
    }).catch(() => {});
    document.addEventListener('click', async e => {
      if (!e.target.closest('#arStart')) return;
      e.stopImmediatePropagation(); e.preventDefault();
      try {
        const r = await ARMeasure.start();
        const segs = r.segments || [];
        $('arList').innerHTML = segs.map((v, i) => `<li data-mm="${Math.round(v)}" data-label="AR gap ${i + 1}"><span>Gap ${i + 1}</span><b>${esc(mmText(v))}</b></li>`).join('');
        if (segs.length) buzz('LIGHT');
      } catch (err) { if (msg) msg.textContent = 'AR could not start: ' + (err && err.message || 'unknown error'); }
    }, true);
    const read = $('lread');
    if (read) {
      let was = read.classList.contains('ok');
      new MutationObserver(() => {
        const now = read.classList.contains('ok');
        if (now && !was) buzz('HEAVY');
        was = now;
      }).observe(read, {attributes: true, attributeFilter: ['class']});
    }
  }

  /* ---------- quotes (used by the planner and the quote page) ---------- */
  T.makeQuote = (j, existing) => {
    const d = T.data(), p = j.planSummary, pr = d.profile;
    if (!p) return null;
    const c = T.customer(j.customerId) || {};
    const q = existing || {id: T.uid(), number: 'Q-' + String(++d.qn).padStart(4, '0'), jobId: j.id, created: Date.now(), status: 'Draft', notes: ''};
    if (!q.expires) q.expires = q.created + (+pr.validity || 30) * 864e5;
    Object.assign(q, {
      title: T.jobTitle(j), site: j.site || c.address || '',
      customer: {name: c.name || '', phone: c.phone || '', email: c.email || '', address: c.address || ''},
      scope: `Stud partition wall, ${p.L} mm long × ${p.H} mm high, ${p.openings} opening${p.openings === 1 ? '' : 's'}.`,
      items: T.copyLines(p.items), vatOn: p.vatOn, vatRate: q.vatRate != null ? q.vatRate : 20,
      terms: q.terms != null ? q.terms : pr.terms
    });
    Object.assign(q, T.totals(q));
    if (!existing) d.quotes.unshift(q);
    if (['Enquiry', 'Estimating'].includes(j.status)) j.status = 'Quoted';
    j.updated = Date.now(); T.save();
    return q;
  };

  /* Add lines (from a calculator) to the job's draft quote, starting one if there is none. */
  T.addToQuote = (j, scope, lines) => {
    const d = T.data(), pr = d.profile, c = T.customer(j.customerId) || {};
    let q = d.quotes.find(x => x.jobId === j.id && x.status === 'Draft');
    if (!q) {
      q = {id: T.uid(), number: 'Q-' + String(++d.qn).padStart(4, '0'), jobId: j.id, created: Date.now(), status: 'Draft', notes: '', title: T.jobTitle(j), site: j.site || c.address || '',
        customer: {name: c.name || '', phone: c.phone || '', email: c.email || '', address: c.address || ''}, scope: '', items: [], vatOn: !!T.rates().vatReg, vatRate: 20, terms: pr.terms};
      q.expires = q.created + (+pr.validity || 30) * 864e5; d.quotes.unshift(q);
    }
    q.items = q.items.filter(i => i.d || +i.price || +i.amt).concat(lines);
    if (scope && !q.scope) q.scope = scope;
    Object.assign(q, T.totals(q));
    if (['Enquiry', 'Estimating'].includes(j.status)) j.status = 'Quoted';
    j.updated = Date.now(); T.save();
    return q;
  };

  T.quoteFromTemplate = (j, tpl) => {
    const q = T.addToQuote(j, tpl.scope || '', tpl.items.map(l => Object.assign({}, l)));
    q.vatOn = tpl.vatOn != null ? tpl.vatOn : q.vatOn; Object.assign(q, T.totals(q)); T.save(); return q;
  };

  /* ---------- invoices ---------- */
  /* kind: deposit | stage | final | extra. Deposit and stage take a percentage of the quote before VAT.
     The final invoice lists the whole quote, then takes off the deposit and stage invoices already raised. */
  T.makeInvoice = (j, q, kind, o = {}) => {
    const d = T.data(), pr = d.profile, c = T.customer(j.customerId) || {};
    const earlier = q ? d.invoices.filter(i => i.quoteId === q.id && (i.kind === 'deposit' || i.kind === 'stage')) : [];
    let items, label, vatOn = q ? q.vatOn : !!T.rates().vatReg, vatRate = q ? T.docRate(q) : 20;
    if ((kind === 'deposit' || kind === 'stage') && q) {
      const pct = Math.min(100, Math.max(0.1, +o.pct || 30));
      label = o.label || (kind === 'deposit' ? 'Deposit' : 'Stage payment');
      /* with more than one VAT rate in the quote, the payment is split by rate so the VAT stays right */
      const by = vatOn ? T.totals(q).vatBy : [];
      items = by.length > 1
        ? by.map(g => T.mkLine(`${label}, ${pct}% of ${q.number} (VAT ${g.rate}%)`, 1, '', g.net * pct / 100, g.rate))
        : [T.mkLine(`${label}, ${pct}% of ${q.number}`, 1, '', q.subtotal * pct / 100, by.length ? by[0].rate : null)];
    } else if (kind === 'final' && q) {
      label = 'Final balance';
      items = T.copyLines(q.items).concat(earlier.flatMap(e => e.items.map(it => { const l = T.mkLine(`Less ${e.number}, ${e.label.toLowerCase()}${e.items.length > 1 ? ` (VAT ${T.lineRate(e, it)}%)` : ''}`, 1, '', -T.lineAmt(it), it.vat); if (it.mat) l.mat = true; return l; })));
    } else { kind = 'extra'; label = o.label || 'Extra work'; items = [T.mkLine(label, 1, '', 0)]; }
    const now = Date.now();
    const cisOn = T.isPro() && pr.cisOn && pr.cisRate != null && pr.cisRate !== '';
    if (cisOn && (kind === 'deposit' || kind === 'stage') && q) {
      /* keep the labour and materials share of the quote, so the CIS deduction adds up across all the invoices */
      const mat = q.items.filter(l => l.mat).reduce((t, l) => t + T.lineAmt(l), 0), share = q.subtotal > 0 ? Math.min(1, mat / q.subtotal) : 0;
      if (share > 0) items = items.flatMap(l => { const a = T.lineAmt(l), m = Math.round(a * share * 100) / 100, r = l.vat, x = T.mkLine(l.d + ' (materials)', 1, '', m, r); x.mat = true; return [T.mkLine(l.d + ' (labour)', 1, '', a - m, r), x]; });
    }
    const inv = {
      id: T.uid(), number: 'INV-' + String(++d.inn).padStart(4, '0'), jobId: j.id, quoteId: q ? q.id : '', kind, label,
      title: T.jobTitle(j), site: j.site || c.address || '',
      customer: {name: c.name || '', phone: c.phone || '', email: c.email || '', address: c.address || ''},
      items, vatOn, vatRate, created: now, due: T.endOfDay(now + (+pr.payDays || 7) * 864e5), sent: 0, payments: [], notes: ''
    };
    if (cisOn) inv.cis = +pr.cisRate;
    Object.assign(inv, T.totals(inv));
    d.invoices.unshift(inv); j.updated = now; T.save();
    return inv;
  };

  /* Extra work: a change to the agreed job that the customer signs off before you do it. */
  T.makeExtra = j => {
    const d = T.data(), c = T.customer(j.customerId) || {}, q = d.quotes.find(x => x.jobId === j.id && x.status === 'Accepted'), now = Date.now();
    const e = {
      id: T.uid(), no: 'EX-' + String(++d.exn).padStart(4, '0'), jobId: j.id, title: T.jobTitle(j), site: j.site || c.address || '',
      customer: {name: c.name || '', phone: c.phone || '', email: c.email || '', address: c.address || ''},
      items: [T.mkLine('', 1, '', 0)], vatOn: q ? q.vatOn : !!T.rates().vatReg, vatRate: q ? T.docRate(q) : 20, status: 'Draft', created: now, sent: 0, decided: 0, signedBy: '', sig: '', invoiceId: '', notes: ''
    };
    Object.assign(e, T.totals(e));
    d.extras.unshift(e); j.updated = now; T.save();
    return e;
  };
  /* Send a document as a PDF (in the app) or print it (browser), or share/copy its text. */
  UI.sendPdf = async (html, filename) => {
    if (!native) { window.print(); return; }
    try { await plug('QuotePDF').share({html: `<html><body style="margin:0">${html}</body></html>`, filename: filename.replace(/[^\w .-]/g, '') + '.pdf'}); }
    catch (e) { UI.toast('Could not make the PDF.'); }
  };
  UI.sendText = async (title, text, done) => {
    if (native) { try { await plug('Share').share({title, text}); } catch (e) {} return; }
    try { await navigator.clipboard.writeText(text); UI.toast(done || 'Text copied'); } catch (e) { UI.toast('Copy blocked here'); }
  };

  /* ---------- price book: what you pay and what you charge, in categories with icons, plus job prices built from it ---------- */
  const ICONS = {
    labour: '<path d="M3 17h18v2.6H3z"/><path d="M5 17a7 7 0 0 1 14 0"/><path d="M10 10.6V7.4h4v3.2"/>',
    hour: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    timber: '<rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6 11.2c2.5-1.2 5 1.2 7.5 0M6 13.6h4.5M14.5 13.6H18"/>',
    board: '<rect x="4" y="3" width="16" height="18" rx="1.2"/><path d="M4 7.5h16M8.5 12h7M8.5 15.5h4"/>',
    screw: '<path d="M8 3.5h8M9.6 5.5h4.8l-.6 2.2h-3.6z"/><path d="M10.2 7.7v9.8L12 21l1.8-3.5V7.7"/><path d="M10.2 10.2l3.6 1.3M10.2 13.2l3.6 1.3M10.2 16.2l3.6 1.3"/>',
    bucket: '<path d="M5 8.5h14l-1.6 11.5H6.6z"/><path d="M7.5 8.5a4.5 4.5 0 0 1 9 0"/><path d="M8 13h8"/>',
    door: '<path d="M6 21V3.5h12V21"/><path d="M4 21h16"/><circle cx="15" cy="12.5" r="1"/>',
    insul: '<path d="M3 7.5c2-2 4 2 6 0s4 2 6 0 4 2 6 0M3 12.5c2-2 4 2 6 0s4 2 6 0 4 2 6 0M3 17.5c2-2 4 2 6 0s4 2 6 0 4 2 6 0"/>',
    floor: '<path d="M12 3.5l9 4.5-9 4.5L3 8z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16l9 4.5 9-4.5"/>',
    skip: '<path d="M2.5 9h19l-2.2 10H4.7z"/><path d="M6.5 9l1.3-4h8.4l1.3 4"/><path d="M8 13h8"/>',
    wall: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M8.5 4v16M15.5 4v16M8.5 11.5h7"/>',
    loft: '<path d="M2.5 13 12 5l9.5 8"/><path d="M5.5 11v9h13v-9"/><path d="M5.5 15.5h13"/>',
    pipe: '<path d="M4 7h9a4 4 0 0 1 4 4v9"/><path d="M4 11h9v9"/>',
    skirt: '<path d="M3 20h18"/><path d="M3 20v-6h11c2 0 3-.8 3.8-2.5H21V20"/>',
    arch: '<path d="M5 21V3.5h14V21"/><path d="M8.5 21V7h7v14"/>',
    tag: '<path d="M3.5 12.5V4h8.5l9 9-8.5 8.5z"/><circle cx="8" cy="8.5" r="1.5"/>'
  };
  T.ICONS = ICONS;
  UI.icon = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k] || ICONS.tag}</svg>`;
  T.CATS = [
    {id: 'labour', name: 'Labour', icon: 'labour'}, {id: 'timber', name: 'Timber', icon: 'timber'}, {id: 'boards', name: 'Boards', icon: 'board'},
    {id: 'fixings', name: 'Fixings', icon: 'screw'}, {id: 'finishing', name: 'Finishing', icon: 'bucket'}, {id: 'doors', name: 'Doors', icon: 'door'},
    {id: 'flooring', name: 'Flooring', icon: 'floor'}, {id: 'insulation', name: 'Insulation', icon: 'insul'}, {id: 'other', name: 'Other', icon: 'skip'}
  ];
  /* each category splits into subcategories, in this order */
  T.SUBS = {
    labour: ['Day and hourly rates', 'Call-outs and small jobs'],
    timber: ['CLS studwork', 'Structural timber (C16 and C24)', 'Battens', 'Planed timber', 'Decking and fencing'],
    boards: ['Plasterboard', 'Plywood and OSB', 'MDF and hardboard', 'Cement and tile backer'],
    fixings: ['Screws and nails', 'Plugs, anchors and brackets', 'Hinges and hardware', 'Adhesives and foam'],
    finishing: ['Skirting and architrave', 'Rails and window boards', 'Plastering and jointing', 'Sealants and decorating', 'Tiling'],
    doors: ['Doors', 'Linings and frames', 'Ironmongery'],
    flooring: ['Floor boards and sheets', 'Laminate and underlay', 'Trims and beading', 'Carpet and vinyl', 'Levelling'],
    insulation: ['Mineral wool', 'PIR boards', 'Membranes and tapes'],
    other: ['Skips and waste', 'Site consumables', 'Hire', 'Paving and fencing', 'Roofing and guttering', 'Groundworks and drainage']
  };
  T.subOf = x => (T.SUBS[x.cat] || []).includes(x.sub) ? x.sub : '';
  T.cat = id => T.CATS.find(c => c.id === id) || T.CATS[T.CATS.length - 1];

  /* Starting list. Prices marked tp were read from Travis Perkins' website (retail, before VAT) on 15 Dec 2026; the rest are
     rough examples. Kinds: mat = what you pay, your markup is added for the customer; lab = a fixed price you charge;
     day and hour = your day rate (set once in Your rates). */
  T.PRICE_SOURCES = {tp: 'Travis Perkins retail price before VAT, checked 15 Dec 2026'};
  T.STARTER = [
    /* [key, category, subcategory, kind, name, unit, price, source] */
    ['tile', 'finishing', 'Tiling', 'mat', 'Wall or floor tiles', 'm²', 22], ['tadh', 'finishing', 'Tiling', 'mat', 'Tile adhesive, 20 kg bag', 'bag', 16], ['tgrout', 'finishing', 'Tiling', 'mat', 'Tile grout, 5 kg', 'bag', 12], ['tspace', 'finishing', 'Tiling', 'mat', 'Tile spacers, bag of 250', 'bag', 3],
    ['slab', 'other', 'Paving and fencing', 'mat', 'Paving slab 600 × 600', 'each', 6], ['fpanel', 'other', 'Paving and fencing', 'mat', 'Fence panel 1.83 × 1.83 m', 'each', 32], ['gravelb', 'other', 'Paving and fencing', 'mat', 'Concrete gravel board 1.83 m', 'each', 9],
    ['rtile', 'other', 'Roofing and guttering', 'mat', 'Concrete roof tile', 'each', 1.5], ['rplain', 'other', 'Roofing and guttering', 'mat', 'Plain roof tile 265 × 165', 'each', 0.85], ['rslate', 'other', 'Roofing and guttering', 'mat', 'Natural slate 500 × 250', 'each', 1.9], ['rridge', 'other', 'Roofing and guttering', 'mat', 'Ridge tile', 'each', 4.5], ['rmem', 'other', 'Roofing and guttering', 'mat', 'Roofing membrane, 50 m roll', 'roll', 55],
    ['gutter', 'other', 'Roofing and guttering', 'mat', 'Gutter 4 m', 'each', 8], ['gbracket', 'other', 'Roofing and guttering', 'mat', 'Gutter bracket', 'each', 0.9], ['gunion', 'other', 'Roofing and guttering', 'mat', 'Gutter union', 'each', 2.5], ['gstop', 'other', 'Roofing and guttering', 'mat', 'Gutter stop end', 'each', 1.6], ['goutlet', 'other', 'Roofing and guttering', 'mat', 'Gutter outlet', 'each', 3.5], ['gpipe', 'other', 'Roofing and guttering', 'mat', 'Downpipe 2.5 m', 'each', 9], ['gclip', 'other', 'Roofing and guttering', 'mat', 'Downpipe clip', 'each', 1.2],
    ['carpet', 'flooring', 'Carpet and vinyl', 'mat', 'Carpet or vinyl', 'm²', 14], ['cunder', 'flooring', 'Carpet and vinyl', 'mat', 'Carpet underlay', 'm²', 4], ['gripper', 'flooring', 'Carpet and vinyl', 'mat', 'Gripper rod', 'm', 0.9], ['slc', 'flooring', 'Levelling', 'mat', 'Self-levelling compound, 20 kg', 'bag', 22],
    ['rmix', 'other', 'Groundworks and drainage', 'mat', 'Ready-mix concrete', 'm³', 125], ['dpipe', 'other', 'Groundworks and drainage', 'mat', 'Drain pipe 100 mm × 3 m', 'each', 11], ['dcoup', 'other', 'Groundworks and drainage', 'mat', 'Drain coupler 100 mm', 'each', 3.5], ['dbend', 'other', 'Groundworks and drainage', 'mat', 'Drain bend 100 mm', 'each', 6], ['pea', 'other', 'Groundworks and drainage', 'mat', 'Pea gravel or drainage stone', 'm³', 40],
    ['lab_day', 'labour', 'Day and hourly rates', 'day', 'Your day rate', 'day', 220], ['lab_hour', 'labour', 'Day and hourly rates', 'hour', 'Your hourly rate', 'hour', 0], ['lab_mate', 'labour', 'Day and hourly rates', 'lab', 'Labourer, day rate', 'day', 140], ['lab_app', 'labour', 'Day and hourly rates', 'lab', 'Apprentice, day rate', 'day', 100],
    ['lab_call', 'labour', 'Call-outs and small jobs', 'lab', 'Call-out charge', 'each', 50], ['lab_min', 'labour', 'Call-outs and small jobs', 'lab', 'Small job, minimum charge', 'each', 80],
    ['cls38', 'timber', 'CLS studwork', 'mat', 'CLS 38 × 38', 'm', 1.3], ['cls63', 'timber', 'CLS studwork', 'mat', 'CLS 38 × 63', 'm', 1.88, 'tp'], ['cls89', 'timber', 'CLS studwork', 'mat', 'CLS 38 × 89', 'm', 2.72, 'tp'], ['cls140', 'timber', 'CLS studwork', 'mat', 'CLS 38 × 140', 'm', 4.2],
    ['c16_75', 'timber', 'Structural timber (C16 and C24)', 'mat', 'C16 47 × 75', 'm', 2.9], ['c16_100', 'timber', 'Structural timber (C16 and C24)', 'mat', 'C16 47 × 100', 'm', 3.6], ['c16_125', 'timber', 'Structural timber (C16 and C24)', 'mat', 'C16 47 × 125', 'm', 4.4],
    ['c24_150', 'timber', 'Structural timber (C16 and C24)', 'mat', 'C24 47 × 150 joist', 'm', 5.4], ['c24_175', 'timber', 'Structural timber (C16 and C24)', 'mat', 'C24 47 × 175 joist', 'm', 6.4], ['c24_200', 'timber', 'Structural timber (C16 and C24)', 'mat', 'C24 47 × 200 joist', 'm', 7.4], ['c24_225', 'timber', 'Structural timber (C16 and C24)', 'mat', 'C24 47 × 225 joist', 'm', 8.6],
    ['bat2538', 'timber', 'Battens', 'mat', 'Roofing batten 25 × 38', 'm', 0.8], ['bat2550', 'timber', 'Battens', 'mat', 'Treated batten 25 × 50', 'm', 0.95], ['bat3850', 'timber', 'Battens', 'mat', 'Treated batten 38 × 50', 'm', 1.35],
    ['pse1944', 'timber', 'Planed timber', 'mat', 'Planed softwood 19 × 44', 'm', 1.6], ['pse1969', 'timber', 'Planed timber', 'mat', 'Planed softwood 19 × 69', 'm', 2.3], ['pse2294', 'timber', 'Planed timber', 'mat', 'Planed softwood 22 × 94', 'm', 2.9], ['pse25144', 'timber', 'Planed timber', 'mat', 'Planed softwood 25 × 144', 'm', 4.6],
    ['deck32', 'timber', 'Decking and fencing', 'mat', 'Decking board 32 × 125', 'm', 2.9], ['dpost', 'timber', 'Decking and fencing', 'mat', 'Treated post 100 × 100', 'm', 6.5], ['frail', 'timber', 'Decking and fencing', 'mat', 'Treated rail 47 × 75', 'm', 2.4], ['fpost', 'timber', 'Decking and fencing', 'mat', 'Fence post 75 × 75', 'm', 3.2],
    ['pb2412', 'boards', 'Plasterboard', 'mat', 'Plasterboard 12.5 mm 2400 × 1200', 'sheet', 12.08, 'tp'], ['pb2409', 'boards', 'Plasterboard', 'mat', 'Plasterboard 12.5 mm 2400 × 900', 'sheet', 10.5], ['pb95', 'boards', 'Plasterboard', 'mat', 'Plasterboard 9.5 mm 2400 × 1200', 'sheet', 10.5], ['pb15', 'boards', 'Plasterboard', 'mat', 'Plasterboard 15 mm 2400 × 1200', 'sheet', 14.5],
    ['pbmr', 'boards', 'Plasterboard', 'mat', 'Moisture-resistant plasterboard 2400 × 1200', 'sheet', 16], ['pbfr', 'boards', 'Plasterboard', 'mat', 'Fire-resistant plasterboard 12.5 mm 2400 × 1200', 'sheet', 15.5], ['pbac', 'boards', 'Plasterboard', 'mat', 'Acoustic plasterboard 12.5 mm 2400 × 1200', 'sheet', 19],
    ['ply18', 'boards', 'Plywood and OSB', 'mat', 'Plywood 18 mm 2440 × 1220', 'sheet', 45], ['ply12', 'boards', 'Plywood and OSB', 'mat', 'Plywood 12 mm 2440 × 1220', 'sheet', 32], ['ply9', 'boards', 'Plywood and OSB', 'mat', 'Plywood 9 mm 2440 × 1220', 'sheet', 26], ['ply6', 'boards', 'Plywood and OSB', 'mat', 'Plywood 6 mm 2440 × 1220', 'sheet', 19],
    ['marine18', 'boards', 'Plywood and OSB', 'mat', 'Marine plywood 18 mm 2440 × 1220', 'sheet', 68], ['osb18', 'boards', 'Plywood and OSB', 'mat', 'OSB3 18 mm 2440 × 1220', 'sheet', 28], ['osb11', 'boards', 'Plywood and OSB', 'mat', 'OSB3 11 mm 2440 × 1220', 'sheet', 17],
    ['mdf18', 'boards', 'MDF and hardboard', 'mat', 'MDF 18 mm 2440 × 1220', 'sheet', 33], ['mdf12', 'boards', 'MDF and hardboard', 'mat', 'MDF 12 mm 2440 × 1220', 'sheet', 24], ['mdf9', 'boards', 'MDF and hardboard', 'mat', 'MDF 9 mm 2440 × 1220', 'sheet', 19], ['mdfmr', 'boards', 'MDF and hardboard', 'mat', 'Moisture-resistant MDF 18 mm 2440 × 1220', 'sheet', 42], ['hard3', 'boards', 'MDF and hardboard', 'mat', 'Hardboard 3 mm 2440 × 1220', 'sheet', 7],
    ['cem12', 'boards', 'Cement and tile backer', 'mat', 'Cement board 12 mm 1200 × 800', 'sheet', 22], ['tbb10', 'boards', 'Cement and tile backer', 'mat', 'Tile backer board 10 mm 1200 × 600', 'sheet', 14.5],
    ['screws', 'fixings', 'Screws and nails', 'mat', 'Drywall screws, box of 1000', 'box', 9], ['ws440', 'fixings', 'Screws and nails', 'mat', 'Wood screws 4 × 40, box of 200', 'box', 5.5], ['ws560', 'fixings', 'Screws and nails', 'mat', 'Wood screws 5 × 60, box of 200', 'box', 8.5], ['ws5100', 'fixings', 'Screws and nails', 'mat', 'Wood screws 5 × 100, box of 100', 'box', 9],
    ['dscrew', 'fixings', 'Screws and nails', 'mat', 'Decking screws 4.5 × 60, box of 200', 'box', 11], ['nail65', 'fixings', 'Screws and nails', 'mat', 'Round wire nails 65 mm, 1 kg bag', 'bag', 4.5], ['nail50', 'fixings', 'Screws and nails', 'mat', 'Oval nails 50 mm, 1 kg bag', 'bag', 4], ['fixings', 'fixings', 'Screws and nails', 'mat', 'Nails and fixings allowance', 'each', 12],
    ['plugs', 'fixings', 'Plugs, anchors and brackets', 'mat', 'Wall plugs, pack of 100', 'pack', 4.5], ['pbfix', 'fixings', 'Plugs, anchors and brackets', 'mat', 'Plasterboard fixings, pack of 50', 'pack', 8], ['frame100', 'fixings', 'Plugs, anchors and brackets', 'mat', 'Frame fixings 7.5 × 100, box of 50', 'box', 24],
    ['hanger', 'fixings', 'Plugs, anchors and brackets', 'mat', 'Joist hanger', 'each', 1.6], ['strap', 'fixings', 'Plugs, anchors and brackets', 'mat', 'Restraint strap', 'each', 2.4], ['bracket', 'fixings', 'Plugs, anchors and brackets', 'mat', 'Angle brackets, pack of 10', 'pack', 6],
    ['hinges', 'fixings', 'Hinges and hardware', 'mat', 'Door hinges', 'pair', 6], ['bbhinge', 'fixings', 'Hinges and hardware', 'mat', 'Ball-bearing hinges', 'pair', 9], ['fhinge', 'fixings', 'Hinges and hardware', 'mat', 'Fire door hinges', 'pair', 12], ['dstop', 'fixings', 'Hinges and hardware', 'mat', 'Door stop', 'each', 3],
    ['adhesive', 'fixings', 'Adhesives and foam', 'mat', 'Grab adhesive', 'tube', 5], ['foam', 'fixings', 'Adhesives and foam', 'mat', 'Expanding foam, 750 ml can', 'each', 6.5], ['glue', 'fixings', 'Adhesives and foam', 'mat', 'Wood glue, 1 litre', 'each', 9],
    ['skirt', 'finishing', 'Skirting and architrave', 'mat', 'MDF skirting 18 × 119', 'm', 3.2], ['skirt144', 'finishing', 'Skirting and architrave', 'mat', 'MDF skirting 18 × 144', 'm', 4.1], ['skirt169', 'finishing', 'Skirting and architrave', 'mat', 'MDF skirting 18 × 169', 'm', 5], ['pskirt', 'finishing', 'Skirting and architrave', 'mat', 'Softwood skirting 19 × 144', 'm', 4.8],
    ['arch', 'finishing', 'Skirting and architrave', 'mat', 'MDF architrave 18 × 69', 'm', 1.8], ['arch94', 'finishing', 'Skirting and architrave', 'mat', 'MDF architrave 18 × 94', 'm', 2.4],
    ['dado', 'finishing', 'Rails and window boards', 'mat', 'Dado rail', 'm', 2.3], ['pic', 'finishing', 'Rails and window boards', 'mat', 'Picture rail', 'm', 2], ['wboard', 'finishing', 'Rails and window boards', 'mat', 'Window board 25 × 225', 'm', 9.5],
    ['plaster', 'finishing', 'Plastering and jointing', 'mat', 'Multi-finish plaster 25 kg', 'bag', 12], ['bond', 'finishing', 'Plastering and jointing', 'mat', 'Bonding coat plaster 25 kg', 'bag', 11.5], ['pva', 'finishing', 'Plastering and jointing', 'mat', 'PVA bonding agent, 5 litre', 'each', 14],
    ['joint', 'finishing', 'Plastering and jointing', 'mat', 'Jointing compound, 12.5 kg', 'each', 15], ['scrim', 'finishing', 'Plastering and jointing', 'mat', 'Scrim tape, 90 m roll', 'roll', 4.5], ['bead', 'finishing', 'Plastering and jointing', 'mat', 'Corner bead, 3 m', 'length', 2.8],
    ['caulk', 'finishing', 'Sealants and decorating', 'mat', 'Decorators caulk', 'tube', 3], ['silicone', 'finishing', 'Sealants and decorating', 'mat', 'Silicone sealant', 'tube', 5.5], ['mask', 'finishing', 'Sealants and decorating', 'mat', 'Masking tape', 'roll', 3.5],
    ['primer', 'finishing', 'Sealants and decorating', 'mat', 'Wood primer, 2.5 litre', 'each', 22], ['satin', 'finishing', 'Sealants and decorating', 'mat', 'Satin paint, 2.5 litre', 'each', 24], ['emul', 'finishing', 'Sealants and decorating', 'mat', 'Emulsion paint, 10 litre', 'each', 28],
    ['door', 'doors', 'Doors', 'mat', 'Internal door, standard', 'each', 70], ['doorg', 'doors', 'Doors', 'mat', 'Internal door, glazed', 'each', 105], ['fd30', 'doors', 'Doors', 'mat', 'Fire door FD30', 'each', 135],
    ['lining', 'doors', 'Linings and frames', 'mat', 'Door lining set', 'set', 38], ['flining', 'doors', 'Linings and frames', 'mat', 'Fire door lining set', 'set', 65],
    ['latch', 'doors', 'Ironmongery', 'mat', 'Latch and handle set', 'set', 18], ['handles', 'doors', 'Ironmongery', 'mat', 'Lever handles on rose', 'pair', 14], ['mlock', 'doors', 'Ironmongery', 'mat', 'Mortice lock', 'each', 16], ['block', 'doors', 'Ironmongery', 'mat', 'Bathroom lock set', 'set', 12], ['closer', 'doors', 'Ironmongery', 'mat', 'Door closer', 'each', 35],
    ['chip22', 'flooring', 'Floor boards and sheets', 'mat', 'Chipboard flooring P5 22 mm 2400 × 600', 'sheet', 11.5], ['tgb', 'flooring', 'Floor boards and sheets', 'mat', 'Softwood floorboard 19 × 125', 'm', 2.7],
    ['lam8', 'flooring', 'Laminate and underlay', 'mat', 'Laminate flooring 8 mm', 'm²', 11], ['under', 'flooring', 'Laminate and underlay', 'mat', 'Flooring underlay, 15 m² roll', 'roll', 18],
    ['thresh', 'flooring', 'Trims and beading', 'mat', 'Threshold bar', 'each', 8], ['scotia', 'flooring', 'Trims and beading', 'mat', 'Scotia beading', 'm', 1.3], ['quad', 'flooring', 'Trims and beading', 'mat', 'Quadrant beading', 'm', 1.2],
    ['ins50', 'insulation', 'Mineral wool', 'mat', 'Acoustic insulation 50 mm', 'm²', 3.2], ['ins100', 'insulation', 'Mineral wool', 'mat', 'Acoustic insulation 100 mm', 'm²', 4.5], ['loft100', 'insulation', 'Mineral wool', 'mat', 'Loft insulation roll 100 mm', 'roll', 9], ['loft170', 'insulation', 'Mineral wool', 'mat', 'Loft insulation roll 170 mm', 'roll', 14],
    ['pir50', 'insulation', 'PIR boards', 'mat', 'PIR board 50 mm 2400 × 1200', 'sheet', 26], ['pir100', 'insulation', 'PIR boards', 'mat', 'PIR board 100 mm 2400 × 1200', 'sheet', 46],
    ['vcl', 'insulation', 'Membranes and tapes', 'mat', 'Vapour control layer, 50 m roll', 'roll', 32], ['foil', 'insulation', 'Membranes and tapes', 'mat', 'Foil tape', 'roll', 8],
    ['skip', 'other', 'Skips and waste', 'mat', 'Skip hire, 6 yard', 'each', 280], ['waste', 'other', 'Skips and waste', 'mat', 'Waste removal, van load', 'each', 60], ['sacks', 'other', 'Skips and waste', 'mat', 'Rubble sacks, pack of 10', 'pack', 7],
    ['dust', 'other', 'Site consumables', 'mat', 'Dust sheet 4 × 5 m', 'each', 6], ['floorp', 'other', 'Site consumables', 'mat', 'Floor protection roll', 'roll', 28], ['paper', 'other', 'Site consumables', 'mat', 'Sanding sheets, pack of 10', 'pack', 12],
    ['tower', 'other', 'Hire', 'lab', 'Scaffold tower hire', 'day', 45], ['steps', 'other', 'Hire', 'lab', 'Podium steps hire', 'day', 20]
  ].map(([key, cat, sub, kind, name, unit, price, src]) => ({key, cat, sub, kind, name, unit, price, src: src || ''}));

  const rates = () => { const p = T.data().profile; if (p.dayRate == null) p.dayRate = 220; if (p.markup == null) p.markup = 15; if (p.vatReg == null) p.vatReg = !!p.vatNo; return p; };
  T.rates = rates;
  const guessCat = n => /labour|rate\b|day rate|hourly/i.test(n) ? 'labour' : /\bcls\b|timber|c16|c24|joist|batten|stud/i.test(n) ? 'timber' : /board|ply|osb|chipboard/i.test(n) ? 'boards'
    : /screw|nail|fixing|hinge|adhesive|glue/i.test(n) ? 'fixings' : /plaster|skirt|archit|caulk|paint/i.test(n) ? 'finishing' : /door|lining|latch/i.test(n) ? 'doors' : /insul|wool/i.test(n) ? 'insulation' : 'other';
  const fixItem = x => { if (!x.id) x.id = T.uid(); if (!x.kind) x.kind = 'lab'; if (!x.cat) x.cat = guessCat(x.name || ''); if (x.key == null) x.key = ''; if (x.src == null) x.src = ''; if (x.sub == null) { const st = x.key && T.STARTER.find(v => v.key === x.key); x.sub = st && st.cat === x.cat ? st.sub : ''; } };
  T.book = () => { const d = T.data(); d.prices = d.prices || []; d.prices.forEach(fixItem); return d.prices; };
  /* what you pay (or charge, for labour), and what the customer pays */
  T.cost = x => x.kind === 'day' ? +rates().dayRate || 0 : x.kind === 'hour' ? p4((+rates().dayRate || 0) / 8) : +x.price || 0;
  T.sell = x => x.kind === 'mat' ? p2(T.cost(x) * (1 + (+rates().markup || 0) / 100)) : T.cost(x);
  T.itemByKey = k => k ? T.book().find(x => x.key === k || x.id === k) || null : null;
  /* add the starting list (any missing items); mult scales material prices, e.g. 0.9 for "about 10% cheaper" */
  /* the everyday items every new user starts with; the rest of T.STARTER is there to browse and add */
  T.CORE = ['lab_day', 'lab_hour', 'lab_mate', 'cls63', 'cls89', 'c16_75', 'c16_100', 'c24_150', 'pb2412', 'pb2409', 'pbmr', 'ply18', 'osb18', 'screws', 'fixings', 'hinges', 'adhesive', 'plaster', 'skirt', 'arch', 'caulk', 'lining', 'door', 'latch', 'ins100', 'skip', 'waste'];
  /* add the standard items with these keys (any missing ones); mult scales material prices, e.g. 0.9 for "about 10% cheaper" */
  T.priceAddKeys = (keys, mult = 1) => {
    const b = T.book(); let n = 0;
    T.STARTER.forEach(s => { if (!keys.includes(s.key) || b.some(x => x.key === s.key)) return; b.push(Object.assign({id: T.uid()}, s, {price: s.kind === 'mat' ? p2(s.price * mult) : s.price, src: mult === 1 ? s.src : ''})); n++; });
    T.save(); return n;
  };
  T.priceAddStarter = (mult = 1) => T.priceAddKeys(T.CORE, mult);
  /* move every material price up or down by pct; returns what it was so it can be undone */
  T.priceAdjust = pct => { const before = T.book().map(x => [x.id, x.price, x.src]); T.book().forEach(x => { if (x.kind === 'mat') { x.price = p2(x.price * (1 + pct / 100)); x.src = ''; } }); T.save(); return before; };
  T.priceRestore = before => { const b = T.book(); before.forEach(([id, p, s]) => { const x = b.find(v => v.id === id); if (x) { x.price = p; x.src = s; } }); T.save(); };
  /* save the priced lines of a quote as fixed prices (matched by name and unit) */
  T.priceSave = lines => {
    const b = T.book(); let added = 0, updated = 0;
    lines.forEach(l => {
      const name = (l.d || '').trim(), price = p4(l.price); if (!name || !(price > 0)) return;
      const hit = b.find(x => x.name.toLowerCase() === name.toLowerCase() && (x.unit || '') === (l.unit || ''));
      if (hit) { if (T.sell(hit) !== price) { if (hit.kind === 'day' || hit.kind === 'hour') return; hit.kind = 'lab'; hit.price = price; hit.src = ''; updated++; } }
      else { b.push({id: T.uid(), key: '', name, unit: l.unit || '', price, kind: 'lab', cat: guessCat(name), src: ''}); added++; }
    });
    T.save(); return {added, updated};
  };

  /* Job prices: a job made of materials (quantity per unit of the job) and labour hours per unit, priced from the book.
     The quantities are rules of thumb to start from; every one can be changed, and every quote says to check on site. */
  T.STARTER_KITS = [
    {key: 'k_wall', icon: 'wall', name: 'Stud wall, framed and boarded both sides', unit: 'm²', hours: 1, parts: [['cls89', 2.9], ['pb2412', 0.76], ['screws', 0.025], ['fixings', 0.05]], note: 'CLS at 600 mm centres with a row of noggins, 12.5 mm board both sides, 10% board waste.'},
    {key: 'k_door', icon: 'door', name: 'Hang an internal door with new lining', unit: 'door', hours: 4, parts: [['lining', 1], ['door', 1], ['hinges', 1.5], ['latch', 1], ['arch', 10.4], ['fixings', 0.25]], note: 'Lining, door, one and a half pairs of hinges, latch, and architrave both sides.'},
    {key: 'k_skirt', icon: 'skirt', name: 'Fit skirting board', unit: 'm', hours: 0.25, parts: [['skirt', 1.1], ['adhesive', 0.1], ['caulk', 0.05]], note: '10% extra skirting for cuts and joints.'},
    {key: 'k_arch', icon: 'arch', name: 'Fit architrave', unit: 'door side', hours: 0.75, parts: [['arch', 5.2], ['caulk', 0.1]], note: 'One side of a standard door: two legs and a head.'},
    {key: 'k_loft', icon: 'loft', name: 'Board a loft', unit: 'm²', hours: 0.4, parts: [['osb18', 0.37], ['fixings', 0.05]], note: '18 mm OSB, 10% waste. Raising the floor above the insulation is extra.'},
    {key: 'k_pipe', icon: 'pipe', name: 'Box in pipes', unit: 'm', hours: 1, parts: [['cls63', 2.5], ['pb2412', 0.2], ['screws', 0.01], ['fixings', 0.05]], note: 'A two-sided box with a CLS frame and plasterboard.'}
  ];
  const kitFrom = k => Object.assign({id: T.uid()}, k, {parts: k.parts.map(([key, qty]) => ({key, qty}))});
  T.kits = () => { const d = T.data(); if (!Array.isArray(d.kits)) d.kits = T.STARTER_KITS.map(kitFrom); return d.kits; };
  T.kitAddStarter = () => { const ks = T.kits(); let n = 0; T.STARTER_KITS.forEach(k => { if (!ks.some(x => x.key === k.key)) { ks.push(kitFrom(k)); n++; } }); T.save(); return n; };
  T.kitPart = p => T.itemByKey(p.key) || null;
  T.kitCalc = (k, n = 1) => {
    const hr = p4((+rates().dayRate || 0) / 8);
    const parts = (k.parts || []).map(p => { const it = T.kitPart(p); return {p, it, qty: (+p.qty || 0) * n, each: it ? T.sell(it) : 0}; });
    const mat = p2(parts.reduce((t, x) => t + x.qty * x.each, 0)), lab = p2((+k.hours || 0) * n * hr);
    return {parts, mat, lab, total: p2(mat + lab), hours: (+k.hours || 0) * n, hr, missing: parts.filter(x => !x.it).length};
  };
  const COUNTED = /^(sheet|sheets|each|set|sets|box|boxes|bag|bags|tube|tubes|pair|pairs|door|doors|length|lengths|roll|rolls|pack|packs)$/i;
  /* the quote lines for n units of a job: itemised (materials rounded up to what you can buy, then labour) or one line */
  T.kitLines = (k, n, one) => {
    const c = T.kitCalc(k, 1);
    if (one) return [T.mkLine(k.name, n, k.unit, c.total)];
    const lines = c.parts.filter(x => x.it && x.p.qty > 0).map(x => {
      const raw = (+x.p.qty) * n, q = COUNTED.test(x.it.unit) ? Math.ceil(raw - 1e-9) : Math.ceil(raw * 10 - 1e-9) / 10;
      return T.mkLine(x.it.name, q, x.it.unit, x.each);
    });
    const h = Math.ceil((+k.hours || 0) * n * 4 - 1e-9) / 4, label = 'Labour: ' + k.name.charAt(0).toLowerCase() + k.name.slice(1);
    if (h > 0) lines.push(h >= 8 ? T.mkLine(label, Math.ceil(h / 8 * 4 - 1e-9) / 4, 'days', rates().dayRate) : T.mkLine(label, h, 'hours', c.hr));
    return lines;
  };
  /* a + / − number control: UI.stepper(id, value, {pre, post, step}) and UI.stepBind(container, cb) */
  UI.stepper = (id, v, o = {}) => `<div class="step" data-step="${o.step || 1}" data-min="${o.min != null ? o.min : 0}"><button type="button" class="sb" data-d="-1" aria-label="Less">−</button><label class="sv">${o.pre ? `<span>${esc(o.pre)}</span>` : ''}<input id="${id}" type="number" inputmode="decimal" step="any" value="${esc(v)}" aria-label="${esc(o.label || id)}">${o.post ? `<span>${esc(o.post)}</span>` : ''}</label><button type="button" class="sb" data-d="1" aria-label="More">+</button></div>`;
  UI.stepBind = (el, cb) => {
    el.addEventListener('click', e => {
      const b = e.target.closest('.sb'); if (!b) return;
      const w = b.closest('.step'), inp = w.querySelector('input'), st = +w.dataset.step || 1, mn = +w.dataset.min;
      const v = Math.max(mn, Math.round(((+inp.value || 0) + st * +b.dataset.d) * 1e4) / 1e4);
      inp.value = String(+v.toFixed(4)); inp.dispatchEvent(new Event('input', {bubbles: true})); if (cb) cb(inp);
    });
  };
  const unitPer = u => ({day: 'day', days: 'day', hour: 'hour', hours: 'hour', sheets: 'sheet', boxes: 'box', bags: 'bag', tubes: 'tube', pairs: 'pair', sets: 'set'}[u] || u);
  UI.per = u => u ? 'per ' + unitPer(u) : '';

  /* ---------- the lines of a quote, invoice or extra-work document ---------- */
  const num = n => String(+(+n || 0).toFixed(3));
  const hasQty = i => i.qty != null && !(+i.qty === 1 && !i.unit);
  const PLURAL = {sheet: 'sheets', box: 'boxes', bag: 'bags', tube: 'tubes', pair: 'pairs', set: 'sets', day: 'days', hour: 'hours', door: 'doors', length: 'lengths', roll: 'rolls', pack: 'packs'};
  UI.qtyText = i => num(i.qty) + (i.unit ? ' ' + (+i.qty !== 1 && PLURAL[i.unit] ? PLURAL[i.unit] : i.unit) : '');
  /* prices show as pounds and pence, and keep a third or fourth decimal only when there is one (a screw at £0.035) */
  UI.priceText = n => { n = +n || 0; if (Math.abs(p2(n) - n) < 1e-9) return T.gbp(n); return (n < 0 ? '−' : '') + '£' + String(+Math.abs(n).toFixed(4)); };
  UI.lineText = (i, blank = 'Item') => hasQty(i) ? `${i.d || blank}: ${UI.qtyText(i)} × ${UI.priceText(i.price)} = ${T.gbp(T.lineAmt(i))}` : `${i.d || blank}: ${T.gbp(T.lineAmt(i))}`;
  UI.vatText = d => { if (!d.vatOn) return []; const by = T.totals(d).vatBy; return by.map(g => `VAT at ${g.rate}%${by.length > 1 ? ' on ' + T.gbp(g.net) : ''}: ${T.gbp(g.vat)}`); };
  /* the table on the document: items (with quantity and price each when any line has them), subtotal, VAT per rate, total */
  UI.docTable = (d, o = {}) => {
    const money = T.gbp, items = o.filter ? d.items.filter(o.filter) : d.items, t = T.totals(d), cell = 'padding:7px 0;border-bottom:1px solid #e6dccb';
    const detail = items.some(hasQty), cols = detail ? 4 : 2, right = 'text-align:right;padding-left:6px;white-space:nowrap';
    const mixed = d.vatOn && new Set(items.map(i => T.lineRate(d, i))).size > 1;
    const th = `${right};padding-bottom:4px;color:#6b6257;font-size:.75em;text-transform:uppercase;letter-spacing:.05em;font-weight:600`;
    const head = detail ? `<tr><td style="${th};text-align:left;padding-left:0">Item</td><td style="${th}">Qty</td><td style="${th}">Each</td><td style="${th}">Amount</td></tr>` : '';
    const rows = items.map(i => `<tr><td style="${cell}">${esc(i.d || o.blank || 'Item')}${mixed ? `<div style="color:#6b6257;font-size:.8em">VAT ${T.lineRate(d, i)}%</div>` : ''}</td>${detail ? `<td style="${cell};${right}">${hasQty(i) ? esc(UI.qtyText(i)) : ''}</td><td style="${cell};${right}">${hasQty(i) ? esc(UI.priceText(i.price)) : ''}</td>` : ''}<td style="${cell};${right}">${money(T.lineAmt(i))}</td></tr>`).join('');
    const tot = (a, b, bold) => { const st = bold ? 'font-weight:700;font-size:1.15em;border-top:2px solid #1c1915' : ''; return `<tr><td colspan="${cols - 1}" style="padding:6px 0;${st}">${a}</td><td style="padding:6px 0;${right};${st}">${b}</td></tr>`; };
    const vat = d.vatOn ? t.vatBy.map(g => tot(`VAT at ${g.rate}%${t.vatBy.length > 1 ? ' on ' + money(g.net) : ''}`, money(g.vat))).join('') : '';
    return `<table style="width:100%;border-collapse:collapse${detail ? ';font-size:.9em' : ''}">${head}${rows}${tot('Subtotal', money(t.subtotal))}${vat}${tot(o.totalLabel || 'Total', money(t.total), o.bold !== false)}${(o.more || []).map(m => tot(m[0], m[1], m[2])).join('')}</table>`;
  };
  /* The extra rows and wording for CIS and the reverse charge, shown under the total on an invoice. */
  UI.taxRows = d => {
    const rows = [], money = T.gbp, c = T.cisCalc(d), t = T.totals(d);
    if (c.rate != null) {
      rows.push([`Labour ${money(c.labour)}, materials ${money(c.materials)}`, '']);
      rows.push([`Less CIS deduction (${c.rate}% of labour)`, '−' + money(c.deduction)]);
    }
    if (d.rc && d.vatOn) rows.push(['Less VAT, which the customer pays to HMRC (reverse charge)', '−' + money(t.vat)]);
    if (rows.length) rows.push(['To pay', money(T.payable(d)), true]);
    return rows;
  };
  UI.taxNote = d => d.rc && d.vatOn ? 'Domestic reverse charge: customer to pay the VAT to HMRC. VAT Act 1994 section 55A applies.' : '';
  UI.taxText = d => UI.taxRows(d).filter(r => r[1]).map(r => `${r[0]}: ${r[1]}`).concat(UI.taxNote(d) || []);
  /* VAT choice for the whole document, then an optional rate on each line */
  UI.vatSelect = (d, pr) => `<label class="f"><span>VAT</span><select id="vatSel"><option value="none"${d.vatOn ? '' : ' selected'}>No VAT added</option>${T.VAT_RATES.map(r => `<option value="${r.rate}"${d.vatOn && T.docRate(d) === r.rate ? ' selected' : ''}>Add VAT at ${r.rate}% (${r.name})</option>`).join('')}</select></label>
<p class="muted" style="margin:-4px 0 12px;font-size:13px">${d.vatOn && !pr.vatNo ? 'Add your VAT number in Profile so it shows on the document. ' : ''}You choose the rate. Check which one applies to the work with HMRC or your accountant.</p>`;
  UI.vatSet = (d, v) => { if (v === 'none') d.vatOn = false; else { d.vatOn = true; d.vatRate = +v; } };
  UI.linesHTML = (d, o = {}) => {
    T.fixLines(d.items);
    return `<datalist id="units">${['each', 'm', 'sq m', 'sheets', 'boxes', 'bags', 'days', 'hours', 'item'].map(u => `<option value="${u}">`).join('')}</datalist>` + d.items.map((i, n) => `<div class="line" data-n="${n}">
<input class="d" type="text" value="${esc(i.d)}" placeholder="${esc(o.ph || 'Material or work, e.g. 12.5 mm plasterboard')}" aria-label="Description">
<div class="g"><label>Qty<input class="q" type="number" inputmode="decimal" step="any" value="${i.qty || ''}" placeholder="0"></label><label>Unit<input class="u" type="text" list="units" value="${esc(i.unit)}" placeholder="each" autocapitalize="none" autocomplete="off"></label><label>Price each (£)<input class="a" type="number" inputmode="decimal" step="any" value="${i.price || ''}" placeholder="0.00"></label></div>
<div class="foot">${o.mat ? `<label class="matbox"><input type="checkbox" class="m"${i.mat ? ' checked' : ''}> Materials</label>` : ''}${d.vatOn ? `<select class="v" aria-label="VAT rate for this line"><option value="">Same as the rest (${T.docRate(d)}%)</option>${T.VAT_RATES.map(r => `<option value="${r.rate}"${i.vat != null && i.vat !== '' && +i.vat === r.rate ? ' selected' : ''}>${r.rate}% VAT (${r.name})</option>`).join('')}</select>` : '<span></span>'}<b class="lt">${T.gbp(T.lineAmt(i))}</b><button class="btn small danger" data-rm aria-label="Remove line" type="button">✕</button></div></div>`).join('') +
      `<div class="addbar"><button class="btn main" id="addJob" type="button">${UI.icon('wall')}Add a job</button><button class="btn" id="fromPrices" type="button">${UI.icon('tag')}From my prices</button><button class="btn" id="addLine" type="button">${esc(o.add || '＋ Blank line')}</button></div><p class="muted" style="margin:0 0 14px;font-size:13px">${esc(o.hint || 'A minus price takes money off.')} <button class="linkbtn" id="savePrices" type="button">Save these lines to my prices</button></p>`;
  };
  /* the list of items, grouped by category and then subcategory. o.cat and o.sub: filters in use (their headings are left out); o.flat: no headings (searching) */
  UI.bookList = (rows, row, o = {}) => {
    let h = '';
    T.CATS.forEach(c => {
      const l = rows.filter(x => x.cat === c.id); if (!l.length) return;
      const groups = (T.SUBS[c.id] || []).concat(['']).map(sb => ({sb, l: l.filter(x => T.subOf(x) === sb).sort((a, b) => (a.name || '').localeCompare(b.name || ''))})).filter(g => g.l.length);
      if (!o.cat && !o.flat) h += `<div class="lh">${UI.icon(c.icon)}${esc(c.name)}</div>`;
      groups.forEach(g => { if (!o.flat && !o.sub && groups.length > 1) h += `<div class="lh2">${esc(g.sb || 'Other')}</div>`; h += g.l.map(row).join(''); });
    });
    return h;
  };
  /* the subcategory chips for the chosen category (none when there is only one to choose) */
  UI.subChips = (list, cat, sub) => {
    if (!cat) return '';
    const have = (T.SUBS[cat] || []).filter(sb => list.some(x => x.cat === cat && T.subOf(x) === sb));
    return have.length < 2 ? '' : `<button type="button" class="chip" data-s="" aria-pressed="${!sub}">All</button>` + have.map(sb => `<button type="button" class="chip" data-s="${esc(sb)}" aria-pressed="${sub === sb}">${esc(sb)}</button>`).join('');
  };
  /* pick one item from my prices; cb(item) */
  UI.priceSheet = (cb, o = {}) => {
    const list = T.book().filter(x => x.name);
    const d = UI.sheet(`<h3>${esc(o.title || 'Add from my prices')}</h3>${list.length ? `<input id="psq" class="search" type="search" placeholder="Search, e.g. plasterboard" aria-label="Search my prices"><div class="chips" id="psc"></div><div class="chips sub" id="pss"></div><div id="psl" class="plist"></div>` : '<p class="muted">Nothing saved yet. Open My prices to start from the standard list.</p>'}
<div class="row" style="margin-top:10px"><a class="btn grow" href="prices.html">Edit my prices</a><button class="btn" id="psno" type="button">Close</button></div>`);
    d.querySelector('#psno').onclick = () => d.close();
    const l = d.querySelector('#psl'); if (!l) return;
    let cat = '', sub = '';
    const cats = T.CATS.filter(c => list.some(x => x.cat === c.id));
    const draw = () => {
      d.querySelector('#psc').innerHTML = `<button type="button" class="chip" data-c="" aria-pressed="${!cat}">All</button>` + cats.map(c => `<button type="button" class="chip" data-c="${c.id}" aria-pressed="${cat === c.id}">${UI.icon(c.icon)}${esc(c.name)}</button>`).join('');
      d.querySelector('#pss').innerHTML = UI.subChips(list, cat, sub);
      const k = d.querySelector('#psq').value.trim().toLowerCase();
      const rows = list.filter(x => (!cat || x.cat === cat) && (!sub || T.subOf(x) === sub) && (!k || x.name.toLowerCase().includes(k)));
      const rowH = x => `<button type="button" class="prow" data-id="${esc(x.id)}"><span class="itile">${UI.icon(T.cat(x.cat).icon)}</span><span class="pm"><b>${esc(x.name)}</b><small>${esc(UI.per(x.unit))}</small></span><b class="pp">${esc(UI.priceText(T.sell(x)))}</b></button>`;
      l.innerHTML = rows.length ? UI.bookList(rows, rowH, {cat, sub, flat: !!k}) : '<p class="muted">No match.</p>';
    };
    d.querySelector('#psq').addEventListener('input', draw);
    d.querySelector('#psc').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { cat = b.dataset.c; sub = ''; draw(); } });
    d.querySelector('#pss').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { sub = b.dataset.s; draw(); } });
    l.addEventListener('click', e => { const b = e.target.closest('[data-id]'); const x = b && list.find(v => v.id === b.dataset.id); if (x) { d.close(); cb(x); } });
    draw();
  };

  /* add a whole job: pick it, say how much, and get the materials and labour as quote lines; cb(lines) */
  const QUICK = {'m²': [5, 10, 15, 20], m: [3, 5, 10, 20], door: [1, 2, 3, 4], 'door side': [1, 2, 4, 6]};
  UI.jobSheet = cb => {
    const d = UI.sheet(`<h3>Add a job</h3><div id="jsb"></div>`), body = d.querySelector('#jsb');
    const pick = () => {
      const ks = T.kits();
      body.innerHTML = `<p class="muted" style="margin:-6px 0 10px">Pick the job. You see the price before anything goes on the quote.</p>
<div class="kgrid">${ks.map(k => { const c = T.kitCalc(k); return `<button type="button" class="ktile" data-k="${esc(k.id)}">${UI.icon(k.icon || 'tag')}<b>${esc(k.name)}</b><span>${esc(UI.priceText(c.total))} ${esc(UI.per(k.unit))}</span></button>`; }).join('')}</div>
<div class="row" style="margin-top:12px"><a class="btn grow" href="prices.html#jobs">Edit job prices</a><button class="btn" id="jsno" type="button">Close</button></div>`;
      body.querySelector('#jsno').onclick = () => d.close();
    };
    /* what to ask for each job, in plain words (custom jobs fall back to "How many <unit>?") */
    const ASK = {
      k_wall: {q: 'How big is the wall?', dims: ['Length', 'Height'], start: [4, 2.4], hint: 'Length along the wall and height floor to ceiling. Door openings are not taken off.'},
      k_loft: {q: 'How big is the area to board?', dims: ['Length', 'Width'], start: [4, 3], hint: 'The floor area you are boarding.'},
      k_door: {q: 'How many doors?', hint: 'Each gets a new lining, door, hinges, latch and architrave on both sides.'},
      k_skirt: {q: 'How many metres of skirting?', hint: 'Measure along the walls it goes on. Extra for cuts is added for you.'},
      k_arch: {q: 'How many door sides?', hint: 'One side is two legs and a head. A door with architrave both sides is 2.'},
      k_pipe: {q: 'How many metres of pipe?', hint: 'The length of pipe you are boxing in.'}
    };
    const joinAnd = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : (a[0] || '');
    const labText = l => l.unit === 'hours' && l.qty < 1 ? Math.round(l.qty * 60) + ' min' : UI.qtyText(l);
    const amount = k => {
      const ask = ASK[k.key] || {}, isArea = k.unit === 'm²', dims = ask.dims || (isArea ? ['Length', 'Width'] : null);
      const q = ask.q || (isArea ? 'How big is the area?' : `How many ${k.unit}?`), start = ask.start || [4, 3];
      const st = {n: (QUICK[k.unit] || [1])[isArea ? 1 : 0], l: start[0], h: start[1], typed: !dims};
      const step = /^(m²|m)$/.test(k.unit) ? 0.5 : 1;
      body.innerHTML = `<button type="button" class="linkbtn" id="jback">‹ All jobs</button>
<div class="jhead"><span class="itile big">${UI.icon(k.icon || 'tag')}</span><div><b>${esc(k.name)}</b></div></div>
<p class="jq">${esc(q)}</p>${ask.hint || k.note ? `<p class="muted jhint">${esc(ask.hint || k.note)}</p>` : ''}
<div id="jin"></div>
<div class="jtotal" id="jtotal"></div>
<button type="button" class="btn main" id="jadd" style="width:100%">Add to quote</button>
<label class="swrow"><span><b>Show the customer one price</b><small>instead of every item</small></span><span class="switch"><input id="jone" type="checkbox" aria-label="Show the customer one price"><i></i></span></label>
<details class="jdet"><summary>See what is included</summary><div id="jprev"></div></details>`;
      const drawIn = () => {
        const b = body.querySelector('#jin');
        b.innerHTML = dims && !st.typed
          ? `<div class="dimrow"><span>${esc(dims[0])}</span>${UI.stepper('jl', st.l, {post: 'm', step: 0.1, label: dims[0] + ' in metres'})}</div><div class="dimrow"><span>${esc(dims[1])}</span>${UI.stepper('jh', st.h, {post: 'm', step: 0.1, label: dims[1] + ' in metres'})}</div><p class="jarea" id="jarea"></p><button type="button" class="linkbtn" id="jtype">I already know the area</button>`
          : `${UI.stepper('jn', st.n, {post: k.unit, step, label: q})}<div class="chips">${(QUICK[k.unit] || []).map(v => `<button type="button" class="chip" data-v="${v}">${v}</button>`).join('')}</div>${dims ? `<button type="button" class="linkbtn" id="jtype">Measure ${esc(dims[0].toLowerCase())} × ${esc(dims[1].toLowerCase())} instead</button>` : ''}`;
      };
      let n = 0;
      const prev = () => {
        if (dims && !st.typed) { st.l = +body.querySelector('#jl').value || 0; st.h = +body.querySelector('#jh').value || 0; n = p2(st.l * st.h); st.n = n; body.querySelector('#jarea').textContent = `${num(st.l)} m × ${num(st.h)} m = ${num(n)} m²`; }
        else { n = +body.querySelector('#jn').value || 0; st.n = n; }
        const one = body.querySelector('#jone').checked;
        const items = n > 0 ? T.kitLines(k, n, false) : [], lines = n > 0 ? T.kitLines(k, n, one) : [], tot = p2(lines.reduce((t, l) => t + T.lineAmt(l), 0)), c = T.kitCalc(k);
        const lab = items.find(l => /^Labour/.test(l.d)), mats = items.filter(l => l !== lab).map(l => l.d);
        const inc = joinAnd(mats.concat(lab ? ['labour (' + labText(lab) + ')'] : []));
        body.querySelector('#jtotal').innerHTML = lines.length
          ? `<small>Price for this job</small><b>${T.gbp(tot)}</b><small>before VAT</small><p class="jinc">Includes ${esc(inc)}.</p><p class="jest">An estimate: check on site.</p>`
          : '<small>Price for this job</small><p class="muted" style="margin:6px 0 0">Enter an amount to see the price.</p>';
        body.querySelector('#jprev').innerHTML = (items.length ? items.map(l => `<div class="jl"><span>${esc(l.d)}<small>${esc(UI.qtyText(l))} × ${esc(UI.priceText(l.price))}</small></span><b>${T.gbp(T.lineAmt(l))}</b></div>`).join('') + `<p class="muted" style="font-size:13px;margin:8px 0 0">Materials include extra for waste and are rounded up to what you can buy.${one ? ' The customer sees one line.' : ''}</p>` : '')
          + (c.missing ? `<p class="warn">${c.missing} material${c.missing === 1 ? ' is' : 's are'} not in My prices, so ${c.missing === 1 ? 'it is' : 'they are'} left out.</p>` : '');
        body.querySelector('#jadd').disabled = !lines.length;
        return lines;
      };
      UI.stepBind(body);
      drawIn(); prev();
      body.addEventListener('input', prev);
      body.addEventListener('click', e => {
        const qv = e.target.closest('[data-v]'); if (qv) { body.querySelector('#jn').value = qv.dataset.v; prev(); }
        if (e.target.id === 'jtype') { st.typed = !st.typed; drawIn(); prev(); }
        if (e.target.id === 'jback') { d.close(); UI.jobSheet(cb); }
        if (e.target.id === 'jadd') { const lines = prev(); if (lines.length) { d.close(); cb(lines, k, n); } }
      });
    };
    body.addEventListener('click', e => { const t = e.target.closest('[data-k]'); if (t) { const k = T.kits().find(x => x.id === t.dataset.k); if (k) amount(k); } });
    pick();
  };
  /* o.onChange() runs after any change (save, redraw the document); o.redraw() rebuilds the edit card; o.fresh() makes a new blank line */
  UI.linesBind = (el, d, o) => {
    el.addEventListener('input', e => {
      const row = e.target.closest('.line'), c = e.target.classList; if (!row || !(c.contains('d') || c.contains('u') || c.contains('q') || c.contains('a'))) return;
      const i = d.items[+row.dataset.n]; if (!i) return;
      if (c.contains('d')) i.d = e.target.value; else if (c.contains('u')) i.unit = e.target.value.trim(); else if (c.contains('q')) i.qty = +e.target.value || 0; else i.price = p4(e.target.value);
      i.amt = T.lineAmt(i); row.querySelector('.lt').textContent = T.gbp(i.amt); o.onChange();
    });
    el.addEventListener('change', e => {
      const row = e.target.closest('.line'); if (!row) return;
      const i = d.items[+row.dataset.n]; if (!i) return;
      if (e.target.classList.contains('m')) { if (e.target.checked) i.mat = true; else delete i.mat; o.onChange(); return; }
      if (!e.target.classList.contains('v')) return;
      if (e.target.value === '') delete i.vat; else i.vat = +e.target.value; o.onChange();
    });
    el.addEventListener('click', e => {
      const row = e.target.closest('.line');
      if (e.target.closest('[data-rm]') && row) { d.items.splice(+row.dataset.n, 1); if (!d.items.length && o.keepOne) d.items.push(o.fresh()); o.onChange(); o.redraw(); }
      if (e.target.id === 'addLine') { d.items.push(o.fresh()); o.onChange(); o.redraw(); }
      const put = lines => { if (d.items.length === 1 && !d.items[0].d && !(+d.items[0].price)) d.items.splice(0, 1); d.items.push(...lines); o.onChange(); o.redraw(); };
      if (e.target.closest('#fromPrices')) UI.priceSheet(x => { const l = T.mkLine(x.name, 1, x.unit, T.sell(x), x.vat); if (x.cat !== 'labour') l.mat = true; put([l]); });
      if (e.target.closest('#addJob')) UI.jobSheet(lines => { put(lines); UI.toast(`Added ${lines.length} line${lines.length === 1 ? '' : 's'}`); });
      if (e.target.id === 'savePrices') { const r = T.priceSave(d.items); UI.toast(r.added || r.updated ? `Saved to my prices: ${r.added} new, ${r.updated} updated` : 'Name a line and give it a price to save it.'); }
    });
  };

  /* Customer sign-off, shared by quotes and extra work. The customer draws a signature on the phone, or you record that they agreed by text or email, or that they declined. */
  UI.safeSig = v => /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(v || '') ? v : '';
  UI.signHTML = (r, word, what) => {
    if (r.state === 'approved') return `<div style="margin-top:18px;padding:10px 12px;border:2px solid #2f7d4f;border-radius:8px"><b style="color:#2f7d4f">${esc(word)}</b> by ${esc(r.by)} on ${esc(T.day(r.at))}${r.via === 'message' ? ' (agreed by message)' : ''}${UI.safeSig(r.sig) ? `<div><img alt="Signature of ${esc(r.by)}" src="${UI.safeSig(r.sig)}" style="height:60px;max-width:100%"></div>` : ''}</div>`;
    if (r.state === 'declined') return `<div style="margin-top:18px;padding:10px 12px;border:2px solid #6b6257;border-radius:8px"><b>DECLINED</b> by ${esc(r.by || 'the customer')} on ${esc(T.day(r.at))}.</div>`;
    return `<div style="margin-top:22px"><div style="border-bottom:1px solid #1c1915;height:46px"></div><div style="color:#6b6257;font-size:.85em;margin-top:4px">Customer signature and date, to ${esc(what)}</div></div>`;
  };
  UI.signPad = (el, o) => {
    el.innerHTML = `<label class="f">Customer name<input id="sn" type="text" value="${esc(o.name || '')}" autocomplete="off"></label>
<div class="muted" style="margin:0 0 4px">Sign with a finger</div><canvas class="sigpad" id="pad" aria-label="Signature area"></canvas>
<div class="row" style="margin:10px 0"><button class="btn main grow" id="ok" type="button">${esc(o.approve || 'Approve')}</button><button class="btn" id="clr" type="button">Clear</button></div>
<div class="row"><button class="btn small" id="msg" type="button">They agreed by text or email</button><button class="btn small danger" id="no" type="button">Declined</button></div>`;
    if (o.plain) el.querySelectorAll('#msg,#no').forEach(b => b.remove());
    const q = id => el.querySelector('#' + id), cv = q('pad'), r = cv.getBoundingClientRect(), dpr = 2;
    cv.width = Math.max(300, Math.round(r.width)) * dpr; cv.height = 150 * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr); g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#111';
    let down = false, drawn = false;
    const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); const [a, b] = pt(e); g.beginPath(); g.moveTo(a, b); g.lineTo(a + .1, b + .1); g.stroke(); drawn = true; e.preventDefault(); });
    cv.addEventListener('pointermove', e => { if (!down) return; const [a, b] = pt(e); g.lineTo(a, b); g.stroke(); });
    const up = () => { down = false; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    q('clr').onclick = () => { g.clearRect(0, 0, cv.width, cv.height); drawn = false; };
    const name = () => q('sn').value.trim();
    const need = () => { if (name()) return true; q('sn').focus(); UI.toast('Add the customer\'s name first'); return false; };
    const done = (status, via, sig) => o.onDone({status, via, name: name(), sig});
    q('ok').onclick = () => {
      if (!need()) return;
      if (!drawn) return UI.toast('Ask them to sign in the box first');
      const s = document.createElement('canvas'); s.width = 360; s.height = 144; s.getContext('2d').drawImage(cv, 0, 0, s.width, s.height);
      done('Approved', 'signature', s.toDataURL('image/png'));
    };
    if (q('msg')) q('msg').onclick = () => { if (need() && confirm(`Record that ${name()} agreed to this by text or email?`)) done('Approved', 'message', ''); };
    if (q('no')) q('no').onclick = () => { if (confirm('Mark this as declined?')) done('Declined', 'declined', ''); };
  };

  /* The "Create invoice" pop-up, used on the job page and the quote page. */
  UI.invoiceSheet = (job, quote) => {
    const d = T.data();
    const quotes = d.quotes.filter(x => x.jobId === job.id && x.status !== 'Declined');
    let q = quote || quotes.find(x => x.status === 'Accepted') || quotes[0] || null;
    const sh = UI.sheet(`<h3>Create invoice</h3>
${q ? `<p class="muted" style="margin-top:-6px">From ${esc(q.number)}, ${T.gbp(q.total)}${q.status === 'Accepted' ? '' : ' (not marked as accepted yet)'}</p>` : '<p class="muted" style="margin-top:-6px">This job has no quote, so you can only start an invoice from scratch.</p>'}
<label class="f">Type<select id="ik">${q ? '<option value="deposit">Deposit</option><option value="stage">Stage payment</option><option value="final">Final balance</option>' : ''}<option value="extra">Extra work or other</option></select></label>
<div id="ipct"><label class="f">Percentage of the quote<input id="ip" type="number" inputmode="decimal" min="1" max="100" step="1" value="30"></label></div>
<label class="f" id="ilb">What is it for?<input id="il" type="text" placeholder="e.g. First fix complete" autocomplete="off"></label>
<p class="muted" id="ihint"></p>
<div class="row"><button class="btn main grow" id="iok" type="button">Create invoice</button><button class="btn" id="ino" type="button">Cancel</button></div>
${q ? '<button class="btn" id="iplan" type="button" style="margin-top:8px;width:100%">Plan all the stages at once <span class="pill pro" style="margin-left:6px">Pro</span></button>' : ''}`);
    const k = sh.querySelector('#ik'), pct = sh.querySelector('#ip'), lab = sh.querySelector('#il'), hint = sh.querySelector('#ihint');
    const earlier = () => q ? d.invoices.filter(i => i.quoteId === q.id && (i.kind === 'deposit' || i.kind === 'stage')) : [];
    const sync = () => {
      const kind = k.value, both = kind === 'deposit' || kind === 'stage';
      sh.querySelector('#ipct').hidden = !both; sh.querySelector('#ilb').hidden = kind === 'final' || kind === 'deposit';
      if (kind === 'stage' && +pct.value === 30) pct.value = 40;
      if (kind === 'deposit' && +pct.value === 40) pct.value = 30;
      const e = earlier(), billed = p2(e.reduce((t, i) => t + i.subtotal, 0));
      hint.textContent = kind === 'final' ? (e.length ? `Lists the whole quote, then takes off ${e.map(i => i.number).join(', ')} (${T.gbp(billed)} before VAT).` : 'Lists the whole quote. No deposit or stage invoices have been raised yet.')
        : both ? `${pct.value || 0}% of ${T.gbp(q.subtotal)} before VAT is ${T.gbp(q.subtotal * (+pct.value || 0) / 100)}. You can edit the amount afterwards.` : 'You will type the lines and amounts on the next screen.';
    };
    k.addEventListener('change', sync); pct.addEventListener('input', sync); sync();
    sh.querySelector('#ino').onclick = () => sh.close();
    const plan = sh.querySelector('#iplan');
    if (plan) plan.onclick = () => {
      if (!T.isPro()) { sh.close(); UI.proSheet('Stage planner', 'Pick a split such as 30% deposit, 40% stage and the balance, and every invoice is created in one go.'); return; }
      sh.close();
      const pl = UI.sheet(`<h3>Plan the stages</h3><p class="muted" style="margin-top:-6px">Creates draft invoices from ${esc(q.number)} (${T.gbp(q.subtotal)} before VAT). The final invoice takes off whatever you have billed.</p>${T.STAGE_PLANS.map((x, k) => `<button class="btn" type="button" data-pl="${k}" style="display:block;width:100%;text-align:left;margin-bottom:8px">${esc(x.n)}</button>`).join('')}<button class="btn" id="pno" type="button">Cancel</button>`);
      pl.querySelector('#pno').onclick = () => pl.close();
      pl.addEventListener('click', ev => { const b = ev.target.closest('[data-pl]'); if (!b) return; const made = T.planStages(job, q, T.STAGE_PLANS[+b.dataset.pl].p); pl.close(); sessionStorage.setItem('tt-toast', made.length + ' invoices created'); location.href = 'job.html?id=' + encodeURIComponent(job.id); });
    };
    sh.querySelector('#iok').onclick = () => {
      const inv = T.makeInvoice(job, q, k.value, {pct: pct.value, label: lab.value.trim()});
      sh.close(); location.href = 'invoice.html?id=' + encodeURIComponent(inv.id);
    };
  };
  /* ---------- plans: Free and Pro ----------
     Free keeps everything the app already did. Pro adds profit per job, the chase list, price-file import,
     backup with photos and branded documents. The plan is kept on the phone. A real subscription comes from the
     App Store: when the native layer provides window.TTStore, the preview trial below must not be used. */
  T.guessCat = guessCat;
  T.PLAN = {month: 12.99, year: 119, trialDays: 14};
  T.plan = () => { const p = T.data().profile; if (!p.plan || typeof p.plan !== 'object') p.plan = {tier: 'free'}; return p.plan; };
  T.isPro = () => { const p = T.plan(); return p.tier === 'pro' && (!p.until || Date.now() < p.until); };
  T.yearSaving = () => p2(T.PLAN.month * 12 - T.PLAN.year);
  T.startTrial = period => {
    const p = T.plan(); if (p.trialUsed || window.TTStore) return false;
    Object.assign(p, {tier: 'pro', src: 'trial', period: period === 'month' ? 'month' : 'year', since: Date.now(), until: Date.now() + T.PLAN.trialDays * 864e5, trialUsed: true});
    T.save(); return true;
  };
  T.endPlan = () => { const p = T.plan(); p.tier = 'free'; delete p.until; T.save(); };
  /* money on a job, before VAT: what was billed (or quoted, if nothing is billed yet) against the costs entered */
  T.COST_KINDS = ['Materials', 'Labour', 'Other'];
  T.jobMoney = j => {
    const d = T.data(), qs = d.quotes.filter(q => q.jobId === j.id && q.status === 'Accepted');
    const invs = d.invoices.filter(i => i.jobId === j.id && (i.sent || T.invPaid(i) > 0));
    const quoted = p2(qs.reduce((t, q) => t + (+q.subtotal || 0), 0)), invoiced = p2(invs.reduce((t, i) => t + (+i.subtotal || 0), 0));
    const by = {}; (j.costs || []).forEach(c => { by[c.kind] = p2((by[c.kind] || 0) + (+c.amt || 0)); });
    const ev = T.expValues(); T.expenses().filter(e => e.jobId === j.id).forEach(e => { const k = e.kind === 'Mileage' ? 'Other' : e.kind === 'Materials' ? 'Materials' : 'Other'; by[k] = p2((by[k] || 0) + ev[e.id]); });
    const costs = p2(Object.keys(by).reduce((t, k) => t + by[k], 0)), base = invoiced > 0 ? invoiced : quoted;
    return {quoted, invoiced, costs, by, base, basis: invoiced > 0 ? 'invoiced' : quoted > 0 ? 'quoted' : '', profit: p2(base - costs), margin: base > 0 && costs > 0 ? Math.round((base - costs) / base * 1000) / 10 : null};
  };
  /* the chase list: sent invoices that are overdue or due within three days, and which message to send next */
  T.chaseList = () => T.data().invoices.filter(i => i.sent && T.invStatus(i) !== 'Paid' && (T.invStatus(i) === 'Overdue' || i.due - Date.now() < 3 * 864e5)).sort((a, b) => a.due - b.due);
  T.chaseTone = i => { if (T.invStatus(i) !== 'Overdue') return 'soon'; const n = T.daysLate(i); return n < 7 ? 'friendly' : n < 14 ? 'firm' : 'final'; };
  T.chaseLog = (i, tone) => { (i.chased = i.chased || []).push({at: Date.now(), tone}); T.save(); };
  T.chaseLast = i => (i.chased || []).length ? i.chased[i.chased.length - 1] : null;
  const TONE = {soon: 'Reminder before it is due', friendly: 'Friendly reminder', firm: 'Firm reminder', final: 'Final reminder'};
  T.toneName = t => TONE[t] || 'Reminder';
  /* ---------- Pro, part two: records, reminders, templates, expenses ---------- */
  const DAY = 864e5, at8 = t => { const d = new Date(t); d.setHours(8, 0, 0, 0); return d.getTime(); };
  T.expenses = () => { const d = T.data(); if (!Array.isArray(d.expenses)) d.expenses = []; return d.expenses; };
  T.templates = () => { const d = T.data(); if (!Array.isArray(d.templates)) d.templates = []; return d.templates; };
  /* UK tax year runs 6 April to 5 April */
  T.taxYear = t => {
    t = t || Date.now(); const y = new Date(t).getFullYear(), sy = t >= new Date(y, 3, 6).getTime() ? y : y - 1;
    return {start: new Date(sy, 3, 6).getTime(), end: new Date(sy + 1, 3, 6).getTime(), label: sy + '/' + String(sy + 1).slice(2)};
  };
  /* mileage: simplified expenses for cars and vans, per HMRC (gov.uk/simpler-income-tax-simplified-expenses/vehicles) */
  T.MILE = {first: 0.55, firstBefore: 0.45, over: 0.25, limit: 10000, change: new Date(2026, 3, 6).getTime()};
  /* The four standard quarters of a tax year (6 Apr to 5 Jul, 6 Jul to 5 Oct, 6 Oct to 5 Jan, 6 Jan to 5 Apr), with the deadline the 7th of the month after. */
  T.quarters = y => { const sy = new Date(y.start).getFullYear(), mk = (a, b, due, n) => ({n, start: new Date(a[0], a[1], a[2]).getTime(), end: new Date(b[0], b[1], b[2]).getTime(), due: new Date(due[0], due[1], 7).getTime()});
    return [mk([sy, 3, 6], [sy, 6, 6], [sy, 7], 1), mk([sy, 6, 6], [sy, 9, 6], [sy, 10], 2), mk([sy, 9, 6], [sy + 1, 0, 6], [sy + 1, 1], 3), mk([sy + 1, 0, 6], [sy + 1, 3, 6], [sy + 1, 4], 4)]; };
  /* Money in and out for a period, as entered: payments counted when received, without VAT, with any CIS shown separately. */
  T.periodSummary = (from, to) => {
    const d = T.data(), ev = T.expValues(), inP = t => t >= from && t < to; let income = 0, cis = 0;
    d.invoices.forEach(i => { const pay = T.payable(i); if (!(pay > 0)) return; (i.payments || []).filter(p => inP(p.at)).forEach(p => { income += p.amt * (+i.subtotal || 0) / pay; cis += p.amt * T.cisCalc(i).deduction / pay; }); });
    const by = {}; T.expenses().filter(e => inP(e.at)).forEach(e => { by[e.kind] = p2((by[e.kind] || 0) + ev[e.id]); });
    d.jobs.forEach(j => (j.costs || []).filter(c => inP(c.at)).forEach(c => { const k = 'Job costs'; by[k] = p2((by[k] || 0) + (+c.amt || 0)); }));
    const exp = p2(Object.values(by).reduce((t, v) => t + v, 0));
    return {income: p2(income), cis: p2(cis), by, expenses: exp, profit: p2(income - exp)};
  };
  T.EXP_KINDS = ['Mileage', 'Materials', 'Fuel', 'Tools', 'Other'];
  /* what each expense is worth in pounds; mileage depends on miles already claimed in that tax year */
  T.expValues = () => {
    const out = {}, miles = {}, M = T.MILE;
    T.expenses().slice().sort((a, b) => a.at - b.at).forEach(e => {
      if (e.kind !== 'Mileage') { out[e.id] = p2(+e.amt || 0); return; }
      const ty = T.taxYear(e.at).label, done = miles[ty] || 0, m = +e.miles || 0, rate = e.at >= M.change ? M.first : M.firstBefore;
      const low = Math.max(0, Math.min(m, M.limit - done)), high = m - low;
      out[e.id] = p2(low * rate + high * M.over); miles[ty] = done + m;
    });
    return out;
  };
  /* tamper-evident fingerprint of a signed quote or extra-work form (stays on the phone) */
  T.sealText = d => JSON.stringify([d.number || d.no || '', (d.customer && d.customer.name) || '', (d.items || d.lines || []).map(l => [l.d, l.qty, l.unit, l.price, l.amt]), d.subtotal, d.total, d.signedBy || '', d.decided || 0, d.sig || '']);
  T.seal = async d => {
    try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(T.sealText(d))); return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; }
  };
  T.sealDoc = d => T.seal(d).then(h => { d.seal = h; T.save(); });
  T.sealState = async d => !d.seal ? 'none' : (await T.seal(d)) === d.seal ? 'ok' : 'changed';
  /* quotes sent and waiting for an answer */
  T.followUps = (now) => { now = now || Date.now(); return T.data().quotes.filter(q => q.status === 'Sent' && q.sentAt && now - q.sentAt >= 3 * DAY).sort((a, b) => a.sentAt - b.sentAt); };
  T.quoteNudge = q => {
    const p = T.data().profile, c = q.customer || {}, n = Math.floor((Date.now() - q.sentAt) / DAY);
    return `Hi ${(c.name || '').split(' ')[0] || 'there'}, just checking you got my quote ${q.number} for ${T.gbp(q.total)}${q.title ? ' (' + q.title + ')' : ''} that I sent ${n} days ago. Happy to go through it or change anything. Let me know if you'd like to go ahead.\n\nThanks,\n${p.business || p.name || ''}`.trim();
  };
  /* the notifications the phone should have waiting: due dates, late invoices and quotes with no answer */
  T.reminderPlan = now => {
    now = now || Date.now(); const out = [], d = T.data();
    d.invoices.filter(i => i.sent && T.invBalance(i) > 0.004).forEach(i => {
      const who = (i.customer && i.customer.name) || i.title || 'a customer';
      [[0, 'due today'], [1, 'is 1 day late'], [7, 'is a week late'], [14, 'is two weeks late']].forEach(([k, w]) => {
        const at = at8(i.due) + k * DAY; if (at > now) out.push({key: 'i' + i.id + k, at, title: 'Money to chase', body: `${i.number} for ${who}, ${T.gbp(T.invBalance(i))}, ${w}. Tap to send a reminder.`});
      });
    });
    d.quotes.filter(q => q.status === 'Sent' && q.sentAt).forEach(q => [3, 7].forEach(k => {
      const at = at8(q.sentAt) + k * DAY; if (at > now) out.push({key: 'q' + q.id + k, at, title: 'Quote waiting', body: `${((q.customer && q.customer.name) || 'A customer')} hasn't answered quote ${q.number} (${T.gbp(q.total)}) yet. Tap to follow up.`});
    }));
    return out.sort((a, b) => a.at - b.at).slice(0, 60); /* iPhones keep at most 64 */
  };
  const hash = s => { let h = 5381; for (let k = 0; k < s.length; k++) h = ((h << 5) + h + s.charCodeAt(k)) | 0; return Math.abs(h) % 2147483000 + 1; };
  T.syncReminders = async () => {
    const pr = T.data().profile; if (!native || !pr.notify || !T.isPro()) return;
    try {
      const LN = plug('LocalNotifications'), pend = await LN.getPending();
      if (pend.notifications && pend.notifications.length) await LN.cancel({notifications: pend.notifications.map(n => ({id: n.id}))});
      const plan = T.reminderPlan(); if (plan.length) await LN.schedule({notifications: plan.map(p => ({id: hash(p.key), title: p.title, body: p.body, schedule: {at: new Date(p.at)}}))});
    } catch (e) {}
  };
  T.notifyOn = async on => {
    const pr = T.data().profile;
    if (on) { try { const r = await plug('LocalNotifications').requestPermissions(); if (r.display !== 'granted') return false; } catch (e) { return false; } }
    pr.notify = !!on; T.save();
    if (!on) { try { const LN = plug('LocalNotifications'), pend = await LN.getPending(); if (pend.notifications.length) await LN.cancel({notifications: pend.notifications.map(n => ({id: n.id}))}); } catch (e) {} }
    return true;
  };
  let syncT = 0; const baseSave = T.save;
  T.save = function () { const r = baseSave.apply(this, arguments); clearTimeout(syncT); syncT = setTimeout(T.syncReminders, 2000); return r; };
  /* split a quote into a deposit and stage invoices in one go; the final invoice is raised at the end */
  T.STAGE_PLANS = [{n: '30% deposit, 40% stage, then the balance', p: [30, 40]}, {n: '50% deposit, then the balance', p: [50]}, {n: '25%, 25%, 25%, then the balance', p: [25, 25, 25]}, {n: '20%, 30%, 30%, then the balance', p: [20, 30, 30]}];
  T.planStages = (job, q, pcts) => pcts.map((pc, k) => T.makeInvoice(job, q, k === 0 ? 'deposit' : 'stage', {pct: pc, label: k === 0 ? '' : 'Stage ' + k}));
  /* late payment between businesses: statutory interest (Bank of England base rate + 8%, simple, per year) and a fixed sum by debt size
     (Late Payment of Commercial Debts (Interest) Act 1998). The base rate is the one on 30 June or 31 December before the due date: the user enters it. */
  T.lateClaim = (debt, daysLate, baseRate) => {
    const rate = (+baseRate || 0) + 8, d = Math.max(0, +daysLate || 0), perDay = debt * rate / 100 / 365;
    return {rate: Math.round(rate * 100) / 100, perDay: p2(perDay), interest: p2(perDay * d), fixed: debt < 1000 ? 40 : debt < 10000 ? 70 : 100};
  };
  T.compDoc = j => ({number: 'completion', customer: {name: j.completion.by}, items: [], subtotal: 0, total: 0, signedBy: j.completion.by, decided: j.completion.at, sig: j.completion.sig});
  /* a locked feature: say what it is and offer the Pro page */
  UI.proSheet = (name, text) => {
    const d = UI.sheet(`<h3>${esc(name)}</h3><p>${esc(text || '')}</p><p class="muted">This is part of Trade Tools Pro. Everything you already use stays free.</p>
<div class="row"><a class="btn main grow" id="psee" href="pro.html?from=${encodeURIComponent(page)}">See Pro</a><button class="btn" id="pno" type="button">Not now</button></div>`);
    d.querySelector('#pno').onclick = () => d.close(); return d;
  };
  UI.lockCard = (title, text, id) => `<div class="card prolock"><div class="row between"><b>${esc(title)}</b><span class="pill pro">Pro</span></div><p class="muted" style="margin:6px 0 10px">${esc(text)}</p><a class="btn" href="pro.html?from=${encodeURIComponent(page)}"${id ? ` id="${id}"` : ''}>See what Pro adds</a></div>`;
  /* logo and colour on quotes, invoices, extra work and receipts (Pro) */
  UI.docBrand = () => {
    const p = T.data().profile, pro = T.isPro();
    return {
      accent: pro && /^#[0-9a-f]{6}$/i.test(p.accent || '') ? p.accent : '#c63b22',
      logo: pro && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/=]+$/.test(p.logo || '') ? `<img src="${p.logo}" alt="" style="max-height:56px;max-width:180px;display:block;margin-bottom:8px">` : ''
    };
  };
  /* ---------- stud wall planner in the app: prices come from My prices, labour days are worked out, quick heights ---------- */
  if (page === 'stud-wall-planner.html' && $('ppm') && $('form')) {
    const TMAP = {'38 × 63 CLS': 'cls63', '38 × 89 CLS': 'cls89', '47 × 75 C16': 'c16_75', '47 × 100 C16': 'c16_100'}, SMAP = {'2400x1200': 'pb2412', '2400x900': 'pb2409'};
    const own = job ? job : null, flag = (k, v) => { if (v === undefined) return own ? !!own[k] : localStorage.getItem('tt-swp-' + k) === '1'; if (own) { own[k] = v; T.save(); } else localStorage.setItem('tt-swp-' + k, v ? '1' : '0'); };
    let busy = false; /* true while this code changes the planner, so its own changes are not taken as typing */
    const set = (id, v) => { const el = $(id); if (!el || v == null || String(el.value) === String(v)) return; el.value = v; busy = true; el.dispatchEvent(new Event('input', {bubbles: true})); busy = false; };
    const item = k => T.itemByKey(k), cost = k => { const x = item(k); return x ? T.cost(x) : null; };
    const PRICED = ['ppm', 'bprice', 'boxp', 'rate', 'markup'];
    const sample = document.querySelector('header .sample'); if (sample) sample.hidden = true;
    /* the summary card that replaces the seven price boxes */
    const card = document.createElement('div'); card.className = 'pbsum'; card.id = 'pbsum';
    const wallSet = $('form').querySelector('fieldset'); wallSet.after(card);
    const draw = () => {
      const mine = flag('ownPrices'), r = T.rates();
      PRICED.forEach(id => { const l = $(id).closest('label'); if (l) l.classList.toggle('tt-hide', !mine); });
      const vl = $('vat').closest('label'); if (vl) vl.classList.toggle('tt-hide', !mine);
      const t = item(TMAP[$('timber').value]), b = item(SMAP[$('sheet').value]), sc = item('screws');
      const li = (ic, name, val) => `<li>${UI.icon(ic)}<span>${esc(name)}</span><b>${esc(val)}</b></li>`;
      card.innerHTML = mine
        ? `<div class="pbh">${UI.icon('tag')}<b>This wall uses its own prices</b></div><p>Change them in the boxes below.</p><button type="button" class="btn small" id="pbMine">Use My prices again</button>`
        : `<div class="pbh">${UI.icon('tag')}<b>Prices from My prices</b><a href="prices.html?back=${encodeURIComponent(page + location.search)}">Edit</a></div><ul>${[
            li('timber', $('timber').value, t ? UI.priceText(T.cost(t)) + '/m' : 'not in My prices'),
            li('board', 'Plasterboard ' + $('sheet').value.replace('x', ' × '), b ? UI.priceText(T.cost(b)) + '/sheet' : 'not in My prices'),
            li('screw', 'Screws, box of 1000', sc ? UI.priceText(T.cost(sc)) : 'not in My prices'),
            li('labour', 'Day rate', T.gbp(r.dayRate)), li('tag', 'Markup on materials', r.markup + '%'), li('board', 'VAT', r.vatReg ? 'added at 20%' : 'not added')].join('')}</ul>
<button type="button" class="linkbtn" id="pbOwn">Use different prices for this wall</button>`;
    };
    const sync = () => {
      if (flag('ownPrices')) return draw();
      const r = T.rates();
      set('ppm', cost(TMAP[$('timber').value])); set('bprice', cost(SMAP[$('sheet').value])); set('boxp', cost('screws'));
      set('rate', r.dayRate); set('markup', r.markup);
      const v = $('vat'); if (v.checked !== !!r.vatReg) { v.checked = !!r.vatReg; busy = true; v.dispatchEvent(new Event('change', {bubbles: true})); busy = false; }
      draw();
    };
    /* labour days from the wall area and the stud wall job price (hours per m²), unless typed in */
    const dl = $('days').closest('label'), badge = document.createElement('span'); badge.className = 'autob'; dl.appendChild(badge);
    const autoDays = () => {
      const manual = flag('daysManual');
      badge.innerHTML = manual ? '<button type="button" class="linkbtn" id="daysAuto">Work it out for me</button>' : 'Worked out from the wall size. Type to change it.';
      if (manual) return;
      const k = T.kits().find(x => x.key === 'k_wall'), hpm = k ? +k.hours || 1 : 1, sides = +$('sides').value;
      const area = (+$('L').value || 0) * (+$('H').value || 0) / 1e6, f = sides === 2 ? 1 : sides === 1 ? 0.75 : 0.5;
      set('days', Math.max(0.25, Math.ceil(area * hpm * f / 8 * 4 - 1e-9) / 4));
    };
    /* quick heights */
    const hl = $('H').closest('label'), hc = document.createElement('div'); hc.className = 'chips hchips';
    hc.innerHTML = [2400, 2700, 3000].map(v => `<button type="button" class="chip" data-h="${v}">${(v / 1000).toFixed(1)} m</button>`).join('');
    (hl.closest('.pair') || hl).after(hc);
    const hsel = () => hc.querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.h === +$('H').value)));
    hc.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (b) { set('H', b.dataset.h); hsel(); autoDays(); } });
    $('form').addEventListener('input', e => {
      if (busy) return;
      if (e.target.id === 'days') { flag('daysManual', true); autoDays(); return; }
      if (['L', 'H', 'sides'].includes(e.target.id)) { hsel(); autoDays(); }
      if (['timber', 'sheet'].includes(e.target.id)) sync();
    });
    $('form').addEventListener('change', e => { if (!busy && ['timber', 'sheet', 'sides'].includes(e.target.id)) { sync(); autoDays(); } });
    card.addEventListener('click', e => {
      if (e.target.id === 'pbOwn') { flag('ownPrices', true); draw(); }
      if (e.target.id === 'pbMine') { flag('ownPrices', false); sync(); }
    });
    dl.addEventListener('click', e => { if (e.target.id === 'daysAuto') { flag('daysManual', false); autoDays(); } });
    const reset = $('reset'); if (reset) reset.addEventListener('click', () => setTimeout(() => { sync(); autoDays(); hsel(); }, 0));
    sync(); autoDays(); hsel();
  }

  /* ---------- cutting list: pick the timber from My prices instead of typing its price ---------- */
  if (page === 'cutlist.html' && $('price')) {
    const pl = $('price').closest('label'), box = document.createElement('div'); box.className = 'chips tchips';
    const draw = () => {
      const ts = T.book().filter(x => x.cat === 'timber' && /^m$/i.test(x.unit || ''));
      box.innerHTML = ts.length ? ts.map(x => `<button type="button" class="chip" data-id="${esc(x.id)}" aria-pressed="${Math.abs(T.cost(x) - (+$('price').value || 0)) < 0.005}">${UI.icon('timber')}${esc(x.name)} · ${esc(UI.priceText(T.cost(x)))}/m</button>`).join('') : '';
    };
    pl.closest('.row').after(box);
    box.addEventListener('click', e => { const b = e.target.closest('[data-id]'), x = b && T.book().find(v => v.id === b.dataset.id); if (x) { $('price').value = T.cost(x); $('price').dispatchEvent(new Event('input', {bubbles: true})); draw(); } });
    $('price').addEventListener('input', draw); setTimeout(draw, 0);
  }


  /* ---------- PIN lock ----------
     A 4 to 6 digit PIN asked for when the app opens and after it has been in the background for a while. It keeps other people out of your
     customers and prices if they pick up your phone. It does not encrypt what is stored: the phone's own passcode and encryption do that. */
  const b64 = u => btoa(String.fromCharCode(...u)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const pinKey = async (pin, salt, iter) => b64(new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256'}, await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']), 256)));
  T.lockOn = () => !!(T.data().profile.lock && T.data().profile.lock.hash);
  T.pinOk = pin => /^\d{4,6}$/.test(pin || '');
  T.lockSet = async pin => { if (!T.pinOk(pin)) throw new Error('The PIN must be 4 to 6 digits.'); const salt = crypto.getRandomValues(new Uint8Array(16)), iter = 150000; T.data().profile.lock = {salt: b64(salt), iter, hash: await pinKey(pin, salt, iter)}; T.save(); };
  T.lockCheck = async pin => { const l = T.data().profile.lock; if (!l) return true; try { return (await pinKey(String(pin), unb64(l.salt), l.iter)) === l.hash; } catch (e) { return false; } };
  T.lockOff = () => { delete T.data().profile.lock; T.save(); sessionStorage.removeItem('tt-unlocked'); localStorage.removeItem('tt-lockfail'); };
  /* after 5 wrong tries the app makes you wait: 30 seconds, doubling each time, up to an hour */
  const fails = () => { try { return JSON.parse(localStorage.getItem('tt-lockfail')) || {n: 0, until: 0}; } catch (e) { return {n: 0, until: 0}; } };
  T.lockWait = () => Math.max(0, Math.ceil((fails().until - Date.now()) / 1000));
  T.lockTry = async pin => {
    if (T.lockWait() > 0) return {ok: false, wait: T.lockWait()};
    if (await T.lockCheck(pin)) { localStorage.removeItem('tt-lockfail'); return {ok: true}; }
    const f = fails(); f.n++; if (f.n >= 5) f.until = Date.now() + Math.min(3600, 30 * 2 ** (f.n - 5)) * 1000; localStorage.setItem('tt-lockfail', JSON.stringify(f));
    return {ok: false, wait: T.lockWait(), left: Math.max(0, 5 - f.n)};
  };
  const AWAY = 30000; let hiddenAt = 0;
  function showLock() {
    if (document.getElementById('ttLock') || !T.lockOn()) return;
    const el = document.createElement('div'); el.id = 'ttLock'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Enter your PIN');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:var(--bg,#fbf7ef);color:var(--ink,#1c1915);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;font:600 17px var(--font,system-ui)';
    el.innerHTML = '<div style="font-size:24px;font-weight:700">Trade Tools</div><div class="muted" style="font-weight:500">Enter your PIN</div><input id="lkPin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" aria-label="PIN" style="font:600 28px var(--font,system-ui);letter-spacing:.3em;text-align:center;width:9em;max-width:80vw;padding:12px;border-radius:12px;border:2px solid var(--rule,#d9cfbd);background:var(--card,#fff);color:inherit"><div id="lkMsg" role="status" style="min-height:22px;font-weight:500"></div><button id="lkGo" type="button" class="btn main" style="min-width:9em">Unlock</button><button id="lkForgot" type="button" class="linkbtn" style="font-weight:500">Forgot PIN</button>';
    [...document.body.children].forEach(c => c.setAttribute('inert', '')); document.body.appendChild(el);
    const pin = el.querySelector('#lkPin'), msg = el.querySelector('#lkMsg');
    const unlock = () => { sessionStorage.setItem('tt-unlocked', String(Date.now())); el.remove(); document.querySelectorAll('[inert]').forEach(c => c.removeAttribute('inert')); };
    const go = async () => {
      const r = await T.lockTry(pin.value); pin.value = '';
      if (r.ok) return unlock();
      msg.textContent = r.wait ? `Too many tries. Wait ${r.wait} seconds.` : `Wrong PIN. ${r.left} ${r.left === 1 ? 'try' : 'tries'} before a wait.`; pin.focus();
    };
    el.querySelector('#lkGo').onclick = go; pin.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    el.querySelector('#lkForgot').onclick = () => {
      if (!confirm('If you forget your PIN, the only way in is to erase everything on this phone: jobs, customers, quotes, invoices, prices and photos. Restore a backup file afterwards if you have one. Erase everything now?')) return;
      T.lockOff(); T.eraseAll(); location.href = 'index.html';
    };
    setTimeout(() => pin.focus(), 50);
  }
  T.lockNow = () => { sessionStorage.removeItem('tt-unlocked'); showLock(); };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now(); else if (hiddenAt && Date.now() - hiddenAt > AWAY && T.lockOn()) T.lockNow();
  });
  if (T.lockOn() && !sessionStorage.getItem('tt-unlocked')) showLock();
  /* A page opened after unlocking in the same session stays unlocked; a new launch of the app asks again. */
})();
