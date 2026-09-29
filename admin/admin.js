/* Latch admin console — plain JS, no framework, no build step (EC-1). */
'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const KEY = 'latch.adminToken';
  const token = () => localStorage.getItem(KEY) || '';
  const authedHeaders = () => ({ 'content-type': 'application/json', authorization: `Bearer ${token()}` });
  const API = '/api/v1';

  async function api(path, opts = {}) {
    const res = await fetch(`${API}${path}`, { ...opts, headers: { ...authedHeaders(), ...(opts.headers || {}) } });
    if (!res.ok) throw new Error(`${opts.method || 'GET'} ${path} → ${res.status}`);
    return res.json();
  }

  // ---- gate -------------------------------------------------------------------
  $('gate-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('gate-error').textContent = '';
    try {
      await fetch(`${API}/cluster`, { headers: { authorization: `Bearer ${$('gate-token').value.trim() }` } })
        .then(r => { if (!r.ok) throw new Error(r.status === 401 ? 'Token rejected (401)' : `Cluster answered ${r.status}`); });
      localStorage.setItem(KEY, $('gate-token').value.trim());
      unlock();
    } catch (err) { $('gate-error').textContent = err.message; }
  });
  $('signout').addEventListener('click', () => { localStorage.removeItem(KEY); location.reload(); });

  function unlock() {
    $('gate').hidden = true; $('console').hidden = false;
    $('conn').textContent = 'master session';
    refreshFleet(); refreshTokens(); refreshAudit();
    setInterval(refreshFleet, 5000);
  }

  // ---- tabs -------------------------------------------------------------------
  document.querySelectorAll('nav [data-tab]').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('nav [data-tab]').forEach(b => b.classList.toggle('on', b === btn));
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === `tab-${btn.dataset.tab}`));
  }));

  // ---- fleet -------------------------------------------------------------------
  const statusColor = { completed: 'var(--ok)', failed: 'var(--bad)', waiting_approval: 'var(--warn)' };
  async function refreshFleet() {
    try {
      const tasks = await api('/tasks');
      $('fleet-meta').textContent = `${tasks.length} task(s) · auto 5s`;
      $('tasks-body').innerHTML = tasks.map(t => `
        <tr data-id="${t.id}">
          <td class="mono">${t.id}</td><td>${escapeHtml(t.title)}</td>
          <td class="mono" style="color:${statusColor[t.status] || 'var(--accent)'}">${t.status}</td>
          <td class="mono">${t.progress}%</td><td class="mono">${t.harnessType}</td>
          <td class="dim mono">${(t.updatedAt || '').slice(11, 19)}</td>
        </tr>`).join('');
      $('tasks-body').querySelectorAll('tr').forEach(tr => tr.addEventListener('click', () => showTask(tr.dataset.id)));
    } catch (e) { $('fleet-meta').textContent = `offline — ${e.message}`; }
  }
  $('refresh').addEventListener('click', refreshFleet);

  async function showTask(id) {
    try {
      const t = await api(`/tasks/${encodeURIComponent(id)}`);
      const logs = (t.logs || []).slice(-20).map(l => `[${l.level}] ${l.source}: ${l.message}`).join('\n');
      const arts = (t.artifacts || []).map(a => `--- ${a.type}: ${a.title} ---\n${a.content}`).join('\n\n');
      $('task-detail').hidden = false;
      $('task-detail').textContent = `${t.id} · ${t.status} · ${t.progress}%\nobjective: ${t.objective}\n\n${logs}\n\n${arts}`;
    } catch (e) { $('task-detail').textContent = e.message; }
  }

  // ---- pairing ------------------------------------------------------------------
  $('pair-create').addEventListener('click', async () => {
    $('pair-meta').textContent = '';
    try {
      const grant = await api('/pairing', { method: 'POST' });
      const payload = JSON.stringify({ e: `${location.origin}${API}`, i: grant.pairingId, s: grant.secret });
      $('pair-qr').innerHTML = '';
      const qr = qrcode(0, 'M'); qr.addData(payload); qr.make();
      $('pair-qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2 });
      const mins = Math.round((grant.expiresAt - Date.now()) / 60000);
      $('pair-meta').textContent = `One-time grant · expires in ~${mins} min · scan in the Latch mobile app`;
    } catch (e) { $('pair-meta').textContent = e.message; }
  });

  // ---- tokens -------------------------------------------------------------------
  async function refreshTokens() {
    try {
      const { devices } = await api('/admin/tokens');
      $('tokens-body').innerHTML = devices.length === 0
        ? '<tr><td colspan="5" class="dim">No device tokens yet — pair a phone.</td></tr>'
        : devices.map(d => `
          <tr>
            <td>${escapeHtml(d.label)}</td><td class="mono">${d.token}</td>
            <td class="dim mono">${d.createdAt.slice(0, 19)}</td>
            <td class="mono" style="color:${d.revokedAt ? 'var(--bad)' : 'var(--ok)'}">${d.revokedAt ? 'revoked' : 'live'}</td>
            <td>${d.revokedAt ? '' : `<button class="ghost danger" data-revoke="${d.last4}">revoke</button>`}</td>
          </tr>`).join('');
      $('tokens-body').querySelectorAll('[data-revoke]').forEach(b =>
        b.addEventListener('click', async () => { await api('/admin/tokens/revoke', { method: 'POST', body: JSON.stringify({ token: b.dataset.revoke }) }); refreshTokens(); }));
    } catch (e) { $('tokens-body').innerHTML = `<tr><td colspan="5" class="err">${e.message}</td></tr>`; }
  }

  // ---- audit --------------------------------------------------------------------
  async function refreshAudit() {
    try {
      const a = await api('/audit');
      $('audit-meta').textContent = `chain ${a.chainOk ? 'VERIFIED' : 'BROKEN'} · ${a.records} records`;
      $('audit-meta').style.color = a.chainOk ? 'var(--ok)' : 'var(--bad)';
      $('audit-body').innerHTML = a.tail.slice(-40).reverse().map(r => `
        <tr><td class="dim mono">${(r.timestamp || r.at || '').slice(0, 19)}</td>
        <td class="mono">${escapeHtml(r.kind || r.type || '')}</td>
        <td class="mono dim">${escapeHtml(JSON.stringify(r.detail || {})).slice(0, 120)}</td></tr>`).join('');
    } catch (e) { $('audit-meta').textContent = e.message; }
  }
  $('audit-refresh').addEventListener('click', refreshAudit);

  function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  if (token()) unlock();
})();
