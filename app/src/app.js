/* Trade Tools app shell.
   Runs on every screen: tab bar, back link, saved jobs.
   iPhone-only features (share sheet, PDF, AR, buzz) switch on inside the app. */
(() => {
  const C = window.Capacitor;
  const native = !!(C && C.isNativePlatform && C.isNativePlatform());
  const cache = {};
  const plug = n => native ? (cache[n] || (cache[n] = C.registerPlugin(n))) : null;
  const $ = id => document.getElementById(id);
  const page = location.pathname.split('/').pop() || 'index.html';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const buzz = (style = 'MEDIUM') => native && plug('Haptics').impact({style}).catch(() => {});
  const when = t => new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});

  /* ---------- saved jobs (phone storage in the app, browser storage on a computer) ---------- */
  async function getJobs() {
    try {
      const raw = native ? (await plug('Preferences').get({key: 'jobs'})).value : localStorage.getItem('tt-jobs');
      return JSON.parse(raw || '[]');
    } catch (e) { return []; }
  }
  async function setJobs(jobs) {
    const v = JSON.stringify(jobs);
    try { native ? await plug('Preferences').set({key: 'jobs', value: v}) : localStorage.setItem('tt-jobs', v); } catch (e) {}
  }
  function openJob(j) {
    try { localStorage.setItem('swp-v1', JSON.stringify(j.state)); } catch (e) {}
    location.href = 'stud-wall-planner.html';
  }
  const jobLine = j => {
    const s = j.state || {};
    const size = s.L && s.H ? `${(+s.L).toLocaleString('en-GB')} × ${(+s.H).toLocaleString('en-GB')} mm` : '';
    return [size, 'saved ' + when(j.saved)].filter(Boolean).join(' · ');
  };

  /* ---------- tab bar on every screen ---------- */
  const icons = {
    home: '<path d="M4 13 16 4l12 9v14H19v-8h-6v8H4z"/>',
    tools: '<rect x="3" y="12" width="26" height="9" rx="2.5"/><path d="M9 12v4M14 12v5M19 12v4M24 12v5"/>',
    jobs: '<path d="M4 9h9l3 3.5h12V26H4z"/>'
  };
  const tabs = [['index.html', 'Home', 'home'], ['site-tools.html', 'Tools', 'tools'], ['jobs.html', 'Jobs', 'jobs']];
  const current = page === 'stud-wall-planner.html' ? 'jobs.html' : page;
  const nav = document.createElement('nav');
  nav.className = 'tabbar';
  nav.setAttribute('aria-label', 'Main');
  nav.innerHTML = tabs.map(([href, label, ic]) =>
    `<a href="${href}"${href === current ? ' aria-current="page"' : ''}><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round">${icons[ic]}</svg>${label}</a>`).join('');
  document.body.appendChild(nav);

  /* back link on tool screens */
  if (page === 'stud-wall-planner.html' || page === 'site-tools.html') {
    const top = document.querySelector('header .wrap');
    if (top) {
      const a = document.createElement('a');
      a.href = 'index.html'; a.className = 'apphome'; a.innerHTML = '‹ Home';
      top.prepend(a);
    }
  }

  /* ---------- Home ---------- */
  if (page === 'index.html') {
    const h = new Date().getHours();
    $('hello').textContent = (h < 12 ? 'Morning.' : h < 18 ? 'Afternoon.' : 'Evening.') + ' Measure it, price it, send it.';
    getJobs().then(jobs => {
      if (!jobs.length) return;
      $('jobs').innerHTML = jobs.slice(0, 3).map(j => `<a href="#" data-id="${esc(j.id)}"><span>${esc(j.name)}</span><small>${esc(when(j.saved))}</small></a>`).join('');
      $('jobs').addEventListener('click', e => {
        const a = e.target.closest('a[data-id]'); if (!a) return;
        e.preventDefault();
        const j = jobs.find(x => x.id === a.dataset.id); if (j) openJob(j);
      });
    });
  }

  /* ---------- Jobs ---------- */
  if (page === 'jobs.html') {
    const draw = jobs => {
      $('empty').hidden = jobs.length > 0;
      $('list').innerHTML = jobs.map(j => `<li><a href="#" data-open="${esc(j.id)}"><b>${esc(j.name)}</b><span>${esc(jobLine(j))}</span></a><button type="button" data-del="${esc(j.id)}" aria-label="Delete ${esc(j.name)}">Delete</button></li>`).join('');
    };
    getJobs().then(jobs => {
      draw(jobs);
      $('list').addEventListener('click', async e => {
        const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
        if (o) { e.preventDefault(); const j = jobs.find(x => x.id === o.dataset.open); if (j) openJob(j); }
        if (d) {
          const j = jobs.find(x => x.id === d.dataset.del);
          if (j && confirm(`Delete “${j.name}”? This can't be undone.`)) {
            jobs = jobs.filter(x => x !== j); await setJobs(jobs); draw(jobs); buzz('LIGHT');
          }
        }
      });
    });
    $('newJob').addEventListener('click', () => { try { localStorage.removeItem('swp-v1'); } catch (e) {} });
  }

  /* ---------- Planner: save job everywhere; share sheet and PDF in the app ---------- */
  if (page === 'stud-wall-planner.html') {
    const row = $('copyQuote') && $('copyQuote').parentElement;
    if (row) {
      const save = document.createElement('button');
      save.type = 'button'; save.className = 'btn'; save.textContent = 'Save job';
      row.insertBefore(save, $('quoteMsg'));
      save.addEventListener('click', async () => {
        let state = {};
        try { state = JSON.parse(localStorage.getItem('swp-v1') || '{}'); } catch (e) {}
        const name = [state.client, state.job].filter(Boolean).join(' – ') || 'Untitled job';
        const jobs = await getJobs();
        const same = jobs.find(j => j.name === name);
        if (same) { same.state = state; same.saved = Date.now(); }
        else jobs.unshift({id: String(Date.now()), name, saved: Date.now(), state});
        jobs.sort((a, b) => b.saved - a.saved);
        await setJobs(jobs.slice(0, 50));
        buzz('LIGHT');
        $('quoteMsg').textContent = `Saved as “${name}”. It's in Jobs.`;
      });
    }

    if (native) {
      const Share = plug('Share'), QuotePDF = plug('QuotePDF');
      const shareText = async (text, title, msg) => {
        try { await Share.share({title, text}); $(msg).textContent = ''; }
        catch (e) { if (!/cancel/i.test(String(e && e.message))) $(msg).textContent = 'Could not open sharing.'; }
      };
      document.addEventListener('click', e => {
        const b = e.target.closest('#copyOrder, #copyQuote'); if (!b) return;
        e.stopImmediatePropagation(); e.preventDefault();
        if (b.id === 'copyOrder') shareText($('order').textContent, 'Merchant order', 'orderMsg');
        else shareText(window.__quote || '', 'Quote', 'quoteMsg');
      }, true);
      $('copyOrder').textContent = 'Send order';
      $('copyQuote').textContent = 'Send quote text';
      if (row) {
        const pdf = document.createElement('button');
        pdf.type = 'button'; pdf.className = 'btn main'; pdf.textContent = 'Send quote as PDF';
        row.insertBefore(pdf, row.firstChild);
        pdf.addEventListener('click', async () => {
          const text = window.__quote || '';
          if (!text) return;
          const client = ($('client') && $('client').value.trim()) || 'client';
          const html = `<html><body style="font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:12pt;color:#1c1915">
<h1 style="font-size:22pt;margin:0 0 4pt">Quote</h1>
<p style="color:#6b6257;margin:0 0 16pt">${esc(new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'}))}</p>
<div style="white-space:pre-wrap;line-height:1.45">${esc(text)}</div>
</body></html>`;
          try { await QuotePDF.share({html, filename: `Quote - ${client.replace(/[^\w .-]/g, '')}.pdf`}); }
          catch (e) { $('quoteMsg').textContent = 'Could not make the PDF.'; }
        });
      }
    }
  }

  /* ---------- Site tools: Apple AR tape measure and buzz when level (app only) ---------- */
  if (page === 'site-tools.html' && native) {
    const ARMeasure = plug('ARMeasure'), msg = $('arMsg');
    ARMeasure.isAvailable().then(r => {
      if (msg) msg.textContent = r.available
        ? 'Point the camera at the wall or floor, line up the dot and tap + to drop each point. Check critical sizes with a tape.'
        : 'This iPhone has no AR support. Use Photo measure instead.';
    }).catch(() => {});
    document.addEventListener('click', async e => {
      if (!e.target.closest('#arStart')) return;
      e.stopImmediatePropagation(); e.preventDefault();
      try {
        const r = await ARMeasure.start();
        const segs = r.segments || [];
        const mm = v => `${Math.round(v).toLocaleString('en-GB')} mm`;
        $('arList').innerHTML = segs.map((v, i) => `<li><span>Gap ${i + 1}</span><b>${esc(mm(v))}</b></li>`).join('');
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
})();
