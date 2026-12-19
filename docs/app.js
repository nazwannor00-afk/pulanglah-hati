import { PETIKAN } from './ayat.js';
import { KAMUS } from './kamus.js';
import { TEMA, FON, lukisKad, gambarKad } from './kad.js';
import { JUMLAH, angkaArab, muatMuka, lukisMuka } from './mushaf.js';

const API = 'https://api.quran.com/api/v4';
const TERJ = { ms: [39, 'Abdullah Muhammad Basmeih'], en: [20, 'Saheeh International'], id: [33, 'Kementerian Agama RI'] };
const $ = id => document.getElementById(id);
const buat = (tag, kelas, teks) => { const e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; };

// ---------- Tetapan ----------
const S = { surah: 1, qari: 7, auto: true, bahasa: 'ms', basmalah: true, terjemahan: true, animasi: true, hal: 'quran', tema: 'buku', latar: 'kertas', susunan: [], mati: [], kini: '', tukar: 0, tempoh: 1440, paparan: 'mushaf', penanda: null };
try { const x = JSON.parse(localStorage.getItem('pulang')); for (const k in S) if (x && typeof x[k] === typeof S[k]) S[k] = x[k]; } catch {}
const simpan = () => { try { localStorage.setItem('pulang', JSON.stringify(S)); } catch {} };
if (!TERJ[S.bahasa]) S.bahasa = 'ms';
const k = teks => KAMUS.get(teks)?.[S.bahasa] ?? teks;

async function ambil(laluan) {
  const r = await fetch(API + laluan);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const penghurai = new DOMParser();
const bersih = t => penghurai.parseFromString(t.replace(/<sup[^>]*>.*?<\/sup>/g, ''), 'text/html').body.textContent.trim();
const huraiAyat = v => ({
  kata: v.words.filter(w => w.char_type_name === 'word').sort((a, b) => a.position - b.position).map(w => w.text_uthmani),
  ter: bersih(v.translations?.[0]?.text ?? ''),
});
const soalan = () => `words=true&word_fields=text_uthmani&translations=${TERJ[S.bahasa][0]}`;

// ---------- Lapisan (baca, susun, tetapan): butang kembali pada fon menutupnya ----------
function buka(id) { if (!$(id).hidden) return; $(id).hidden = false; history.pushState({ lapis: id }, ''); $(id).querySelector('[data-tutup]').focus({ preventScroll: true }); }
function tutupAtas() { for (const id of ['tetapan', 'susun', 'baca']) if (!$(id).hidden) { $(id).hidden = true; return id; } }
addEventListener('popstate', () => { if ($('helaian').open) $('helaian').close(); tutupAtas(); });
document.querySelectorAll('[data-tutup]').forEach(b => b.onclick = () => history.back());
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('helaian').open && ['tetapan', 'susun', 'baca'].some(i => !$(i).hidden)) history.back(); });
if (history.state?.lapis) history.replaceState(null, '');

