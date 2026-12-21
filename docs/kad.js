// Melukis kad ayat pada kanvas. Lukisan yang sama digunakan di skrin dan untuk gambar yang disimpan.
export const TEMA = {
  senja: { langit: ['#2A2148', '#B4493F', '#FFC480'], jauh: '#C9785A', dekat: '#1A0F12', cahaya: '#FFE9B8', x: .68, y: .5, benih: 11 },
  subuh: { langit: ['#24466E', '#8DAAC6', '#F8D8C4'], jauh: '#92A9BF', dekat: '#111D2A', cahaya: '#FFF3E0', x: .3, y: .52, benih: 23 },
  hutan: { langit: ['#4F8583', '#A3C6B2', '#EEF2D2'], jauh: '#8DB49B', dekat: '#0B1D15', cahaya: '#FFFBE0', x: .5, y: .42, benih: 37 },
  malam: { langit: ['#050818', '#141C42', '#41497F'], jauh: '#2F3768', dekat: '#04050D', cahaya: '#DDE6FF', x: .74, y: .2, benih: 53 },
};
export const FON = { arab: '"Amiri Quran", "Noto Naskh Arabic", "Geeza Pro", serif', ter: 'Georgia, Gelasio, serif', rujuk: '"Courier Prime", "Courier New", monospace' };

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const campur = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const css = (c, a = 1) => `rgba(${c.join(',')},${a})`;
const rawakDari = benih => () => { benih = (benih + 0x6D2B79F5) | 0; let t = Math.imul(benih ^ (benih >>> 15), 1 | benih); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const siap = {};
// Bukit berlapis, kabus dan pokok dilukis sendiri, jadi tiada gambar orang lain digunakan.
export function pemandangan(nama) {
  if (siap[nama]) return siap[nama];
  const x = TEMA[nama], r = rawakDari(x.benih), L = 1350, T = 1350;
  const k = document.createElement('canvas'); k.width = L; k.height = T;
  const c = k.getContext('2d');
  const langit = x.langit.map(rgb), cahaya = rgb(x.cahaya);
  let g = c.createLinearGradient(0, 0, 0, T);
  langit.forEach((w, i) => g.addColorStop([0, .38, .66][i], css(w)));
  c.fillStyle = g; c.fillRect(0, 0, L, T);
  const malam = nama === 'malam', px = L * x.x, py = T * x.y;
  const bulat = (jejari, dari, hingga) => { const s = c.createRadialGradient(px, py, 0, px, py, jejari); s.addColorStop(0, dari); s.addColorStop(1, hingga); c.fillStyle = s; c.fillRect(0, 0, L, T); };
  if (malam) for (let i = 0; i < 200; i++) { c.fillStyle = `rgba(255,255,255,${.16 + r() * .66})`; c.beginPath(); c.arc(r() * L, r() * T * .6, .6 + r() * 1.3, 0, 7); c.fill(); }
  bulat(malam ? 260 : 620, css(cahaya, .67), css(cahaya, 0));
  if (malam) { c.fillStyle = css(cahaya); c.beginPath(); c.arc(px, py, 34, 0, 7); c.fill(); } else bulat(170, 'rgba(255,252,240,1)', css(cahaya, 0));
  const jauh = rgb(x.jauh), dekat = rgb(x.dekat), lapis = 7, langkah = L / 128;
  for (let n = 0; n < lapis; n++) {
    const q = n / (lapis - 1), titik = new Array(129); titik[0] = r() - .5; titik[128] = r() - .5;
    for (let jarak = 128, gegar = 1; jarak > 1; jarak /= 2, gegar *= n < 3 ? .5 : .42)
      for (let i = jarak / 2; i < 128; i += jarak) titik[i] = (titik[i - jarak / 2] + titik[i + jarak / 2]) / 2 + (r() - .5) * gegar;
    const asas = T * (.55 + .37 * q), naik = 210 - 120 * q;
    const w = campur(jauh, dekat, q ** .85);
    g = c.createLinearGradient(0, asas - naik, 0, T); g.addColorStop(0, css(w)); g.addColorStop(1, css(campur(w, langit[2], .42 * (1 - q))));
    c.fillStyle = g; c.beginPath(); c.moveTo(0, T); titik.forEach((v, i) => c.lineTo(i * langkah, asas - v * naik)); c.lineTo(L, T); c.fill();
    if (n < 4) continue;
    const pokok = 24 + 26 * (n - 4);
    for (let p = r() * 20; p < L; p += pokok * (.18 + r() * (r() < .12 ? 2.2 : .4))) {
      const y = asas - titik[Math.min(128, Math.round(p / langkah))] * naik + 6, t = pokok * (.6 + r() * .8);
      for (const [a, b, l] of [[1, .3, .16], [.72, 0, .21]]) { c.beginPath(); c.moveTo(p, y - t * a); c.lineTo(p + t * l, y - t * b); c.lineTo(p - t * l, y - t * b); c.fill(); }
    }
  }
  return siap[nama] = k;
}

function bahagi(c, teks, lebar) {
  const baris = []; let kini = '';
  for (const kata of teks.split(/\s+/)) { const cuba = kini ? kini + ' ' + kata : kata; if (kini && c.measureText(cuba).width > lebar) { baris.push(kini); kini = kata; } else kini = cuba; }
  return kini ? [...baris, kini] : baris;
}
// Kecilkan tulisan sehingga semua baris muat; tiada perkataan dibuang.
function susun(c, l, hadTinggi, asas, data) {
  for (let f = 1; ; f *= .94) {
    const u = asas * f, lebar = l * .84;
    c.font = `${u}px ${FON.arab}`; c.direction = 'rtl';
    const arab = bahagi(c, data.arab, lebar), terlebar = Math.max(...arab.map(b => c.measureText(b).width));
    c.font = `italic ${u * .5}px ${FON.ter}`; c.direction = 'ltr';
    const ter = bahagi(c, data.ter, lebar), terlebar2 = Math.max(...ter.map(b => c.measureText(b).width));
    const h = { arab: u * 1.95, ter: u * .68, atas: u * .3, bawah: u * .5, rujuk: u * .75 };
    const tinggi = arab.length * h.arab + h.atas + h.bawah + ter.length * h.ter + h.rujuk;
    if ((tinggi <= hadTinggi && terlebar <= lebar && terlebar2 <= lebar) || f < .25) return { u, arab, ter, h, tinggi };
  }
}
// latar: 'kertas', nama pemandangan, gambar, atau null untuk telus.
// zon: [atas, bawah] sebagai pecahan tinggi, tempat ayat diletakkan (untuk wallpaper); tanpa zon, ayat di tengah dan kertas berbingkai.
export function lukisKad(c, l, t, data, latar, mesej = '', zon = null) {
  c.clearRect(0, 0, l, t);
  const kertas = latar === 'kertas';
  if (kertas) {
    const g = c.createLinearGradient(0, 0, 0, t); g.addColorStop(0, '#FCFAF5'); g.addColorStop(1, '#F8E9E0');
    c.fillStyle = g; c.fillRect(0, 0, l, t);
    const m = Math.min(l, t) * .035; c.strokeStyle = '#23211E55'; c.lineWidth = Math.max(1, l / 900); if (!zon) c.strokeRect(m, m, l - 2 * m, t - 2 * m);
  } else if (latar) {
    const g = typeof latar === 'string' ? pemandangan(latar) : latar, s = Math.max(l / g.width, t / g.height);
    c.drawImage(g, (l - g.width * s) / 2, (t - g.height * s) / 2, g.width * s, g.height * s);
    c.fillStyle = 'rgba(0,0,0,.36)'; c.fillRect(0, 0, l, t);
  }
  const ink = kertas ? '35,33,30' : '255,255,255', asas = zon ? l * .078 : Math.min(t * .1, l * .088);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (!data) {
    c.font = `${Math.max(14, asas * .5)}px ${FON.ter}`; c.fillStyle = `rgba(${ink},.85)`; c.direction = 'ltr';
    const b = bahagi(c, mesej, l * .8); b.forEach((x, i) => c.fillText(x, l / 2, t / 2 + (i - (b.length - 1) / 2) * asas * .75)); return;
  }
  const z = susun(c, l, zon ? t * (zon[1] - zon[0]) : t * (kertas ? .84 : .88), asas, data);
  if (!kertas) { c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = z.u * .3; c.shadowOffsetY = z.u * .04; }
  let y = zon ? t * (zon[0] + zon[1]) / 2 - z.tinggi / 2 : (t - z.tinggi) / 2;
  c.font = `${z.u}px ${FON.arab}`; c.direction = 'rtl'; c.fillStyle = `rgb(${ink})`;
  for (const b of z.arab) { c.fillText(b, l / 2, y + z.h.arab / 2); y += z.h.arab; }
  y += z.h.atas; c.fillStyle = `rgba(${ink},.78)`; c.fillRect(l * .465, y, l * .07, Math.max(1, l / 600)); y += z.h.bawah;
  c.font = `italic ${z.u * .5}px ${FON.ter}`; c.direction = 'ltr'; c.fillStyle = `rgba(${ink},.96)`;
  for (const b of z.ter) { c.fillText(b, l / 2, y + z.h.ter / 2); y += z.h.ter; }
  c.font = `${Math.max(11 * l / 360, z.u * .32)}px ${FON.rujuk}`; c.fillStyle = `rgba(${ink},.86)`; c.fillText(data.rujukan, l / 2, y + z.h.rujuk * .62);
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
}
export function gambarKad(data, latar) {
  const k = document.createElement('canvas'); k.width = 1080; k.height = 1350;
  const c = k.getContext('2d');
  if (!latar) k.height = Math.ceil(susun(c, 1080, 4000, 1080 * .088, data).tinggi + 90);
  lukisKad(c, k.width, k.height, data, latar);
  return new Promise((ya, tidak) => k.toBlob(b => b ? ya(b) : tidak(new Error('kanvas')), 'image/png'));
}
// Wallpaper ikut saiz skrin. Pada skrin menegak, ayat di bawah jam skrin kunci dan di atas butang bawah.
export function gambarWallpaper(data, latar, l, t) {
  const k = document.createElement('canvas'); k.width = l; k.height = t;
  lukisKad(k.getContext('2d'), l, t, data, latar || 'kertas', '', t > l * 1.2 ? [.4, .86] : [.2, .8]);
  return new Promise((ya, tidak) => k.toBlob(b => b ? ya(b) : tidak(new Error('kanvas')), 'image/png'));
}
