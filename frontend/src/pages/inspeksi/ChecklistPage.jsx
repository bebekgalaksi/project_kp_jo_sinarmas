import { customFetch as fetch } from '../../api/fetchWrapper';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import './InspeksiShared.css';
import './ChecklistPage.css';

/* ─── Definisi item checklist per jenis ─────────────── */
export const CHECKLIST_DATA = {
  'emergency-lamp': {
    label: 'Emergency Lamp',
    accent: '#e09a44',
    locationPrefix: 'SBY_EL_',
    items: [
      'Lampu bersih dari debu, kotoran, atau sarang serangga',
      'Lampu dalam keadaan baik (tidak pecah, buram, atau berubah warna)',
      'Tidak ada penghalang di depan lampu',
      'Lampu terpasang stabil dan tidak mudah terjatuh',
      'Indikator menyala merah jika keadaan charge',
      'Lampu otomatis menyala pada saat tombol test di tekan',
      'Kedua lampu LED dalam satu unit dapat menyala ',
      'Arah pencahayaan fokus ke jalur evakuasi'
    ],
  },
  'safety-shower': {
    label: 'Safety Shower',
    accent: '#4ea8c4',
    locationPrefix: 'SBY_SS',
    items: [
      'Safety shower mudah diakses serta bebas dari halangan atau hambatan apapun',
      'Main valve (sumber air) dalam kondisi normally open',
      'Handle pada safety shower dalam kondisi baik dan siap dioperasikan',
      'Safety shower dapat langsung menyala dan tetap menyala tanpa harus dipegang (minimal selama 15 menit)',
      'Safety shower dapat mengalirkan air yang jernih (tidak berwarna dan tidak berbau)',
      'Handle valve pada eye wash dalam kondisi baik dan siap dioperasikan',
      'Eye wash dalam kondisi tertutup saat tidak dioperasikan (memiliki penutup)',
      'Penutup eye wash dapat terbuka secara otomatis saat eye wash dioperasikan',
      'Eye wash dapat langsung menyala dan tetap menyala tanpa harus dipegang (minimal selama 15 menit)',
      'Eye wash dapat mengalirkan air yang jernih (tidak berwarna dan tidak berbau)',
      'Saluran pembuangan air dalam kondisi baik dan tidak tersumbat'
    ],
  },
  'spill-kit': {
    label: 'Spill Kit',
    accent: '#7bc47e',
    locationPrefix: 'SBY_SK_',
    items: [
      'Box spill kit dalam kondisi baik',
      'Tersedia hazmat dengan kondisi baik dan siap digunakan',
      'Tersedia kacamata pelindung dengan kondisi baik dan siap digunakan',
      'Tersedia sarung tangan pelindung dengan kondisi baik dan siap digunakan',
      'Tersedia masker dengan kondisi baik dan siap digunakan',
      'Tersedia kantong limbah dengan kondisi baik dan siap digunakan',
      'Tersedia absorbent pad dengan kondisi baik dan siap digunakan'
    ],
  },
};

const STATUS = { YES: 'yes', NO: 'no' };

const StatusBtn = ({ value, current, onChange, label, colorClass }) => (
  <button
    type="button"
    className={`status-btn ${colorClass} ${current === value ? 'active' : ''}`}
    onClick={() => onChange(current === value ? null : value)}
  >
    {label}
  </button>
);