// ---------- Senarai surah ----------
let surah = [];
const ringkas = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
let senaraiId = 0;
async function muatSenarai() {
  const id = ++senaraiId;
  if (!surah.length) $('mesej').textContent = k('Memuatkan…');
  try {
    const [a, b] = await Promise.all([ambil(`/chapters?language=${S.bahasa}`), ambil('/resources/chapter_reciters?language=en')]);
    if (id !== senaraiId) return;
    surah = a.chapters.map(c => { const maksud = c.translated_name.name.trim(); return { no: c.id, nama: c.name_simple, arab: c.name_arabic, bil: c.verses_count, hal: c.pages[0], madinah: c.revelation_place.startsWith('mad'), maksud, kunci: ringkas(c.name_simple + ' ' + maksud) }; });
    // 168 (ulangan kanak-kanak) dan 173 (salinan penstriman) tidak sesuai untuk paparan ayat.
    const qari = b.reciters.filter(q => q.id !== 168 && q.id !== 173).sort((x, y) => x.name.localeCompare(y.name));
    $('qari').replaceChildren(...qari.map(q => new Option(`${q.name.replace(/`/g, "'")} · ${q.style.name}`, q.id)));
    if (!qari.some(q => q.id === S.qari)) S.qari = qari[0].id;
    $('qari').value = S.qari;
    $('mesej').textContent = '';
    paparSenarai(); if (P) paparPemain(); lukis(); paparKadTanda(); if (M.hal) tajukBacaan();
  } catch {
    if (id !== senaraiId || surah.length) return;
    const b = buat('button', '', k('Cuba lagi')); b.onclick = muatSenarai;
    $('mesej').replaceChildren(k('Senarai surah tidak dapat dimuatkan. Semak internet.'), b);
  }
}
function paparSenarai() {
  const c = ringkas($('cari').value);
  const padan = surah.filter(s => !c || String(s.no) === c || (!/^\d+$/.test(c) && s.kunci.includes(c)));
  $('senarai').replaceChildren(...padan.map(s => {
    const li = buat('li'), b = buat('button', 'surah' + (s.madinah ? ' madinah' : '')); b.dataset.no = s.no;
    const t = buat('span'); t.append(buat('b', '', s.nama), buat('small', '', `${s.maksud} · ${s.bil} ${k('ayat')}`));
    const ar = buat('i', '', s.arab); ar.lang = 'ar';
    b.append(buat('span', 'petak', s.no), t, ar); b.firstChild.style.flex = 'none';
    b.onclick = () => P?.no === s.no && P.fasa !== 'gagal' ? bukaBacaan() : mainkan(s.no);
    li.append(b); return li;
  }));
  tandaSurah();
  if (surah.length) $('mesej').textContent = padan.length ? '' : k('Tiada surah yang sepadan');
}
const tandaSurah = () => document.querySelectorAll('.surah').forEach(b => b.classList.toggle('main', Number(b.dataset.no) === P?.no));
$('cari').oninput = paparSenarai;
$('qari').onchange = () => { S.qari = Number($('qari').value); simpan(); if (P) mainkan(P.no, Math.max(1, P.i + 1), false); };

// ---------- Pemain ----------
// Satu elemen audio sahaja: iPhone hanya membenarkan elemen yang pernah dimainkan melalui sentuhan.
const audio = new Audio(); audio.preload = 'auto';
const SENYAP = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let P = null, dibuka = false, jam = 0;
const basmalah = {};

async function mainkan(no, dari = 1, bukaBacaan = true) {
  const s = surah.find(x => x.no === no); if (!s) return;
  const p = P = { no, nama: s.nama, bil: s.bil, dari, fasa: 'memuat', ayat: [], i: -1, qari: S.qari };
  M.ikut = true; audio.pause();
  if (!dibuka) { dibuka = true; audio.src = SENYAP; audio.play().catch(() => {}); }
  S.surah = no; simpan(); tandaSurah(); paparPemain(); paparBacaan();
  if (bukaBacaan) buka('baca');
  const perluBas = S.basmalah && no !== 1 && no !== 9 && dari === 1;
  try {
    const halaman = Array.from({ length: Math.ceil(s.bil / 50) }, (_, i) => ambil(`/verses/by_chapter/${no}?${soalan()}&per_page=50&page=${i + 1}`));
    const [a, b, ...h] = await Promise.all([ambil(`/chapter_recitations/${p.qari}/${no}?segments=true`), perluBas && !basmalah[p.qari] ? ambil(`/chapter_recitations/${p.qari}/1?segments=true`).catch(() => null) : null, ...halaman]);
    if (P !== p) return;
    if (b) { const x = b.audio_file.timestamps.find(t => t.verse_key === '1:1'); if (x) basmalah[p.qari] = { url: b.audio_file.audio_url, dari: x.timestamp_from, hingga: x.timestamp_to }; }
    // Teks dan masa dipadankan melalui nombor ayat, bukan turutan. Jika ada yang hilang, jangan teka.
    const halaman2 = new Map(h.flatMap(x => x.verses).map(v => [v.verse_key, v.page_number]));
    const teks = new Map(h.flatMap(x => x.verses).map(v => [v.verse_key, huraiAyat(v)])), waktu = new Map(a.audio_file.timestamps.map(t => [t.verse_key, t]));
    for (let n = 1; n <= s.bil; n++) {
      const kunci = `${no}:${n}`, w = waktu.get(kunci), t = teks.get(kunci);
      if (!w || !t?.kata.length) throw Object.assign(new Error(), { mesej: 'Data ayat tidak lengkap untuk qari ini' });
      p.ayat.push({ kunci, dari: w.timestamp_from, hingga: w.timestamp_to, mula: w.segments?.find(x => x.length >= 3)?.[1] ?? 0, ...t, hal: halaman2.get(kunci) });
    }
    p.url = a.audio_file.audio_url; p.bas = perluBas ? basmalah[p.qari] : null;
    paparBacaan();
    if (p.bas) { p.fasa = 'bas'; mulaAudio(p.bas.url, p.bas.dari); } else mulaUtama();
  } catch (e) { if (P === p) gagal(e.mesej ?? 'Surah tidak dapat dimuatkan. Semak internet.'); }
}
function mulaAudio(url, ms) {
  const p = P, fasa = p.fasa;
  audio.src = url;
  audio.addEventListener('loadedmetadata', () => { if (P === p && p.fasa === fasa && ms > 0) audio.currentTime = ms / 1000; }, { once: true });
  // Jika pelayar menghalang main sendiri, pengguna boleh tekan butang main.
  audio.play().catch(() => { if (P === p) paparPemain(); });
  paparPemain();
}
function mulaUtama() {
  const a = P.ayat[P.dari - 1]; P.fasa = 'utama';
  // Sesetengah rakaman ada bacaan pembuka sendiri; langkau ke perkataan pertama supaya basmalah tidak berulang.
  mulaAudio(P.url, P.dari > 1 ? a.dari : a.mula >= 1500 ? a.mula - 80 : 0);
}
function gagal(mesej) { P.fasa = 'gagal'; P.mesej = mesej; audio.pause(); paparPemain(); paparBacaan(); }
function henti() { P = null; audio.pause(); audio.removeAttribute('src'); audio.load(); tandaSurah(); paparPemain(); if (mushaf()) paparBacaan(); else if (!$('baca').hidden) history.back(); }
function jeda() {
  if (!P) return;
  if (P.fasa === 'gagal') mainkan(P.no, P.dari, false);
  else if (P.fasa !== 'memuat') audio.paused ? audio.play().catch(() => {}) : audio.pause();
}
function keAyat(i) {
  if (!P?.ayat.length || P.fasa === 'gagal') return;
  M.ikut = true;
  if (P.fasa === 'bas') { P.dari = i + 1; mulaUtama(); return; }
  audio.currentTime = P.ayat[i].dari / 1000 + .005; if (audio.paused) audio.play().catch(() => {}); detik();
}
function gerakAyat(langkah) {
  if (P?.fasa === 'bas') { if (langkah > 0) mulaUtama(); return; }
  if (P?.fasa !== 'utama' || P.i < 0) return;
  // Seperti pemain lagu: "sebelum" mengulang ayat semasa jika sudah lebih 3 saat.
  const i = langkah < 0 && audio.currentTime * 1000 - P.ayat[P.i].dari > 3000 ? P.i : P.i + langkah;
  keAyat(Math.max(0, Math.min(P.ayat.length - 1, i)));
}
function detik() {
  if (!P) return;
  const ms = audio.currentTime * 1000;
  if (P.fasa === 'bas') { if (ms >= P.bas.hingga && audio.readyState) mulaUtama(); return; }
  if (P.fasa !== 'utama' || !audio.readyState) return;
  let i = Math.max(0, P.i);
  while (i + 1 < P.ayat.length && P.ayat[i + 1].dari <= ms + 100) i++;
  while (i > 0 && P.ayat[i].dari > ms + 100) i--;
  if (i !== P.i) { P.i = i; tandaAyat(); paparPemain(); }
  if (audio.duration && !menyeret) { $('masa').value = 1000 * audio.currentTime / audio.duration; $('masa').style.setProperty('--isi', 100 * audio.currentTime / audio.duration + '%'); }
}
audio.ontimeupdate = detik;
audio.onplay = audio.onplaying = audio.onpause = () => { clearInterval(jam); if (!audio.paused) jam = setInterval(detik, 80); paparPemain(); };
audio.onended = () => {
  if (P?.fasa === 'bas') mulaUtama();
  else if (P?.fasa === 'utama') { if (S.auto && P.no < 114) mainkan(P.no + 1, 1, false); else henti(); }
};
audio.onerror = () => { if (P && (P.fasa === 'bas' || P.fasa === 'utama')) { if (P.fasa === 'bas') mulaUtama(); else { P.dari = Math.max(1, P.i + 1); gagal('Audio tidak dapat dimainkan. Semak internet.'); } } };

const namaQari = () => $('qari').selectedOptions[0]?.textContent.split(' · ')[0] ?? '';
function paparPemain() {
  $('pemain').hidden = !P;
  $('app').style.setProperty('--pemain', P ? $('pemain').offsetHeight + 'px' : '0px');
  if (!P) { if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } return; }
  const s = surah.find(x => x.no === P.no); if (s) P.nama = s.nama;
  const tunggu = P.fasa !== 'memuat' && P.fasa !== 'gagal' && audio.paused;
  $('pNama').textContent = P.nama;
  $('pInfo').textContent = P.fasa === 'gagal' ? k(P.mesej) : P.fasa === 'memuat' ? k('Memuatkan…') : tunggu && P.i < 0 ? k('Tekan main untuk mula') : P.fasa === 'bas' ? `Basmalah · ${namaQari()}` : `${k('Ayat')} ${Math.max(1, P.i + 1)} / ${P.bil} · ${namaQari()}`;
  $('pJedaBentuk').setAttribute('d', P.fasa === 'gagal' || audio.paused ? 'M7 4l13 8-13 8z' : 'M6 4h4.5v16H6zM13.5 4H18v16h-4.5z');
  if (P.i < 0) { $('masa').value = 0; $('masa').style.setProperty('--isi', '0%'); }
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: P.nama, artist: namaQari(), album: 'pulanglah, hati', artwork: [{ src: 'ikon/maskable-512.png', sizes: '512x512', type: 'image/png' }] });
    navigator.mediaSession.playbackState = audio.paused ? 'paused' : 'playing';
  }
}
if ('mediaSession' in navigator) for (const [a, f] of [['play', jeda], ['pause', jeda], ['previoustrack', () => gerakAyat(-1)], ['nexttrack', () => gerakAyat(1)], ['stop', henti]]) try { navigator.mediaSession.setActionHandler(a, f); } catch {}
let menyeret = false;
$('masa').oninput = () => { menyeret = true; $('masa').style.setProperty('--isi', $('masa').value / 10 + '%'); };
$('masa').onchange = () => { menyeret = false; if (P?.fasa === 'utama' && audio.duration) { audio.currentTime = $('masa').value / 1000 * audio.duration; detik(); } };
$('pJeda').onclick = jeda; $('pHenti').onclick = henti; $('pSebelum').onclick = () => gerakAyat(-1); $('pSeterus').onclick = () => gerakAyat(1);
$('bukaBaca').onclick = () => { if ($('baca').hidden || (mushaf() && !M.ikut)) bukaBacaan(); else history.back(); };

// ---------- Halaman bacaan ----------
let sentuh = 0;
for (const e of ['wheel', 'touchmove']) $('bIsi').addEventListener(e, () => { sentuh = Date.now(); }, { passive: true });
const mushaf = () => S.paparan === 'mushaf';
function bukaBacaan() { M.ikut = true; buka('baca'); mushaf() ? paparBacaan() : tandaAyat(true); }
function paparBacaan() {
  const m = mushaf() || !P;
  $('muka').hidden = $('mukaNav').hidden = $('bTanda').hidden = !m; $('bIsi').hidden = m; $('bTukar').hidden = !P;
  $('bTukar').title = k(m ? 'Paparan senarai ayat' : 'Paparan mushaf'); $('bTukar').setAttribute('aria-label', $('bTukar').title);
  $('bTukarBentuk').setAttribute('d', m ? 'M4 6h16M4 12h16M4 18h10' : 'M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14');
  if (m) { $('bIsi').replaceChildren(); if (P && M.ikut) ikutBacaan(); else tandaMuka(); return; }
  $('bNama').textContent = P.nama; $('bIsi').classList.toggle('tanpaTer', !S.terjemahan);
  if (P.fasa === 'gagal') { const b = buat('button', '', k('Cuba lagi')); b.onclick = jeda; const m = buat('p', 'mesej'); m.append(k(P.mesej), b); $('bIsi').replaceChildren(m); return; }
  if (!P.ayat.length) { $('bIsi').replaceChildren(buat('p', 'mesej', k('Memuatkan…'))); $('bIsi').scrollTop = 0; return; }
  $('bIsi').replaceChildren(...P.ayat.map((a, i) => {
    const b = buat('button', 'ayat'), ar = buat('p', '', a.kata.join(' ')); ar.lang = 'ar';
    const t = buat('em', '', a.ter); t.lang = S.bahasa;
    b.append(ar, t, buat('small', '', a.kunci)); b.onclick = () => { sentuh = 0; keAyat(i); }; return b;
  }));
  $('bIsi').scrollTop = 0; tandaAyat(true);
}
function tandaAyat(terus = false) {
  if (mushaf()) { if (M.ikut) ikutBacaan(); else tandaMuka(); return; }
  const semua = $('bIsi').children; if (!P || semua.length !== P.ayat.length) return;
  $('bIsi').querySelector('[aria-current]')?.removeAttribute('aria-current');
  const e = semua[P.i]; if (!e) return;
  e.setAttribute('aria-current', 'true');
  // Jangan tarik skrin semasa pengguna sedang menatal sendiri.
  if (!terus && Date.now() - sentuh < 5000) return;
  const b = $('bIsi');
  b.scrollTo({ top: e.offsetTop - b.offsetTop - Math.max(8, (b.clientHeight - e.offsetHeight) / 2.6), behavior: terus ? 'auto' : 'smooth' });
}

// ---------- Halaman mushaf ----------
const M = { surah: 0, hal: 0, id: 0, ikut: true, data: null };
const namaSurah = no => surah.find(x => x.no === no)?.nama ?? '';
function ikutBacaan() {
  M.surah = P.no;
  const n = P.ayat[Math.max(0, P.i < 0 ? P.dari - 1 : P.i)]?.hal ?? (P.dari === 1 ? surah.find(x => x.no === P.no)?.hal : 0);
  if (n && n !== M.hal) bukaMuka(n); else tandaMuka();
}
function tajukBacaan() {
  const d = M.data; if (!d || d.n !== M.hal) return;
  $('bNama').textContent = namaSurah(d.semua.includes(M.surah) ? M.surah : d.surah);
  $('mSurah').textContent = '\u0633\u0648\u0631\u0629 ' + (surah.find(x => x.no === d.surah)?.arab ?? ''); $('mJuz').textContent = '\u0627\u0644\u062c\u0632\u0621 ' + angkaArab(d.juz); $('mNombor').textContent = angkaArab(d.n);
  $('mInfo').textContent = `${k('Halaman')} ${d.n} / ${JUMLAH} \u00b7 ${k('Juz')} ${d.juz}`;
}
async function bukaMuka(n, arah = 0) {
  n = Math.max(1, Math.min(JUMLAH, n));
  const id = ++M.id, kertas = $('kertas'); M.hal = n; $('mMesej').textContent = ''; $('penanda').hidden = true; kertas.classList.add('memuat');
  try {
    const d = await muatMuka(n); if (id !== M.id) return;
    await lukisMuka($('barisan'), d, no => surah.find(x => x.no === no)?.arab ?? ''); if (id !== M.id) return;
    M.data = d; kertas.hidden = false; kertas.className = n % 2 ? 'ganjil' : 'genap'; $('muka').scrollTop = 0;
    tajukBacaan(); susunMuka(); tandaMuka(); letakPenanda();
    if (arah && !matchMedia('(prefers-reduced-motion: reduce)').matches) kertas.animate([{ transform: `translateX(${-60 * arah}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-out' });
    for (const x of [n + 1, n - 1]) if (x >= 1 && x <= JUMLAH) muatMuka(x).catch(() => {});
  } catch {
    if (id !== M.id) return;
    M.data = null; kertas.hidden = true; $('bNama').textContent = P?.nama ?? ''; $('mInfo').textContent = `${k('Halaman')} ${n} / ${JUMLAH}`;
    const b = buat('button', '', k('Cuba lagi')); b.onclick = () => bukaMuka(n);
    $('mMesej').replaceChildren(k('Muka surat tidak dapat dimuatkan. Semak internet.'), b);
  }
}
// Saiz tulisan ikut lebar skrin, jadi setiap baris sentiasa sama dengan mushaf cetak.
function susunMuka() {
  const d = M.data, r = $('muka').getBoundingClientRect(); if (!d || r.width < 50) return;
  const lebar = Math.min(r.width - 12, 540) - 26, tinggi = Math.max(lebar * 1.5, Math.min(lebar * 1.85, r.height - 70)), tb = tinggi / 15;
  $('kertas').style.setProperty('--fs', lebar / d.maks * .995 * (d.n < 3 ? .86 : 1) + 'px'); $('kertas').style.setProperty('--tb', tb + 'px');
  $('barisan').style.width = lebar + 'px'; $('bingkai').style.height = tinggi + 'px';
}
function tandaMuka() {
  const kunci = P?.ayat[P.i]?.kunci;
  document.querySelectorAll('#barisan .kata').forEach(e => e.classList.toggle('aktif', e.dataset.k === kunci));
  // Bacaan sampai ke muka yang sedang dilihat: ikut semula.
  if (kunci && P.ayat[P.i].hal === M.hal) M.ikut = true;
  tajukBacaan();
}
const selak = langkah => { const n = M.hal + langkah; if (n < 1 || n > JUMLAH) return; M.ikut = false; M.surah = 0; bukaMuka(n, langkah); };
$('mSeterus').onclick = () => selak(1); $('mSebelum').onclick = () => selak(-1);
new ResizeObserver(susunMuka).observe($('muka'));
$('bTukar').onclick = () => { S.paparan = mushaf() ? 'senarai' : 'mushaf'; M.ikut = true; simpan(); paparBacaan(); };
// Seperti buku sebenar: muka seterusnya berada di sebelah kiri, jadi leret ke kanan untuk menyelak.
let leretMuka = null;
$('muka').onpointerdown = e => { leretMuka = e.isPrimary ? [e.clientX, e.clientY] : null; };
$('muka').onpointercancel = () => { leretMuka = null; };
$('muka').onpointerup = e => {
  if (!leretMuka) return;
  const x = e.clientX - leretMuka[0], y = e.clientY - leretMuka[1]; leretMuka = null;
  if (Math.abs(x) > 45 && Math.abs(x) > 1.6 * Math.abs(y)) selak(x > 0 ? 1 : -1);
  else if (Math.hypot(x, y) < 9) { const w = e.target.closest?.('.kata'); if (w) pilihAyat(w); }
};
addEventListener('keydown', e => {
  if ($('baca').hidden || $('muka').hidden || $('helaian').open || !$('tetapan').hidden || e.target.matches('input, select, #penanda')) return;
  if (e.key === 'ArrowLeft') selak(1); else if (e.key === 'ArrowRight') selak(-1);
});
async function pilihAyat(w) {
  const kunci = w.dataset.k, [no, n] = kunci.split(':').map(Number), kata = w.getBoundingClientRect(), b = $('barisan').getBoundingClientRect(), hal = M.hal;
  helaian(`${namaSurah(no)} ${kunci}`, [
    ['Main dari ayat ini', () => { if (P?.no === no && P.ayat.length && P.fasa !== 'gagal') keAyat(n - 1); else mainkan(no, n, false); }],
    ['Letak penanda di sini', () => setPenanda(hal, (kata.left + kata.width / 2 - b.left) / b.width, (kata.top + kata.height * .55 - b.top) / b.height, kunci)],
  ], '\u2026');
  const tajuk = $('hTajuk').textContent;
  try { const { verse } = await ambil(`/verses/by_key/${kunci}?translations=${TERJ[S.bahasa][0]}`); if ($('hTajuk').textContent === tajuk) $('hTeks').textContent = bersih(verse.translations[0].text); }
  catch { if ($('hTajuk').textContent === tajuk) $('hTeks').textContent = ''; }
}

// ---------- Penanda ----------
// Kedudukan disimpan sebagai pecahan muka surat, jadi ia kekal pada perkataan yang sama di mana-mana saiz skrin.
{ const t = S.penanda; if (t && !(Number.isInteger(t.hal) && t.hal >= 1 && t.hal <= JUMLAH && Number.isFinite(t.x) && Number.isFinite(t.y) && /^\d+:\d+$/.test(t.kunci))) S.penanda = null; }
let jamRoti = 0;
function roti(teks) { $('roti').textContent = k(teks); clearTimeout(jamRoti); jamRoti = setTimeout(() => { $('roti').textContent = ''; }, 3000); }
const infoTanda = () => `${namaAyat(S.penanda.kunci)} \u00b7 ${k('halaman')} ${S.penanda.hal}`;
function paparKadTanda() { $('kadTanda').hidden = !S.penanda || !surah.length; if (S.penanda) $('kadTandaInfo').textContent = infoTanda(); $('bTanda').classList.toggle('ada', !!S.penanda); }
function letakPenanda() {
  const t = S.penanda, e = $('penanda'); e.hidden = !t || t.hal !== M.hal || M.data?.n !== M.hal; if (e.hidden) return;
  const b = $('barisan'); e.style.left = t.x * b.offsetWidth + b.offsetLeft + 'px'; e.style.top = t.y * b.offsetHeight + b.offsetTop + 'px';
  e.setAttribute('aria-label', `${k('Penanda: seret untuk alih')}. ${namaAyat(t.kunci)}`);
}
new ResizeObserver(letakPenanda).observe($('barisan'));
function ayatDekat(x, y) {
  const b = $('barisan').getBoundingClientRect(), px = b.left + x * b.width, py = b.top + y * b.height; let pilih = null, dekat = Infinity;
  for (const w of document.querySelectorAll('#barisan .kata')) {
    const r = w.parentElement.getBoundingClientRect(), q = w.getBoundingClientRect();
    const j = Math.hypot(Math.max(q.left - px, 0, px - q.right), 3 * Math.max(r.top - py, 0, py - r.bottom)); if (j < dekat) { dekat = j; pilih = w.dataset.k; }
  }
  return pilih;
}
function setPenanda(hal, x, y, kunci) {
  S.penanda = { hal, x, y, kunci }; simpan(); letakPenanda(); paparKadTanda();
  navigator.storage?.persist?.().catch(() => {});
}
function denyut() { const e = $('penanda'); e.classList.remove('denyut'); void e.offsetWidth; e.classList.add('denyut'); }
const tandaBaru = () => { setPenanda(M.hal, .5, .5, ayatDekat(.5, .5)); denyut(); roti('Seret penanda ke mana-mana'); };
function bukaPenanda() { S.paparan = 'mushaf'; simpan(); M.ikut = false; M.surah = parseInt(S.penanda.kunci); buka('baca'); paparBacaan(); bukaMuka(S.penanda.hal).then(() => { $('penanda').scrollIntoView({ block: 'nearest' }); denyut(); }); }
$('kadTanda').onclick = bukaPenanda;
$('bTanda').onclick = () => {
  if (M.data?.n !== M.hal) return;
  if (!S.penanda) tandaBaru();
  else if (S.penanda.hal === M.hal) { denyut(); roti('Seret penanda ke mana-mana'); }
  else helaian('Penanda', [['Pergi ke penanda', bukaPenanda], ['Alihkan penanda ke halaman ini', tandaBaru]], infoTanda());
};
{
  const e = $('penanda'); let a = null;
  e.onpointerdown = v => { v.stopPropagation(); if (!v.isPrimary) return; e.setPointerCapture(v.pointerId); a = { x: v.clientX, y: v.clientY, l: e.offsetLeft + 9, t: e.offsetTop + 7, gerak: false }; };
  const ke = (l, t) => { const b = $('barisan'), had = (n, m) => Math.max(0, Math.min(1, n / m)); return [had(l - b.offsetLeft, b.offsetWidth), had(t - b.offsetTop, b.offsetHeight)]; };
  e.onpointermove = v => {
    if (!a) return; const dx = v.clientX - a.x, dy = v.clientY - a.y;
    if (!a.gerak && Math.hypot(dx, dy) < 4) return;
    a.gerak = true; e.classList.add('seret'); e.classList.remove('denyut');
    const [x, y] = ke(a.l + dx, a.t + dy); S.penanda.x = x; S.penanda.y = y; letakPenanda();
  };
  const lepas = v => {
    v.stopPropagation(); if (!a) return; const g = a.gerak; a = null; e.classList.remove('seret');
    if (g) { const { hal, x, y } = S.penanda; setPenanda(hal, x, y, ayatDekat(x, y)); }
    else if (v.type === 'pointerup') menuTanda();
  };
  const menuTanda = () => helaian('Penanda', [['Buang penanda', () => { S.penanda = null; simpan(); letakPenanda(); paparKadTanda(); }]], infoTanda());
  e.onpointerup = lepas; e.onpointercancel = lepas;
  e.onkeydown = v => {
    const g = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -1 / 15], ArrowDown: [0, 1 / 15] }[v.key];
    if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); menuTanda(); return; }
    if (!g) return; v.preventDefault(); const { hal } = S.penanda, x = Math.max(0, Math.min(1, S.penanda.x + g[0])), y = Math.max(0, Math.min(1, S.penanda.y + g[1])); setPenanda(hal, x, y, ayatDekat(x, y));
  };
}

