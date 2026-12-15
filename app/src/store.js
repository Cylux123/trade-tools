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
    v: 1, qn: 0, inn: 0, customers: [], jobs: [], quotes: [], invoices: [],
    profile: {business: '', name: '', phone: '', email: '', address: '', vatNo: '', validity: 30, terms: DEFAULT_TERMS, payDays: 7, payInfo: '', look: ''}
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

  const T = {
    data: () => data, LOOKS,
    setLook(id, keep = true) { applyLook(id); if (keep) { data.profile.look = id; save(); } }, save, uid, native, STATUSES,
    gbp: n => (+n || 0).toLocaleString('en-GB', {style: 'currency', currency: 'GBP'}),
    day: t => new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}),
    short: t => new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}),
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
    job: id => data.jobs.find(j => j.id === id),
    customer: id => data.customers.find(c => c.id === id),
    quote: id => data.quotes.find(q => q.id === id),
    invoice: id => data.invoices.find(i => i.id === id),
    endOfDay,
    /* Invoices: what has been paid, what is left, and one status word worked out from those and the due date. */
    invPaid: i => p2((i.payments || []).reduce((t, x) => t + (+x.amt || 0), 0)),
    invBalance: i => p2(i.total - T.invPaid(i)),
    invStatus(i) {
      if (i.total > 0 && T.invBalance(i) <= 0.004) return 'Paid';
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
    removeJob(id) { data.jobs = data.jobs.filter(j => j.id !== id); data.quotes = data.quotes.filter(q => q.jobId !== id); data.invoices = data.invoices.filter(i => i.jobId !== id); save(); },
    duplicateJob(id) {
      const j = T.job(id); if (!j) return null;
      const copy = JSON.parse(JSON.stringify(j));
      Object.assign(copy, {id: uid(), title: T.jobTitle(j) + ' (copy)', status: 'Enquiry', created: Date.now(), updated: Date.now()});
      copy.measures.forEach(m => { m.id = uid(); });
      data.jobs.unshift(copy); save(); return copy;
    },
    exportText: () => JSON.stringify(data, null, 1),
    importText(text) {
      const o = JSON.parse(text);
      if (!o || o.v !== 1 || !Array.isArray(o.jobs) || !Array.isArray(o.customers) || !Array.isArray(o.quotes)) throw new Error('This is not a Trade Tools backup file.');
      const b = blank();
      data = Object.assign(b, o, {profile: Object.assign(b.profile, o.profile || {})});
      save();
    },
    eraseAll() { data = blank(); save(); },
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
