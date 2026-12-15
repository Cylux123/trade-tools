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
  T.p4 = p4;
  T.fixLines = items => items.forEach(i => { if (i.qty == null || i.price == null) { i.qty = 1; i.price = p4(i.amt); i.unit = i.unit || ''; } i.amt = T.lineAmt(i); });
  T.copyLines = items => items.map(i => { const c = {d: i.d, qty: i.qty, unit: i.unit || '', price: i.price, amt: T.lineAmt(i)}; if (i.vat != null && i.vat !== '') c.vat = +i.vat; if (c.qty == null || c.price == null) { c.qty = 1; c.price = p4(i.amt); } return c; });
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
    'index.html': 'index.html', 'tools.html': 'tools.html', 'site-tools.html': 'tools.html', 'cutlist.html': 'tools.html',
    'stud-wall-planner.html': 'tools.html', 'jobs.html': 'jobs.html', 'job.html': 'jobs.html', 'business.html': 'business.html',
    'quote.html': 'business.html', 'invoice.html': 'business.html', 'receipt.html': 'business.html', 'prices.html': 'profile.html', 'extra.html': 'jobs.html', 'customers.html': 'business.html', 'profile.html': 'profile.html'
  };
  const here = jobId && ['stud-wall-planner.html', 'site-tools.html', 'cutlist.html'].includes(page) ? 'jobs.html' : (group[page] || 'index.html');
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
  if (['stud-wall-planner.html', 'cutlist.html'].includes(page)) {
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
      const items = [T.mkLine(`Timber ${s.timber}`, +b.metres.toFixed(3), 'm', (+s.ppm || 0) * mk)];
      if (r.sheets) items.push(T.mkLine(`Plasterboard ${s.sheet.replace('x', ' × ')}`, r.sheets, 'sheets', (+s.bprice || 0) * mk));
      if (r.boxes) items.push(T.mkLine('Screws and fixings', r.boxes, r.boxes === 1 ? 'box' : 'boxes', (+s.boxp || 0) * mk));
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

  /* ---------- invoices ---------- */
  /* kind: deposit | stage | final | extra. Deposit and stage take a percentage of the quote before VAT.
     The final invoice lists the whole quote, then takes off the deposit and stage invoices already raised. */
  T.makeInvoice = (j, q, kind, o = {}) => {
    const d = T.data(), pr = d.profile, c = T.customer(j.customerId) || {};
    const earlier = q ? d.invoices.filter(i => i.quoteId === q.id && (i.kind === 'deposit' || i.kind === 'stage')) : [];
    let items, label, vatOn = q ? q.vatOn : !!pr.vatNo, vatRate = q ? T.docRate(q) : 20;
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
      items = T.copyLines(q.items).concat(earlier.flatMap(e => e.items.map(it => T.mkLine(`Less ${e.number}, ${e.label.toLowerCase()}${e.items.length > 1 ? ` (VAT ${T.lineRate(e, it)}%)` : ''}`, 1, '', -T.lineAmt(it), it.vat))));
    } else { kind = 'extra'; label = o.label || 'Extra work'; items = [T.mkLine(label, 1, '', 0)]; }
    const now = Date.now();
    const inv = {
      id: T.uid(), number: 'INV-' + String(++d.inn).padStart(4, '0'), jobId: j.id, quoteId: q ? q.id : '', kind, label,
      title: T.jobTitle(j), site: j.site || c.address || '',
      customer: {name: c.name || '', phone: c.phone || '', email: c.email || '', address: c.address || ''},
      items, vatOn, vatRate, created: now, due: T.endOfDay(now + (+pr.payDays || 7) * 864e5), sent: 0, payments: [], notes: ''
    };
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
      items: [T.mkLine('', 1, '', 0)], vatOn: q ? q.vatOn : !!d.profile.vatNo, vatRate: q ? T.docRate(q) : 20, status: 'Draft', created: now, sent: 0, decided: 0, signedBy: '', sig: '', invoiceId: '', notes: ''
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

  /* ---------- my prices: materials and rates saved once, added to any quote in a tap ---------- */
  T.priceSave = lines => {
    const d = T.data(); d.prices = d.prices || []; let added = 0, updated = 0;
    lines.forEach(l => {
      const name = (l.d || '').trim(), price = p4(l.price); if (!name || !(price > 0)) return;
      const hit = d.prices.find(x => x.name.toLowerCase() === name.toLowerCase() && (x.unit || '') === (l.unit || ''));
      if (hit) { if (hit.price !== price) { hit.price = price; updated++; } } else { d.prices.push({id: T.uid(), name, unit: l.unit || '', price}); added++; }
    });
    T.save(); return {added, updated};
  };

  /* A standard starting list for UK carpentry and building, so nobody starts from a blank page. These are rough example
     prices before VAT, not merchant prices: every one is meant to be changed to what the builder really pays and charges. */
  T.STARTER = [
    ['Labour', 'Carpenter, day rate', 'days', 220], ['Labour', 'Labourer, day rate', 'days', 140], ['Labour', 'Hourly rate', 'hours', 30],
    ['Timber', 'Timber 38 × 89 CLS', 'm', 2.1], ['Timber', 'Timber 47 × 100 C24', 'm', 3.4], ['Timber', 'Timber 47 × 150 C24 (joists)', 'm', 5.2],
    ['Boards', 'Plasterboard 12.5 mm 2400 × 1200', 'sheets', 9.5], ['Boards', 'Moisture-resistant plasterboard 2400 × 1200', 'sheets', 13.5], ['Boards', 'Plywood 18 mm 2440 × 1220', 'sheets', 42], ['Boards', 'OSB3 18 mm 2440 × 1220', 'sheets', 28],
    ['Fixings and finishing', 'Drywall screws, box of 1000', 'box', 9], ['Fixings and finishing', 'Nails and fixings', 'box', 12], ['Fixings and finishing', 'Multi-finish plaster, 25 kg', 'bags', 12], ['Fixings and finishing', 'Skirting board MDF 18 × 119', 'm', 3.2], ['Fixings and finishing', 'Architrave MDF', 'm', 2.5],
    ['Doors', 'Door lining set', 'each', 38], ['Doors', 'Fit internal door (labour)', 'each', 85],
    ['Other', 'Skip hire', 'each', 280], ['Other', 'Waste removal', 'each', 60]
  ].map(([grp, name, unit, price]) => ({grp, name, unit, price}));
  /* add any of the standard prices that are not already saved (matched by name and unit) */
  T.priceAddStarter = () => T.priceSave(T.STARTER.map(r => ({d: r.name, unit: r.unit, price: r.price}))).added;

  /* ---------- the lines of a quote, invoice or extra-work document ---------- */
  const num = n => String(+(+n || 0).toFixed(3));
  const hasQty = i => i.qty != null && !(+i.qty === 1 && !i.unit);
  UI.qtyText = i => num(i.qty) + (i.unit ? ' ' + i.unit : '');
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
  /* VAT choice for the whole document, then an optional rate on each line */
  UI.vatSelect = (d, pr) => `<label class="f"><span>VAT</span><select id="vatSel"><option value="none"${d.vatOn ? '' : ' selected'}>No VAT added</option>${T.VAT_RATES.map(r => `<option value="${r.rate}"${d.vatOn && T.docRate(d) === r.rate ? ' selected' : ''}>Add VAT at ${r.rate}% (${r.name})</option>`).join('')}</select></label>
<p class="muted" style="margin:-4px 0 12px;font-size:13px">${d.vatOn && !pr.vatNo ? 'Add your VAT number in Profile so it shows on the document. ' : ''}You choose the rate. Check which one applies to the work with HMRC or your accountant.</p>`;
  UI.vatSet = (d, v) => { if (v === 'none') d.vatOn = false; else { d.vatOn = true; d.vatRate = +v; } };
  UI.linesHTML = (d, o = {}) => {
    T.fixLines(d.items);
    return `<datalist id="units">${['each', 'm', 'sq m', 'sheets', 'boxes', 'bags', 'days', 'hours', 'item'].map(u => `<option value="${u}">`).join('')}</datalist>` + d.items.map((i, n) => `<div class="line" data-n="${n}">
<input class="d" type="text" value="${esc(i.d)}" placeholder="${esc(o.ph || 'Material or work, e.g. 12.5 mm plasterboard')}" aria-label="Description">
<div class="g"><label>Qty<input class="q" type="number" inputmode="decimal" step="any" value="${i.qty || ''}" placeholder="0"></label><label>Unit<input class="u" type="text" list="units" value="${esc(i.unit)}" placeholder="each" autocapitalize="none" autocomplete="off"></label><label>Price each (£)<input class="a" type="number" inputmode="decimal" step="any" value="${i.price || ''}" placeholder="0.00"></label></div>
<div class="foot">${d.vatOn ? `<select class="v" aria-label="VAT rate for this line"><option value="">Same as the rest (${T.docRate(d)}%)</option>${T.VAT_RATES.map(r => `<option value="${r.rate}"${i.vat != null && i.vat !== '' && +i.vat === r.rate ? ' selected' : ''}>${r.rate}% VAT (${r.name})</option>`).join('')}</select>` : '<span></span>'}<b class="lt">${T.gbp(T.lineAmt(i))}</b><button class="btn small danger" data-rm aria-label="Remove line" type="button">✕</button></div></div>`).join('') +
      `<div class="row" style="flex-wrap:wrap;gap:8px;margin:8px 0 6px"><button class="btn small" id="addLine" type="button">${esc(o.add || '＋ Add a line')}</button><button class="btn small" id="fromPrices" type="button">From my prices</button><button class="btn small" id="savePrices" type="button">Save lines to my prices</button></div><p class="muted" style="margin:0 0 14px;font-size:13px">${esc(o.hint || 'A minus price takes money off.')}</p>`;
  };
  /* pick one of my saved prices; cb(price) gets {name, unit, price, vat?} */
  UI.priceSheet = cb => {
    const list = (T.data().prices || []).filter(x => x.name).slice().sort((x, y) => x.name.localeCompare(y.name));
    const d = UI.sheet(`<h3>My prices</h3>${list.length ? `<input id="psq" type="search" placeholder="Search" aria-label="Search my prices" style="display:block;width:100%;box-sizing:border-box;min-height:44px;padding:8px 12px;border:1px solid var(--rule);border-radius:12px;background:var(--bg);color:var(--ink);font:inherit;font-size:16px;margin-bottom:8px"><div id="psl" style="max-height:46vh;overflow:auto"></div>` : '<p class="muted">Nothing saved yet. Add the materials and rates you use, or save the lines of a quote you have already priced.</p>'}
<div class="row" style="margin-top:10px"><a class="btn grow" href="prices.html" style="display:flex;align-items:center;justify-content:center">Edit my prices</a><button class="btn" id="psno" type="button">Close</button></div>`);
    d.querySelector('#psno').onclick = () => d.close();
    const l = d.querySelector('#psl'); if (!l) return;
    const draw = () => {
      const k = d.querySelector('#psq').value.trim().toLowerCase(), rows = list.filter(x => !k || x.name.toLowerCase().includes(k));
      l.innerHTML = rows.length ? rows.map(x => `<button class="btn" data-id="${esc(x.id)}" type="button" style="display:flex;width:100%;justify-content:space-between;gap:10px;text-align:left;margin:0 0 6px"><span>${esc(x.name)}</span><span class="muted" style="white-space:nowrap">${esc(UI.priceText(x.price))}${x.unit ? ' / ' + esc(x.unit) : ''}</span></button>`).join('') : '<p class="muted">No match.</p>';
    };
    d.querySelector('#psq').addEventListener('input', draw); draw();
    l.addEventListener('click', e => { const b = e.target.closest('[data-id]'); const x = b && list.find(v => v.id === b.dataset.id); if (x) { d.close(); cb(x); } });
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
      const row = e.target.closest('.line'); if (!row || !e.target.classList.contains('v')) return;
      const i = d.items[+row.dataset.n]; if (e.target.value === '') delete i.vat; else i.vat = +e.target.value; o.onChange();
    });
    el.addEventListener('click', e => {
      const row = e.target.closest('.line');
      if (e.target.closest('[data-rm]') && row) { d.items.splice(+row.dataset.n, 1); if (!d.items.length && o.keepOne) d.items.push(o.fresh()); o.onChange(); o.redraw(); }
      if (e.target.id === 'addLine') { d.items.push(o.fresh()); o.onChange(); o.redraw(); }
      if (e.target.id === 'fromPrices') UI.priceSheet(x => {
        const only = d.items.length === 1 && !d.items[0].d && !(+d.items[0].price);
        const line = T.mkLine(x.name, 1, x.unit, x.price, x.vat);
        if (only) d.items[0] = line; else d.items.push(line);
        o.onChange(); o.redraw();
      });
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
    q('msg').onclick = () => { if (need() && confirm(`Record that ${name()} agreed to this by text or email?`)) done('Approved', 'message', ''); };
    q('no').onclick = () => { if (confirm('Mark this as declined?')) done('Declined', 'declined', ''); };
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
<div class="row"><button class="btn main grow" id="iok" type="button">Create invoice</button><button class="btn" id="ino" type="button">Cancel</button></div>`);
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
    sh.querySelector('#iok').onclick = () => {
      const inv = T.makeInvoice(job, q, k.value, {pct: pct.value, label: lab.value.trim()});
      sh.close(); location.href = 'invoice.html?id=' + encodeURIComponent(inv.id);
    };
  };
})();
