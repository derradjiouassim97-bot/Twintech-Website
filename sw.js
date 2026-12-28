/* Service Worker للمتجر — تسريع التحميل + العمل عند ضعف الاتصال. غيّر رقم النسخة عند تعديل هذا الملف. */
const VER = 'shop-v3';
const SHELL = VER + '-shell', LIBS = VER + '-libs';
const LIB_HOSTS = ['cdn.tailwindcss.com', 'unpkg.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'www.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(['icon-192.png', 'icon-512.png', 'manifest.webmanifest']).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(VER)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // بيانات المتجر (Firestore) تُجلب دائماً من الشبكة — التطبيق نفسه يحتفظ بنسخة محلية
  if (/firestore\.googleapis\.com|firebaseio\.com|googleapis\.com\/(identitytoolkit|v1)/.test(url.host + url.pathname)) return;

  // صفحة المتجر: الشبكة أولاً (لتصلك التحديثات فوراً) ثم النسخة المخزّنة عند انقطاع الإنترنت
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(SHELL).then(c => c.put(req, cp)); return r; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then(m => m || caches.match(self.registration.scope) || caches.match('./'))));
    return;
  }
  // مكتبات الإنترنت والخطوط: من الذاكرة أولاً مع تحديث في الخلفية
  if (LIB_HOSTS.includes(url.host)) {
    e.respondWith(caches.open(LIBS).then(c => c.match(req).then(m => {
      const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => m);
      return m || net;
    })));
    return;
  }
  // ملفات نفس الموقع (أيقونات...): من الذاكرة أولاً
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(m => m || fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(SHELL).then(c => c.put(req, cp)); } return r; })));
  }
});
