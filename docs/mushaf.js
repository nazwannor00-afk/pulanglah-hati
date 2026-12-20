// Muka surat mushaf Madinah (604 muka, 15 baris). Setiap muka ada fon sendiri; setiap perkataan ialah satu glif.
const API = 'https://api.quran.com/api/v4', FON = 'https://verses.quran.foundation/fonts/quran/hafs/v1/woff2/p';
export const JUMLAH = 604;
export const angkaArab = n => String(n).replace(/\d/g, d => String.fromCharCode(0x660 + Number(d)));

async function ambilMuka(n) {
  const ayat = [];
  for (let h = 1; h;) {
    const r = await fetch(`${API}/verses/by_page/${n}?words=true&word_fields=code_v1,line_number,page_number&mushaf=2&per_page=50&page=${h}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); ayat.push(...j.verses); h = j.pagination.next_page;
  }
  return ayat;
}
// Baris kosong ialah tempat tajuk surah dan basmalah dalam mushaf cetak.
export function bentukBaris(n, ayat) {
  const bil = n < 3 ? 8 : 15, baris = Array(bil + 1).fill(null);
  for (const v of ayat) for (const w of v.words) {
    if (!w.code_v1 || w.page_number !== n || !(w.line_number >= 1 && w.line_number <= bil)) throw new Error('susun atur ' + v.verse_key);
    (baris[w.line_number] ??= { jenis: 'ayat', kata: [] }).kata.push({ g: w.code_v1, k: v.verse_key });
  }
  const isi = (garis, no) => {
    const perlu = no === 1 || no === 9 ? ['surah'] : ['surah', 'basmalah'];
    return garis.map((g, i) => { baris[g] = { jenis: perlu[i], no }; return perlu[i]; });
  };
  for (const v of ayat) if (v.verse_number === 1) {
    const no = parseInt(v.verse_key), mula = v.words[0].line_number, perlu = no === 1 || no === 9 ? ['surah'] : ['surah', 'basmalah'];
    // Dari bawah ke atas: basmalah tepat di atas ayat 1, tajuk di atasnya. Jika tidak muat, tajuk berada di muka sebelum.
    for (let g = mula - 1, i = perlu.length - 1; g >= 1 && i >= 0 && !baris[g]; g--, i--) baris[g] = { jenis: perlu[i], no };
  }
  const akhir = ayat[ayat.length - 1], kosong = [];
  for (let g = bil; g >= 1 && !baris[g]; g--) kosong.unshift(g);
  if (kosong.length) isi(kosong, parseInt(akhir.verse_key) + 1);
  const hasil = baris.slice(1);
  if (hasil.some(b => !b?.jenis || b.no > 114)) throw new Error('baris kosong di muka ' + n);
  return hasil;
}

const simpanan = new Map(), kanvas = document.createElement('canvas').getContext('2d');
async function muatFon(n) {
  const f = new FontFace('qcf' + n, `url(${FON}${n}.woff2)`); await f.load(); document.fonts.add(f); return f;
}
export function muatMuka(n) {
  if (simpanan.has(n)) return simpanan.get(n);
  const janji = Promise.all([ambilMuka(n), muatFon(n)]).then(([ayat, fon]) => {
    const baris = bentukBaris(n, ayat);
    kanvas.font = `100px qcf${n}`;
    for (const b of baris) if (b.kata) b.em = b.kata.reduce((j, w) => j + kanvas.measureText(w.g).width, 0) / 100;
    return { n, baris, fon, juz: ayat[0].juz_number, surah: parseInt(ayat[0].verse_key), semua: [...new Set(ayat.map(v => parseInt(v.verse_key)))], maks: Math.max(...baris.map(b => b.em ?? 0)) };
  });
  simpanan.set(n, janji);
  janji.catch(() => simpanan.delete(n));
  // Simpan sekitar 20 muka dalam memori; muka 1 kekal kerana basmalah menggunakan fonnya.
  if (simpanan.size > 20) { const lama = [...simpanan.keys()].find(x => x !== 1 && x !== n); simpanan.get(lama).then(d => document.fonts.delete(d.fon), () => {}); simpanan.delete(lama); }
  return janji;
}

const buat = (tag, kelas, teks) => { const e = document.createElement(tag); if (kelas) e.className = kelas; if (teks != null) e.textContent = teks; return e; };
// Ruang atas dan bawah fon Arab tidak sama, jadi tajuk diletak di tengah mengikut bentuk huruf sebenar (unit em).
const FON_TAJUK = "'Amiri Quran', 'Noto Naskh Arabic', 'Geeza Pro', serif";
function tajukSurah(teks) {
  const e = buat('div', 'garis tajukSurah'), s = buat('span'), i = buat('i', '', teks);
  kanvas.font = `100px ${FON_TAJUK}`;
  const m = kanvas.measureText(teks), atas = m.actualBoundingBoxAscent, bawah = m.actualBoundingBoxDescent;
  i.style.setProperty('--tinggi', (atas + bawah) / 100);
  i.style.setProperty('--alih', ((atas - bawah) - (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent)) / 200 + 'em');
  s.append(i); e.append(s); return e;
}
export async function lukisMuka(bekas, d, namaArab) {
  if (d.baris.some(b => b.jenis === 'surah')) await Promise.race([document.fonts.load("100px 'Amiri Quran'", '\u0633').catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  const basmalah = d.baris.some(b => b.jenis === 'basmalah') ? (await muatMuka(1)).baris.flatMap(b => b.kata ?? []).filter(w => w.k === '1:1').slice(0, 4) : [];
  bekas.replaceChildren(...d.baris.map(b => {
    if (b.jenis === 'surah') return tajukSurah('\u0633\u064f\u0648\u0631\u064e\u0629\u064f ' + namaArab(b.no));
    const e = buat('div', b.kata ? 'garis' : 'garis basmalah'), kata = b.kata ?? basmalah;
    e.style.fontFamily = 'qcf' + (b.kata ? d.n : 1);
    // Baris penuh dijajarkan ke kedua-dua tepi; baris pendek diletak di tengah seperti dalam mushaf.
    if (!b.kata || d.n < 3 || b.em < d.maks * .87) e.classList.add('tengah');
    e.append(...kata.map(w => { const s = buat('span', b.kata ? 'kata' : '', w.g); if (b.kata) s.dataset.k = w.k; return s; }));
    return e;
  }));
}
