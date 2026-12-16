/* Trade Tools data layer. Everything lives on the phone: customers, jobs, quotes and business details.
   Browser: localStorage. In the iPhone app it is also mirrored to the phone's own preferences store,
   so the data can be restored if the web view's storage is ever cleared. */
(() => {
  const KEY = 'tt-data';
  const C = window.Capacitor;
  const native = !!(C && C.isNativePlatform && C.isNativePlatform());
  const Prefs = native ? C.registerPlugin('Preferences') : null;

  const STATUSES = ['Enquiry', 'Estimating', 'Quoted', 'Approved', 'Scheduled', 'In progress', 'Completed', 'Invoiced', 'Paid'];
  const DEFAULT_TERMS = 'This quote is based on the measurements and scope above. Quantities are estimates and may change once the site has been checked. Extra work will be quoted and agreed with you before it starts.';
  const blank = () => ({
    v: 1, qn: 0, inn: 0, customers: [], jobs: [], quotes: [], invoices: [], extras: [], exn: 0, prices: [],
    profile: {business: '', name: '', phone: '', email: '', address: '', vatNo: '', validity: 30, terms: DEFAULT_TERMS, payDays: 7, payInfo: '', look: '', font: 'inter', account: null, skipAccount: false}
  });

  let data;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    const b = blank();
    data = raw && typeof raw === 'object' ? Object.assign(b, raw, {profile: Object.assign(b.profile, raw.profile || {})}) : b;
  } catch (e) { data = blank(); }

  const p2 = n => Math.round((+n || 0) * 100) / 100;
  const endOfDay = t => { const d = new Date(t); d.setHours(23, 59, 59, 999); return d.getTime(); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const save = () => {
    const s = JSON.stringify(data);
    try { localStorage.setItem(KEY, s); } catch (e) { alert('The phone is out of storage space. Your latest change may not be saved.'); }
    if (Prefs) Prefs.set({key: KEY, value: s}).catch(() => {});
  };

  /* If the web view lost its storage but the phone's own store still has the data, restore it once. */
  if (Prefs && !localStorage.getItem(KEY)) {
    Prefs.get({key: KEY}).then(r => {
      if (r && r.value) { try { localStorage.setItem(KEY, r.value); } catch (e) {} location.reload(); }
    }).catch(() => {});
  }

  /* The look (colours and style) is chosen on first launch and can be changed in Profile. */
  const LOOKS = [
    {id: 'hivis', name: 'Hi-vis', blurb: 'Safety yellow and black. Big and bold, easy to read in sunlight and with gloves on.', bg: '#F4F2EC', head: '#141413', card: '#fff', fill: '#FFC800', ink: '#141413', bar: '#141413', line: '#141413'},
    {id: 'blueprint', name: 'Blueprint', blurb: 'Deep blue with grid paper and drawing-style numbers. A technical, drawing-board feel.', bg: '#0E2745', head: '#0E2745', card: '#16365F', fill: '#6FD3FF', ink: '#EAF3FF', bar: '#081A32', line: '#EAF3FF'},
    {id: 'clean', name: 'Clean', blurb: 'Light and calm, with green for money. Closest to a normal iPhone app.', bg: '#FAFAF8', head: '#FAFAF8', card: '#fff', fill: '#1F7A4D', ink: '#16181D', bar: '#fff', line: '#E7E6E0'},
    {id: 'night', name: 'Night shift', blurb: 'Dark charcoal and timber orange. Easy on the eyes early, late and in the van.', bg: '#15171A', head: '#15171A', card: '#23272D', fill: '#F5A03A', ink: '#F2EFEA', bar: '#0E1012', line: '#2E333A'}
  ];
  const applyLook = id => { if (LOOKS.some(l => l.id === id)) document.documentElement.dataset.look = id; else delete document.documentElement.dataset.look; };
  applyLook(data.profile.look);
  /* The font can be changed on its own. Inter is the standard; empty means each look uses its own font. */
  const SYS = '-apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif';
  const FONTS = [
    {id: 'inter', name: 'Inter (standard)', stack: 'Inter,system-ui,sans-serif'},
    {id: '', name: 'Match the look', stack: ''},
    {id: 'system', name: 'iPhone system font', stack: SYS},
    {id: 'archivo', name: 'Archivo', stack: 'Archivo,system-ui,sans-serif'},
    {id: 'barlow', name: 'Barlow', stack: 'Barlow,system-ui,sans-serif'},
    {id: 'atkinson', name: 'Atkinson Hyperlegible', stack: '"Atkinson Hyperlegible",system-ui,sans-serif'},
    {id: 'worksans', name: 'Work Sans', stack: '"Work Sans",system-ui,sans-serif'},
    {id: 'dmsans', name: 'DM Sans', stack: '"DM Sans",system-ui,sans-serif'}
  ];
  const applyFont = id => {
    const f = FONTS.find(x => x.id === id), st = document.documentElement.style;
    ['--font', '--hfont', '--numfont'].forEach(k => f && f.stack ? st.setProperty(k, f.stack) : st.removeProperty(k));
    if (f && f.id) document.documentElement.dataset.font = f.id; else delete document.documentElement.dataset.font;
  };
  applyFont(data.profile.font);


  /* Photos live in the phone's IndexedDB, not in the JSON data, because they are large.
     Each is shrunk when added (1600 px, JPEG) and kept with a small thumbnail. */
  let dbp;
  const idb = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('tt-photos', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('p', {keyPath: 'id'}).createIndex('job', 'jobId'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const rq = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const store = async mode => (await idb()).transaction('p', mode).objectStore('p');
  const shrink = file => new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const make = (max, q) => new Promise(r2 => {
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => r2({blob: b, w: c.width, h: c.height}), 'image/jpeg', q);
      });
      Promise.all([make(1600, 0.82), make(360, 0.7)]).then(([f, t]) => { URL.revokeObjectURL(url); res({full: f.blob, w: f.w, h: f.h, thumb: t.blob}); });
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file is not a picture this phone can read.')); };
    img.src = url;
  });
  const PHOTO_TAGS = ['Before', 'During', 'After', 'Issue'];

  const T = {
    data: () => data, LOOKS, FONTS, PHOTO_TAGS,
    account: () => data.profile.account || null,
    needsAuth() { const a = data.profile.account; if (!a) return !data.profile.skipAccount; return a.mode === 'cloud' && !localStorage.getItem('tt-session'); },
    setFont(id, keep = true) { applyFont(id); if (keep) { data.profile.font = id; save(); } },
    setLook(id, keep = true) { applyLook(id); if (keep) { data.profile.look = id; save(); } }, save, uid, native, STATUSES,
    gbp: n => (+n || 0).toLocaleString('en-GB', {style: 'currency', currency: 'GBP'}),
    day: t => new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}),
    short: t => new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}),
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
    job: id => data.jobs.find(j => j.id === id),
    customer: id => data.customers.find(c => c.id === id),
    quote: id => data.quotes.find(q => q.id === id),
    invoice: id => data.invoices.find(i => i.id === id),
    extra: id => data.extras.find(x => x.id === id),
    endOfDay,
    /* Invoices: what has been paid, what is left, and one status word worked out from those and the due date. */
    invPaid: i => p2((i.payments || []).reduce((t, x) => t + (+x.amt || 0), 0)),
    /* Construction tax. CIS is taken from labour only (not materials or VAT). With the domestic reverse charge the customer pays the VAT to HMRC, not to you. */
    cisCalc(i) {
      const mats = p2((i.items || []).filter(l => l.mat).reduce((t, l) => t + T.lineAmt(l), 0)), labour = p2(Math.max(0, (+i.subtotal || 0) - mats));
      const rate = i.cis == null || i.cis === '' ? null : +i.cis;
      return {rate, labour, materials: Math.min(mats, p2(+i.subtotal || 0)), deduction: rate ? p2(labour * rate / 100) : 0};
    },
    payable: i => p2(i.total - (i.rc ? (+i.vat || 0) : 0) - T.cisCalc(i).deduction),
    invBalance: i => p2(T.payable(i) - T.invPaid(i)),
    invStatus(i) {
      if (T.payable(i) > 0 && T.invBalance(i) <= 0.004) return 'Paid';
      if (!i.sent) return 'Draft';
      if (Date.now() > i.due) return 'Overdue';
      return T.invPaid(i) > 0 ? 'Part paid' : 'Sent';
    },
    daysLate: i => Math.max(1, Math.ceil((Date.now() - i.due) / 864e5)),
    /* After any invoice change: a sent final invoice moves the job to Invoiced, and every sent invoice paid moves it to Paid. */
    syncJob(job) {
      if (!job) return;
      const inv = data.invoices.filter(i => i.jobId === job.id);
      const live = inv.filter(i => i.sent || T.invPaid(i) > 0);
      const finals = live.filter(i => i.kind === 'final');
      if (finals.length && live.every(i => T.invStatus(i) === 'Paid')) job.status = 'Paid';
      else if (finals.length && ['Approved', 'Scheduled', 'In progress', 'Completed', 'Paid'].includes(job.status)) job.status = 'Invoiced';
      job.updated = Date.now(); save();
    },
    /* Money still owed on sent invoices, and the overdue part of it. */
    owed() {
      const open = data.invoices.filter(i => i.sent && T.invStatus(i) !== 'Paid');
      const late = open.filter(i => T.invStatus(i) === 'Overdue');
      const sum = l => p2(l.reduce((t, i) => t + T.invBalance(i), 0));
      return {open, late, owed: sum(open), overdue: sum(late)};
    },
    customerName: id => { const c = data.customers.find(x => x.id === id); return c ? c.name : ''; },
    addCustomer(c) { const o = Object.assign({id: uid(), name: '', phone: '', email: '', address: '', created: Date.now()}, c); data.customers.push(o); save(); return o; },
    addJob(j) {
      const o = Object.assign({id: uid(), title: '', customerId: '', site: '', status: 'Enquiry', notes: '', trade: 'Carpentry',
        measures: [], plan: null, planSummary: null, cutlist: null, created: Date.now(), updated: Date.now()}, j);
      data.jobs.unshift(o); save(); return o;
    },
    touch(job) { job.updated = Date.now(); save(); },
    jobTitle: j => j.title || (T.customerName(j.customerId) ? 'Job for ' + T.customerName(j.customerId) : 'Untitled job'),
    removeJob(id) { data.jobs = data.jobs.filter(j => j.id !== id); data.quotes = data.quotes.filter(q => q.jobId !== id); data.invoices = data.invoices.filter(i => i.jobId !== id); data.extras = data.extras.filter(x => x.jobId !== id); save(); T.photoRemoveJob(id).catch(() => {}); },
    duplicateJob(id) {
      const j = T.job(id); if (!j) return null;
      const copy = JSON.parse(JSON.stringify(j));
      Object.assign(copy, {id: uid(), title: T.jobTitle(j) + ' (copy)', status: 'Enquiry', created: Date.now(), updated: Date.now()});
      copy.measures.forEach(m => { m.id = uid(); }); copy.costs = [];
      data.jobs.unshift(copy); save(); return copy;
    },
    /* the PIN lock never leaves the phone: not in backups, and a backup file can not set or remove it */
    exportText: () => JSON.stringify(Object.assign({}, data, {profile: Object.assign({}, data.profile, {lock: undefined})}), null, 1),
    /* A backup with photos (Pro to make; any backup can be restored). Photos are written into the file as text. */
    async exportFull() {
      const asText = b => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => rej(f.error); f.readAsDataURL(b); });
      const all = await rq((await store('readonly')).getAll()), photos = [];
      for (const p of all) photos.push(Object.assign({}, p, {blob: await asText(p.blob), thumb: await asText(p.thumb)}));
      return JSON.stringify(Object.assign({}, data, {profile: Object.assign({}, data.profile, {lock: undefined}), photos}));
    },
    async importPhotos(list) {
      if (!Array.isArray(list) || !list.length) return 0;
      await T.photoClear(); let n = 0;
      for (const p of list) {
        if (!p || !/^data:image\/jpeg;base64,/.test(p.blob || '') || !/^data:image\/jpeg;base64,/.test(p.thumb || '')) continue;
        const [blob, thumb] = await Promise.all([fetch(p.blob).then(r => r.blob()), fetch(p.thumb).then(r => r.blob())]);
        await rq((await store('readwrite')).put(Object.assign({}, p, {blob, thumb}))); n++;
      }
      return n;
    },
    importText(text) {
      const o = JSON.parse(text); const photos = Array.isArray(o && o.photos) ? o.photos : []; if (o) delete o.photos;
      if (!o || o.v !== 1 || !Array.isArray(o.jobs) || !Array.isArray(o.customers) || !Array.isArray(o.quotes)) throw new Error('This is not a Trade Tools backup file.');
      const b = blank();
      const keep = data.profile.plan, keepLock = data.profile.lock; /* the plan and the PIN lock belong to this phone, not to a backup file */
      data = Object.assign(b, o, {profile: Object.assign(b.profile, o.profile || {})});
      if (keep) data.profile.plan = keep; else delete data.profile.plan;
      if (keepLock) data.profile.lock = keepLock; else delete data.profile.lock;
      save(); return photos;
    },
    eraseAll() { const keep = data.profile.plan; data = blank(); if (keep) data.profile.plan = keep; localStorage.removeItem('tt-session'); localStorage.removeItem('tt-lockfail'); sessionStorage.removeItem('tt-unlocked'); save(); T.photoClear().catch(() => {}); },
    async photoAdd(jobId, file, tag) {
      const f = await shrink(file);
      const rec = {id: uid(), jobId, blob: f.full, thumb: f.thumb, w: f.w, h: f.h, tag: PHOTO_TAGS.includes(tag) ? tag : 'During', caption: '', at: file.lastModified > 0 ? file.lastModified : Date.now()};
      await rq((await store('readwrite')).put(rec));
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      return rec;
    },
    async photoList(jobId) { const l = await rq((await store('readonly')).index('job').getAll(jobId)); return l.sort((a, b) => a.at - b.at); },
    async photoUpdate(id, patch) { const s = await store('readwrite'), r = await rq(s.get(id)); if (r) await rq(s.put(Object.assign(r, patch))); return r; },
    async photoRemove(id) { await rq((await store('readwrite')).delete(id)); },
    async photoCounts() { const l = await rq((await store('readonly')).getAll()), m = {}; let bytes = 0; l.forEach(p => { m[p.jobId] = (m[p.jobId] || 0) + 1; bytes += (p.blob ? p.blob.size : 0) + (p.thumb ? p.thumb.size : 0); }); return {byJob: m, total: l.length, bytes}; },
    async photoRemoveJob(jobId) { const s = await store('readwrite'), keys = await rq(s.index('job').getAllKeys(jobId)); await Promise.all(keys.map(k => rq(s.delete(k)))); },
    async photoClear() { await rq((await store('readwrite')).clear()); },
    qs: k => new URLSearchParams(location.search).get(k)
  };
  window.TT = T;

  /* On the stud wall planner, a ?job= link makes the planner read and save its inputs inside that job. */
  const jobId = T.qs('job');
  if (/stud-wall-planner/.test(location.pathname) && jobId) {
    const job = T.job(jobId);
    if (job) {
      window.SWP_IO = {
        get() {
          const p = Object.assign({}, job.plan || {});
          if (!('client' in p)) p.client = T.customerName(job.customerId);
          if (!('job' in p) && job.title) p.job = job.title;
          return JSON.stringify(p);
        },
        set(v) { try { job.plan = JSON.parse(v); job.updated = Date.now(); save(); } catch (e) {} }
      };
    }
  }
})();

/* First launch (and after signing out): the welcome screen comes before everything else. */
if (!/welcome\.html$/.test(location.pathname) && window.TT.needsAuth()) { document.documentElement.style.visibility = 'hidden'; location.replace('welcome.html'); }