// ---------- Bekalan: giliran ----------
const petikan = new Map(PETIKAN.map(b => { const [kunci, julat, ms, en, id] = b.split('~'); return [kunci, { julat: julat ? julat.split('-').map(Number) : null, ms, en, id }]; }));
const SEMUA = [...petikan.keys()];
const TEMPOH = [[1, '1 minit'], [5, '5 minit'], [15, '15 minit'], [30, '30 minit'], [60, '1 jam'], [180, '3 jam'], [360, '6 jam'], [720, '12 jam'], [1440, 'Hari']];
S.susunan = [...new Set(S.susunan.filter(x => petikan.has(x)))]; S.susunan.push(...SEMUA.filter(x => !S.susunan.includes(x)));
S.mati = S.mati.filter(x => petikan.has(x)); if (S.mati.length >= SEMUA.length) S.mati = [];
if (!TEMPOH.some(t => t[0] === S.tempoh)) S.tempoh = 1440;
const hidup = () => S.susunan.filter(x => !S.mati.includes(x));
const tengahMalam = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return d.getTime(); };
const mulaTempoh = () => { S.tukar = S.tempoh >= 1440 ? tengahMalam() : Date.now() + S.tempoh * 6e4; };
function langkahAyat(n) {
  const h = hidup(), i = h.indexOf(S.kini);
  // Ayat semasa dimatikan: ambil yang seterusnya mengikut susunan.
  if (i < 0) S.kini = S.susunan.slice(S.susunan.indexOf(S.kini) + 1).find(x => h.includes(x)) ?? h[0];
  else S.kini = h[(((i + n) % h.length) + h.length) % h.length];
}
function giliran() {
  const kini = Date.now(), selang = S.tempoh * 6e4, asal = S.kini + S.tukar;
  if (!hidup().includes(S.kini)) langkahAyat(0);
  if (!S.tukar || S.tukar > kini + selang + 36e5 + 6e4) mulaTempoh();
  if (kini >= S.tukar) {
    const bil = Math.floor((kini - S.tukar) / selang) + 1; langkahAyat(bil % hidup().length);
    S.tukar = S.tempoh >= 1440 ? tengahMalam() : S.tukar + bil * selang;
  }
  if (asal !== S.kini + S.tukar) simpan();
}
const teksAyat = new Map(), sedang = new Set();
let gagalAyat = 0;
const namaAyat = kunci => { const s = surah.find(x => x.no === parseInt(kunci)); return s ? `${s.nama} ${kunci}` : kunci; };
// Teks Arab dan terjemahan mesti dipotong bersama. Jika salah satu tidak sepadan, papar ayat penuh.
function potong(kunci, ayat, bahasa) {
  const p = petikan.get(kunci); let { kata, ter } = ayat;
  const m = p[bahasa] && ter.match(new RegExp(p[bahasa]));
  if (m && (!p.julat || kata.length >= p.julat[1])) {
    ter = m[0];
    if (p.julat) { kata = kata.slice(p.julat[0] - 1, p.julat[1]); kata.push(kata.pop().replace(/\s*[\u06D6-\u06DB]+$/, '')); }
  }
  ter = ter.trim().replace(/[,; "\u201D]+$/, '').replace(/^\(?\p{Ll}/u, x => x.toUpperCase());
  return { arab: kata.join(' '), ter };
}
async function muatAyat(kunci) {
  const bahasa = S.bahasa, id = kunci + '|' + bahasa;
  if (teksAyat.has(id) || sedang.has(id)) return;
  sedang.add(id);
  try {
    const { verse } = await ambil(`/verses/by_key/${kunci}?${soalan()}`), a = huraiAyat(verse);
    if (verse.verse_key !== kunci || !a.kata.length || !a.ter) throw new Error('data');
    teksAyat.set(id, potong(kunci, a, bahasa)); gagalAyat = 0;
  } catch { gagalAyat = Date.now(); } finally { sedang.delete(id); }
  lukis(); if (!$('susun').hidden) labelSusun();
}

// ---------- Bekalan: kad ----------
let gambarSendiri = null;
const muatGambar = src => new Promise((ya, tidak) => { const g = new Image(); g.onload = () => ya(g); g.onerror = tidak; g.src = src; });
try { const g = localStorage.getItem('pulang-gambar'); if (g) muatGambar(g).then(x => { gambarSendiri = x; lukis(); }).catch(() => {}); } catch {}
function latarKini() {
  if (S.latar === 'sendiri') return gambarSendiri ?? 'kertas';
  if (S.latar === 'auto') return Object.keys(TEMA)[SEMUA.indexOf(S.kini) % 4];
  return TEMA[S.latar] ? S.latar : 'kertas';
}
const dataKini = () => { const d = teksAyat.get(S.kini + '|' + S.bahasa); return d && { ...d, rujukan: namaAyat(S.kini) }; };
let notaHingga = 0;
function nota(teks) { $('nota').textContent = k(teks); notaHingga = Date.now() + 4000; }
function lukis() {
  if ($('halBekalan').hidden) return;
  giliran();
  const r = $('tempatKad').getBoundingClientRect(); if (r.width < 50 || r.height < 50) return;
  const d = dataKini(); if (!d && Date.now() - gagalAyat > 8000) muatAyat(S.kini);
  const dpr = Math.min(3, devicePixelRatio || 1), kad = $('kad'), l = Math.round(r.width * dpr), t = Math.round(r.height * dpr);
  if (kad.width !== l || kad.height !== t) { kad.width = l; kad.height = t; }
  const c = kad.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const mesej = d ? '' : k(gagalAyat ? 'Ayat tidak dapat dimuatkan. Semak internet.' : 'Memuatkan…');
  lukisKad(c, r.width, r.height, d, latarKini(), mesej);
  kad.setAttribute('aria-label', d ? `${d.arab}. ${d.ter}. ${d.rujukan}` : mesej);
  if (Date.now() > notaHingga) {
    const min = Math.max(1, Math.ceil((S.tukar - Date.now()) / 6e4));
    $('nota').textContent = hidup().length < 2 ? '' : min > 90 ? k('lagi {0} jam').replace('{0}', Math.round(min / 60)) : k('lagi {0} min').replace('{0}', min);
  }
}
function gerakBekalan(n) { langkahAyat(n); if (S.tempoh < 1440) mulaTempoh(); simpan(); gagalAyat = 0; lukis(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('kad').animate([{ opacity: .2 }, { opacity: 1 }], 350); }
$('sebelum').onclick = () => gerakBekalan(-1); $('seterus').onclick = () => gerakBekalan(1);
let leret = null;
$('tempatKad').onpointerdown = e => { leret = [e.clientX, e.clientY]; };
$('tempatKad').onpointerup = e => { if (!leret) return; const x = e.clientX - leret[0], y = e.clientY - leret[1]; leret = null; if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) gerakBekalan(x < 0 ? 1 : -1); };
$('tempatKad').onpointercancel = () => { leret = null; };
new ResizeObserver(lukis).observe($('tempatKad'));
setInterval(() => { if (!document.hidden) lukis(); }, 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lukis(); detik(); } });

