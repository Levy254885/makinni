const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const kes = (c: number) => 'KES ' + (c / 100).toLocaleString('en-KE');

function layout(title: string, lines: string[]) {
  return `<div style="background:#F6F4EF;padding:24px;font-family:Arial,sans-serif;color:#302C26"><div style="max-width:560px;margin:auto;background:#fff;padding:28px;border-top:4px solid #B49A7B"><p style="letter-spacing:2px;font-size:12px">MAKINNI FURNITURE KENYA</p><h1 style="font-family:Georgia,serif;font-weight:400">${esc(title)}</h1>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}<p style="font-size:12px;color:#6B675F">Questions? WhatsApp 0722 775 963.</p></div></div>`;
}
/** Never throws: a failed email must not fail an order. */
export async function sendEmail(to: string, subject: string, lines: string[]) {
  const key = process.env.RESEND_API_KEY, from = process.env.RESEND_FROM;
  if (!key || !from || !to) return;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject, html: layout(subject, lines) }), signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error('Email failed', res.status);
  } catch (e) { console.error('Email failed', (e as Error).message); }
}
export const notifyAdmin = (subject: string, lines: string[]) => sendEmail(process.env.ADMIN_NOTIFICATION_EMAIL ?? '', subject, lines);
