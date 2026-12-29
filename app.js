// The Keystone icon on the iPhone. PhoneAlerts.ps1 on the PC sends to it.
// Nothing is sent from here except the request to Apple for a push address. The code stays on this phone until it is shared.
const $ = id => document.getElementById(id);
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const show = (...ids) => ['add', 'start', 'done', 'old'].forEach(id => { $(id).hidden = !ids.includes(id); });
const say = text => { $('say').textContent = text; };
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// newer iPhones have pushManager on the window; older ones need a service worker, which shows the same message
async function manager() {
  if (window.pushManager) return window.pushManager;
  if (!('serviceWorker' in navigator)) return null;
  await navigator.serviceWorker.register('sw.js');
  const ready = await navigator.serviceWorker.ready;
  return ready.pushManager || null;
}
// the sender's own key pair for this icon: x, y and the private number d
async function senderKey() {
  const saved = localStorage.getItem('key');
  if (saved) return bytes(saved);
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const j = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const all = new Uint8Array([...bytes(j.x), ...bytes(j.y), ...bytes(j.d)]);
  localStorage.setItem('key', b64(all));
  return all;
}
async function makeCode() {
  const push = await manager();
  if (!push) throw new Error('This iPhone needs iOS 16.4 or newer.');
  let sub = await push.getSubscription();
  // an address only accepts the key it was made with
  if (sub && !localStorage.getItem('key')) { await sub.unsubscribe(); sub = null; }
  const key = await senderKey();
  if (!sub) sub = await push.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array([4, ...key.slice(0, 64)]) });
  const code = { endpoint: sub.endpoint, p256dh: b64(sub.getKey('p256dh')), auth: b64(sub.getKey('auth')), key: b64(key), page: location.origin + location.pathname.replace(/[^/]*$/, '') };
  return 'KS1.' + b64(new TextEncoder().encode(JSON.stringify(code))) + '.END';
}
let code = '';
async function ready() { code = await makeCode(); show('done'); }

$('on').addEventListener('click', async () => {
  say('');
  try {
    if (await Notification.requestPermission() !== 'granted') { say('Alerts are off. Turn them on in Settings > Notifications > Keystone, then come back.'); return; }
    await ready();
  } catch (e) { say('That did not work: ' + e.message); }
});
$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(code); say('Code copied.'); } catch (e) { say('Could not copy: ' + e.message); }
});
$('share').addEventListener('click', async () => {
  try { await navigator.share({ text: code }); } catch (e) { if (e.name !== 'AbortError') say('Could not share: ' + e.message); }
});
$('share').hidden = !navigator.share;

// a tapped alert can bring a web address along
function link() {
  const m = /#open=(https%3A%2F%2F[^&]+)/.exec(location.hash);
  $('link').hidden = !m;
  if (m) { const u = new URL(decodeURIComponent(m[1])); $('link').href = u.href; $('link').textContent = 'Open ' + u.hostname.replace(/^www\./, ''); }
}
addEventListener('hashchange', link); link();

if (!installed) show('add');
else if (!('Notification' in window)) show('old');
else if (Notification.permission === 'granted') { show('start'); ready().catch(e => say('That did not work: ' + e.message)); }
else show('start');
