// Rupa penanda dalam kotak 24 x 24. x, y ialah hujung yang menunjuk pada perkataan.
export const BENTUK = {
  kursor: { nama: 'Kursor', x: 4, y: 2, d: 'M4 2l15.5 11.2-6.9 1.1 3.9 7-3.1 1.6-3.8-7.1L4 20.6z' },
  jari: { nama: 'Jari', x: 10.9, y: 1, d: 'M9 2.9a1.9 1.9 0 0 1 3.8 0V10l5.2 1.2c1.4.3 2.2 1.5 2 2.9l-.9 5.3A3.2 3.2 0 0 1 16 22h-4.4c-1 0-1.9-.4-2.5-1.2L4.4 15c-.7-.9-.5-2 .3-2.6.8-.5 1.7-.4 2.4.2L9 14.2z' },
  reben: { nama: 'Reben', x: 12, y: 2, d: 'M6 2h12v20l-6-5-6 5z' },
  pin: { nama: 'Pin', x: 12, y: 22.5, d: 'M12 22.5C8 17 5 13.4 5 9a7 7 0 0 1 14 0c0 4.4-3 8-7 13.5zM12 6.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2z' },
  bintang: { nama: 'Bintang', x: 12, y: 1.8, d: 'M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 18l-6.3 3.4L7 14.3 1.8 9.3l7.1-.9z' },
  bulan: { nama: 'Bulan', x: 14.5, y: 2.2, d: 'M14.5 2.2A10 10 0 1 0 21.8 15 8.3 8.3 0 0 1 14.5 2.2z' },
  pelita: { nama: 'Pelita', x: 12, y: 1.5, d: 'M10 1.5h4v2.6h2.6l1.4 3H6l1.4-3H10zM7 8.6h10l1.6 8.6H5.4zM6.5 18.8h11v2.7h-11z' },
  hati: { nama: 'Hati', x: 12, y: 5.6, d: 'M12 21.5C5 16.3 2 12.9 2 8.6 2 5.4 4.4 3 7.4 3c1.9 0 3.6 1 4.6 2.6C13 4 14.7 3 16.6 3 19.6 3 22 5.4 22 8.6c0 4.3-3 7.7-10 12.9z' },
  burung: { nama: 'Burung', x: 1, y: 6.9, d: 'M1 6.9C4.4 6.2 9.4 6.8 11.9 11c4.8-.3 10.4 1.4 11.1 6.3-1.8-4-7.4-4.5-12.4-4C9.8 10.1 6 7.8 1 6.9z' },
  kucing: { nama: 'Kucing', x: 4, y: 3, d: 'M4 3l5 3.2a10.5 10.5 0 0 1 6 0L20 3v9.5a8 8 0 0 1-16 0zM8.8 11a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8zM15.2 11a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z' },
};
// "asal" dan "dakwat" ikut tema.
export const WARNA = {
  asal: ['Warna tema', 'var(--aksen-teks)'], merah: ['Merah', '#C2334D'], jingga: ['Jingga', '#DB7A22'], hijau: ['Hijau', '#2F8A5B'],
  biru: ['Biru', '#2F72BD'], ungu: ['Ungu', '#8257B0'], jambu: ['Merah jambu', '#D8659A'], dakwat: ['Dakwat', 'var(--tulis)'],
};
export function ikonTanda(t) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('ikonTanda');
  p.setAttribute('d', BENTUK[t.bentuk].d); p.setAttribute('fill-rule', 'evenodd'); s.style.fill = WARNA[t.warna][1];
  s.append(p); return s;
}
