/* Trade Tools app: links the web pages to the iPhone's own features.
   Runs only inside the app; on the website it does nothing. */
(() => {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const cache = {};
  const plug = n => cache[n] || (cache[n] = C.registerPlugin(n));
  const Share = plug('Share'), Haptics = plug('Haptics'), Prefs = plug('Preferences');
  const ARMeasure = plug('ARMeasure'), QuotePDF = plug('QuotePDF');
  const $ = id => document.getElementById(id);
  const page = location.pathname.split('/').pop() || 'index.html';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const buzz = (style = 'MEDIUM') => Haptics.impact({style}).catch(() => {});
  const css = t => { const s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); };

  async function getJobs() {
    try { return JSON.parse((await Prefs.get({key: 'jobs'})).value || '[]'); } catch (e) { return []; }
  }
  const setJobs = jobs => Prefs.set({key: 'jobs', value: JSON.stringify(jobs)});

  /* Back to the home screen from any tool */
  if (page !== 'index.html') {
    const top = document.querySelector('header .wrap');
    if (top) {
      const a = document.createElement('a');
      a.href = 'index.html'; a.textContent = '‹ Home'; a.className = 'apphome';
      top.prepend(a);
      css('.apphome{display:inline-block;font-weight:700;color:inherit;text-decoration:none;padding:6px 0 10px;font-size:17px}');
    }
  }

  /* Home: list of saved jobs */
  if (page === 'index.html') {
    getJobs().then(jobs => {
      if (!jobs.length) return;
      $('jobsHead').hidden = false;
      $('jobs').innerHTML = jobs.map(j => `<a href="#" data-id="${esc(j.id)}"><span>${esc(j.name)}</span><small>${esc(new Date(j.saved).toLocaleDateString('en-GB'))}</small></a>`).join('');
      $('jobs').addEventListener('click', e => {
        const a = e.target.closest('a[data-id]'); if (!a) return;
        e.preventDefault();
        const j = jobs.find(x => x.id === a.dataset.id); if (!j) return;
        try { localStorage.setItem('swp-v1', JSON.stringify(j.state)); } catch (err) {}
        location.href = 'stud-wall-planner.html';
      });
    });
  }

  /* Planner: share sheet instead of copy, PDF quote, saved jobs */
  if (page === 'stud-wall-planner.html') {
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
    if ($('copyOrder')) $('copyOrder').textContent = 'Send order';
    if ($('copyQuote')) $('copyQuote').textContent = 'Send quote text';

    const row = $('copyQuote') && $('copyQuote').parentElement;
    if (row) {
      const pdf = document.createElement('button');
      pdf.type = 'button'; pdf.className = 'btn main'; pdf.textContent = 'Send quote as PDF';
      const save = document.createElement('button');
      save.type = 'button'; save.className = 'btn'; save.textContent = 'Save job';
      row.insertBefore(pdf, $('quoteMsg')); row.insertBefore(save, $('quoteMsg'));

      pdf.addEventListener('click', async () => {
        const text = window.__quote || '';
        if (!text) return;
        const client = ($('client') && $('client').value.trim()) || 'client';
        const html = `<html><body style="font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:12pt;color:#1c1915">
<h1 style="font-size:22pt;margin:0 0 4pt">Quote</h1>
<p style="color:#6b6257;margin:0 0 16pt">${esc(new Date().toLocaleDateString('en-GB', {day:'numeric', month:'long', year:'numeric'}))}</p>
<div style="white-space:pre-wrap;line-height:1.45">${esc(text)}</div>
</body></html>`;
        try { await QuotePDF.share({html, filename: `Quote - ${client.replace(/[^\w .-]/g, '')}.pdf`}); }
        catch (e) { $('quoteMsg').textContent = 'Could not make the PDF.'; }
      });

      save.addEventListener('click', async () => {
        let state = {};
        try { state = JSON.parse(localStorage.getItem('swp-v1') || '{}'); } catch (e) {}
        const name = [state.client, state.job].filter(Boolean).join(' – ') || 'Untitled job';
        const jobs = await getJobs();
        const same = jobs.find(j => j.name === name);
        if (same) { same.state = state; same.saved = Date.now(); }
        else jobs.unshift({id: String(Date.now()), name, saved: Date.now(), state});
        await setJobs(jobs.slice(0, 50));
        buzz('LIGHT');
        $('quoteMsg').textContent = `Saved as “${name}”. Find it on the home screen.`;
      });
    }
  }

  /* Site tools: Apple AR tape measure, buzz when level */
  if (page === 'site-tools.html') {
    const msg = $('arMsg');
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
