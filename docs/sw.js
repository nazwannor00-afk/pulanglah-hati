// Simpanan luar talian: fail app, teks dan fon. Audio sentiasa distrim, tidak disimpan.
const CANGKERANG = 'pulang-app-25', DATA = 'pulang-data-1';
const FAIL = ['./', 'index.html', 'gaya.css', 'app.js', 'ayat.js', 'kamus.js', 'kad.js', 'mushaf.js', 'bentuk.js', 'akaun.js', 'app.webmanifest', 'ikon/ikon-192.png', 'ikon/ikon-512.png', 'ikon/apple-180.png', 'ikon/maskable-512.png', 'ikon/projek-sunnah.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CANGKERANG).then(c => c.addAll(FAIL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(n => Promise.all(n.filter(x => x.startsWith('pulang-') && x !== CANGKERANG && x !== DATA).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url), sendiri = u.origin === location.origin, data = ['api.quran.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'verses.quran.foundation'].includes(u.host);
  if (!sendiri && !data) return;
  // Rangkaian dahulu supaya kemas kini terus sampai; simpanan digunakan bila tiada internet.
  e.respondWith((async () => {
    const simpanan = await caches.open(sendiri ? CANGKERANG : DATA);
    if (u.host === 'fonts.gstatic.com' || u.host === 'verses.quran.foundation') { const ada = await simpanan.match(e.request); if (ada) return ada; }
    try { const r = await fetch(e.request); if (r.ok) e.waitUntil(simpanan.put(e.request, r.clone())); return r; }
    catch (x) { const ada = await simpanan.match(e.request, { ignoreSearch: sendiri }); if (ada) return ada; throw x; }
  })());
});
