// Akaun dan penyamaan data melalui Firebase (REST, tanpa pustaka).
// KUNCI ini memang awam; data dilindungi oleh log masuk dan peraturan Firestore.
const KUNCI = 'AIzaSyBA8kdGaQ6T2F1VVvkxmF6VWLgkI4YH12c';
const AUTH = 'https://identitytoolkit.googleapis.com/v1/accounts:';
const TOKEN = 'https://securetoken.googleapis.com/v1/token';
const DATA = 'https://firestore.googleapis.com/v1/projects/pulanglah-hati/databases/(default)/documents/pengguna/';
const SURAT = DATA.replace('pengguna/', 'surat');
const SIMPANAN = 'pulang-akaun';

export class Ralat extends Error { constructor(kod, status) { super(kod); this.kod = kod; this.status = status; } }

let sesi = null, token = '', tamat = 0;
try { const x = JSON.parse(localStorage.getItem(SIMPANAN)); if (x?.uid && x.segar) sesi = x; } catch {}
const simpanSesi = () => { try { if (sesi) localStorage.setItem(SIMPANAN, JSON.stringify(sesi)); else localStorage.removeItem(SIMPANAN); } catch {} };
export const akaun = () => sesi;
export function lupakan() { sesi = null; token = ''; tamat = 0; simpanSesi(); }

async function hantar(url, pilihan) {
  let r;
  try { r = await fetch(url, pilihan); } catch { throw new Ralat('TIADA_INTERNET', 0); }
  const isi = await r.json().catch(() => ({}));
  // "WEAK_PASSWORD : Password should be..." -> "WEAK_PASSWORD"
  if (!r.ok) { const x = new Ralat(String(isi.error?.message ?? r.status).split(' : ')[0], r.status); if (r.status === 401 || sesiMati(x)) token = ''; throw x; }
  return isi;
}
const auth = (apa, badan, bahasa) => hantar(`${AUTH}${apa}?key=${KUNCI}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(bahasa && { 'X-Firebase-Locale': bahasa }) }, body: JSON.stringify(badan) });
function terima(r, nama) {
  token = r.idToken; tamat = Date.now() + (Number(r.expiresIn) || 3600) * 1000 - 60000;
  sesi = { uid: r.localId, emel: r.email, nama: nama ?? r.displayName ?? '', segar: r.refreshToken }; simpanSesi(); return sesi;
}
export async function daftar(nama, emel, kata) {
  const r = await auth('signUp', { email: emel, password: kata, returnSecureToken: true }); terima(r, nama);
  // Akaun sudah wujud pada tahap ini; nama yang gagal disimpan tidak patut menghalang pengguna.
  try { await auth('update', { idToken: token, displayName: nama }); } catch {}
  return sesi;
}
export const masuk = async (emel, kata) => terima(await auth('signInWithPassword', { email: emel, password: kata, returnSecureToken: true }));
export const lupa = (emel, bahasa) => auth('sendOobCode', { requestType: 'PASSWORD_RESET', email: emel }, bahasa);

function namaToken(t) {
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))).name ?? ''; } catch { return ''; }
}
async function ambilToken() {
  if (token && Date.now() < tamat) return token;
  const s = sesi, r = await hantar(`${TOKEN}?key=${KUNCI}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: s.segar }) });
  if (sesi !== s) throw new Ralat('AKAUN_BERTUKAR', 0);
  token = r.id_token; tamat = Date.now() + Number(r.expires_in) * 1000 - 60000;
  // Token baharu membawa nama terkini, jadi nama yang ditukar di peranti lain sampai ke sini.
  sesi.segar = r.refresh_token; sesi.nama = namaToken(token) || sesi.nama; simpanSesi();
  return token;
}
// Sesi tidak sah lagi: akaun dipadam, dimatikan, atau kata laluan ditukar di tempat lain.
export const sesiMati = e => /^(TOKEN_EXPIRED|USER_NOT_FOUND|USER_DISABLED|INVALID_REFRESH_TOKEN|INVALID_ID_TOKEN)$/.test(e.kod);

