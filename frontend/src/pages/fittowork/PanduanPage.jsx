import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Navbar from '../../components/Navbar';
import './PanduanPage.css';

// ── Clean SVG Icons (No Emojis) ──
function StethoscopeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
      <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
      <circle cx="20" cy="10" r="2" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function TableIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18" />
      <path d="M3 15h18" />
      <path d="M9 3v18" />
      <path d="M15 3v18" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
    </svg>
  );
}

export default function PanduanPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('ppk'); // 'ppk', 'ehfs', 'vendor'
  const [vendorSubTab, setVendorSubTab] = useState('pekerja'); // 'pekerja', 'antrean'
  const [previewImage, setPreviewImage] = useState(null);

  // Navigasi kembali dengan tombol ESC (Escape)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (previewImage) {
          setPreviewImage(null);
        } else {
          if (window.history.state && window.history.state.idx > 0) {
            navigate(-1);
          } else {
            navigate('/fittowork');
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, previewImage]);

  return (
    <div className="panduan-page-root">
      {/* ── Unified Navigation Header ── */}
      <Navbar activeModule="Fit to Work" />

      {/* ── Main Container ── */}
      <div className="doc-main-container">
        {/* Navigation Bar / Tombol Kembali & Indikator Shortcut ESC */}
        <div className="doc-top-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
          <button
            id="doc-back-btn"
            className="doc-btn-back"
            onClick={() => {
              if (window.history.state && window.history.state.idx > 0) {
                navigate(-1);
              } else {
                navigate('/fittowork');
              }
            }}
            title="Kembali ke halaman sebelumnya (Tekan ESC)"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            <span>Kembali</span>
            <kbd style={{ fontSize: '0.68rem', padding: '0.1rem 0.35rem', background: '#e2e8f0', borderRadius: '4px', color: '#475569', marginLeft: '0.25rem' }}>ESC</kbd>
          </button>

          <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Tekan <kbd style={{ fontSize: '0.7rem', padding: '0.15rem 0.4rem', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '4px', color: '#334155' }}>ESC</kbd> untuk kembali
          </span>
        </div>

        {/* Page Title & Subtitle */}
        <div className="doc-hero">
          <h1 className="doc-title">Panduan Penggunaan Sistem</h1>
          <p className="doc-subtitle">
            Tata laksana operasional pemeriksaan kesehatan kerja, pemantauan status FIT / UNFIT, dan standarisasi format spreadsheet vendor.
          </p>

          {/* Segmented Control Navigation */}
          <div className="doc-segmented-nav">
            <button
              className={`doc-seg-btn ${activeTab === 'ppk' ? 'active' : ''}`}
              onClick={() => setActiveTab('ppk')}
            >
              <StethoscopeIcon />
              <span>Petugas PPK (Klinik)</span>
            </button>

            <button
              className={`doc-seg-btn ${activeTab === 'ehfs' ? 'active' : ''}`}
              onClick={() => setActiveTab('ehfs')}
            >
              <ShieldIcon />
              <span>Pengawas EHFS</span>
            </button>

            <button
              className={`doc-seg-btn ${activeTab === 'vendor' ? 'active' : ''}`}
              onClick={() => setActiveTab('vendor')}
            >
              <TableIcon />
              <span>Panduan Excel Vendor</span>
            </button>
          </div>
        </div>

        {/* ── CONTENT AREA ── */}
        <div className="doc-content-body">

          {/* ══════════════════════════════════════════════════════════════════
              1. PETUGAS PPK (KLINIK)
              ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'ppk' && (
            <div className="doc-section-pane">
              <div className="doc-pane-header">
                <div>
                  <h2 className="doc-pane-title">Alur Kerja Pemeriksaan Kesehatan (PPK)</h2>
                  <p className="doc-pane-desc">
                    Langkah operasional tim medis klinik dalam melakukan skrining tanda vital pekerja harian sebelum shift.
                  </p>
                </div>
              </div>

              <div className="mint-steps">
                {/* Step 1 */}
                <div className="mint-step">
                  <div className="mint-step-badge">1</div>
                  <div className="mint-step-content">
                    <h3 className="mint-step-title">Pilih Pekerja di Antrean Harian</h3>
                    <p className="mint-step-text">
                      Buka menu <strong>Data Kesehatan Pekerja</strong>. Temukan nama pekerja yang hadir dengan status{' '}
                      <span className="badge-status-waiting">Menunggu Diperiksa</span>, lalu klik tombol{' '}
                      <span className="badge-btn-action">Input Kesehatan</span> pada baris pekerja tersebut.
                    </p>

                    <div
                      className="doc-figure"
                      onClick={() => setPreviewImage(`${import.meta.env.BASE_URL}panduan_shots/crop_ppk_antrean.png`)}
                      title="Klik untuk memperbesar"
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}panduan_shots/crop_ppk_antrean.png`}
                        alt="Tabel Antrean Kesehatan"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="mint-step">
                  <div className="mint-step-badge">2</div>
                  <div className="mint-step-content">
                    <h3 className="mint-step-title">Input Data Tanda Vital</h3>
                    <p className="mint-step-text">
                      Masukkan hasil pengukuran vital: Tekanan Darah, Nadi, Suhu Tubuh, SpO2, Romberg Test, serta keluhan pekerja (jika ada).
                    </p>

                    <div className="doc-callout callout-blue">
                      <InfoIcon />
                      <div>
                        <strong>Kalkulasi Otomatis:</strong> Sistem secara otomatis mengevaluasi parameter medis dan menetapkan status <strong>FIT</strong> atau <strong>UNFIT</strong> secara real-time.
                      </div>
                    </div>

                    <div
                      className="doc-figure figure-modal"
                      onClick={() => setPreviewImage(`${import.meta.env.BASE_URL}panduan_shots/crop_ppk_modal_skrining.png`)}
                      title="Klik untuk memperbesar"
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}panduan_shots/crop_ppk_modal_skrining.png`}
                        alt="Form Input Vital Medis"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="mint-step">
                  <div className="mint-step-badge">3</div>
                  <div className="mint-step-content">
                    <h3 className="mint-step-title">Simpan Pemeriksaan</h3>
                    <p className="mint-step-text">
                      Klik <strong>Simpan Pemeriksaan</strong>. Status pekerja pada antrean akan berubah menjadi{' '}
                      <span className="badge-status-done">Sudah Cek</span> disertai badge hasil <strong>FIT</strong> / <strong>UNFIT</strong>, dan data langsung tersinkronisasi ke portal pengawasan EHFS.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              2. PETUGAS EHFS (MONITORING & CHECKING)
              ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'ehfs' && (
            <div className="doc-section-pane">
              <div className="doc-pane-header">
                <div>
                  <h2 className="doc-pane-title">Panduan Pemantauan Pekerja (EHFS)</h2>
                  <p className="doc-pane-desc">
                    Cara cepat memeriksa pekerja yang tidak lolos skrining kesehatan (UNFIT), verifikasi medis, dan kontak safety vendor.
                  </p>
                </div>
              </div>

              <div className="mint-steps">
                {/* Step 1 */}
                <div className="mint-step">
                  <div className="mint-step-badge">1</div>
                  <div className="mint-step-content">
                    <h3 className="mint-step-title">Filter Pekerja Berstatus UNFIT</h3>
                    <p className="mint-step-text">
                      Buka menu <strong>Rekap Kondisi Pekerja</strong>. Pada pilihan filter status di toolbar atas, pilih opsi{' '}
                      <strong>UNFIT</strong> — daftar langsung tersaring otomatis (tanpa perlu klik tombol terapkan).
                    </p>

                    <div
                      className="doc-figure"
                      onClick={() => setPreviewImage(`${import.meta.env.BASE_URL}panduan_shots/crop_ehfs_rekap.png`)}
                      title="Klik untuk memperbesar"
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}panduan_shots/crop_ehfs_rekap.png`}
                        alt="Halaman Rekap Kondisi Pekerja"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="mint-step">
                  <div className="mint-step-badge">2</div>
                  <div className="mint-step-content">
                    <h3 className="mint-step-title">Periksa Detail Medis &amp; PIC Safety Vendor</h3>
                    <p className="mint-step-text">
                      Klik pada kartu pekerja berstatus <strong>UNFIT</strong>. Periksa nilai tanda vital yang bermasalah (ditandai merah) dan hubungi <strong>Safety Vendor</strong> yang tertera untuk intervensi di lapangan.
                    </p>

                    <div
                      className="doc-figure figure-modal"
                      onClick={() => setPreviewImage(`${import.meta.env.BASE_URL}panduan_shots/crop_ehfs_modal_detail.png`)}
                      title="Klik untuk memperbesar"
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}panduan_shots/crop_ehfs_modal_detail.png`}
                        alt="Detail Medis Pekerja UNFIT"
                      />
                    </div>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="mint-step">
                  <div className="mint-step-badge">3</div>
                  <div className="mint-step-content">
                    <h3 className="mint-step-title">Unduh Rekapitulasi (Opsional)</h3>
                    <p className="mint-step-text">
                      Untuk pelaporan harian atau audit keselamatan, klik tombol <strong>Export Excel</strong> di pojok kanan atas halaman rekap.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════════
              3. FORMAT EXCEL VENDOR (CLEAN SCHEMA TABLES - NO FAKE MOCKS)
              ══════════════════════════════════════════════════════════════════ */}
          {activeTab === 'vendor' && (
            <div className="doc-section-pane">
              <div className="doc-pane-header">
                <div>
                  <h2 className="doc-pane-title">Panduan Format Spreadsheet Vendor</h2>
                  <p className="doc-pane-desc">
                    Spesifikasi kolom data untuk impor Excel: kolom yang diisi manual, dipilih dari dropdown (opsional), atau boleh dibiarkan kosong.
                  </p>
                </div>
              </div>

              {/* Subtab Toggle */}
              <div className="doc-subtab-container">
                <button
                  className={`doc-subtab-btn ${vendorSubTab === 'pekerja' ? 'active' : ''}`}
                  onClick={() => setVendorSubTab('pekerja')}
                >
                  <span className="subtab-title">Template 1: Data Pekerja Baru</span>
                  <span className="subtab-meta">Vendor (4 Kolom) &bull; Karyawan (3 Kolom)</span>
                </button>

                <button
                  className={`doc-subtab-btn ${vendorSubTab === 'antrean' ? 'active' : ''}`}
                  onClick={() => setVendorSubTab('antrean')}
                >
                  <span className="subtab-title">Template 2: Antrean Shift Harian</span>
                  <span className="subtab-meta">7 Kolom &bull; Jadwal Pemeriksaan Shift</span>
                </button>
              </div>

              {/* PANE A: DATA PEKERJA BARU */}
              {vendorSubTab === 'pekerja' && (
                <div className="doc-template-pane">
                  {/* Cara Unduh */}
                  <div className="doc-action-card">
                    <div className="action-card-text">
                      <h4>Cara Mengunduh Template Pekerja:</h4>
                      <p>
                        Masuk menu <strong>Data Pekerja</strong> &rarr; klik tombol <strong>Import Excel</strong> di kanan atas &rarr; pilih <strong>Template Vendor</strong> atau <strong>Template Karyawan</strong>.
                      </p>
                    </div>
                    <div
                      className="doc-figure figure-compact"
                      onClick={() => setPreviewImage(`${import.meta.env.BASE_URL}panduan_shots/crop_vendor_modal_pekerja.png`)}
                      title="Klik untuk memperbesar"
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}panduan_shots/crop_vendor_modal_pekerja.png`}
                        alt="Modal Download Template Pekerja"
                      />
                    </div>
                  </div>

                  {/* Schema Table: Vendor */}
                  <div className="doc-schema-section">
                    <h3 className="schema-section-title">Struktur Kolom: Template_Import_Pekerja_Vendor.xlsx (4 Kolom)</h3>
                    <p className="schema-section-desc">
                      Digunakan untuk mendaftarkan tenaga kerja vendor / kontraktor ke dalam sistem:
                    </p>

                    <div className="schema-table-wrap">
                      <table className="schema-table">
                        <thead>
                          <tr>
                            <th style={{ width: '60px', textAlign: 'center' }}>Kolom</th>
                            <th style={{ width: '180px' }}>Nama Field</th>
                            <th style={{ width: '170px' }}>Tipe Pengisian</th>
                            <th style={{ width: '180px' }}>Contoh Data</th>
                            <th>Keterangan &amp; Aturan</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">A</span></td>
                            <td><span className="field-name">Nama</span></td>
                            <td><span className="tag-manual">Ketik Manual</span></td>
                            <td><span className="example-val">Budi Santoso</span></td>
                            <td>Ketik nama lengkap tenaga kerja sesuai KTP.</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">B</span></td>
                            <td><span className="field-name">Tanggal Lahir (Cth Tanggal/Bulan/Tahun, 17/02/2004)</span></td>
                            <td><span className="tag-manual">Ketik Manual</span></td>
                            <td><span className="example-val">17/02/2004</span></td>
                            <td>Gunakan format baku <strong>DD/MM/YYYY</strong>. Kolom umur akan otomatis dihitung oleh sistem.</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">C</span></td>
                            <td><span className="field-name">Nama Vendor</span></td>
                            <td>
                              <span className="tag-dropdown">
                                <span>Pilih Dropdown</span>
                                <ChevronDownIcon />
                              </span>
                            </td>
                            <td><span className="example-val">PT Swakarya Mandiri</span></td>
                            <td>
                              <strong>Opsional — pilih dari dropdown di Excel, atau ketik manual.</strong> Nilai yang belum terdaftar otomatis ditambahkan ke database sistem, jadi tidak ada pilihan yang ditolak.
                            </td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">D</span></td>
                            <td><span className="field-name">Nama Safety Vendor</span></td>
                            <td><span className="tag-manual">Ketik Manual</span></td>
                            <td><span className="example-val">Hendra Gunawan</span></td>
                            <td>Ketik nama penanggung jawab K3 / safety officer vendor di lapangan.</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Schema Table: Karyawan */}
                  <div className="doc-schema-section" style={{ marginTop: '2rem' }}>
                    <h3 className="schema-section-title">Struktur Kolom: Template_Import_Pekerja_Karyawan.xlsx (3 Kolom)</h3>
                    <p className="schema-section-desc">
                      Digunakan untuk mendaftarkan karyawan internal perusahaan ke dalam sistem:
                    </p>

                    <div className="schema-table-wrap">
                      <table className="schema-table">
                        <thead>
                          <tr>
                            <th style={{ width: '60px', textAlign: 'center' }}>Kolom</th>
                            <th style={{ width: '180px' }}>Nama Field</th>
                            <th style={{ width: '170px' }}>Tipe Pengisian</th>
                            <th style={{ width: '180px' }}>Contoh Data</th>
                            <th>Keterangan &amp; Aturan</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">A</span></td>
                            <td><span className="field-name">Nama</span></td>
                            <td><span className="tag-manual">Ketik Manual</span></td>
                            <td><span className="example-val">Agus Pratama</span></td>
                            <td>Ketik nama lengkap karyawan sesuai KTP/ID badge.</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">B</span></td>
                            <td><span className="field-name">Tanggal Lahir (Cth Tanggal/Bulan/Tahun)</span></td>
                            <td><span className="tag-manual">Ketik Manual</span></td>
                            <td><span className="example-val">05/08/1995</span></td>
                            <td>Gunakan format baku <strong>DD/MM/YYYY</strong>. Kolom umur akan otomatis dihitung oleh sistem.</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">C</span></td>
                            <td><span className="field-name">Tipe Karyawan</span></td>
                            <td>
                              <span className="tag-dropdown">
                                <span>Pilih Dropdown</span>
                                <ChevronDownIcon />
                              </span>
                            </td>
                            <td><span className="example-val">Karyawan Tetap</span></td>
                            <td>
                              <strong>Opsional — pilih dari dropdown di Excel, atau ketik manual.</strong> Pilihan mencakup jenis/tipe karyawan yang terdaftar; tipe baru otomatis ditambahkan ke sistem.
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="doc-callout callout-blue" style={{ marginTop: '1.25rem' }}>
                      <InfoIcon />
                      <div>
                        <strong>Proses Unggah:</strong> Setelah file diisi, simpan dalam format <code>.xlsx</code>. Buka kembali modal <strong>Import Excel</strong> di Data Pekerja, pilih file, lalu klik <strong>Import Data</strong>.
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PANE B: ANTREAN SHIFT HARIAN */}
              {vendorSubTab === 'antrean' && (
                <div className="doc-template-pane">
                  {/* Cara Unduh */}
                  <div className="doc-action-card">
                    <div className="action-card-text">
                      <h4>Cara Mengunduh Template Antrean:</h4>
                      <p>
                        Masuk menu <strong>Data Kesehatan</strong> &rarr; klik tombol <strong>Import Antrian</strong> &rarr; pilih nama <strong>Vendor</strong> Anda &rarr; klik <strong>Download Template</strong>.
                      </p>
                    </div>
                    <div
                      className="doc-figure figure-compact"
                      onClick={() => setPreviewImage(`${import.meta.env.BASE_URL}panduan_shots/crop_vendor_modal_antrean.png`)}
                      title="Klik untuk memperbesar"
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}panduan_shots/crop_vendor_modal_antrean.png`}
                        alt="Modal Download Template Antrean"
                      />
                    </div>
                  </div>

                  {/* Schema Table */}
                  <div className="doc-schema-section">
                    <h3 className="schema-section-title">Struktur Kolom: Template_Import_Antrean.xlsx</h3>
                    <p className="schema-section-desc">
                      Digunakan setiap hari sebelum shift dimulai untuk menjadwalkan pemeriksaan pekerja di klinik:
                    </p>

                    <div className="schema-table-wrap">
                      <table className="schema-table">
                        <thead>
                          <tr>
                            <th style={{ width: '60px', textAlign: 'center' }}>Kolom</th>
                            <th style={{ width: '180px' }}>Nama Field</th>
                            <th style={{ width: '170px' }}>Tipe Pengisian</th>
                            <th style={{ width: '180px' }}>Contoh Data</th>
                            <th>Keterangan &amp; Aturan</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">A</span></td>
                            <td><span className="field-name">Nama</span></td>
                            <td>
                              <span className="tag-dropdown">
                                <span>Pilih Dropdown</span>
                                <ChevronDownIcon />
                              </span>
                            </td>
                            <td><span className="example-val">Budi Santoso</span></td>
                            <td>Pilih nama pekerja dari daftar nama yang sudah terdaftar di sistem.</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">B</span></td>
                            <td><span className="field-name">Tanggal Kerja</span></td>
                            <td><span className="tag-empty">Biarkan Kosong</span></td>
                            <td><span className="example-val text-muted">&mdash;</span></td>
                            <td>
                              <strong>Cukup biarkan kosong.</strong> Sistem otomatis menetapkan jadwal ke hari ini saat diunggah.
                            </td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">C</span></td>
                            <td><span className="field-name">Jenis Pekerjaan</span></td>
                            <td>
                              <span className="tag-dropdown">
                                <span>Pilih Dropdown</span>
                                <ChevronDownIcon />
                              </span>
                            </td>
                            <td><span className="example-val">Ketinggian</span></td>
                            <td>Pilih opsi dari dropdown: <em>Ketinggian</em>, <em>Ruang Terbatas</em>, atau <em>Lembur</em>.</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">D</span></td>
                            <td><span className="field-name">Nama Pekerjaan</span></td>
                            <td><span className="tag-manual">Ketik Manual</span></td>
                            <td><span className="example-val">Pemasangan Scaffolding</span></td>
                            <td>Tuliskan uraian pekerjaan spesifik yang akan dilaksanakan.</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">E</span></td>
                            <td><span className="field-name">Deskripsi Pekerjaan</span></td>
                            <td><span className="tag-manual">Ketik Manual</span></td>
                            <td><span className="example-val">Area Boiler Unit 2</span></td>
                            <td>Keterangan ringkas aktivitas kerja (opsional, boleh dikosongkan).</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">F</span></td>
                            <td><span className="field-name">Area Kerja</span></td>
                            <td><span className="tag-empty">Opsional</span></td>
                            <td><span className="example-val">Boiler 2</span></td>
                            <td>Lokasi spesifik di pabrik (boleh dikosongkan jika tidak ada).</td>
                          </tr>
                          <tr>
                            <td style={{ textAlign: 'center' }}><span className="col-letter">G</span></td>
                            <td><span className="field-name">Nama Safety (EHFS)</span></td>
                            <td>
                              <span className="tag-dropdown">
                                <span>Pilih Dropdown</span>
                                <ChevronDownIcon />
                              </span>
                            </td>
                            <td><span className="example-val">EHFS</span></td>
                            <td>Pilih akun pengawas safety EHFS dari dropdown (default: <code>EHFS</code>).</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="doc-callout callout-blue" style={{ marginTop: '1.25rem' }}>
                      <InfoIcon />
                      <div>
                        <strong>Proses Unggah:</strong> Simpan file, lalu unggah kembali melalui modal <strong>Import Antrean Kesehatan</strong>. Seluruh pekerja di dalam file akan langsung masuk ke tabel antrean klinik hari ini.
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Lightbox Zoom Overlay ── */}
      {previewImage && (
        <div className="doc-lightbox-overlay" onClick={() => setPreviewImage(null)}>
          <div className="doc-lightbox-modal" onClick={(e) => e.stopPropagation()}>
            <div className="doc-lightbox-header">
              <span>Pratinjau Layar Penuh</span>
              <button className="doc-lightbox-close" onClick={() => setPreviewImage(null)}>&times;</button>
            </div>
            <div className="doc-lightbox-body">
              <img src={previewImage} alt="Pratinjau Resolusi Penuh" />
            </div>
            <div className="doc-lightbox-footer">
              <button className="doc-lightbox-btn" onClick={() => setPreviewImage(null)}>Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Footer ── */}
      <footer className="doc-footer">
        <div className="doc-footer-inner">
          <p>&copy; {new Date().getFullYear()} PT Sinarmas &bull; EHFS Fit to Work Documentation</p>
        </div>
      </footer>
    </div>
  );
}