// ---------- Helaian pilihan ----------
function helaian(tajuk, pilihan, teks = '') {
  $('hTajuk').textContent = k(tajuk); $('hTeks').textContent = teks;
  $('hPilihan').replaceChildren(...pilihan.map(([teks, f, dipilih]) => { const b = buat('button', '', k(teks)); if (dipilih != null) b.setAttribute('aria-pressed', dipilih); b.onclick = () => { $('helaian').close(); f(); }; return b; }));
  $('helaian').showModal();
}
$('helaian').onclick = e => { if (e.target === $('helaian')) $('helaian').close(); };
const pilihLatar = n => { S.latar = n; simpan(); lukis(); };
$('bukaLatar').onclick = () => helaian('Tukar latar', [['kertas', 'Kertas'], ['auto', 'Bertukar sendiri'], ['senja', 'Senja'], ['subuh', 'Subuh'], ['hutan', 'Hutan'], ['malam', 'Malam']].map(([n, t]) => [t, () => pilihLatar(n), S.latar === n]).concat([['Gambar sendiri', () => $('gambar').click(), S.latar === 'sendiri']]));
$('gambar').onchange = async () => {
  const f = $('gambar').files[0]; $('gambar').value = ''; if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    // Dikecilkan dan disimpan dalam fon ini sahaja; tidak dimuat naik ke mana-mana.
    const g = await muatGambar(url), s = Math.min(1, 1600 / Math.max(g.width, g.height)), c = document.createElement('canvas');
    c.width = Math.round(g.width * s); c.height = Math.round(g.height * s); c.getContext('2d').drawImage(g, 0, 0, c.width, c.height);
    const kecil = c.toDataURL('image/jpeg', .82); gambarSendiri = await muatGambar(kecil);
    try { localStorage.setItem('pulang-gambar', kecil); } catch {}
    pilihLatar('sendiri');
  } catch { nota('Gambar tidak dapat dibuka'); } finally { URL.revokeObjectURL(url); }
};
async function simpanGambar(telus) {
  const d = dataKini(); if (!d) return;
  try {
    const b = await gambarKad(d, telus ? null : latarKini()), nama = d.rujukan.replace(/:/g, '-') + (telus ? ' telus' : '') + '.png', f = new File([b], nama, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') throw e; } return; }
    const a = buat('a'); a.href = URL.createObjectURL(b); a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); nota('Gambar disimpan');
  } catch { nota('Gambar tidak dapat disimpan'); }
}
$('bukaSimpan').onclick = () => helaian('Simpan atau kongsi', [['Dengan latar', () => simpanGambar(false)], ['Tanpa latar (PNG telus)', () => simpanGambar(true)]]);

