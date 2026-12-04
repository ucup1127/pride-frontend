import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { findTemplate } from '../data/templates';
import {
  createUndangan,
  listUndangan,
  publishUndangan,
  updateUndangan,
} from '../services/api';
import { readAndCompressImage } from '../utils/image';

// Contoh musik latar untuk preview. Untuk produksi, ganti URL dengan file audio
// yang telah dilisensikan/dimiliki Pride Studio dan disimpan di /public/music.
const MUSIC = [
  { id: 'piano-1', name: 'Piano Romantis', mood: 'Lembut · Instrumental', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: 'classic-2', name: 'Classic Moments', mood: 'Klasik · Elegan', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { id: 'warm-3', name: 'Warm Memories', mood: 'Hangat · Akustik', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3' },
  { id: 'celebrate-4', name: 'A Little Celebration', mood: 'Ceria · Modern', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3' },
  { id: 'dream-5', name: 'Dreamy Evening', mood: 'Dreamy · Tenang', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3' },
  { id: 'serene-6', name: 'Serene Garden', mood: 'Natural · Santai', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3' },
  { id: 'modern-7', name: 'Modern Love', mood: 'Modern · Instrumental', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3' },
  { id: 'golden-8', name: 'Golden Hour', mood: 'Hangat · Cinematic', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3' },
];

function initialForm(template) {
  return {
    title: template.names,
    date: template.date,
    location: 'Gedung Grand Ballroom, Jakarta',
    message: 'Dengan penuh kebahagiaan, kami mengundang Anda untuk hadir dan memberikan doa restu.',
    quote: '',
    brideName: '',
    brideParents: '',
    groomName: '',
    groomParents: '',
    akadTime: '08.00 - 10.00 WIB',
    resepsiTime: '11.00 - 14.00 WIB',
    mapsUrl: '',
    bankName: '',
    bankAccount: '',
    bankHolder: '',
  };
}

export default function EditorTemplate({ packageAccess }) {
  const [params, setParams] = useSearchParams();
  const initialTemplate = findTemplate(params.get('template')) || findTemplate('aurelia');
  const requestedId = params.get('id') || '';

  const [template, setTemplate] = useState(initialTemplate);
  const [undanganId, setUndanganId] = useState(requestedId);
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState('draft');
  const plan = packageAccess?.package?.name || 'Paket aktif';
  const galleryLimit = packageAccess?.package?.galleryLimit || 5;

  const [form, setForm] = useState(() => initialForm(initialTemplate));
  const [photos, setPhotos] = useState({ cover: '', bride: '', groom: '', gallery: [] });
  const [color, setColor] = useState(initialTemplate.bg);
  const [musicId, setMusicId] = useState(MUSIC[0].id);
  const [musicEnabled, setMusicEnabled] = useState(true);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const music = MUSIC.find((item) => item.id === musicId) || MUSIC[0];

  useEffect(() => {
    let active = true;
    async function loadExisting() {
      setLoading(true);
      setError('');
      try {
        const items = await listUndangan();
        if (!active) return;

        const chosen = requestedId
          ? items.find((item) => item.id === requestedId)
          : items.find((item) => item.templateId === initialTemplate.id) || items[0];

        if (chosen) {
          const tpl = findTemplate(params.get('template') || chosen.templateId) || initialTemplate;
          const data = chosen.data && typeof chosen.data === 'object' ? chosen.data : {};
          setTemplate(tpl);
          setUndanganId(chosen.id);
          setSlug(chosen.slug || '');
          setStatus(chosen.status || 'draft');
          setForm({
            ...initialForm(tpl),
            title: data.title || chosen.judul || tpl.names,
            date: data.date || tpl.date,
            location: data.location || 'Gedung Grand Ballroom, Jakarta',
            message: data.message || initialForm(tpl).message,
            quote: data.quote || '',
            brideName: data.brideName || '',
            brideParents: data.brideParents || '',
            groomName: data.groomName || '',
            groomParents: data.groomParents || '',
            akadTime: data.akadTime || '08.00 - 10.00 WIB',
            resepsiTime: data.resepsiTime || '11.00 - 14.00 WIB',
            mapsUrl: data.mapsUrl || '',
            bankName: data.bankName || '',
            bankAccount: data.bankAccount || '',
            bankHolder: data.bankHolder || '',
          });
          setPhotos({
            cover: data.photos?.cover || '',
            bride: data.photos?.bride || '',
            groom: data.photos?.groom || '',
            gallery: Array.isArray(data.photos?.gallery) ? data.photos.gallery : [],
          });
          setColor(data.color || tpl.bg);
          setMusicId(data.musicId || MUSIC[0].id);
          setMusicEnabled(data.musicEnabled !== false);
        }
      } catch (loadError) {
        if (active) setError(loadError.message || 'Data undangan gagal dimuat.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadExisting();
    return () => { active = false; };
  }, [requestedId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sinkronkan draft ke localStorage untuk pratinjau cepat
  useEffect(() => {
    try {
      localStorage.setItem(
        `pride-draft-${template.id}`,
        JSON.stringify({
          ...form,
          photos,
          color,
          musicId,
          musicUrl: music.url,
          musicEnabled,
        }),
      );
    } catch {
      // Abaikan jika storage browser penuh
    }
  }, [form, photos, color, musicId, music.url, musicEnabled, template.id]);

  const buildPayload = () => ({
    judul: form.title.trim() || template.names,
    templateId: template.id,
    data: {
      ...form,
      photos,
      color,
      musicId,
      musicUrl: music.url,
      musicEnabled,
    },
  });

  const handleSinglePhotoUpload = async (field, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    try {
      const dataUrl = await readAndCompressImage(file, { maxWidth: 960, quality: 0.72, maxBytes: 800_000 });
      setPhotos((prev) => ({ ...prev, [field]: dataUrl }));
    } catch (uploadError) {
      setError(uploadError.message || 'Gagal mengunggah foto.');
    }
  };

  const handleGalleryUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setError('');

    const remaining = Math.max(0, galleryLimit - photos.gallery.length);
    if (remaining === 0) {
      setError(`Batas galeri untuk paket ${plan} maksimal ${galleryLimit} foto.`);
      return;
    }

    const accepted = files.slice(0, remaining);
    try {
      const compressed = await Promise.all(
        accepted.map((file) => readAndCompressImage(file, { maxWidth: 900, quality: 0.7, maxBytes: 600_000 })),
      );
      setPhotos((prev) => ({
        ...prev,
        gallery: [...prev.gallery, ...compressed].slice(0, galleryLimit),
      }));
      if (files.length > remaining) {
        setNotice(`Hanya ${remaining} foto ditambahkan sesuai batas paket (${galleryLimit} foto).`);
      }
    } catch (uploadError) {
      setError(uploadError.message || 'Gagal memproses foto galeri.');
    }
  };

  const saveDraft = async () => {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = buildPayload();
      const savedItem = undanganId
        ? await updateUndangan(undanganId, payload)
        : await createUndangan(payload);

      setUndanganId(savedItem.id);
      setSlug(savedItem.slug || '');
      setStatus(savedItem.status || 'draft');
      const next = new URLSearchParams(params);
      next.set('id', savedItem.id);
      next.set('template', template.id);
      setParams(next, { replace: true });
      setNotice('Pengaturan undangan berhasil disimpan ke akun Anda.');
      return savedItem;
    } catch (saveError) {
      setError(saveError.message || 'Undangan gagal disimpan.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setError('');
    setNotice('');
    setPublishing(true);
    try {
      const savedItem = await saveDraft();
      if (!savedItem) return;
      const published = await publishUndangan(savedItem.id);
      setStatus(published.status || 'published');
      setSlug(published.slug || savedItem.slug || '');
      setNotice('Undangan berhasil dipublikasikan dan siap dibagikan ke tamu!');
    } catch (pubError) {
      setError(pubError.message || 'Undangan gagal dipublikasikan.');
    } finally {
      setPublishing(false);
    }
  };

  const publicUrl = slug ? `${window.location.origin}/u/${slug}` : '';

  const copyPublicLink = async () => {
    if (!publicUrl || !navigator?.clipboard) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setError('Gagal menyalin tautan ke clipboard.');
    }
  };

  return (
    <Layout>
      <section className="container page-head editor-page-head">
        <div className="eyebrow">PRIDE STUDIO · EDITOR</div>
        <h1 className="display page-head__title">Buat undangan yang terasa seperti kamu.</h1>
        <p className="lead page-head__text">
          Template {template.name} · Paket {plan} · Status: <strong>{status === 'published' ? 'Terbit (Publik)' : 'Draft'}</strong>.
        </p>
        <div className="editor-top-actions">
          <Link className="text-link" to="/katalog">← Kembali ke semua template</Link>
          <span className="editor-step-pill">01 Detail <i>—</i> 02 Musik <i>—</i> 03 Publikasi</span>
        </div>
      </section>

      <section className="container editor-layout editor-layout--polished">
        <form
          className="editor-form editor-form--polished"
          onSubmit={(e) => {
            e.preventDefault();
            saveDraft();
          }}
        >
          <div className="editor-form__intro">
            <span className="editor-section-icon">✦</span>
            <div>
              <h2 className="display">Personalisasi undangan</h2>
              <p>{loading ? 'Memuat data undangan tersimpan…' : 'Perubahan disimpan langsung ke database akun Pride Anda.'}</p>
            </div>
          </div>

          <label className="field">
            Nama / judul acara
            <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </label>
          <label className="field">
            Tanggal acara
            <input className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="Contoh: Sabtu, 12 Desember 2026" />
          </label>
          <label className="field">
            Lokasi acara
            <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </label>
          <label className="field">
            Tautan Google Maps (opsional)
            <input className="input" type="url" placeholder="https://maps.google.com/..." value={form.mapsUrl} onChange={(e) => setForm({ ...form, mapsUrl: e.target.value })} />
          </label>
          <label className="field">
            Pesan undangan
            <textarea className="input" rows="4" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          </label>
          <label className="field">
            Kutipan pembuka (opsional)
            <input className="input" value={form.quote} onChange={(e) => setForm({ ...form, quote: e.target.value })} placeholder="Kutipan atau doa pembuka" />
          </label>

          <div className="editor-grid-2">
            <label className="field">
              Mempelai / Tuan rumah 1
              <input className="input" value={form.brideName} onChange={(e) => setForm({ ...form, brideName: e.target.value })} placeholder="Nama lengkap" />
            </label>
            <label className="field">
              Keterangan orang tua 1
              <input className="input" value={form.brideParents} onChange={(e) => setForm({ ...form, brideParents: e.target.value })} placeholder="Putri dari Bapak ... & Ibu ..." />
            </label>
            <label className="field">
              Mempelai / Tuan rumah 2
              <input className="input" value={form.groomName} onChange={(e) => setForm({ ...form, groomName: e.target.value })} placeholder="Nama lengkap" />
            </label>
            <label className="field">
              Keterangan orang tua 2
              <input className="input" value={form.groomParents} onChange={(e) => setForm({ ...form, groomParents: e.target.value })} placeholder="Putra dari Bapak ... & Ibu ..." />
            </label>
            <label className="field">
              Waktu acara 1 (Akad / Pembukaan)
              <input className="input" value={form.akadTime} onChange={(e) => setForm({ ...form, akadTime: e.target.value })} />
            </label>
            <label className="field">
              Waktu acara 2 (Resepsi / Inti)
              <input className="input" value={form.resepsiTime} onChange={(e) => setForm({ ...form, resepsiTime: e.target.value })} />
            </label>
          </div>

          <div className="editor-grid-3">
            <label className="field">
              Bank amplop digital (opsional)
              <input className="input" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} placeholder="BCA / Mandiri / BRI" />
            </label>
            <label className="field">
              No. rekening tamu (opsional)
              <input className="input" value={form.bankAccount} onChange={(e) => setForm({ ...form, bankAccount: e.target.value })} placeholder="Nomor rekening hadiah" />
            </label>
            <label className="field">
              Atas nama (opsional)
              <input className="input" value={form.bankHolder} onChange={(e) => setForm({ ...form, bankHolder: e.target.value })} placeholder="Nama pemilik" />
            </label>
          </div>

          <div className="field">
            <label htmlFor="editor-color">Warna utama</label>
            <div className="color-control">
              <input id="editor-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} />
              <span>{color.toUpperCase()}</span>
              <button type="button" className="text-link" onClick={() => setColor(template.bg)}>Reset warna</button>
            </div>
          </div>

          <div className="editor-photos-box">
            <div className="music-library__heading">
              <span className="editor-section-icon">▣</span>
              <div>
                <h2 className="display">Foto &amp; Galeri ({photos.gallery.length}/{galleryLimit})</h2>
                <p>Unggah foto sampul, mempelai, dan galeri momen sesuai kuota paket {plan}.</p>
              </div>
            </div>
            <div className="editor-grid-3">
              <label className="field">
                Foto sampul
                <input className="input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleSinglePhotoUpload('cover', e)} />
                {photos.cover && (
                  <button type="button" className="text-link" onClick={() => setPhotos((p) => ({ ...p, cover: '' }))}>Hapus sampul</button>
                )}
              </label>
              <label className="field">
                Foto mempelai / tuan rumah 1
                <input className="input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleSinglePhotoUpload('bride', e)} />
                {photos.bride && (
                  <button type="button" className="text-link" onClick={() => setPhotos((p) => ({ ...p, bride: '' }))}>Hapus foto 1</button>
                )}
              </label>
              <label className="field">
                Foto mempelai / tuan rumah 2
                <input className="input" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleSinglePhotoUpload('groom', e)} />
                {photos.groom && (
                  <button type="button" className="text-link" onClick={() => setPhotos((p) => ({ ...p, groom: '' }))}>Hapus foto 2</button>
                )}
              </label>
            </div>
            <label className="field">
              Tambah foto galeri (maksimal {galleryLimit} foto)
              <input
                className="input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                disabled={photos.gallery.length >= galleryLimit}
                onChange={handleGalleryUpload}
              />
            </label>
            {photos.gallery.length > 0 && (
              <div className="editor-gallery-thumbs">
                {photos.gallery.map((src, idx) => (
                  <div className="editor-gallery-thumb" key={`${idx}-${src.slice(0, 24)}`}>
                    <img src={src} alt={`Galeri ${idx + 1}`} />
                    <button
                      type="button"
                      aria-label={`Hapus foto galeri ${idx + 1}`}
                      onClick={() => setPhotos((p) => ({
                        ...p,
                        gallery: p.gallery.filter((_, i) => i !== idx),
                      }))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="music-library">
            <div className="music-library__heading">
              <span className="editor-section-icon">♫</span>
              <div>
                <h2 className="display">Musik latar</h2>
                <p>Pilih dan dengarkan musik sebelum digunakan.</p>
              </div>
            </div>
            <label className="music-toggle">
              <span><strong>Gunakan musik latar</strong><small>Musik pilihan akan menjadi backsound undangan.</small></span>
              <input type="checkbox" checked={musicEnabled} onChange={(e) => setMusicEnabled(e.target.checked)} />
            </label>
            <div className="music-list">
              {MUSIC.map((item, index) => (
                <button
                  type="button"
                  key={item.id}
                  className={`music-track${musicId === item.id ? ' is-selected' : ''}`}
                  onClick={() => { setMusicId(item.id); setMusicEnabled(true); }}
                >
                  <span className="music-track__number">{musicId === item.id ? '♫' : String(index + 1).padStart(2, '0')}</span>
                  <span className="music-track__text"><strong>{item.name}</strong><small>{item.mood}</small></span>
                  <span className="music-track__choose">{musicId === item.id ? 'Dipilih' : 'Pilih'}</span>
                </button>
              ))}
            </div>
            {musicEnabled && (
              <div className="music-audio">
                <div>
                  <strong>Preview: {music.name}</strong>
                  <small>Jika audio tidak berjalan, coba pilih trek lain atau periksa koneksi internet.</small>
                </div>
                <audio key={music.url} controls preload="none" src={music.url}>Browser kamu tidak mendukung audio.</audio>
              </div>
            )}
          </div>

          {error && <p className="error-text" role="alert">{error}</p>}
          {notice && <p className="save-notice" role="status">{notice}</p>}

          <div className="editor-submit-row">
            <button className="btn btn--block" type="submit" disabled={saving || publishing || loading}>
              {saving ? 'Menyimpan draf…' : 'Simpan draf'}
            </button>
            <button
              className="btn btn--primary btn--block"
              type="button"
              disabled={saving || publishing || loading}
              onClick={handlePublish}
            >
              {publishing ? 'Memublikasikan…' : status === 'published' ? 'Simpan & perbarui publikasi' : 'Publikasikan undangan'}
            </button>
          </div>

          {status === 'published' && publicUrl && (
            <div className="editor-published-box" role="status">
              <div>
                <strong>Tautan undangan publik aktif:</strong>
                <code>{publicUrl}</code>
              </div>
              <div className="editor-published-box__actions">
                <button type="button" className="btn btn--sm" onClick={copyPublicLink}>
                  {copiedLink ? 'Tersalin ✓' : 'Salin tautan'}
                </button>
                <Link className="btn btn--primary btn--sm" to={`/u/${slug}`}>
                  Buka undangan ↗
                </Link>
              </div>
            </div>
          )}
        </form>

        <div className="editor-preview editor-preview--polished">
          <div className="editor-preview__top">
            <span><i className="preview-dot" /> LIVE PREVIEW</span>
            <span>Mobile view</span>
          </div>
          <div
            className="template-cover editor-cover editor-cover--polished"
            style={{ background: `linear-gradient(145deg, ${color}, ${color}dd)`, color: template.fg }}
          >
            <span className="cover-ornament cover-ornament--top">✳</span>
            <div className="template-cover__event">{template.event}</div>
            <div className="cover-divider" />
            <div className="template-cover__names">{form.title}</div>
            <div className="template-cover__date">{form.date}</div>
            <p className="editor-message">{form.message}</p>
            <div className="cover-divider" />
            <p className="editor-preview__location">⌖ &nbsp;{form.location}</p>
            <span className="cover-ornament cover-ornament--bottom">✳</span>
          </div>
          <div className="editor-preview__footer">
            <div><strong>{template.name}</strong><span>{template.category} · {template.style}</span></div>
            <span className="preview-status">{musicEnabled ? '♫ Musik aktif' : 'Musik nonaktif'}</span>
          </div>
          <Link
            className="btn btn--primary btn--block"
            to={status === 'published' && slug ? `/u/${slug}` : `/undangan?template=${template.id}`}
          >
            {status === 'published' && slug ? 'Buka undangan terbit ↗' : 'Buka preview undangan lengkap ↗'}
          </Link>
          <p className="hint">
            Setelah disimpan dan dipublikasikan, tautan undangan dapat dibagikan langsung ke tamu melalui halaman <Link to="/dashboard/tamu" className="text-link">Daftar Tamu</Link>.
          </p>
        </div>
      </section>
    </Layout>
  );
}