export default function ChecklistPage() {
  const { type } = useParams();
  const navigate = useNavigate();

  const config = CHECKLIST_DATA[type];

  // Redirect jika jenis tidak valid
  if (!config) {
    navigate('/inspeksi');
    return null;
  }

  /* ── State ─────────────────────────────────────────── */
  const [lokasi, setLokasi] = useState('');         // nama_lokasi (teks, untuk payload lama)
  const [lokasiId, setLokasiId] = useState('');     // lokasi_id (integer, untuk payload DB baru)
  const [lokasiList, setLokasiList] = useState([]); // daftar lokasi dari DB
  const [tanggal, setTanggal] = useState(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().split('T')[0];
  });
  const [jam, setJam] = useState(() => {
    const now = new Date();
    return now.toTimeString().split(' ')[0];
  });
  const { user, logout } = useContext(AuthContext);
  const [inspektor, setInspektor] = useState(() => user?.nama_lengkap || 'Inspektor');

  // Waktu dan tanggal berjalan otomatis secara real-time
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const offset = now.getTimezoneOffset() * 60000;
      setTanggal(new Date(now.getTime() - offset).toISOString().split('T')[0]);
      setJam(now.toTimeString().split(' ')[0]);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch daftar lokasi dari backend
  useEffect(() => {
    fetch('/api/lokasi')
      .then((r) => r.ok ? r.json() : null)
      .then((j) => { if (Array.isArray(j)) setLokasiList(j); else if (j?.data) setLokasiList(j.data); })
      .catch(() => { });
  }, []);

  // Filter daftar lokasi berdasarkan id_lokasi sesuai jenis inspeksi yang dipilih
  const filteredLokasiList = useMemo(() => {
    if (!config || !config.locationPrefix) return lokasiList;
    const prefix = config.locationPrefix.toUpperCase();
    return lokasiList.filter((l) => {
      const idLok = String(l.id_lokasi || '').trim().toUpperCase();
      return idLok.startsWith(prefix) || idLok.includes(prefix);
    });
  }, [lokasiList, config]);

  const [statuses, setStatuses] = useState({});
  const [itemNotes, setItemNotes] = useState({});  // catatan per item
  const [itemImages, setItemImages] = useState({}); // bukti gambar per item ({ file, previewUrl })
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  /* ── Flat list semua item ───────────────────────────── */
  const allItems = config.items;

  const setStatus = (item, value) => {
    setStatuses((prev) => ({ ...prev, [item]: value }));
    // Hapus catatan dan gambar jika item diubah dari No ke Yes
    if (value !== STATUS.NO) {
      setItemNotes((prev) => { const n = { ...prev }; delete n[item]; return n; });
      setItemImages((prev) => {
        const next = { ...prev };
        if (next[item]?.previewUrl) URL.revokeObjectURL(next[item].previewUrl);
        delete next[item];
        return next;
      });
    }
  };

  const setItemNote = (item, value) =>
    setItemNotes((prev) => ({ ...prev, [item]: value }));

  const handleImageChange = (item, file) => {
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setItemImages((prev) => {
      if (prev[item]?.previewUrl) URL.revokeObjectURL(prev[item].previewUrl);
      return { ...prev, [item]: { file, previewUrl } };
    });
  };

  const removeImage = (item) => {
    setItemImages((prev) => {
      const next = { ...prev };
      if (next[item]?.previewUrl) URL.revokeObjectURL(next[item].previewUrl);
      delete next[item];
      return next;
    });
  };

  /* ── Progress ───────────────────────────────────────── */
  const filledCount = allItems.filter((i) => statuses[i] != null).length;
  const yesCount = allItems.filter((i) => statuses[i] === STATUS.YES).length;
  const noCount = allItems.filter((i) => statuses[i] === STATUS.NO).length;

  /* ── Submit ─────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!lokasi.trim()) {
      alert('Mohon isi lokasi inspeksi terlebih dahulu.');
      return;
    }
    if (filledCount < allItems.length) {
      const confirm = window.confirm(
        `Masih ada ${allItems.length - filledCount} item yang belum diisi. Lanjutkan submit?`
      );
      if (!confirm) return;
    }

    // Validasi wajib (diharuskan) untuk temuan (NO): Catatan dan Bukti Gambar wajib ada!
    const noItems = allItems.filter((i) => statuses[i] === STATUS.NO);
    for (const item of noItems) {
      const note = (itemNotes[item] || '').trim();
      const img = itemImages[item]?.file;
      if (!note && !img) {
        alert(`Mohon lengkapi Catatan Temuan dan Unggah Bukti Gambar untuk item pemeriksaan yang bernilai Tidak/No:\n\n👉 "${item}"`);
        return;
      }
      if (!note) {
        alert(`Mohon isi Catatan Temuan untuk item yang bernilai Tidak/No:\n\n👉 "${item}"`);
        return;
      }
      if (!img) {
        alert(`Mohon unggah Bukti Gambar untuk temuan pada item yang bernilai Tidak/No:\n\n👉 "${item}"`);
        return;
      }
    }

    setIsSubmitting(true);

    let inspeksiId = Math.floor(Math.random() * 900000) + 100000;
    const hasNo = allItems.some((item) => statuses[item] === STATUS.NO);
    const statusInspeksiVal = hasNo ? 'Tidak Baik' : 'Baik';

    // Build payload untuk tabel inspeksi & histori
    const payload = {
      inspeksi_id: inspeksiId,
      jenis: type,
      lokasi,
      lokasi_id: lokasiId ? Number(lokasiId) : null,
      tanggal,
      jam,
      inspektor,
      status: statusInspeksiVal,
      status_inspeksi: statusInspeksiVal,
      hasil: allItems.map((item) => ({
        item,
        status: statuses[item] || null,
        catatan: statuses[item] === STATUS.NO ? (itemNotes[item] || '') : null,
        bukti_gambar: statuses[item] === STATUS.NO ? (itemImages[item]?.previewUrl || null) : null,
        bukti_nama: statuses[item] === STATUS.NO ? (itemImages[item]?.file?.name || 'bukti.jpg') : null,
      })),
      submitted_at: new Date().toISOString(),
    };

    try {
      const existing = JSON.parse(localStorage.getItem('saved_inspeksi_list') || '[]');
      const newEntry = {
        ...payload,
        id: Date.now(),
        jenisLabel: config.label,
      };
      localStorage.setItem('saved_inspeksi_list', JSON.stringify([newEntry, ...existing]));

      const res = await fetch('/api/inspeksi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Server error');
      
      const resData = await res.json();
      if (resData && resData.data && resData.data.inspeksi_id) {
        inspeksiId = resData.data.inspeksi_id;
      } else if (resData && resData.inspeksi_id) {
        inspeksiId = resData.inspeksi_id;
      }
    } catch (e) {
      console.log('Payload inspeksi tersimpan di lokal & dicatat:', payload, e);
    }

    // Kirim bukti temuan gambar ke endpoint /api/add_inspeksi_temuan setelah data inspeksi terbuat
    for (let idx = 0; idx < noItems.length; idx++) {
      const item = noItems[idx];
      const temuanId = Math.floor(Math.random() * 900000) + 100000 + idx;
      const formData = new FormData();
      formData.append('temuan_id', temuanId);
      formData.append('inspeksi_id', inspeksiId);
      formData.append('variabel_inspeksi', item);
      formData.append('catatan', itemNotes[item] || '');
      if (itemImages[item]?.file) {
        formData.append('bukti_gambar', itemImages[item].file);
      }
      try {
        await fetch('/api/add_inspeksi_temuan', { method: 'POST', body: formData });
      } catch (e) {
        console.warn('Gagal mengunggah gambar ke /api/add_inspeksi_temuan:', e);
      }
    }

    setIsSubmitting(false);
    setSubmitted(true);
  };

  /* ── Success Screen ─────────────────────────────────── */
  if (submitted) {
    return (
      <div className="ins-root">
        <main className="ins-main" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="cl-success">
          <div className="cl-success-icon" style={{ color: config.accent }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
              strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <h2 className="cl-success-title">Inspeksi Tersimpan</h2>
          <p className="cl-success-sub">
            Checklist <strong>{config.label}</strong> di <strong>{lokasi}</strong> berhasil disubmit.
          </p>
          <div className="cl-success-stats">
            <span className="stat-ok">✓ {yesCount} Yes</span>
            <span className="stat-notok">✗ {noCount} No</span>
          </div>
          <div className="cl-success-actions">
            <button className="cl-btn-secondary" onClick={() => navigate('/inspeksi')}>
              Inspeksi Lain
            </button>
            <button className="cl-btn-primary" style={{ background: config.accent }}
              onClick={() => navigate('/inspeksi')}>
              Kembali ke Menu
            </button>
          </div>
        </div>
        </main>
      </div>
    );
  }

  return (
    <div className="ins-root">
      {/* ── Header ── */}
      <header className="ins-header">
        <span className="ins-brand">SINARMAS</span>
        <div className="ins-header-right">
          <span className="ins-user-name">{inspektor}</span>
          <button className="ins-signout-btn" onClick={() => { logout(); navigate('/login'); }}>SIGN OUT</button>
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className="ins-main" style={{ '--accent': config.accent }}>
        {/* Page header */}
        <div style={{ marginBottom: '1rem' }}>
          <button className="ins-back-btn" onClick={() => navigate('/inspeksi')} type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Kembali
          </button>
        </div>
        <div className="ins-page-header">
          <h1 className="ins-page-title">Checklist Inspeksi <span style={{ color: config.accent }}>{config.label}</span></h1>
        </div>
      <form className="cl-form" onSubmit={handleSubmit}>
        {/* ── Info Inspeksi ── */}
        <section className="cl-section cl-info-section">
          <h2 className="cl-section-title">Informasi Inspeksi</h2>
          <div className="cl-info-grid">
            <div className="cl-field">
              <label htmlFor="cl-lokasi" className="cl-label">LOKASI <span className="cl-required">*</span></label>
              {lokasiList.length > 0 ? (
                <select
                  id="cl-lokasi"
                  className="cl-input cl-select"
                  value={lokasiId}
                  onChange={(e) => {
                    const sel = filteredLokasiList.find((l) => String(l.lokasi_id) === e.target.value);
                    setLokasiId(e.target.value);
                    setLokasi(sel ? sel.nama_lokasi : '');
                  }}
                  required
                >
                  <option value="">
                    {filteredLokasiList.length > 0
                      ? "— Pilih Lokasi —"
                      : `— Tidak ada lokasi untuk kode ${config.locationPrefix || ''} —`}
                  </option>
                  {filteredLokasiList.map((l) => (
                    <option key={l.lokasi_id} value={l.lokasi_id}>
                      {l.nama_lokasi} {l.id_lokasi && l.id_lokasi !== '0' ? `(${l.id_lokasi})` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="cl-lokasi"
                  type="text"
                  className="cl-input"
                  placeholder="Misal: Gedung A - Lantai 2, Area Produksi"
                  value={lokasi}
                  onChange={(e) => setLokasi(e.target.value)}
                  required
                />
              )}
            </div>
            <div className="cl-field">
              <label htmlFor="cl-tanggal" className="cl-label">TANGGAL (OTOMATIS)</label>
              <input
                id="cl-tanggal"
                type="date"
                className="cl-input cl-input-readonly"
                value={tanggal}
                readOnly
                disabled
              />
            </div>
            <div className="cl-field">
              <label htmlFor="cl-jam" className="cl-label">JAM (OTOMATIS)</label>
              <input
                id="cl-jam"
                type="text"
                className="cl-input cl-input-readonly"
                value={jam}
                readOnly
                disabled
              />
            </div>
            <div className="cl-field">
              <label htmlFor="cl-inspektor" className="cl-label">NAMA INSPEKTOR (OTOMATIS)</label>
              <input
                id="cl-inspektor"
                type="text"
                className="cl-input cl-input-readonly"
                value={inspektor}
                readOnly
                disabled
              />
            </div>
          </div>
        </section>

        {/* ── Checklist Items ── */}
        <section className="cl-section">
          <div className="cl-section-header" style={{ '--accent': config.accent }}>
            <div className="cl-section-dot" />
            <h2 className="cl-section-title">Item Pemeriksaan</h2>
          </div>
          <div className="cl-items">
            {allItems.map((item, iIdx) => {
              const current = statuses[item] ?? null;
              const isNo = current === STATUS.NO;
              return (
                <div key={iIdx} className={`cl-item-wrap ${isNo ? 'item-wrap-alert' : ''}`}>
                  {/* Row utama */}
                  <div className={`cl-item ${isNo ? 'item-alert' : ''}`}>
                    <span className="cl-item-index">{iIdx + 1}.</span>
                    <span className="cl-item-text">{item}</span>
                    <div className="cl-item-btns">
                      <StatusBtn value={STATUS.YES} current={current}
                        onChange={(v) => setStatus(item, v)}
                        label="Yes" colorClass="btn-yes" />
                      <StatusBtn value={STATUS.NO} current={current}
                        onChange={(v) => setStatus(item, v)}
                        label="No" colorClass="btn-no" />
                    </div>
                  </div>

                  {/* Catatan & Bukti Gambar per-item — wajib diisi jika No */}
                  {isNo && (
                    <div className="cl-item-temuan-container">
                      <div className="cl-item-note">
                        <label className="cl-item-note-label">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                            strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                          Catatan Temuan <span className="req-star">*</span>
                        </label>
                        <textarea
                          className="cl-item-note-textarea"
                          placeholder={`Jelaskan detail temuan ...`}
                          value={itemNotes[item] || ''}
                          onChange={(e) => setItemNote(item, e.target.value)}
                          rows={3}
                        />
                      </div>

                      <div className="cl-item-photo">
                        <label className="cl-item-note-label">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                            strokeLinecap="round" strokeLinejoin="round">
                            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                            <circle cx="12" cy="13" r="4" />
                          </svg>
                          Bukti Gambar <span className="req-star">*</span>
                        </label>
                        {itemImages[item]?.previewUrl ? (
                          <div className="cl-photo-preview-wrap">
                            <img src={itemImages[item].previewUrl} alt="Bukti temuan" className="cl-photo-preview" />
                            <div className="cl-photo-meta">
                              <span className="cl-photo-name">{itemImages[item].file.name}</span>
                              <button type="button" className="cl-photo-remove" onClick={() => removeImage(item)}>
                                Hapus Gambar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <label className="cl-photo-dropzone">
                            <input
                              type="file"
                              accept="image/*"
                              className="cl-file-input"
                              onChange={(e) => handleImageChange(item, e.target.files?.[0])}
                            />
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="17 8 12 3 7 8" />
                              <line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                            <span className="dropzone-title">Unggah Bukti Gambar</span>
                            <span className="dropzone-sub">Format: JPG, PNG (Wajib jika memilih No)</span>
                          </label>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Catatan global dihapus — sudah per-item di atas */}


        {/* ── Submit ── */}
        <div className="cl-submit-row">
          <div className="cl-summary">
            <span className="sum-ok">✓ {yesCount} Yes</span>
            <span className="sum-notok">✗ {noCount} No</span>
            <span className="sum-pending">◌ {allItems.length - filledCount} Belum diisi</span>
          </div>
          <button
            id="submit-checklist"
            type="submit"
            className="cl-submit-btn"
            style={{ '--accent': config.accent }}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <span className="cl-spinner" />
                Menyimpan…
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16 }}>
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Submit Checklist
              </>
            )}
          </button>
        </div>
      </form>
      </main>
    </div>
  );
}