// ---------- Susun ayat ----------
function labelSusun() {
  for (const li of $('senaraiAyat').children) {
    const kunci = li.dataset.kunci, d = teksAyat.get(kunci + '|' + S.bahasa);
    li.querySelector('b').textContent = d?.ter ?? '…'; li.querySelector('small').textContent = namaAyat(kunci);
    li.classList.toggle('kini', kunci === S.kini); li.classList.toggle('mati', S.mati.includes(kunci));
    li.querySelector('input').checked = !S.mati.includes(kunci);
    li.querySelector('input').setAttribute('aria-label', `${k('Papar ayat ini')}: ${namaAyat(kunci)}`); li.querySelector('.pegang').setAttribute('aria-label', `${k('Seret untuk susun')}: ${namaAyat(kunci)}`);
  }
}
function simpanSusunan() { S.susunan = [...$('senaraiAyat').children].map(x => x.dataset.kunci); simpan(); }
function pasangSeret(li, p) {
  const ul = $('senaraiAyat'), kotak = ul.parentElement; let y = 0, pegang = 0, gelung = 0;
  const gerak = () => {
    const r = kotak.getBoundingClientRect();
    if (y < r.top + 56) kotak.scrollTop -= 9; else if (y > r.bottom - 56) kotak.scrollTop += 9;
    const tinggi = li.offsetHeight, atas = ul.getBoundingClientRect().top, anak = [...ul.children], dari = anak.indexOf(li);
    const ke = Math.max(0, Math.min(anak.length - 1, Math.floor((y - atas) / tinggi)));
    if (ke !== dari) ul.insertBefore(li, ke > dari ? anak[ke].nextSibling : anak[ke]);
    li.style.transform = `translateY(${y - pegang - ul.getBoundingClientRect().top - li.offsetTop + ul.offsetTop}px)`;
    gelung = requestAnimationFrame(gerak);
  };
  const tamat = () => { if (!gelung) return; cancelAnimationFrame(gelung); gelung = 0; li.style.transform = ''; li.classList.remove('seret'); simpanSusunan(); };
  // Penangkap diletak pada senarai: baris yang dipindahkan dalam DOM kehilangan tangkapan sentuhan.
  p.onpointerdown = e => {
    e.preventDefault(); y = e.clientY; pegang = y - li.getBoundingClientRect().top; li.classList.add('seret'); gelung = requestAnimationFrame(gerak);
    const g = x => { y = x.clientY; }, t = () => { removeEventListener('pointermove', g); removeEventListener('pointerup', t); removeEventListener('pointercancel', t); tamat(); };
    addEventListener('pointermove', g); addEventListener('pointerup', t); addEventListener('pointercancel', t);
  };
  p.onkeydown = e => {
    const n = e.key === 'ArrowUp' ? li.previousSibling : e.key === 'ArrowDown' ? li.nextSibling : null; if (!n) return;
    e.preventDefault(); e.key === 'ArrowUp' ? n.before(li) : n.after(li); p.focus(); simpanSusunan();
  };
}
$('bukaSusun').onclick = () => {
  $('tempoh').value = S.tempoh;
  $('senaraiAyat').replaceChildren(...S.susunan.map(kunci => {
    const li = buat('li'); li.dataset.kunci = kunci;
    const p = buat('button', 'pegang'); p.innerHTML = '<svg viewBox="0 0 18 14"><path d="M2 2h14M2 7h14M2 12h14"/></svg>';
    const t = buat('span'), i = buat('input'); t.append(buat('b'), buat('small')); i.type = 'checkbox'; i.setAttribute('role', 'switch');
    i.onchange = () => {
      S.mati = i.checked ? S.mati.filter(x => x !== kunci) : [...S.mati, kunci];
      if (!hidup().length) S.mati = S.mati.filter(x => x !== kunci); // sekurang-kurangnya satu ayat mesti kekal
      giliran(); simpan(); labelSusun(); lukis();
    };
    li.append(p, t, i); pasangSeret(li, p); return li;
  }));
  labelSusun(); buka('susun'); SEMUA.forEach(muatAyat);
};
$('tempoh').onchange = () => { S.tempoh = Number($('tempoh').value); mulaTempoh(); simpan(); lukis(); };

