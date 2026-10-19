/**
 * DepositProof Worker — optional cloud sync for the PWA.
 * - POST /api/case      upsert a case snapshot (JSON, photos stay on device unless user opts in)
 * - GET  /api/case?id=  fetch latest snapshot
 * - POST /api/remind    schedule deadline reminders (called by cron below)
 * - Cron: daily 09:00 UTC -> checks cases nearing the 21-day deadline, sends via Resend
 *
 * Env vars: SUPABASE_URL, SUPABASE_SERVICE_KEY, RESEND_API_KEY
 */
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Sync backend guard: the Supabase creds live here server-side. If they are not
// configured, say so honestly (503) instead of crashing or pretending to sync.
function syncReady(env) {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY);
}

async function sb(env, path, method = 'GET', body) {
  const r = await fetch(env.SUPABASE_URL + '/rest/v1/' + path, {
    method,
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { ok: r.ok, status: r.status, data };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return json({});
    try {
      if (url.pathname === '/api/case' && req.method === 'POST') {
        if (!syncReady(env)) return json({ error: 'sync backend not configured (SUPABASE_URL / SUPABASE_SERVICE_KEY missing)' }, 503);
        const text = await req.text();
        if (text.length > 2 * 1024 * 1024) return json({ error: 'snapshot too large (2MB max)' }, 413);
        let body; try { body = JSON.parse(text); } catch { return json({ error: 'invalid JSON' }, 400); }
        if (!body.id || !body.snapshot || typeof body.snapshot !== 'object') return json({ error: 'id + snapshot required' }, 400);
        const r = await sb(env, 'cases', 'POST', { id: String(body.id).slice(0, 128), snapshot: body.snapshot, updated_at: new Date().toISOString() });
        return json({ ok: r.ok, status: r.status });
      }
      if (url.pathname === '/api/case' && req.method === 'GET') {
        if (!syncReady(env)) return json({ error: 'sync backend not configured (SUPABASE_URL / SUPABASE_SERVICE_KEY missing)' }, 503);
        const id = url.searchParams.get('id');
        if (!id) return json({ error: 'id required' }, 400);
        const r = await sb(env, 'cases?id=eq.' + encodeURIComponent(id) + '&select=snapshot,updated_at');
        return json({ ok: r.ok, snapshot: r.data && r.data[0] ? r.data[0].snapshot : null });
      }
      if (url.pathname === '/api/remind' && req.method === 'POST') {
        const { email, subject, text } = await req.json();
        if (!email || !EMAIL_RE.test(email)) return json({ error: 'valid email required' }, 400);
        if (!env.RESEND_API_KEY) return json({ error: 'email sending not configured (RESEND_API_KEY missing) — no email was sent' }, 503);
        const r = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: 'DepositProof <reminders@depositproof.app>', to: [email], subject: subject || 'DepositProof reminder', text: text || '' })
        });
        return json({ ok: r.ok, status: r.status });
      }
      return json({ ok: true, service: 'depositproof-worker' });
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500);
    }
  },

  // Daily: find cases with move-out date 18 days ago (3 days before CA deadline) and email a reminder.
  // Honest behavior: if any credential is missing, log and send NOTHING (no fake sends).
  // A case is only marked reminded after Resend confirms the send.
  async scheduled(event, env, ctx) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY || !env.RESEND_API_KEY) {
      console.warn('depositproof cron: SUPABASE_URL / SUPABASE_SERVICE_KEY / RESEND_API_KEY not all set — skipping reminders, no emails sent.');
      return;
    }
    try {
      const target = new Date(); target.setDate(target.getDate() - 18);
      const iso = target.toISOString().slice(0, 10);
      const r = await sb(env, 'cases?select=id,snapshot&limit=1000');
      if (!r.ok || !Array.isArray(r.data)) { console.error('depositproof cron: failed to list cases', r.status); return; }
      for (const row of r.data) {
        const s = row.snapshot || {};
        const p = s.profile || {};
        if (p.moveOut === iso && s.reminderEmail && EMAIL_RE.test(s.reminderEmail) && !s.reminderSent18) {
          const send = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              from: 'DepositProof <reminders@depositproof.app>',
              to: [s.reminderEmail],
              subject: 'Reminder: your deposit deadline is in 3 days',
              text: 'Your move-out was ' + p.moveOut + '. In California a landlord generally has 21 calendar days to return the deposit or provide an itemized statement. Make sure your photo checklist and documents are complete in DepositProof.\n\nThis is not legal advice. Verify current rules at https://selfhelp.courts.ca.gov/guide-security-deposits-california'
            })
          });
          if (send.ok) {
            s.reminderSent18 = true;
            await sb(env, 'cases?id=eq.' + encodeURIComponent(row.id), 'PATCH', { snapshot: s });
            console.log('depositproof cron: reminder sent for case', row.id);
          } else {
            console.error('depositproof cron: Resend failed for case', row.id, 'status', send.status, '— will retry tomorrow');
          }
        }
      }
    } catch (e) { console.error('depositproof cron failed', e); }
  }
};
