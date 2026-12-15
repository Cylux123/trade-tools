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
    'quote.html': 'business.html', 'invoice.html': 'business.html', 'receipt.html': 'business.html', 'extra.html': 'jobs.html', 'customers.html': 'business.html', 'profile.html': 'profile.html'
  };
  const here = jobId && ['stud-wall-planner.html', 'site-tools.html', 'cutlist.html'].includes(page) ? 'jobs.html' : (group[page] || 'index.html');
  const nav = document.createElement('nav');
  nav.className = 'tabbar'; nav.setAttribute('aria-label', 'Main');
  nav.innerHTML = tabs.map(([href, label, ic]) =>
    `<a href="${href}"${href === here ? ' aria-current="page"' : ''}><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round">${icons[ic]}</svg>${label}</a>`).join('');
  document.body.appendChild(nav);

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
      const items = [{d: `Timber ${s.timber}, ${b.metres.toFixed(1)} m`, amt: r.cT * mk}];
      if (r.sheets) items.push({d: `Plasterboard ${s.sheet.replace('x', ' × ')}, ${r.sheets} sheets`, amt: r.cB * mk});
      if (r.boxes) items.push({d: 'Screws and fixings', amt: r.cS * mk});
      items.push({d: `Labour, ${+s.days || 0} days`, amt: r.lab});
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
  const p2 = n => Math.round((+n || 0) * 100) / 100;
  T.totals = q => {
    const subtotal = p2(q.items.reduce((t, i) => t + p2(i.amt), 0)), vat = q.vatOn ? p2(subtotal * 0.2) : 0;
    return {subtotal, vat, total: p2(subtotal + vat)};
  };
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
      items: p.items.map(i => ({d: i.d, amt: p2(i.amt)})), vatOn: p.vatOn,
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
    let items, label, vatOn = q ? q.vatOn : !!pr.vatNo;
    if ((kind === 'deposit' || kind === 'stage') && q) {
      const pct = Math.min(100, Math.max(0.1, +o.pct || 30));
      label = o.label || (kind === 'deposit' ? 'Deposit' : 'Stage payment');
      items = [{d: `${label}, ${pct}% of ${q.number}`, amt: p2(q.subtotal * pct / 100)}];
    } else if (kind === 'final' && q) {
      label = 'Final balance';
      items = q.items.map(i => ({d: i.d, amt: p2(i.amt)})).concat(earlier.map(i => ({d: `Less ${i.number}, ${i.label.toLowerCase()}`, amt: -p2(i.subtotal)})));
    } else { kind = 'extra'; label = o.label || 'Extra work'; items = [{d: label, amt: 0}]; }
    const now = Date.now();
    const inv = {
      id: T.uid(), number: 'INV-' + String(++d.inn).padStart(4, '0'), jobId: j.id, quoteId: q ? q.id : '', kind, label,
      title: T.jobTitle(j), site: j.site || c.address || '',
      customer: {name: c.name || '', phone: c.phone || '', email: c.email || '', address: c.address || ''},
      items, vatOn, created: now, due: T.endOfDay(now + (+pr.payDays || 7) * 864e5), sent: 0, payments: [], notes: ''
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
      items: [{d: '', amt: 0}], vatOn: q ? q.vatOn : !!d.profile.vatNo, status: 'Draft', created: now, sent: 0, decided: 0, signedBy: '', sig: '', invoiceId: '', notes: ''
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