// ---------- Bahasa, tema dan tetapan ----------
function paparBahasa() {
  document.documentElement.lang = S.bahasa;
  document.querySelectorAll('[data-teks]').forEach(e => { e.textContent = k(e.dataset.teks); });
  document.querySelectorAll('[data-label]').forEach(e => { e.setAttribute('aria-label', k(e.dataset.label)); if (e.tagName === 'BUTTON') e.title = k(e.dataset.label); });
  $('cari').placeholder = k($('cari').dataset.petunjuk);
  $('tempoh').replaceChildren(...TEMPOH.map(([n, t]) => new Option(k(t), n))); $('tempoh').value = S.tempoh;
  $('namaTer').textContent = `${k('Terjemahan')}: ${TERJ[S.bahasa][1]}`;
  paparPasang(); paparBacaan(); paparKadTanda(); tajukBacaan();
}
function paparTema() {
  document.documentElement.dataset.tema = S.tema;
  document.querySelector('meta[name=theme-color]').content = S.tema === 'gelap' ? '#1C1C1E' : '#F5F2EB';
}
$('bukaTetapan').onclick = () => buka('tetapan');
$('tema').value = S.tema = S.tema === 'gelap' ? 'gelap' : 'buku';
$('tema').onchange = () => {
  S.tema = $('tema').value;
  if (S.tema === 'buku' && S.latar === 'auto') S.latar = 'kertas'; else if (S.tema === 'gelap' && S.latar === 'kertas') S.latar = 'auto';
  simpan(); paparTema(); lukis();
};
$('bahasa').value = S.bahasa;
$('bahasa').onchange = async () => {
  S.bahasa = $('bahasa').value; simpan(); paparBahasa(); gagalAyat = 0; muatSenarai(); lukis(); paparPemain();
  const p = P; if (!p?.ayat.length) return;
  // Bacaan diteruskan; hanya terjemahan dimuat semula.
  try {
    const bahasa = S.bahasa, h = await Promise.all(Array.from({ length: Math.ceil(p.bil / 50) }, (_, i) => ambil(`/verses/by_chapter/${p.no}?translations=${TERJ[bahasa][0]}&per_page=50&page=${i + 1}`)));
    if (P !== p || S.bahasa !== bahasa) return;
    const ter = new Map(h.flatMap(x => x.verses).map(v => [v.verse_key, bersih(v.translations[0].text)]));
    if (p.ayat.every(a => ter.has(a.kunci))) { p.ayat.forEach(a => { a.ter = ter.get(a.kunci); }); paparBacaan(); }
  } catch {}
};
document.querySelectorAll('[data-suis]').forEach(i => { i.checked = S[i.dataset.suis]; i.onchange = () => { S[i.dataset.suis] = i.checked; simpan(); $('bIsi').classList.toggle('tanpaTer', !S.terjemahan); }; });
function paparHalaman(hal) {
  S.hal = hal === 'bekalan' ? 'bekalan' : 'quran'; simpan();
  for (const [t, h, n] of [['tabQuran', 'halQuran', 'quran'], ['tabBekalan', 'halBekalan', 'bekalan']]) { $(t).setAttribute('aria-selected', S.hal === n); $(h).hidden = S.hal !== n; }
  lukis();
}
$('tabQuran').onclick = () => paparHalaman('quran'); $('tabBekalan').onclick = () => paparHalaman('bekalan');

