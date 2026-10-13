import { getUnfitReasons, calculateStatus } from '../src/pages/fittowork/unfitReasons.js';

let pass = 0, fail = 0;
const check = (name, actual, expected) => {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; console.log(`  PASS  ${name}`); }
  else { fail++; console.log(`  FAIL  ${name}\n        expected ${e}\n        actual   ${a}`); }
};

// Baseline: semua vital normal
const normalVitals = {
  tekanan_darah: '120/80', nadi: '78', suhu: '36.5', spo2: '98', romberg_test: 'Negatif',
};

console.log('=== Aturan BARU: Penyakit Sekarang & Riwayat Penyakit kosong -> UNFIT ===');
check('keduanya kosong ("")',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '', riwayat_penyakit: '' }),
  ['penyakit_riwayat_kosong']);
check('keduanya kosong (whitespace)',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '   ', riwayat_penyakit: '\t' }),
  ['penyakit_riwayat_kosong']);
check('keduanya kosong -> status UNFIT',
  calculateStatus({ ...normalVitals, penyakit_sekarang: '', riwayat_penyakit: '' }),
  'UNFIT');

console.log('=== "-", "Tidak ada", "nihil" dianggap TERISI (bukan kosong mutlak) ===');
check('penyakit="-", riwayat="-"',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: '-' }),
  []);
check('penyakit="-", riwayat="Tidak ada"',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: 'Tidak ada' }),
  []);
check('penyakit="Tidak ada", riwayat="nihil"',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: 'Tidak ada', riwayat_penyakit: 'nihil' }),
  []);
check('keduanya "-" -> status FIT',
  calculateStatus({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: '-' }),
  'FIT');

console.log('=== Salah satu kosong -> aturan baru TIDAK berlaku ===');
check('penyakit="" tapi riwayat="-" (terisi)',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '', riwayat_penyakit: '-' }),
  []);
check('penyakit="-" tapi riwayat="" (kosong)',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: '' }),
  []);

console.log('=== Aturan LAMA tidak berubah ===');
check('penyakit terisi keluhan -> UNFIT (rule 6)',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: 'Demam', riwayat_penyakit: '-' }),
  ['penyakit_sekarang']);
check('riwayat Epilepsi -> UNFIT (rule 7)',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: 'Epilepsi' }),
  ['riwayat_penyakit']);
check('riwayat Jantung -> UNFIT (rule 7)',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: 'ada riwayat jantung' }),
  ['riwayat_penyakit']);
check('riwayat Vertigo -> UNFIT (rule 7)',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: 'Vertigo' }),
  ['riwayat_penyakit']);
check('riwayat "Maag" (bukan 3 kata kunci) -> tetap FIT',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: 'Maag' }),
  []);
check('vital normal + penyakit "-" + riwayat "-" -> FIT',
  calculateStatus({ ...normalVitals, penyakit_sekarang: '-', riwayat_penyakit: '-' }),
  'FIT');

console.log('=== Gabungan: vital bermasalah + kedua field kosong ===');
check('TD tinggi + kedua kosong',
  getUnfitReasons({ ...normalVitals, tekanan_darah: '160/100', penyakit_sekarang: '', riwayat_penyakit: '' }),
  ['tekanan_darah', 'penyakit_riwayat_kosong']);

console.log('=== Form kosong total (EMPTY_FORM) ===');
check('semua field kosong',
  getUnfitReasons({ status_kondisi: 'UNFIT', tekanan_darah: '', nadi: '', suhu: '', spo2: '', romberg_test: 'Negatif', penyakit_sekarang: '', riwayat_penyakit: '', petugas_medis: '', submitted_at: '' }),
  ['tekanan_darah', 'suhu', 'nadi', 'spo2', 'penyakit_riwayat_kosong']);

console.log('=== Bentuk baris Rekap (null) ===');
check('null/null -> kosong',
  getUnfitReasons({ ...normalVitals, penyakit_sekarang: null, riwayat_penyakit: null }),
  ['penyakit_riwayat_kosong']);
check('undefined/undefined -> kosong',
  getUnfitReasons({ ...normalVitals }),
  ['penyakit_riwayat_kosong']);

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
