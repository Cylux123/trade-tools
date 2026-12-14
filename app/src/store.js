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
    v: 1, qn: 0, customers: [], jobs: [], quotes: [],
    profile: {business: '', name: '', phone: '', email: '', address: '', vatNo: '', validity: 30, terms: DEFAULT_TERMS}
  });

  let data;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    const b = blank();
    data = raw && typeof raw === 'object' ? Object.assign(b, raw, {profile: Object.assign(b.profile, raw.profile || {})}) : b;
  } catch (e) { data = blank(); }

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

  const T = {
    data: () => data, save, uid, native, STATUSES,
    gbp: n => (+n || 0).toLocaleString('en-GB', {style: 'currency', currency: 'GBP'}),
    day: t => new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}),
    short: t => new Date(t).toLocaleDateString('en-GB', {day: 'numeric', month: 'short'}),
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
    job: id => data.jobs.find(j => j.id === id),
    customer: id => data.customers.find(c => c.id === id),
    quote: id => data.quotes.find(q => q.id === id),
    customerName: id => { const c = data.customers.find(x => x.id === id); return c ? c.name : ''; },
    addCustomer(c) { const o = Object.assign({id: uid(), name: '', phone: '', email: '', address: '', created: Date.now()}, c); data.customers.push(o); save(); return o; },
    addJob(j) {
      const o = Object.assign({id: uid(), title: '', customerId: '', site: '', status: 'Enquiry', notes: '', trade: 'Carpentry',
        measures: [], plan: null, planSummary: null, cutlist: null, created: Date.now(), updated: Date.now()}, j);
      data.jobs.unshift(o); save(); return o;
    },
    touch(job) { job.updated = Date.now(); save(); },
    jobTitle: j => j.title || (T.customerName(j.customerId) ? 'Job for ' + T.customerName(j.customerId) : 'Untitled job'),
    removeJob(id) { data.jobs = data.jobs.filter(j => j.id !== id); data.quotes = data.quotes.filter(q => q.jobId !== id); save(); },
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