// ---------- Pasang di skrin utama ----------
let mintaPasang = null;
const terpasang = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function paparPasang() {
  $('kotakPasang').hidden = terpasang; $('pasang').hidden = !mintaPasang;
  $('caraPasang').textContent = k(mintaPasang ? 'Dibuka macam app biasa, tanpa bar pelayar' : apple ? 'Dalam Safari, tekan butang Kongsi, kemudian Add to Home Screen' : 'Buka menu pelayar, kemudian pilih Add to Home screen atau Install');
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); mintaPasang = e; paparPasang(); });
$('pasang').onclick = () => { mintaPasang?.prompt(); mintaPasang = null; paparPasang(); };

// ---------- Senja: burung ikon terbang pulang ke matahari sebelum nama ditaip ----------
function mulaSenja(x, y) {
  const e = $('senja'), lembut = 'cubic-bezier(.22,.7,.3,1)';
  e.style.left = x + 'px'; e.style.top = y + 'px'; e.hidden = false;
  const gerak = [
    e.querySelector('div').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: 'ease-out', fill: 'both' }),
    e.querySelector('i').animate([{ transform: 'translateY(12px)' }, { transform: 'none' }], { duration: 1000, easing: lembut, fill: 'both' }),
    e.querySelector('svg').animate([{ opacity: 0, transform: 'translate(-120px, 18px) rotate(-12deg)' }, { opacity: 1, offset: .25 }, { opacity: 1, transform: 'none' }], { duration: 1000, easing: lembut, fill: 'both' }),
    e.querySelector('path').animate([[0, 1], [.18, .5], [.41, 1.12], [.66, .72], [1, 1]].map(([offset, s]) => ({ offset, transform: `scaleY(${s})`, easing: 'ease-in-out' })), { duration: 1000, fill: 'both' }),
  ];
  e.querySelector('path').style.transformOrigin = '113px 92.5px';
  const tamat = terus => {
    const habis = () => { e.hidden = true; gerak.forEach(g => g.cancel()); };
    if (terus) habis(); else e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).finished.then(a => { habis(); a.cancel(); });
  };
  tamat.siap = Promise.all(gerak.map(g => g.finished)).catch(() => {});
  return tamat;
}

