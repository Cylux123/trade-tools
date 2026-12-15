/* Accounts. With config.js filled in, this talks to Supabase Auth over plain fetch (no library).
   With config.js empty it runs in "local" mode: details are saved on this phone and there is no password.
   The login tokens are kept apart from the business data (key tt-session) so they never end up in a backup file. */
(() => {
  const T = window.TT, cfg = window.TT_CONFIG || {}, SK = 'tt-session';
  const url = String(cfg.supabaseUrl || '').replace(/\/+$/, ''), key = String(cfg.supabaseKey || '');
  const configured = (/^https:\/\//.test(url) || /^http:\/\/localhost(:\d+)?$/.test(url)) && !!key;
  const session = () => { try { return JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) { return null; } };
  const keep = j => {
    const s = {access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user: {id: j.user && j.user.id, email: j.user && j.user.email}};
    localStorage.setItem(SK, JSON.stringify(s)); return s;
  };
  const friendly = (j, status) => {
    const m = String((j && (j.msg || j.error_description || j.message || j.error)) || '');
    if (/invalid login/i.test(m)) return 'That email and password do not match.';
    if (/already registered|already been registered/i.test(m)) return 'That email already has an account. Try signing in.';
    if (/not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox.';
    if (status === 429 || /rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute and try again.';
    if (/password/i.test(m) && m) return m;
    if (/valid email|invalid.*email/i.test(m)) return 'That email address does not look right.';
    return m || 'Something went wrong. Please try again.';
  };
  const call = async (path, body, token) => {
    let r, j = null;
    try {
      r = await fetch(url + path, {method: 'POST', headers: {apikey: key, 'Content-Type': 'application/json', Authorization: 'Bearer ' + (token || key)}, body: JSON.stringify(body || {})});
    } catch (e) { throw new Error('Can\'t reach the server. Check your signal and try again.'); }
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(friendly(j, r.status));
    return j;
  };
  const apply = (d, onlyBlank) => {
    const p = T.data().profile;
    ['business', 'name', 'phone', 'email'].forEach(k => { if (d && d[k] && (!onlyBlank || !p[k])) p[k] = String(d[k]).trim(); });
    T.save();
  };
  const finish = (mode, email) => { const p = T.data().profile; p.account = {mode, email, at: Date.now()}; p.skipAccount = false; T.save(); };
  const A = window.TTAuth = {
    configured, session,
    async signUp(f) {
      if (!configured) { apply(f); finish('local', f.email); return {ok: true}; }
      const j = await call('/auth/v1/signup', {email: f.email, password: f.password, data: {name: f.name, business: f.business, phone: f.phone}});
      if (j && j.access_token) { keep(j); apply(f); finish('cloud', f.email); return {ok: true}; }
      return {confirm: true};
    },
    async signIn(email, password) {
      if (!configured) throw new Error('Sign in needs the server connection, which is not set up yet.');
      const j = await call('/auth/v1/token?grant_type=password', {email, password});
      keep(j); apply(Object.assign({email}, (j.user && j.user.user_metadata) || {}), true); finish('cloud', email); return {ok: true};
    },
    async reset(email) { if (!configured) throw new Error('Password reset needs the server connection, which is not set up yet.'); await call('/auth/v1/recover', {email}); },
    async signOut() {
      const s = session();
      if (configured && s) { try { await call('/auth/v1/logout', {}, s.access_token); } catch (e) {} }
      localStorage.removeItem(SK); const p = T.data().profile; p.account = null; T.save();
    },
    async deleteAccount() {
      const s = session();
      if (configured && s) await call('/rest/v1/rpc/delete_my_account', {}, s.access_token);
      localStorage.removeItem(SK); const p = T.data().profile; p.account = null; p.skipAccount = true; T.save();
    },
    skip() { const p = T.data().profile; p.skipAccount = true; T.save(); },
    async refresh() {
      const s = session(); if (!configured || !s || !s.refresh_token || s.expires_at > Date.now() / 1000 + 120) return;
      try { keep(await call('/auth/v1/token?grant_type=refresh_token', {refresh_token: s.refresh_token})); } catch (e) {}
    }
  };
  A.refresh();
})();
