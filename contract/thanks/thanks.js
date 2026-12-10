/* Same page for "paid" and "backed out of Stripe". Shows nothing sensitive:
   the reference is only a short slice of the agreement id. */
const q = new URLSearchParams(location.search);
const d = q.get('d') || '';
if (/^[0-9a-f-]{36}$/i.test(d)) { const r = document.getElementById('ref'); r.textContent = 'Reference ' + d.slice(0, 8).toUpperCase(); r.hidden = false; }
if (q.get('canceled')) {
  document.getElementById('h').textContent = 'Payment not finished.';
  document.getElementById('p').textContent = 'Your agreement is signed and a copy is in your email. To pay, use the payment link in that email, or reply to it and Kemal will send a new one.';
}