// Memerlukan kata laluan semula, supaya orang lain yang memegang peranti ini tidak boleh memadam akaun.
export async function padam(kata) {
  await masuk(sesi.emel, kata);
  await hantar(DATA + sesi.uid, { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
  await auth('delete', { idToken: token }); lupakan();
}

export async function tukarNama(nama) {
  const s = sesi, t = await ambilToken(); await auth('update', { idToken: t, displayName: nama });
  if (sesi !== s) throw new Ralat('AKAUN_BERTUKAR', 0);
  s.nama = nama; simpanSesi();
}
// Firebase membatalkan sesi di peranti lain apabila kata laluan ditukar; token baharu di sini menggantikan yang lama.
export async function tukarKata(lama, baharu) {
  await masuk(sesi.emel, lama);
  terima(await auth('update', { idToken: token, password: baharu, returnSecureToken: true }), sesi.nama);
}

// Surat kepada pembangun. Peraturan Firestore hanya membenarkan ia ditulis; penghantar lain tidak boleh membacanya.
export async function titipSurat(isi) {
  const s = sesi, t = await ambilToken(), masa = new Date().toISOString(); if (sesi !== s) throw new Ralat('AKAUN_BERTUKAR', 0);
  const teks = x => ({ stringValue: x });
  await hantar(`${SURAT}?documentId=${masa.replace(/[:.]/g, '-')}-${crypto.randomUUID().slice(0, 4)}`, { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { uid: teks(s.uid), nama: teks(s.nama || ''), emel: teks(s.emel), isi: teks(isi), apl: teks('web'), masa: { timestampValue: masa } } }) });
}

// ---------- Gabungan ----------
// Setiap penanda: versi terbaharu menang. `buang` mengingati yang dipadam supaya ia tidak muncul semula dari peranti lain.
// `b` ialah data akaun; ia menang jika seri supaya semua peranti sampai kepada keputusan yang sama.
const baharu = (a, b) => !b ? a : !a || (b.masa || 0) >= (a.masa || 0) ? b : a;
export function gabung(a, b) {
  const buang = { ...a.buang }, m = new Map(a.tanda.map(t => [t.id, t]));
  for (const [id, masa] of Object.entries(b.buang ?? {})) buang[id] = Math.max(buang[id] ?? 0, Number(masa) || 0);
  for (const t of b.tanda ?? []) { const ada = m.get(t.id); if (!ada || t.masa > ada.masa || (t.masa === ada.masa && t.x !== null)) m.set(t.id, t); }
  return { v: 1, tanda: [...m.values()].filter(t => !(buang[t.id] >= t.masa)), buang, akhir: baharu(a.akhir, b.akhir) ?? null, tetapan: baharu(a.tetapan, b.tetapan) ?? null };
}
const susun = x => Array.isArray(x) ? x.map(susun) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(n => [n, susun(x[n])])) : x;
export const cap = d => JSON.stringify(susun({ ...d, tanda: [...d.tanda].sort((x, y) => x.id < y.id ? -1 : 1) }));

// Baca, gabung, tulis. Tulisan ditolak jika peranti lain sempat menulis dahulu; cuba semula dengan data baharu.
// `setempat()` dibaca selepas muat turun supaya perubahan yang dibuat semasa menunggu tidak hilang.
export async function samakan(setempat, rapi) {
  const s = sesi;
  for (let cuba = 0; ; cuba++) {
    const kepala = { Authorization: 'Bearer ' + await ambilToken() }; let awan = null, versi = '', setuju = Date.now();
    try {
      const d = await hantar(DATA + s.uid, { headers: kepala, cache: 'no-store' }); versi = d.updateTime; setuju = Number(d.fields.setuju?.integerValue) || setuju;
      try { awan = rapi(JSON.parse(d.fields.data.stringValue)); } catch {}
    } catch (e) { if (e.status !== 404) throw e; }
    if (sesi !== s) throw new Ralat('AKAUN_BERTUKAR', 0);
    const hasil = awan ? gabung(setempat(), awan) : setempat();
    if (awan && cap(awan) === cap(hasil)) return hasil;
    const syarat = versi ? 'currentDocument.updateTime=' + encodeURIComponent(versi) : 'currentDocument.exists=false';
    try {
      await hantar(`${DATA}${s.uid}?${syarat}`, { method: 'PATCH', headers: { ...kepala, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { data: { stringValue: JSON.stringify(hasil) }, setuju: { integerValue: String(setuju) } } }) });
      if (sesi !== s) throw new Ralat('AKAUN_BERTUKAR', 0);
      return hasil;
    } catch (e) { if (cuba >= 3 || ![400, 409, 412].includes(e.status)) throw e; }
  }
}
