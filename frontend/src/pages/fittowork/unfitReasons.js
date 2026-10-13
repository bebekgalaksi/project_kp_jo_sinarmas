// ── Sumber kebenaran tunggal status FIT/UNFIT ────────────────────────────────
// Menggantikan calculateStatus lokal di DataKesehatanPage agar daftar LENGKAP
// variabel penyebab UNFIT bisa ditandai secara visual (form & modal Rekap).
// Ambang batas di bawah disalin persis dari logika lama — JANGAN diubah.

// Aman untuk bentuk form (string) maupun baris Rekap (angka/boolean/null).
const safeStr = (val) => (val === null || val === undefined ? '' : String(val));

// ISBLANK: kosong, '-', 'tidak ada', 'tidak', 'nihil', 'none', 'n/a', 'na'.
const isBlank = (val) => {
  const s = safeStr(val).trim().toLowerCase();
  return (
    s === '' ||
    s === '-' ||
    s === 'tidak ada' ||
    s === 'tidak' ||
    s === 'nihil' ||
    s === 'none' ||
    s === 'n/a' ||
    s === 'na'
  );
};

// Kosong mutlak: hanya string kosong / whitespace saja.
// Berbeda dari isBlank: '-', 'Tidak ada', 'nihil', dll dianggap TERISI.
const isEmptyStrict = (val) => safeStr(val).trim() === '';

// Kembalikan daftar key field yang menyebabkan status UNFIT,
// berurutan sesuai urutan pemeriksaan:
// tekanan_darah, romberg_test, suhu, nadi, spo2, penyakit_sekarang,
// riwayat_penyakit, penyakit_riwayat_kosong.
export const getUnfitReasons = (form) => {
  const reasons = [];
  if (!form || typeof form !== 'object') return reasons;

  try {
    // 1. Tekanan Darah (Sys: 100-140, Dia: 60-90) — format "SYS/DIA"
    const tdParts = safeStr(form.tekanan_darah).trim().split('/');
    if (tdParts.length !== 2) {
      reasons.push('tekanan_darah');
    } else {
      const sys = parseInt(tdParts[0], 10);
      const dia = parseInt(tdParts[1], 10);
      if (isNaN(sys) || isNaN(dia) || sys < 100 || sys > 140 || dia < 60 || dia > 90) {
        reasons.push('tekanan_darah');
      }
    }

    // 2. Romberg Test (backend bisa boolean: true=Positif, false=Negatif)
    const romberg = typeof form.romberg_test === 'boolean'
      ? (form.romberg_test ? 'Positif' : 'Negatif')
      : safeStr(form.romberg_test).trim();
    if (romberg && romberg !== 'Negatif') {
      reasons.push('romberg_test');
    }

    // 3. Suhu (36 - 37.5)
    const suhu = parseFloat(form.suhu);
    if (isNaN(suhu) || suhu < 36 || suhu > 37.5) {
      reasons.push('suhu');
    }

    // 4. Nadi (60 - 90)
    const nadi = parseInt(form.nadi, 10);
    if (isNaN(nadi) || nadi < 60 || nadi > 90) {
      reasons.push('nadi');
    }

    // 5. SpO2 (>= 96)
    const spo2 = parseInt(form.spo2, 10);
    if (isNaN(spo2) || spo2 < 96) {
      reasons.push('spo2');
    }

    // 6. Penyakit Sekarang (ISBLANK)
    if (!isBlank(form.penyakit_sekarang)) {
      reasons.push('penyakit_sekarang');
    }

    // 7. Riwayat Penyakit (UNFIT jika ada Epilepsi, Vertigo, atau Jantung)
    const riwayat = safeStr(form.riwayat_penyakit).toLowerCase();
    if (riwayat && ['epilepsi', 'vertigo', 'jantung'].some((keyword) => riwayat.includes(keyword))) {
      reasons.push('riwayat_penyakit');
    }

    // 8. Penyakit Sekarang & Riwayat Penyakit Dahulu sama-sama kosong (tidak diisi).
    // Pemeriksaan dianggap tidak lengkap -> UNFIT. Berbeda dengan aturan 6/7 yang
    // memakai isBlank: di sini hanya kosong mutlak ('', whitespace) yang dihitung,
    // sedangkan '-', 'Tidak ada', 'nihil', dll dianggap sudah diisi.
    if (isEmptyStrict(form.penyakit_sekarang) && isEmptyStrict(form.riwayat_penyakit)) {
      reasons.push('penyakit_riwayat_kosong');
    }
  } catch {
    // Nilai tidak terduga: jangan crash. Perlakukan seperti data gagal validasi.
    if (reasons.length === 0) reasons.push('tekanan_darah');
  }

  return reasons;
};

export const calculateStatus = (form) => (getUnfitReasons(form).length > 0 ? 'UNFIT' : 'FIT');