// Rentak tidak sekata seperti orang menaip.
const rentak = i => 62 + (i * 37) % 46;

// ---------- Intro: nama ditaip di tengah, kemudian naik menjadi tajuk ----------
async function intro() {
  const NAMA = 'pulanglah, hati', n = $('nama'), akar = document.documentElement;
  if (!S.animasi || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  akar.classList.add('intro'); n.style.visibility = 'hidden';
  await Promise.race([document.fonts.load('700 25px "Courier Prime"').catch(() => {}), new Promise(r => setTimeout(r, 700))]);
  const r = n.getBoundingClientRect(), a = $('app').getBoundingClientRect(), s = Math.min(1.2, (a.width - 32) / r.width);
  n.style.transform = `translate(${a.left + (a.width - r.width * s) / 2 - r.left}px, ${a.height * .42 - r.top - r.height / 2}px) scale(${s})`;
  const huruf = r.width / NAMA.length; let langkau = false, bangun;
  const lompat = () => { langkau = true; bangun?.(); };
  addEventListener('pointerdown', lompat, { once: true }); addEventListener('keydown', lompat, { once: true });
  const tidur = ms => langkau ? null : new Promise(ya => { bangun = ya; setTimeout(ya, ms); });
  const tamatSenja = mulaSenja(a.left + a.width / 2, a.height * .42 - 62);
  const tulis = i => { $('taip').textContent = NAMA.slice(0, i); $('kursor').style.left = huruf * (i + .12) + 'px'; };
  tulis(0); n.style.visibility = '';
  // Logo siap dahulu, kemudian barulah kursor dan nama.
  await Promise.race([tamatSenja.siap, tidur(2000)]); await tidur(120); $('kursor').style.visibility = 'visible'; await tidur(120);
  for (let i = 1; i <= NAMA.length && !langkau; i++) { tulis(i); await tidur(rentak(i) + (NAMA[i - 1] === ',' ? 380 : 0)); }
  tulis(NAMA.length); await tidur(350);
  $('kursor').style.visibility = 'hidden'; tamatSenja(langkau);
  removeEventListener('pointerdown', lompat); removeEventListener('keydown', lompat);
  n.style.transition = langkau ? '' : 'transform .6s cubic-bezier(.65,0,.35,1)'; n.style.transform = ''; akar.classList.remove('intro');
  setTimeout(() => { n.style.transition = ''; }, 700);
}

// ---------- Keluar: semuanya pudar, satu ungkapan ditaip, kemudian cuba tutup ----------
let langkauKeluar = null;
async function keluar() {
  const app = $('app'), tamat = $('tamat'), UNGKAPAN = 'untuk Tuhan.'; // ungkapan tetap; tidak diterjemah
  if (app.inert) return;
  app.inert = true; henti();
  let langkau = !S.animasi || matchMedia('(prefers-reduced-motion: reduce)').matches, bangun;
  langkauKeluar = () => { langkau = true; bangun?.(); };
  const tidur = ms => langkau ? null : new Promise(ya => { bangun = ya; setTimeout(ya, ms); });
  const tulis = i => { $('uTaip').textContent = UNGKAPAN.slice(0, i); $('uBelum').textContent = UNGKAPAN.slice(i); };
  const pudar = langkau ? null : app.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 230, easing: 'ease-out', fill: 'forwards' });
  await tidur(230);
  tulis(0); tamat.hidden = false; pudar?.cancel();
  if (history.state?.lapis) history.back();
  tutupAtas();
  await tidur(120);
  for (let i = 1; i <= UNGKAPAN.length && !langkau; i++) { tulis(i); await tidur(rentak(i)); }
  tulis(UNGKAPAN.length); await tidur(500);
  langkauKeluar = null; tamat.classList.add('siap'); $('bukaSemula').focus({ preventScroll: true });
  // Kebanyakan pelayar menolak penutupan ini; skrin akhir kekal sehingga diketik.
  window.close();
}
function bukaSemula() {
  if (langkauKeluar) { langkauKeluar(); return; }
  $('tamat').hidden = true; $('tamat').classList.remove('siap'); $('app').inert = false;
  $('bukaTetapan').focus({ preventScroll: true });
}
$('keluar').onclick = keluar; $('bukaSemula').onclick = bukaSemula;
addEventListener('keydown', e => {
  if (!$('app').inert || ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) bukaSemula();
}, true);

paparTema(); paparBahasa(); paparHalaman(S.hal); muatSenarai(); intro();
// Kanvas tidak menunggu fon sendiri; lukis semula selepas fon sedia.
Promise.all(Object.values(FON).map((f, i) => document.fonts.load(`${i === 1 ? 'italic ' : ''}30px ${f}`, i ? 'a' : '\u0628'))).then(lukis, () => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
