import { PETIKAN } from './ayat.js';
import { KAMUS } from './kamus.js';
import { TEMA, FON, lukisKad, gambarKad, gambarWallpaper } from './kad.js';
import { JUMLAH, angkaArab, muatMuka, lukisMuka } from './mushaf.js';
import { BENTUK, WARNA, ikonTanda } from './bentuk.js';
import { akaun, daftar, masuk, lupa, padam, lupakan, samakan, gabung, cap, sesiMati, titipSurat, tukarNama, tukarKata } from './akaun.js';

const API = 'https://api.quran.com/api/v4';
const TERJ = { ms: [39, 'Abdullah Muhammad Basmeih'], en: [20, 'Saheeh International'], id: [33, 'Kementerian Agama RI'] };
const $ = id => document.getElementById(id);
const buat = (tag, kelas, teks) => { const e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; };

// ---------- Tetapan ----------
const S = { surah: 1, qari: 7, auto: true, bahasa: 'ms', terjemahan: true, animasi: true, hal: 'quran', tema: 'buku', latar: 'g8', susunan: [], mati: [], kini: '', tukar: 0, tempoh: 1440, paparan: 'mushaf', penanda: null, tanda: [], buang: {}, akhir: null, masaTetapan: 0, pemilik: '' };
try { const x = JSON.parse(localStorage.getItem('pulang')); for (const k in S) if (x && typeof x[k] === typeof S[k]) S[k] = x[k]; } catch {}
if (!TERJ[S.bahasa]) S.bahasa = 'ms';
// Tetapan yang ikut akaun; masa ditanda sendiri apabila salah satunya berubah.
const tetapanKini = () => ({ bahasa: S.bahasa, tema: S.tema, auto: S.auto, basmalah: true, terjemahan: S.terjemahan, qari: S.qari });
let tetapanLama = JSON.stringify(tetapanKini()), bilaSimpan = null;
const simpan = () => {
  const t = JSON.stringify(tetapanKini()); if (t !== tetapanLama) { tetapanLama = t; S.masaTetapan = Date.now(); }
  try { localStorage.setItem('pulang', JSON.stringify(S)); } catch {} bilaSimpan?.();
};
const k = teks => KAMUS.get(teks)?.[S.bahasa] ?? teks;
// Gaya bacaan qari (id quran.com): [kumpulan, sifat ringkas].
const GAYA_KUMPULAN = [['Tenang dan jelas'], ['Sayu dan mendayu'], ['Untuk belajar tajwid'], ['Laju, gaya imam Makkah']];
const GAYA_QARI = {
  7: [0, 'merdu, jelas, paling popular'], 4: [0, 'lembut dan tenang'], 161: [0, 'tenang dan lancar'], 2: [0, 'suara tinggi, jelas'],
  1: [1, 'berlagu panjang, mendayu'], 5: [1, 'sayu, penuh perasaan'], 97: [1, 'merdu dan menyentuh'],
  12: [2, 'sangat perlahan, ada jeda untuk ikut'], 6: [2, 'perlahan, tajwid sangat tepat'], 9: [2, 'perlahan, sayu, tajwid tepat'],
  3: [3, 'laju, suara tinggi'], 10: [3, 'laju dan tegas'],
};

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
const wajib = () => $('akaun').classList.contains('wajib');
const lapisan = () => ['akaun', 'surat', 'profil', 'tentang', 'ubahTanda', 'tetapan', 'susun', 'baca'].filter(id => !$(id).hidden && !(id === 'akaun' && wajib()));
function tutupAtas() { for (const id of lapisan()) { $(id).hidden = true; return id; } }
addEventListener('popstate', () => { if ($('helaian').open) $('helaian').close(); tutupAtas(); if ($('salam').open) $('salam').close(); });
document.querySelectorAll('[data-tutup]').forEach(b => b.onclick = () => history.back());
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('helaian').open && lapisan().length) history.back(); });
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
    // Dikumpul ikut gaya bacaan (semua qari di sini riwayat Hafs 'an 'Asim), dengan sifat ringkas dalam kurungan.
    const kumpulan = GAYA_KUMPULAN.map(([nama]) => { const g = document.createElement('optgroup'); g.label = k(nama); return g; });
    const lain = document.createElement('optgroup'); lain.label = k('Lain-lain');
    for (const q of qari) {
      const [i, sifat] = GAYA_QARI[q.id] ?? [-1, ''];
      const o = new Option(`${q.name.replace(/`/g, "'")} · ${q.style.name}${sifat ? ` (${k(sifat)})` : ''}`, q.id);
      (kumpulan[i] ?? lain).append(o);
    }
    $('qari').replaceChildren(...kumpulan.filter(g => g.children.length), ...(lain.children.length ? [lain] : []));
    if (!qari.some(q => q.id === S.qari)) S.qari = qari[0].id;
    $('qari').value = S.qari;
    $('mesej').textContent = '';
    paparSenarai(); if (P) paparPemain(); lukis(); paparTanda(); letakPenanda(); if (M.hal) tajukBacaan();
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
  const perluBas = no !== 1 && no !== 9 && dari === 1;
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
  tutupCepat(); const id = ++M.id, kertas = $('kertas'); M.hal = n; $('mMesej').textContent = ''; document.querySelectorAll('.penanda').forEach(e => e.remove()); kertas.classList.add('memuat');
  try {
    const d = await muatMuka(n); if (id !== M.id) return;
    await lukisMuka($('barisan'), d, no => surah.find(x => x.no === no)?.arab ?? ''); if (id !== M.id) return;
    M.data = d; kertas.hidden = false; kertas.className = n % 2 ? 'ganjil' : 'genap'; $('muka').scrollTop = 0;
    const no = d.semua.includes(M.surah) ? M.surah : d.surah; if (S.akhir?.hal !== n || S.akhir.surah !== no) { S.akhir = { hal: n, surah: no, masa: Date.now() }; simpan(); }
    tajukBacaan(); susunMuka(); tandaMuka(); letakPenanda(); paparTanda();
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
  if ($('baca').hidden || $('muka').hidden || $('helaian').open || !$('tetapan').hidden || !$('ubahTanda').hidden || e.target.matches('input, select, .penanda')) return;
  if (e.key === 'ArrowLeft') selak(1); else if (e.key === 'ArrowRight') selak(-1);
});
async function pilihAyat(w) {
  const kunci = w.dataset.k, [no, n] = kunci.split(':').map(Number), [x, y] = tempatKata(w), tempat = { hal: M.hal, x, y, kunci };
  helaian(`${namaSurah(no)} ${kunci}`, [
    ['Main dari ayat ini', () => { if (P?.no === no && P.ayat.length && P.fasa !== 'gagal') keAyat(n - 1); else mainkan(no, n, false); }],
    ['Letak penanda di sini', () => pilihTanda(tempat, t => pindahTanda(t, tempat))],
  ], '\u2026');
  const tajuk = $('hTajuk').textContent;
  try { const { verse } = await ambil(`/verses/by_key/${kunci}?translations=${TERJ[S.bahasa][0]}`); if ($('hTajuk').textContent === tajuk) $('hTeks').textContent = bersih(verse.translations[0].text); }
  catch { if ($('hTajuk').textContent === tajuk) $('hTeks').textContent = ''; }
}

// ---------- Penanda: seberapa banyak, setiap satu ada nama, bentuk dan warna ----------
// Kedudukan disimpan sebagai pecahan muka surat, jadi ia kekal pada perkataan yang sama di mana-mana saiz skrin.
// x = null: di awal ayat `kunci`; dikira apabila muka surat itu pertama kali dibuka.
const idBaru = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sahTanda = t => t && Number.isInteger(t.hal) && t.hal >= 1 && t.hal <= JUMLAH && /^\d+:\d+$/.test(t.kunci) && (t.x === null || (Number.isFinite(t.x) && Number.isFinite(t.y)));
const rapiTanda = t => ({
  id: String(t.id || idBaru()), nama: String(t.nama ?? '').slice(0, 30), bentuk: Object.hasOwn(BENTUK, t.bentuk) ? t.bentuk : 'kursor', warna: Object.hasOwn(WARNA, t.warna) ? t.warna : 'asal',
  hal: t.hal, x: t.x, y: t.y, kunci: t.kunci, masa: Number(t.masa) || 0,
});
const rapiAkhir = a => a && Number.isInteger(a.hal) && a.hal >= 1 && a.hal <= JUMLAH && Number.isInteger(a.surah) && a.surah >= 1 && a.surah <= 114 ? { hal: a.hal, surah: a.surah, masa: Number(a.masa) || 0 } : null;
S.tanda = (Array.isArray(S.tanda) ? S.tanda : []).filter(sahTanda).map(rapiTanda); S.akhir = rapiAkhir(S.akhir); S.buang ??= {};
// Versi lama hanya ada satu penanda tanpa nama: pindahkan ke senarai.
if (S.penanda) { if (sahTanda(S.penanda)) { const { hal, x, y, kunci } = S.penanda; S.tanda.unshift({ id: idBaru(), nama: '', bentuk: 'kursor', warna: 'asal', hal, x, y, kunci, masa: Date.now() }); } S.penanda = null; simpan(); }

let jamRoti = 0;
function roti(teks) { $('roti').textContent = k(teks); clearTimeout(jamRoti); jamRoti = setTimeout(() => { $('roti').textContent = ''; }, 3000); }
const namaTanda = t => t.nama || k('Penanda saya');
const infoTanda = t => `${namaAyat(t.kunci)} \u00b7 ${k('halaman')} ${t.hal}`;
const barisTanda = t => { const s = buat('span'); s.append(buat('b', '', namaTanda(t)), buat('small', '', infoTanda(t))); return [ikonTanda(t), s]; };
const terkini = senarai => senarai.reduce((a, t) => !a || t.masa > a.masa ? t : a, null);
// Penanda yang diwakili ikon di atas mushaf: yang ada di halaman ini dahulu, kemudian yang terakhir digunakan.
const tandaAktif = () => terkini(S.tanda.filter(t => t.hal === M.hal)) ?? terkini(S.tanda);
function paparTanda() {
  const aktif = tandaAktif(), ikonAtas = ikonTanda(aktif ?? { bentuk: 'kursor', warna: 'asal' });
  if (aktif?.hal !== M.hal) ikonAtas.style.fill = '';
  $('bTanda').replaceChildren(ikonAtas);
  // Halaman Al-Quran menunjukkan penanda yang terakhir digunakan sahaja.
  const akhir = terkini(S.tanda);
  $('kadTanda').hidden = !akhir || !surah.length; $('bTanda').classList.toggle('ada', S.tanda.some(t => t.hal === M.hal));
  if (akhir) { const [ikon, s] = barisTanda(akhir); s.lastChild.textContent = `${namaTanda(akhir)} \u00b7 ${infoTanda(akhir)}`; s.firstChild.textContent = k('Sambung dari penanda'); $('kadTanda').replaceChildren(ikon, s); $('kadTanda').onclick = () => bukaPenanda(akhir); }
  // Halaman terakhir dibaca, mungkin pada peranti lain. Tidak perlu jika penanda sudah di halaman itu.
  const h = S.akhir; $('kadAkhir').hidden = !h || !surah.length || akhir?.hal === h.hal;
  if (h) { $('kadAkhir').lastElementChild.replaceChildren(buat('b', '', k('Sambung bacaan')), buat('small', '', namaSurah(h.surah) + ' \u00b7 ' + k('halaman') + ' ' + h.hal)); $('kadAkhir').onclick = () => { S.paparan = 'mushaf'; M.ikut = false; M.surah = h.surah; buka('baca'); paparBacaan(); bukaMuka(h.hal); }; }
  $('tandaKosong').hidden = S.tanda.length > 0;
  $('senaraiTanda').replaceChildren(...S.tanda.map(t => {
    const li = buat('li'), g = buat('div', 'geser'), b = buat('button', 'pergi'), u = buat('button', 'ikon'), latar = buat('div', 'latarBuang');
    b.append(...barisTanda(t)); b.onclick = () => { if (Date.now() - (li.seret ?? 0) > 400) bukaPenanda(t); };
    u.innerHTML = '<svg viewBox="0 0 24 24"><path class="g" d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z"/></svg>'; u.title = k('Ubah penanda'); u.setAttribute('aria-label', `${k('Ubah penanda')}: ${namaTanda(t)}`); u.onclick = () => { if (Date.now() - (li.seret ?? 0) > 400) borangTanda(t); };
    latar.setAttribute('aria-hidden', 'true');
    latar.innerHTML = '<svg viewBox="0 0 24 24"><path class="g" d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    latar.append(k('Buang'));
    g.append(b, u); li.append(latar, g); leretBuang(li, g, t); return li;
  }));
}
// Leret penanda ke kiri melepasi 40% lebar untuk buang terus; "Buat asal" muncul beberapa saat.
// Jari guna event sentuhan (Safari iOS membatalkan event pointer sebaik tatal bermula); tetikus guna event pointer.
function leretBuang(li, g, t) {
  let x0 = 0, y0 = 0, dx = 0, aktif = false, mula = false;
  const ambang = () => li.offsetWidth * .4;
  const turun = (x, y) => { x0 = x; y0 = y; dx = 0; aktif = true; mula = false; };
  // Pulangkan true jika leretan mendatar sedang berjalan (tatal perlu dihalang).
  const gerak = (x, y) => {
    if (!aktif) return false;
    const ax = x - x0, ay = y - y0;
    if (!mula) {
      if (Math.abs(ay) > 8 && Math.abs(ay) > Math.abs(ax)) { aktif = false; return false; }
      if (ax > -8 || Math.abs(ax) < Math.abs(ay)) return false;
      mula = true; g.classList.add('seret');
    }
    dx = Math.min(0, ax); g.style.transform = `translateX(${dx}px)`; li.classList.toggle('cukup', -dx > ambang()); return true;
  };
  const naik = lepas => {
    if (!aktif) return; aktif = false; if (!mula) return;
    li.seret = Date.now(); g.classList.remove('seret');
    if (lepas && -dx > ambang()) {
      g.style.transform = 'translateX(-100%)'; li.style.height = li.offsetHeight + 'px';
      requestAnimationFrame(() => { li.classList.add('keluar'); li.style.height = '0px'; });
      setTimeout(() => buangTerus(t), 230);
    } else { g.style.transform = ''; li.classList.remove('cukup'); }
  };
  g.addEventListener('touchstart', e => { if (e.touches.length === 1) turun(e.touches[0].clientX, e.touches[0].clientY); else naik(false); }, { passive: true });
  g.addEventListener('touchmove', e => { if (gerak(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
  g.addEventListener('touchend', e => { if (mula && e.cancelable) e.preventDefault(); naik(true); });
  g.addEventListener('touchcancel', () => naik(false));
  let id = null;
  g.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.button || id !== null) return; id = e.pointerId; turun(e.clientX, e.clientY); });
  g.addEventListener('pointermove', e => { if (e.pointerId === id && gerak(e.clientX, e.clientY) && !g.hasPointerCapture(id)) g.setPointerCapture(id); });
  g.addEventListener('pointerup', e => { if (e.pointerId === id) { id = null; naik(true); } });
  g.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; naik(false); } });
}
let jamBuang = 0, batalBuang = null;
function buangTerus(t) {
  const i = S.tanda.indexOf(t); if (i < 0) return;
  S.tanda.splice(i, 1); S.buang[t.id] = Date.now(); segarTanda();
  batalBuang = () => { delete S.buang[t.id]; t.masa = Date.now() + 1; S.tanda.splice(Math.min(i, S.tanda.length), 0, t); segarTanda(); };
  $('rotiTanda').hidden = false; clearTimeout(jamBuang);
  jamBuang = setTimeout(() => { $('rotiTanda').hidden = true; batalBuang = null; }, 5000);
}
$('batalBuang').onclick = () => { clearTimeout(jamBuang); $('rotiTanda').hidden = true; const f = batalBuang; batalBuang = null; f?.(); };
// Nama ditaip pengguna, jadi tidak diterjemah.
function helaianTanda(t, pilihan) { helaian('', pilihan, infoTanda(t)); $('hTajuk').textContent = namaTanda(t); }
function segarTanda() { simpan(); letakPenanda(); paparTanda(); }

const had = n => Math.max(0, Math.min(1, n));
function letakPenanda() {
  const b = $('barisan'), papar = M.data?.n === M.hal ? S.tanda.filter(t => t.hal === M.hal) : [];
  for (const e of document.querySelectorAll('.penanda')) if (!papar.some(t => t.id === e.dataset.id)) e.remove();
  if (!b.offsetWidth) return;
  for (const t of papar) {
    if (t.x === null) {
      const w = [...b.querySelectorAll('.kata')].find(w => w.dataset.k === t.kunci); if (!w) { t.x = t.y = .5; } else [t.x, t.y] = tempatKata(w); simpan();
    }
    let e = [...document.querySelectorAll('.penanda')].find(e => e.dataset.id === t.id);
    if (!e) { e = butangPenanda(t); $('bingkai').append(e); }
    const rupa = t.bentuk + t.warna, { x, y } = BENTUK[t.bentuk];
    if (e.dataset.rupa !== rupa) { e.dataset.rupa = rupa; e.replaceChildren(ikonTanda(t)); e.style.setProperty('--hx', x * 4 / 3 + 3 + 'px'); e.style.setProperty('--hy', y * 4 / 3 + 3 + 'px'); }
    e.style.left = t.x * b.offsetWidth + b.offsetLeft + 'px'; e.style.top = t.y * b.offsetHeight + b.offsetTop + 'px';
    e.setAttribute('aria-label', `${namaTanda(t)}. ${k('Penanda: seret untuk alih')}. ${namaAyat(t.kunci)}`);
  }
}
new ResizeObserver(letakPenanda).observe($('barisan'));
function tempatKata(w) { const r = w.getBoundingClientRect(), b = $('barisan').getBoundingClientRect(); return [(r.left + r.width / 2 - b.left) / b.width, (r.top + r.height * .55 - b.top) / b.height]; }
function ayatDekat(x, y) {
  const b = $('barisan').getBoundingClientRect(), px = b.left + x * b.width, py = b.top + y * b.height; let pilih = null, dekat = Infinity;
  for (const w of document.querySelectorAll('#barisan .kata')) {
    const r = w.parentElement.getBoundingClientRect(), q = w.getBoundingClientRect();
    const j = Math.hypot(Math.max(q.left - px, 0, px - q.right), 3 * Math.max(r.top - py, 0, py - r.bottom)); if (j < dekat) { dekat = j; pilih = w.dataset.k; }
  }
  return pilih;
}
function pindahTanda(t, tempat) { Object.assign(t, tempat, { masa: Date.now() }); segarTanda(); navigator.storage?.persist?.().catch(() => {}); }
function denyut(t) { const e = [...document.querySelectorAll('.penanda')].find(e => e.dataset.id === t.id); if (!e) return; e.classList.remove('denyut'); void e.offsetWidth; e.classList.add('denyut'); e.scrollIntoView({ block: 'nearest' }); }
const tengahMuka = () => ({ hal: M.hal, x: .5, y: .5, kunci: ayatDekat(.5, .5) });
function letakDi(t, tempat) { pindahTanda(t, tempat); denyut(t); roti('Seret penanda ke mana-mana'); }
function bukaPenanda(t) {
  S.paparan = 'mushaf'; t.masa = Date.now(); simpan(); M.ikut = false; M.surah = parseInt(t.kunci); buka('baca'); paparBacaan();
  bukaMuka(t.hal).then(() => { paparTanda(); denyut(t); });
}
// Pilih penanda mana yang hendak diletak; `tempat` dikira sebelum helaian dibuka.
function pilihTanda(tempat, f) {
  if (!S.tanda.length) { borangTanda(null, tempat); return; }
  helaian('Penanda', [...S.tanda.map(t => ['', () => f(t), null, barisTanda(t)]), ['Tambah penanda', () => borangTanda(null, tempat)]]);
}
$('bTanda').onclick = () => {
  if (M.data?.n !== M.hal) return;
  const tempat = tengahMuka();
  pilihTanda(tempat, t => {
    if (t.hal === M.hal) { denyut(t); roti('Seret penanda ke mana-mana'); }
    else helaianTanda(t, [['Pergi ke penanda', () => bukaPenanda(t)], ['Alihkan penanda ke halaman ini', () => letakDi(t, tempat)]]);
  });
};
// ---------- Tekan lama: tukar bentuk penanda terus ----------
const TAHAN = 450;
const tutupCepat = () => { $('cepat').hidden = true; };
function bukaCepat(sauh, t, tempat) {
  const c = $('cepat'), isi = buat('div');
  isi.append(...Object.entries(BENTUK).map(([id, x]) => {
    const b = buat('button'); b.append(ikonTanda({ bentuk: id, warna: t?.warna ?? 'asal' })); b.title = k(x.nama); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', t?.bentuk === id);
    b.onclick = () => {
      tutupCepat();
      if (t) { t.bentuk = id; t.masa = Date.now(); segarTanda(); }
      else { t = { id: idBaru(), nama: '', bentuk: id, warna: 'asal', ...tempat, masa: Date.now() }; S.tanda.push(t); segarTanda(); roti('Seret penanda ke mana-mana'); }
      denyut(t);
    };
    return b;
  }));
  const tajuk = buat('b', '', t ? namaTanda(t) : k('Pilih bentuk')); c.setAttribute('aria-label', tajuk.textContent);
  c.replaceChildren(tajuk, isi); c.hidden = false;
  // Di bawah ikon; naik ke atas jika tidak muat.
  const r = sauh.getBoundingClientRect(), l = $('baca').getBoundingClientRect(), bawah = r.bottom - l.top + 4;
  c.style.left = Math.max(8, Math.min(l.width - c.offsetWidth - 8, r.left + r.width / 2 - l.left - c.offsetWidth / 2)) + 'px';
  c.style.top = (bawah + c.offsetHeight > l.height - 8 ? Math.max(8, r.top - l.top - c.offsetHeight - 4) : bawah) + 'px';
  (c.querySelector('[aria-pressed=true]') ?? isi.firstChild).focus({ preventScroll: true });
}
addEventListener('pointerdown', e => { if (!$('cepat').contains(e.target)) tutupCepat(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('cepat').hidden && !$('baca').hidden) { e.stopImmediatePropagation(); tutupCepat(); $('bTanda').focus({ preventScroll: true }); } }, true);
{
  const e = $('bTanda'); let jam = 0, ditahan = false;
  const buka = () => { clearTimeout(jam); if (ditahan || M.data?.n !== M.hal) return; ditahan = true; bukaCepat(e, tandaAktif(), tengahMuka()); };
  e.addEventListener('pointerdown', v => { clearTimeout(jam); ditahan = false; if (v.isPrimary && v.button === 0) jam = setTimeout(buka, TAHAN); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, () => clearTimeout(jam));
  // Menu tekan lama pelayar (dan klik kanan) diganti dengan pilihan ini.
  e.oncontextmenu = v => { v.preventDefault(); buka(); };
  // Ketikan yang datang selepas tekan lama tidak membuka senarai penanda.
  e.addEventListener('click', v => { const abai = ditahan; ditahan = false; if (abai && v.detail) v.stopImmediatePropagation(); }, true);
}
function buangTanda(t, selepas) {
  helaianTanda(t, [['Ya, buang penanda', () => { S.tanda = S.tanda.filter(x => x !== t); S.buang[t.id] = Date.now(); segarTanda(); selepas?.(); }], ['Batal', () => {}]]);
}
function butangPenanda(t) {
  const e = buat('button', 'penanda'); e.dataset.id = t.id; let a = null, jam = 0;
  const tahan = () => { clearTimeout(jam); if (!a || a.gerak || a.tahan) return; a.tahan = true; bukaCepat(e, t); };
  e.oncontextmenu = v => { v.preventDefault(); if (a) tahan(); else bukaCepat(e, t); };
  e.onpointerdown = v => { v.stopPropagation(); if (!v.isPrimary) return; e.setPointerCapture(v.pointerId); const b = $('barisan'); a = { x: v.clientX, y: v.clientY, l: t.x * b.offsetWidth, t: t.y * b.offsetHeight, asal: [t.x, t.y], gerak: false, tahan: false }; clearTimeout(jam); if (v.button === 0) jam = setTimeout(tahan, TAHAN); };
  e.onpointermove = v => {
    if (!a) return; const dx = v.clientX - a.x, dy = v.clientY - a.y, b = $('barisan');
    if (!a.gerak && Math.hypot(dx, dy) < 4) return;
    if (!a.gerak) { clearTimeout(jam); tutupCepat(); }
    a.gerak = true; e.classList.add('seret'); e.classList.remove('denyut');
    t.x = had((a.l + dx) / b.offsetWidth); t.y = had((a.t + dy) / b.offsetHeight); letakPenanda();
  };
  const menu = () => helaianTanda(t, [['Ubah penanda', () => borangTanda(t)], ['Buang penanda', () => buangTanda(t)]]);
  const lepas = v => {
    v.stopPropagation(); clearTimeout(jam); if (!a) return; const { gerak: g, asal, tahan: ditahan } = a; a = null; e.classList.remove('seret');
    if (v.type === 'pointercancel') { [t.x, t.y] = asal; letakPenanda(); }
    else if (g) pindahTanda(t, { kunci: ayatDekat(t.x, t.y) });
    else if (!ditahan) menu();
  };
  e.onpointerup = lepas; e.onpointercancel = lepas;
  e.onkeydown = v => {
    const g = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -1 / 15], ArrowDown: [0, 1 / 15] }[v.key];
    if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); menu(); return; }
    if (!g) return; v.preventDefault(); const x = had(t.x + g[0]), y = had(t.y + g[1]); pindahTanda(t, { x, y, kunci: ayatDekat(x, y) });
  };
  return e;
}

// ---------- Borang penanda: nama, bentuk, warna ----------
const CADANGAN = ['Ramadan', 'Khatam tahunan', 'Bacaan anak', 'Surah pilihan'];
let borang = null;
function borangTanda(t, tempat = null) {
  borang = { t, tempat, bentuk: t?.bentuk ?? 'kursor', warna: t?.warna ?? Object.keys(WARNA)[S.tanda.length % 7] };
  $('uTajuk').textContent = k(t ? 'Ubah penanda' : 'Tambah penanda'); $('uNama').value = t ? namaTanda(t) : '';
  // Tempat mula hanya perlu ditanya bila penanda dibuat di luar mushaf.
  $('uMulaBaris').hidden = !!(t || tempat); $('uBuang').hidden = !t;
  $('uMula').replaceChildren(...(surah.length ? surah : [{ no: 1, nama: 'Al-Fatihah' }]).map(s => new Option(`${s.no}. ${s.nama}`, s.no)));
  $('uCadangan').replaceChildren(...CADANGAN.map(c => { const b = buat('button', '', k(c)); b.onclick = () => { $('uNama').value = k(c); }; return b; }));
  rupaBorang(); buka('ubahTanda');
}
function rupaBorang() {
  const pilih = (bekas, senarai, sifat, isi) => $(bekas).replaceChildren(...Object.entries(senarai).map(([id, x]) => {
    const b = buat('button'); b.append(isi(id)); b.title = k(x.nama ?? x[0]); b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', borang[sifat] === id);
    b.onclick = () => { borang[sifat] = id; rupaBorang(); $(bekas).children[Object.keys(senarai).indexOf(id)].focus({ preventScroll: true }); }; return b;
  }));
  pilih('uBentuk', BENTUK, 'bentuk', id => ikonTanda({ bentuk: id, warna: borang.warna }));
  pilih('uWarna', WARNA, 'warna', id => { const i = buat('i'); i.style.background = WARNA[id][1]; return i; });
}
$('uSimpan').onclick = () => {
  if (!borang) return;
  const { bentuk, warna, tempat } = borang, nama = $('uNama').value.trim(), rupa = { nama: nama === k('Penanda saya') ? '' : nama, bentuk, warna }; let { t } = borang;
  borang = null;
  if (t) { Object.assign(t, rupa, { masa: Date.now() }); if (!S.tanda.includes(t)) S.tanda.push(t); segarTanda(); }
  else {
    const no = Number($('uMula').value) || 1;
    t = { id: idBaru(), ...rupa, ...(tempat ?? { hal: surah.find(s => s.no === no)?.hal ?? 1, x: null, y: null, kunci: no + ':1' }), masa: Date.now() };
    S.tanda.push(t); segarTanda(); navigator.storage?.persist?.().catch(() => {});
    if (tempat) { denyut(t); roti('Seret penanda ke mana-mana'); }
  }
  history.back();
};
$('uNama').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('uSimpan').click(); } };
$('uBuang').onclick = () => { if (borang?.t) buangTanda(borang.t, () => { borang = null; history.back(); }); };
$('tambahTanda').onclick = () => borangTanda(null);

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
// Galeri wallpaper yang disertakan dengan app (latar/g1.jpg hingga g10.jpg, lakaran kecil k1.jpg hingga k10.jpg).
const GALERI = ['Langit cerah', 'Payung Nabawi', 'Kubah', 'Bukit pastel', 'Kucing mengintai', 'Menara', 'Masjid Nabawi', 'Lorong menara', 'Kucing di tembok', 'Padang dan laut'];
const gambarGaleri = {}, LATAR_LALAI = 8;
function galeri(n) {
  if (!gambarGaleri[n]) gambarGaleri[n] = muatGambar(`latar/g${n}.jpg`).then(g => { gambarGaleri[n] = g; lukis(); return g; }, () => { delete gambarGaleri[n]; });
  return gambarGaleri[n] instanceof Image ? gambarGaleri[n] : null;
}
function latarKini() {
  // Hanya galeri wallpaper dan gambar sendiri; pilihan lama (kertas, senja dan lain-lain) jatuh ke wallpaper lalai.
  if (S.latar === 'sendiri' && gambarSendiri) return gambarSendiri;
  const n = /^g\d+$/.test(S.latar) && +S.latar.slice(1) <= GALERI.length ? +S.latar.slice(1) : LATAR_LALAI;
  return galeri(n) ?? 'kertas';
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
function helaian(tajuk, pilihan, teks = '', grid = false) {
  $('hTajuk').textContent = k(tajuk); $('hTeks').textContent = teks; $('hPilihan').classList.toggle('grid', grid);
  $('hPilihan').replaceChildren(...pilihan.map(([teks, f, dipilih, isi]) => { const b = buat('button', isi ? 'tandaPilih' : '', isi ? null : k(teks)); if (isi) b.append(...isi); if (dipilih != null) b.setAttribute('aria-pressed', dipilih); b.onclick = () => { $('helaian').close(); f(); }; return b; }));
  $('helaian').showModal();
}
$('helaian').onclick = e => { if (e.target === $('helaian')) $('helaian').close(); };
const pilihLatar = n => { S.latar = n; simpan(); lukis(); };
// Tukar latar terus membuka galeri wallpaper.
$('bukaLatar').onclick = () => {
  const kini = S.latar === 'sendiri' && gambarSendiri ? 'sendiri' : /^g\d+$/.test(S.latar) && +S.latar.slice(1) <= GALERI.length ? S.latar : 'g' + LATAR_LALAI;
  helaian('Tukar latar', GALERI.map((nama, i) => {
    const img = buat('img'); img.src = `latar/k${i + 1}.jpg`; img.alt = ''; img.loading = 'lazy';
    return [nama, () => { galeri(i + 1); pilihLatar('g' + (i + 1)); }, kini === 'g' + (i + 1), [img, buat('span', '', k(nama))]];
  }), '', true);
};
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
// jenis: 'latar', 'telus' atau 'wallpaper'. Pulangkan true jika gambar sudah dikongsi atau dimuat turun.
async function simpanGambar(jenis) {
  const d = dataKini(); if (!d) return false;
  try {
    // Saiz wallpaper ikut skrin peranti dalam piksel sebenar, dihadkan supaya kanvas tidak terlalu besar.
    const dpr = Math.min(3, devicePixelRatio || 1), s = Math.min(1, 3000 / (Math.max(screen.width, screen.height) * dpr));
    const b = jenis === 'wallpaper' ? await gambarWallpaper(d, latarKini(), Math.round(screen.width * dpr * s), Math.round(screen.height * dpr * s)) : await gambarKad(d, jenis === 'telus' ? null : latarKini());
    const nama = (jenis === 'wallpaper' ? 'wallpaper ' : '') + d.rujukan.replace(/:/g, '-') + (jenis === 'telus' ? ' telus' : '') + '.png', f = new File([b], nama, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') throw e; return false; } return true; }
    const a = buat('a'); a.href = URL.createObjectURL(b); a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); nota('Gambar disimpan'); return true;
  } catch { nota('Gambar tidak dapat disimpan'); return false; }
}
// Cara memasang wallpaper berbeza ikut peranti, jadi tunjuk langkah yang sesuai selepas gambar disimpan.
function caraWallpaper() {
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  return ios ? 'Pilih \u201cSave Image\u201d. Kemudian buka Photos, pilih gambar ini, tekan Kongsi dan \u201cUse as Wallpaper\u201d.'
    : /Android/.test(ua) ? 'Simpan gambar ini. Kemudian buka Galeri, pilih gambar, tekan menu tiga titik dan \u201cTetapkan sebagai kertas dinding\u201d.'
    : 'Gambar sudah dimuat turun. Buka gambar itu dan tetapkan sebagai latar desktop.';
}
async function jadikanWallpaper() { if (await simpanGambar('wallpaper')) helaian('Jadikan wallpaper', [['Faham', () => {}]], k(caraWallpaper())); }
$('bukaSimpan').onclick = () => helaian('Simpan atau kongsi', [['Jadikan wallpaper', jadikanWallpaper], ['Dengan latar', () => simpanGambar('latar')], ['Tanpa latar (PNG telus)', () => simpanGambar('telus')]]);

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
  $('suratIsi').placeholder = k('Tulislah, tak perlu tergesa') + '\u2026';
  $('cari').placeholder = k($('cari').dataset.petunjuk);
  $('tempoh').replaceChildren(...TEMPOH.map(([n, t]) => new Option(k(t), n))); $('tempoh').value = S.tempoh;
  $('namaTer').textContent = `${k('Terjemahan')}: ${TERJ[S.bahasa][1]}`;
  paparPasang(); paparAkaun(); paparBacaan(); paparTanda(); letakPenanda(); tajukBacaan();
}
function paparTema() {
  document.documentElement.dataset.tema = S.tema;
  document.querySelector('meta[name=theme-color]').content = S.tema === 'gelap' ? '#1F1B17' : '#F5F2EB';
}
$('bukaTetapan').onclick = () => buka('tetapan');
$('tema').value = S.tema = S.tema === 'gelap' ? 'gelap' : 'buku';
$('tema').onchange = () => {
  S.tema = $('tema').value;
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
  S.hal = ['mula', 'bekalan', 'tanda'].includes(hal) ? hal : 'quran'; simpan(); $('halMula').hidden = S.hal !== 'mula';
  for (const [t, h, n] of [['tabQuran', 'halQuran', 'quran'], ['tabBekalan', 'halBekalan', 'bekalan'], ['tabTanda', 'halTanda', 'tanda']]) { $(t).setAttribute('aria-selected', S.hal === n); $(h).hidden = S.hal !== n; }
  lukis();
}
$('tabQuran').onclick = () => paparHalaman('quran'); $('tabBekalan').onclick = () => paparHalaman('bekalan'); $('tabTanda').onclick = () => paparHalaman('tanda');

// Burung di halaman mula terbang keluar mengikut lengkung, kemudian pulang ke tempatnya.
const lengkung = (p, mula, akhir, laju) => Array.from({ length: 31 }, (_, i) => {
  const t = laju(i / 30), s = 1 - t, di = n => s ** 3 * p[0][n] + 3 * s * s * t * p[1][n] + 3 * s * t * t * p[2][n] + t ** 3 * p[3][n];
  const arah = n => s * s * (p[1][n] - p[0][n]) + 2 * s * t * (p[2][n] - p[1][n]) + t * t * (p[3][n] - p[2][n]);
  return { transform: `translate(${di(0)}px, ${di(1)}px) rotate(${Math.atan2(arah(1), arah(0)) * 28 * Math.min(1, 4 * s * t + (akhir < 1 ? t : s))}deg) scale(${mula + (akhir - mula) * t})` };
});
let terbang = false;
async function terbangBurung() {
  if (terbang) return; terbang = true;
  const b = $('burung'), sayap = b.querySelector('path'), w = $('halMula').clientWidth, h = $('halMula').clientHeight, tepi = w / 2 + 90;
  const kepak = (kali, ms) => sayap.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(.3)' }, { transform: 'scaleY(1)' }], { duration: ms, iterations: kali, easing: 'ease-in-out' });
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) await b.animate([{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], 900).finished;
    else {
      kepak(5, 300);
      await b.animate(lengkung([[0, 0], [w * .12, 8], [w * .3, -h * .2], [tepi, -h * .62]], 1, .7, t => t ** 1.6), { duration: 1500, fill: 'forwards' }).finished;
      await new Promise(r => setTimeout(r, 450)); kepak(3, 360);
      await b.animate(lengkung([[-tepi, -h * .34], [-w * .3, -h * .44], [-w * .12, -h * .12], [0, 0]], .7, 1, t => 1 - (1 - t) ** 1.9), { duration: 1800 }).finished;
    }
  } catch {} finally { b.getAnimations().forEach(g => g.cancel()); terbang = false; }
}
$('burung').onclick = terbangBurung;

// ---------- Akaun: penanda, halaman terakhir dan tetapan sama di semua peranti ----------
const rapiTetapan = t => t && TERJ[t.bahasa] && Number.isInteger(t.qari) ? { bahasa: t.bahasa, tema: t.tema === 'gelap' ? 'gelap' : 'buku', auto: !!t.auto, basmalah: true, terjemahan: !!t.terjemahan, qari: t.qari, masa: Number(t.masa) || 0 } : null;
const rapiData = d => ({
  v: 1, tanda: (Array.isArray(d?.tanda) ? d.tanda : []).filter(sahTanda).map(rapiTanda), buang: Object.fromEntries(Object.entries(d?.buang ?? {}).map(([id, m]) => [id, Number(m) || 0])),
  akhir: rapiAkhir(d?.akhir), tetapan: rapiTetapan(d?.tetapan),
});
const dataSama = () => rapiData({ tanda: S.tanda, buang: S.buang, akhir: S.akhir, tetapan: { ...tetapanKini(), masa: S.masaTetapan } });
let capAwan = '', masaSama = 0, sedangSama = null, jamSama = 0, notaAkaun = '';

// Data gabungan masuk ke app. Objek penanda sedia ada dikekalkan kerana butang dan borang memegangnya.
function pakaiData(h) {
  const ada = new Map(S.tanda.map(t => [t.id, t]));
  S.tanda = h.tanda.map(t => ada.has(t.id) ? Object.assign(ada.get(t.id), t) : t); S.buang = h.buang; S.akhir = h.akhir;
  const { masa, ...baharu } = h.tetapan ?? { ...tetapanKini(), masa: S.masaTetapan }, lama = tetapanKini();
  Object.assign(S, baharu); S.masaTetapan = masa; tetapanLama = JSON.stringify(tetapanKini()); simpan();
  if (S.tema !== lama.tema) { $('tema').value = S.tema; $('tema').onchange(); }
  if (S.bahasa !== lama.bahasa) { $('bahasa').value = S.bahasa; $('bahasa').onchange(); }
  if (S.qari !== lama.qari && surah.length) $('qari').value = S.qari;
  document.querySelectorAll('[data-suis]').forEach(i => { i.checked = S[i.dataset.suis]; }); $('bIsi').classList.toggle('tanpaTer', !S.terjemahan);
  letakPenanda(); paparTanda();
}
function samaSekarang() {
  clearTimeout(jamSama); jamSama = 0;
  if (!akaun() || sedangSama || (['padam', 'tukar'].includes(mod) && $('aHantar').disabled)) return sedangSama;
  notaAkaun = 'Menyamakan…'; paparAkaun();
  return sedangSama = (async () => {
    try {
      const h = await samakan(dataSama, rapiData);
      // Sesuatu mungkin diubah semasa menghantar; gabung sekali lagi supaya ia tidak hilang.
      pakaiData(gabung(dataSama(), h)); capAwan = cap(h); masaSama = Date.now(); notaAkaun = 'Data sudah disamakan'; return true;
    } catch (e) {
      if (sesiMati(e)) { lupakan(); notaAkaun = ''; if (e.kod === 'USER_NOT_FOUND') { S.pemilik = ''; simpan(); } kunciApp(); }
      else notaAkaun = e.kod === 'TIADA_INTERNET' ? 'Tiada internet. Akan disamakan kemudian.' : 'Belum dapat disamakan. Akan dicuba semula.';
      return false;
    } finally { sedangSama = null; paparAkaun(); if (notaAkaun === 'Data sudah disamakan') semakUbah(); }
  })();
}
function semakUbah() { if (akaun() && !jamSama && !sedangSama && cap(dataSama()) !== capAwan) jamSama = setTimeout(samaSekarang, 2500); }
bilaSimpan = semakUbah;
addEventListener('online', samaSekarang);
document.addEventListener('visibilitychange', () => { if (document.hidden ? jamSama : Date.now() - masaSama > 15000) samaSekarang(); });
setInterval(() => { if (!document.hidden) samaSekarang(); }, 3e5);

function paparAkaun() {
  const a = akaun(); if (!a) return;
  $('kNama').textContent = a.nama || a.emel; $('kEmel').textContent = $('pfEmel').textContent = a.emel; $('kNota').textContent = k(notaAkaun || 'Data sudah disamakan');
}
function mesejProfil(teks, ralat = false) { $('pfMesej').textContent = teks ? k(teks) : ''; $('pfMesej').classList.toggle('ralat', ralat); }
const namaBaharu = () => { const n = $('pfNama').value.trim(); return n !== (akaun()?.nama ?? '') && n; };
let simpanNama = false;
const semakNama = () => { $('pfSimpan').disabled = simpanNama || namaBaharu() === false; };
$('bukaProfil').onclick = () => { $('pfNama').value = akaun().nama; mesejProfil(''); semakNama(); buka('profil'); };
$('pfNama').oninput = () => { mesejProfil(''); semakNama(); };
$('pfBorang').onsubmit = async e => {
  e.preventDefault(); const nama = namaBaharu(), siapa = akaun(); if (simpanNama || nama === false) return;
  if (!nama) { mesejProfil('Isi username dahulu.', true); $('pfNama').focus(); return; }
  simpanNama = $('pfNama').readOnly = true; semakNama(); mesejProfil('Tunggu sebentar\u2026');
  try { await tukarNama(nama); if (akaun() === siapa) { mesejProfil('Nama sudah disimpan.'); $('pfNama').blur(); } }
  catch (x) { if (akaun() === siapa) { mesejProfil(RALAT[x.kod] ?? 'Tidak berjaya. Cuba lagi sebentar.', true); if (sesiMati(x)) samaSekarang(); } }
  finally { simpanNama = $('pfNama').readOnly = false; semakNama(); paparAkaun(); }
};
$('pfKata').onclick = () => bukaAkaun('tukar'); $('pfPadam').onclick = () => bukaAkaun('padam');
$('pfKeluar').onclick = () => helaian(k('Log keluar?'), [['Log keluar', logKeluar], ['Batal', () => {}]], k('Penanda kekal dalam akaun, tetapi dibuang daripada peranti ini.'));
const kosongkan = () => { S.tanda = []; S.buang = {}; S.akhir = null; S.masaTetapan = 0; S.pemilik = ''; };
async function logKeluar() {
  if (sedangSama) await sedangSama;
  // Pastikan semuanya sudah sampai ke akaun sebelum dibuang daripada peranti.
  if (!await samaSekarang()) { helaian(k('Belum log keluar'), [['Cuba lagi', logKeluar], ['Batal', () => {}]], k('Data terbaru belum sampai ke akaun. Semak internet supaya tiada penanda hilang.')); return; }
  clearTimeout(jamSama); jamSama = 0; lupakan(); kosongkan(); simpan(); letakPenanda(); paparTanda(); paparAkaun(); kunciApp();
}

// Ayat di ruang mula bertukar setiap tiga kali log masuk dengan akaun yang sama pada peranti ini.
const AJAK = [['Tiga jalan, satu arah pulang.', 'Hati kamu mahu mula dari mana?'], ['Pintu sudah terbuka.', 'Masuklah dari mana-mana.'], ['Kamu kembali lagi.', 'Ke mana hati membawamu hari ini?']];
let kiraMasuk = {}; try { kiraMasuk = JSON.parse(localStorage.getItem('pulang-masuk')) ?? {}; } catch {}
function tambahMasuk(uid) { kiraMasuk[uid] = (kiraMasuk[uid] || 0) + 1; try { localStorage.setItem('pulang-masuk', JSON.stringify(kiraMasuk)); } catch {} paparAjak(); }
function paparAjak() {
  const ayat = AJAK[Math.floor(Math.max(0, (kiraMasuk[akaun()?.uid] || 0) - 1) / 3) % AJAK.length];
  [...$('ajak').children].forEach((e, i) => { e.dataset.teks = ayat[i]; e.textContent = k(ayat[i]); });
}

const MOD = {
  masuk: ['Selamat pulang', 'Log masuk', 'Belum ada akaun? Daftar', 'daftar'], daftar: ['Mari pulang', 'Daftar', 'Sudah ada akaun? Log masuk', 'masuk'],
  lupa: ['Lupa kata laluan', 'Hantar pautan', 'Kembali ke log masuk', 'masuk'], padam: ['Padam akaun', 'Padam akaun selamanya', '', ''],
  tukar: ['Tukar kata laluan', 'Simpan', '', ''],
};
const RALAT = {
  EMAIL_EXISTS: 'Emel ini sudah didaftarkan. Cuba log masuk.', INVALID_LOGIN_CREDENTIALS: 'Emel atau kata laluan salah.', INVALID_PASSWORD: 'Emel atau kata laluan salah.', EMAIL_NOT_FOUND: 'Emel atau kata laluan salah.',
  INVALID_EMAIL: 'Semak semula alamat emel.', WEAK_PASSWORD: 'Kata laluan perlu sekurang-kurangnya 8 aksara.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Terlalu banyak percubaan. Cuba sebentar lagi.', USER_DISABLED: 'Akaun ini telah dimatikan.', TIADA_INTERNET: 'Tiada internet. Semak sambungan dan cuba lagi.',
};
let mod = 'masuk';
function nampak(ya) {
  const i = $('aKata'), a = i.selectionStart, z = i.selectionEnd;
  i.type = $('aBaru').type = ya ? 'text' : 'password'; $('aNampak').textContent = k(ya ? 'Sembunyi' : 'Tunjuk');
  if (document.activeElement === i) i.setSelectionRange(a, z);
}
$('aNampak').onpointerdown = e => e.preventDefault(); // Papan kekunci telefon kekal terbuka.
$('aNampak').onclick = () => nampak($('aKata').type === 'password');
function rupaAkaun(m) {
  mod = m; const [tajuk, hantar, tukar] = MOD[m];
  $('aTajuk').textContent = k(tajuk); $('aHantar').textContent = k(hantar); $('aTukar').textContent = k(tukar); $('aTukar').hidden = !tukar;
  $('aNamaBaris').hidden = $('aNotis').hidden = m !== 'daftar'; $('aEmelBaris').hidden = m === 'padam' || m === 'tukar'; $('aBaruBaris').hidden = m !== 'tukar'; $('aKataLabel').textContent = k(m === 'tukar' ? 'Kata laluan sekarang' : 'Kata laluan'); $('aKataBaris').hidden = m === 'lupa'; $('aLupa').hidden = m !== 'masuk';
  $('aKata').autocomplete = m === 'daftar' ? 'new-password' : 'current-password'; $('aKata').placeholder = m === 'daftar' ? k('Sekurang-kurangnya 8 aksara') : ''; $('aKata').value = $('aBaru').value = ''; $('aBaru').placeholder = k('Sekurang-kurangnya 8 aksara'); nampak(false); $('aNotis').open = false;
  $('aInfo').textContent = m === 'lupa' ? k('Kami hantar pautan ke emel kamu untuk buat kata laluan baharu.') : m === 'padam' ? k('Akaun dan semua data di dalamnya akan dipadam dan tidak boleh dikembalikan. Penanda pada peranti ini kekal. Masukkan kata laluan untuk teruskan.') : '';
  $('aInfo').hidden = !$('aInfo').textContent; $('aRalat').textContent = '';
}
// Permintaan yang masih berjalan mengekalkan borangnya.
function bukaAkaun(m) { if (!$('aHantar').disabled) rupaAkaun(m); buka('akaun'); }
// App hanya boleh digunakan selepas log masuk. Sesi diingat, jadi ini tidak memerlukan internet setiap kali dibuka.
const belakang = ya => { for (const e of $('app').children) if (e.id !== 'akaun' && !['HEADER', 'DIALOG'].includes(e.tagName)) e.inert = ya; };
function kunciApp() {
  if (akaun() || wajib()) return;
  if ($('helaian').open) $('helaian').close();
  while (tutupAtas());
  if (history.state?.lapis) history.replaceState(null, '');
  if (P) henti();
  $('suratIsi').value = '';
  const a = $('akaun'), h = document.querySelector('header');
  a.classList.add('wajib'); a.style.top = h.offsetTop + h.offsetHeight + 'px'; a.hidden = false; belakang(true); rupaAkaun('masuk'); pilihBahasa();
}
function bukaKunci() { const a = $('akaun'); a.hidden = true; a.classList.remove('wajib'); a.style.top = ''; belakang(false); }
const pilihBahasa = () => document.querySelectorAll('[data-bahasa]').forEach(b => b.setAttribute('aria-pressed', b.dataset.bahasa === S.bahasa));
document.querySelectorAll('[data-bahasa]').forEach(b => b.onclick = () => {
  if ($('aHantar').disabled) return;
  // Bahasa di skrin ini tidak dikira sebagai perubahan tetapan, supaya ia tidak menindih tetapan dalam akaun.
  const masa = S.masaTetapan, kata = $('aKata').value;
  $('bahasa').value = b.dataset.bahasa; $('bahasa').onchange(); S.masaTetapan = masa; simpan(); rupaAkaun(mod); $('aKata').value = kata; pilihBahasa();
});
$('aTukar').onclick = () => rupaAkaun(MOD[mod][3]); $('aLupa').onclick = () => rupaAkaun('lupa');
$('aBorang').onsubmit = async e => {
  e.preventDefault(); if ($('aHantar').disabled) return;
  const m = mod, nama = $('aNama').value.trim(), emel = $('aEmel').value.trim(), kata = $('aKata').value, baharu = $('aBaru').value, salah = t => { $('aRalat').textContent = k(t); };
  $('aRalat').textContent = '';
  if (m === 'daftar' && !nama) { salah('Isi username dahulu.'); $('aNama').focus(); return; }
  if (m !== 'padam' && m !== 'tukar' && !/^\S+@\S+\.\S+$/.test(emel)) { salah(RALAT.INVALID_EMAIL); $('aEmel').focus(); return; }
  if (m !== 'lupa' && (m === 'daftar' ? kata.length < 8 : !kata)) { salah(m === 'daftar' ? RALAT.WEAK_PASSWORD : 'Isi kata laluan dahulu.'); $('aKata').focus(); return; }
  if (m === 'tukar' && baharu.length < 8) { salah(RALAT.WEAK_PASSWORD); $('aBaru').focus(); return; }
  $('aHantar').disabled = true; $('aHantar').textContent = k('Tunggu sebentar…');
  try {
    if (m === 'lupa') { await lupa(emel, S.bahasa); rupaAkaun('masuk'); $('aInfo').hidden = false; $('aInfo').textContent = k('Jika emel itu berdaftar, pautan sudah dihantar. Semak juga folder spam.'); return; }
    if (m === 'tukar') {
      if (sedangSama) await sedangSama; if (!akaun()) return; await tukarKata(kata, baharu); rupaAkaun('tukar');
      mesejProfil('Kata laluan sudah ditukar. Peranti lain perlu log masuk semula.'); if (!$('akaun').hidden) history.back(); return;
    }
    if (m === 'padam') { if (sedangSama) await sedangSama; await padam(kata); S.pemilik = ''; simpan(); }
    else {
      const a = m === 'daftar' ? await daftar(nama, emel, kata) : await masuk(emel, kata);
      // Data akaun orang lain pada peranti ini tidak dicampur ke dalam akaun yang baru log masuk.
      if (S.pemilik && S.pemilik !== a.uid) kosongkan();
      S.pemilik = a.uid; simpan(); tambahMasuk(a.uid); samaSekarang();
    }
    $('aKata').value = ''; nampak(false); paparAkaun();
    if (!akaun()) { kunciApp(); return; }
    const tempat = m === 'masuk' && wajib() && { logo: $('aLogo').getBoundingClientRect(), tajuk: $('aTajuk').getBoundingClientRect(), huruf: ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'lineHeight', 'letterSpacing'].map(x => [x, getComputedStyle($('aTajuk'))[x]]) };
    paparHalaman('mula'); bukaKunci(); if (m === 'daftar') mulaSalam(nama); else if (tempat) sambutPulang(akaun().nama, tempat);
  } catch (x) { salah(m === 'tukar' && /^INVALID_(LOGIN_CREDENTIALS|PASSWORD)$/.test(x.kod) ? 'Kata laluan sekarang salah.' : RALAT[x.kod] ?? 'Tidak berjaya. Cuba lagi sebentar.'); if (mod === m) $('aKata').value = m === 'daftar' ? kata : ''; }
  finally { $('aHantar').disabled = false; $('aHantar').textContent = k(MOD[mod][1]); }
};

// ---------- Surat kepada pembangun ----------
// Draf kekal sehingga dihantar, log keluar, atau halaman dimuat semula.
function suratBaharu() { $('suratBorang').hidden = false; $('suratSiap').hidden = true; $('suratRalat').textContent = ''; const a = akaun(); $('suratDari').textContent = a ? `${k('Daripada')}, ${a.nama || a.emel}` : ''; }
$('bukaTentang').onclick = () => buka('tentang');
$('bukaSurat').onclick = () => { if (!$('suratHantar').disabled) suratBaharu(); buka('surat'); };
$('suratLagi').onclick = () => { suratBaharu(); $('suratIsi').focus(); };
$('suratBorang').onsubmit = async e => {
  e.preventDefault(); const b = $('suratHantar'), isi = $('suratIsi').value.trim(), siapa = akaun(); if (b.disabled) return;
  $('suratRalat').textContent = '';
  if (!isi) { $('suratRalat').textContent = k('Suratnya masih kosong.'); $('suratIsi').focus(); return; }
  b.disabled = $('suratIsi').readOnly = true; b.textContent = k('Tunggu sebentar\u2026');
  try { await titipSurat(isi); if (akaun() === siapa) { $('suratIsi').value = ''; $('suratBorang').hidden = true; $('suratSiap').hidden = false; $('suratLagi').focus({ preventScroll: true }); } }
  catch (x) { if (akaun() === siapa) $('suratRalat').textContent = k(RALAT[x.kod] ?? 'Tidak berjaya. Cuba lagi sebentar.'); }
  finally { b.disabled = $('suratIsi').readOnly = false; b.textContent = k('Terbangkan surat'); }
};

// ---------- Sambutan selepas log masuk: hanya nama yang muncul ----------
let sambutJalan = false;
function sambutPulang(nama, { logo, tajuk, huruf }) {
  if (tenang() || sambutJalan || !nama) return;
  const e = $('pulang'), teks = $('pulangTeks');
  sambutJalan = true; document.activeElement?.blur(); e.hidden = false;
  for (const [x, nilai] of huruf) teks.style[x] = nilai;
  $('pulangLogo').style.left = logo.left + 'px'; $('pulangLogo').style.top = logo.top + 'px';
  teks.style.left = tajuk.left + 'px'; teks.style.top = tajuk.top + 'px'; teks.style.right = innerWidth - tajuk.right + 'px';
  $('pulangSalam').textContent = k('Selamat pulang') + ','; $('pulangNama').textContent = nama;
  $('pulangNama').animate([{ opacity: 0 }, { opacity: 1 }], { delay: 200, duration: 800, easing: 'ease-out', fill: 'both' });
  let jam = 0, tutupJalan = false;
  const tutup = () => {
    if (tutupJalan) return; tutupJalan = true; clearTimeout(jam);
    e.style.pointerEvents = 'none'; removeEventListener('keydown', kekunci, true);
    const a = e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-in-out', fill: 'both' });
    a.finished.catch(() => {}).then(() => { e.hidden = true; e.style.pointerEvents = ''; e.getAnimations({ subtree: true }).forEach(g => g.cancel()); a.cancel(); sambutJalan = false; });
  };
  const kekunci = a => { if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(a.key) || a.ctrlKey || a.altKey || a.metaKey) return; a.preventDefault(); a.stopImmediatePropagation(); if (!a.repeat) tutup(); };
  e.onclick = tutup; addEventListener('keydown', kekunci, true); jam = setTimeout(tutup, 2100);
}

// ---------- Salam: sambutan selepas daftar, berakhir dengan nama app ----------
const SALAM = [[['Duduklah sebentar.', 'Jauh juga kita berjalan.']],
  [['Ada penat', 'yang tidak hilang oleh tidur.', 'Ada sunyi', 'yang tidak reda oleh ramai.'], ['Kita mencari ke sana, ke sini,', 'sedang Dia lebih dekat', 'daripada urat leher kita sendiri.']],
  [['Mungkin hati ini tidak rosak.', 'Ia cuma rindu', 'kepada Yang menciptakannya.'], ['Seperti burung pada waktu senja,', 'yang tahu arah pulang', 'walau langit kian gelap.']],
  [['Maka datanglah seadanya,', 'dengan langkah yang perlahan,', 'dengan doa yang belum pandai disusun.'], ['Pintu taubat masih terbuka.']]];
let jamSalam = 0, salamKe = -1, salamX = 0, siapTaip = null;
const salamAkhir = SALAM.length - 1, tenang = () => !S.animasi || matchMedia('(prefers-reduced-motion: reduce)').matches;
function paparSalam(n) {
  if (n === salamKe || !$('sIsi').children[n]) return;
  salamKe = n; [...$('sIsi').children].forEach((e, j) => e.classList.toggle('kini', j === n)); $('sIsi').children[n].classList.add('tampil'); $('sIsi').children[n].scrollTop = 0;
  [...$('sTitik').children].forEach((e, j) => e.classList.toggle('kini', j === n));
  if (n === salamAkhir && !siapTaip) taipSalam();
}
// Baris terakhir ditaip selepas semua ayat surat timbul.
function taipSalam() {
  const NAMA = 'pulanglah, hati', [nampak, kursor, belum] = $('sAkhir').children;
  const tulis = j => { nampak.textContent = NAMA.slice(0, j); belum.textContent = NAMA.slice(j); kursor.classList.toggle('hilang', j >= NAMA.length); jamSalam = j < NAMA.length ? setTimeout(tulis, rentak(j) * 2.3 + (NAMA[j - 1] === ',' ? 800 : 0), j + 1) : 0; };
  siapTaip = () => { clearTimeout(jamSalam); tulis(NAMA.length); };
  if (tenang()) siapTaip(); else jamSalam = setTimeout(tulis, SALAM[salamAkhir].flat().length * 550 + 1500, 0);
}
function mulaSalam(nama) {
  $('sIsi').replaceChildren(...SALAM.map((rangkap, n) => {
    const m = buat('section'); let i = 0; const ikut = e => { e.style.setProperty('--i', i++); return e; };
    if (tenang()) m.className = 'semua';
    if (!n) m.append(ikut(buat('h2', '', 'Salam, ' + nama)));
    for (const r of rangkap) { const p = buat('p'); p.append(...r.map(b => ikut(buat('span', '', k(b))))); m.append(p); }
    if (n === salamAkhir) { const a = buat('div'); a.id = 'sAkhir'; a.setAttribute('role', 'img'); a.setAttribute('aria-label', 'pulanglah, hati'); a.append(buat('span'), buat('i', 'hilang'), buat('span', '', 'pulanglah, hati')); m.append(a); }
    return m;
  }));
  $('sTitik').replaceChildren(...SALAM.map(() => buat('i')));
  salamKe = -1; siapTaip = null; $('salam').showModal(); paparSalam(0); $('sIsi').focus({ preventScroll: true });
}
const keSalam = n => paparSalam(Math.max(0, Math.min(salamAkhir, n)));
function terusSalam() {
  if (salamKe < salamAkhir) keSalam(salamKe + 1);
  // Ketikan pertama di muka akhir menyiapkan tulisan; yang berikutnya menutup surat.
  else if (siapTaip && jamSalam) { $('sIsi').children[salamAkhir].classList.add('semua'); siapTaip(); }
  else $('salam').close();
}
$('salam').onpointerdown = e => { salamX = e.clientX; };
// Leret ke kiri atau kanan juga menukar muka, dengan jari atau tetikus.
$('salam').onclick = e => { if (e.target === $('sLangkau')) { $('salam').close(); return; } if (e.detail && e.clientX - salamX > 45) keSalam(salamKe - 1); else terusSalam(); };
let sentuhS = null;
$('salam').addEventListener('touchstart', e => { sentuhS = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
$('salam').addEventListener('touchend', e => {
  if (!sentuhS) return; const x = e.changedTouches[0].clientX - sentuhS.clientX, y = e.changedTouches[0].clientY - sentuhS.clientY; sentuhS = null;
  // Klik yang menyusul leretan dihalang supaya muka tidak bertukar dua kali.
  if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y)) { if (e.cancelable) e.preventDefault(); if (x > 0) keSalam(salamKe - 1); else terusSalam(); }
});
$('salam').onkeydown = e => {
  e.stopPropagation(); if (e.target === $('sLangkau') || !['ArrowRight', 'ArrowLeft', 'Enter', ' '].includes(e.key)) return;
  e.preventDefault(); if (e.repeat) return;
  if (e.key === 'ArrowLeft') keSalam(salamKe - 1); else if (e.key !== 'ArrowRight' || salamKe < salamAkhir) terusSalam();
};
$('salam').onclose = () => { clearTimeout(jamSalam); jamSalam = 0; if (!$('tetapan').hidden) history.back(); };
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

paparTema(); paparAjak(); paparBahasa(); paparHalaman(S.hal); muatSenarai(); kunciApp(); intro(); samaSekarang();
// Kanvas tidak menunggu fon sendiri; lukis semula selepas fon sedia.
Promise.all(Object.values(FON).map((f, i) => document.fonts.load(`${i === 1 ? 'italic ' : ''}30px ${f}`, i ? 'a' : '\u0628'))).then(lukis, () => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
