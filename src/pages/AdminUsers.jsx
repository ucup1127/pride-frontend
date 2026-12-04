import { useCallback, useEffect, useState } from 'react';
import AdminNav, { AdminAccessDenied } from '../components/AdminNav';
import Layout from '../components/Layout';
import { useAuth } from '../auth';
import { getPackage } from '../data/packages';
import {
  assignAdminUserPackage,
  createAdminResetLink,
  getAdminSummary,
  listAdminInvitations,
  listAdminUsers,
  updateAdminUserRole,
} from '../services/api';

const PAGE_SIZE = 20;

export default function AdminUsers() {
  const { session } = useAuth();
  const isAdmin = session?.user?.role === 'admin';
  const currentUserId = session?.user?.id;

  const [tab, setTab] = useState('users');
  const [pendingReviews, setPendingReviews] = useState(0);

  const [users, setUsers] = useState([]);
  const [userTotal, setUserTotal] = useState(0);
  const [userPage, setUserPage] = useState(1);
  const [userQueryInput, setUserQueryInput] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [planDrafts, setPlanDrafts] = useState({});
  const [generatedReset, setGeneratedReset] = useState(null);

  const [invitations, setInvitations] = useState([]);
  const [invTotal, setInvTotal] = useState(0);
  const [invPage, setInvPage] = useState(1);
  const [invStatus, setInvStatus] = useState('all');
  const [invQueryInput, setInvQueryInput] = useState('');
  const [invQuery, setInvQuery] = useState('');

  const [loading, setLoading] = useState(isAdmin);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summary, res] = await Promise.all([
        getAdminSummary(),
        listAdminUsers({ search: userQuery, page: userPage, pageSize: PAGE_SIZE }),
      ]);
      setPendingReviews(summary.pendingReviews || 0);
      setUsers(res.users);
      setUserTotal(res.total);
    } catch (err) {
      setError(err.message || 'Daftar pengguna gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [userQuery, userPage]);

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summary, res] = await Promise.all([
        getAdminSummary(),
        listAdminInvitations({ status: invStatus, search: invQuery, page: invPage, pageSize: PAGE_SIZE }),
      ]);
      setPendingReviews(summary.pendingReviews || 0);
      setInvitations(res.invitations);
      setInvTotal(res.total);
    } catch (err) {
      setError(err.message || 'Daftar undangan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [invStatus, invQuery, invPage]);

  useEffect(() => {
    if (!isAdmin) return;
    if (tab === 'users') loadUsers();
    else loadInvitations();
  }, [isAdmin, tab, loadUsers, loadInvitations]);

  const handleRoleToggle = async (user) => {
    const nextRole = user.role === 'admin' ? 'user' : 'admin';
    setBusyId(user.id);
    setError('');
    setNotice('');
    try {
      await updateAdminUserRole(user.id, nextRole);
      setNotice(`Role ${user.email} diubah menjadi ${nextRole}.`);
      await loadUsers();
    } catch (err) {
      setError(err.message || 'Gagal mengubah role pengguna.');
    } finally {
      setBusyId('');
    }
  };

  const handleGenerateResetLink = async (user) => {
    setBusyId(user.id);
    setError('');
    setNotice('');
    try {
      const result = await createAdminResetLink(user.id);
      setGeneratedReset(result);
      setNotice(`Tautan reset sekali pakai untuk ${result.email} dibuat (berlaku 30 menit).`);
    } catch (err) {
      setError(err.message || 'Gagal membuat tautan reset.');
    } finally {
      setBusyId('');
    }
  };

  const handleAssignPackage = async (user) => {
    const chosenPlan = planDrafts[user.id] || user.activeOrder?.plan || 'basic';
    setBusyId(user.id);
    setError('');
    setNotice('');
    try {
      await assignAdminUserPackage(user.id, chosenPlan);
      setNotice(`Paket pengguna ${user.email} diperbarui menjadi ${getPackage(chosenPlan)?.name || chosenPlan}.`);
      await loadUsers();
    } catch (err) {
      setError(err.message || 'Gagal memperbarui paket pengguna.');
    } finally {
      setBusyId('');
    }
  };

  if (!isAdmin) return <AdminAccessDenied />;

  const activeTotal = tab === 'users' ? userTotal : invTotal;
  const activePage = tab === 'users' ? userPage : invPage;
  const pageCount = Math.max(1, Math.ceil(activeTotal / PAGE_SIZE));

  return (
    <Layout>
      <section className="container admin-dashboard">
        <AdminNav pendingReviews={pendingReviews} />

        <header className="admin-dashboard__header">
          <div>
            <div className="eyebrow">AREA ADMIN · PENGGUNA &amp; KONTEN</div>
            <h1 className="display">Pengguna &amp; undangan.</h1>
            <p>Kelola akun terdaftar, aktivasi/upgrade paket, tautan reset sandi darurat, dan pantau undangan.</p>
          </div>
          <div className="admin-dashboard__actions">
            <button
              type="button"
              className={`btn${tab === 'users' ? ' btn--primary' : ''}`}
              onClick={() => setTab('users')}
            >
              Pengguna ({userTotal})
            </button>
            <button
              type="button"
              className={`btn${tab === 'invitations' ? ' btn--primary' : ''}`}
              onClick={() => setTab('invitations')}
            >
              Undangan ({invTotal})
            </button>
          </div>
        </header>

        {error && <p className="error-text" role="alert">{error}</p>}
        {notice && <p className="admin-payments__notice" role="status">{notice}</p>}

        {generatedReset && (
          <div className="editor-published-box" style={{ marginBottom: 18 }} role="status">
            <div>
              <strong>Tautan reset kata sandi untuk {generatedReset.email} (berlaku 30 menit, sekali pakai):</strong>
              <code>{generatedReset.resetUrl}</code>
            </div>
            <div className="editor-published-box__actions">
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => navigator.clipboard?.writeText(generatedReset.resetUrl)}
              >
                Salin tautan reset
              </button>
              <button type="button" className="btn btn--sm" onClick={() => setGeneratedReset(null)}>
                Tutup
              </button>
            </div>
          </div>
        )}

        {tab === 'users' ? (
          <section className="admin-dashboard__orders">
            <form
              className="admin-orders__filters"
              onSubmit={(e) => {
                e.preventDefault();
                setUserPage(1);
                setUserQuery(userQueryInput.trim());
              }}
            >
              <label className="field">
                Cari pengguna
                <input
                  className="input"
                  type="search"
                  placeholder="Nama atau email pengguna"
                  value={userQueryInput}
                  onChange={(e) => setUserQueryInput(e.target.value)}
                />
              </label>
              <div />
              <button className="btn btn--primary" type="submit">Cari</button>
            </form>

            {loading && <p className="admin-dashboard__empty" role="status">Memuat pengguna…</p>}
            {!loading && users.length === 0 && <p className="admin-dashboard__empty">Pengguna tidak ditemukan.</p>}
            {!loading && users.length > 0 && (
              <div className="admin-dashboard__table-wrap">
                <table className="admin-dashboard__table">
                  <thead>
                    <tr>
                      <th>Pengguna</th>
                      <th>Role</th>
                      <th>Paket aktif</th>
                      <th>Pesanan / Undangan</th>
                      <th>Kelola paket</th>
                      <th>Aksi akun</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => {
                      const isSelf = user.id === currentUserId;
                      const selectedPlan = planDrafts[user.id] || user.activeOrder?.plan || 'basic';
                      return (
                        <tr key={user.id}>
                          <td>
                            <strong>{user.name || 'Tanpa nama'}</strong>
                            <small>{user.email}</small>
                          </td>
                          <td>
                            <span className={`admin-order-status ${user.role === 'admin' ? 'admin-order-status--paid' : ''}`}>
                              {user.role}
                            </span>
                          </td>
                          <td>
                            {user.activeOrder
                              ? `Paket ${getPackage(user.activeOrder.plan)?.name || user.activeOrder.plan}`
                              : 'Belum aktif'}
                          </td>
                          <td>{user.orderCount} pesanan · {user.invitationCount} undangan</td>
                          <td>
                            <div className="admin-user-actions">
                              <select
                                aria-label={`Pilih paket untuk ${user.email}`}
                                className="input admin-user-select"
                                value={selectedPlan}
                                onChange={(e) => setPlanDrafts((prev) => ({ ...prev, [user.id]: e.target.value }))}
                              >
                                <option value="basic">Basic</option>
                                <option value="premium">Premium</option>
                                <option value="exclusive">Exclusive</option>
                              </select>
                              <button
                                type="button"
                                className="btn btn--sm"
                                disabled={busyId === user.id}
                                onClick={() => handleAssignPackage(user)}
                              >
                                Terapkan
                              </button>
                            </div>
                          </td>
                          <td>
                            <div className="admin-user-actions">
                              <button
                                type="button"
                                className="btn btn--sm"
                                disabled={isSelf || busyId === user.id}
                                onClick={() => handleRoleToggle(user)}
                                title={isSelf ? 'Tidak dapat mengubah role akun sendiri' : undefined}
                              >
                                {isSelf
                                  ? 'Akun Anda'
                                  : user.role === 'admin'
                                    ? 'Jadikan user'
                                    : 'Jadikan admin'}
                              </button>
                              <button
                                type="button"
                                className="btn btn--sm"
                                disabled={busyId === user.id}
                                onClick={() => handleGenerateResetLink(user)}
                              >
                                Link reset
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : (
          <section className="admin-dashboard__orders">
            <form
              className="admin-orders__filters"
              onSubmit={(e) => {
                e.preventDefault();
                setInvPage(1);
                setInvQuery(invQueryInput.trim());
              }}
            >
              <label className="field">
                Cari undangan atau pemilik
                <input
                  className="input"
                  type="search"
                  placeholder="Judul, slug, nama, atau email pemilik"
                  value={invQueryInput}
                  onChange={(e) => setInvQueryInput(e.target.value)}
                />
              </label>
              <label className="field">
                Status undangan
                <select
                  className="input"
                  value={invStatus}
                  onChange={(e) => {
                    setInvPage(1);
                    setInvStatus(e.target.value);
                  }}
                >
                  <option value="all">Semua status</option>
                  <option value="published">Terbit (Published)</option>
                  <option value="draft">Draft</option>
                </select>
              </label>
              <button className="btn btn--primary" type="submit">Cari</button>
            </form>

            {loading && <p className="admin-dashboard__empty" role="status">Memuat undangan…</p>}
            {!loading && invitations.length === 0 && <p className="admin-dashboard__empty">Belum ada undangan.</p>}
            {!loading && invitations.length > 0 && (
              <div className="admin-dashboard__table-wrap">
                <table className="admin-dashboard__table">
                  <thead>
                    <tr>
                      <th>Undangan</th>
                      <th>Pemilik</th>
                      <th>Template</th>
                      <th>Status</th>
                      <th>Tamu / RSVP / Ucapan</th>
                      <th>Dibuat</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invitations.map((inv) => (
                      <tr key={inv.id}>
                        <td>
                          <strong>{inv.judul}</strong>
                          <small>/u/{inv.slug}</small>
                        </td>
                        <td>
                          <strong>{inv.user?.name || '—'}</strong>
                          <small>{inv.user?.email || '—'}</small>
                        </td>
                        <td>
                          <strong>{inv.template?.name || '—'}</strong>
                          <small>{inv.template?.category || '—'}</small>
                        </td>
                        <td>
                          <span className={`admin-order-status ${inv.status === 'published' ? 'admin-order-status--paid' : 'admin-order-status--pending'}`}>
                            {inv.status === 'published' ? 'Published' : 'Draft'}
                          </span>
                        </td>
                        <td>
                          {inv._count?.guests ?? 0} tamu · {inv._count?.rsvp ?? 0} RSVP · {inv._count?.wishes ?? 0} ucapan
                        </td>
                        <td>{new Date(inv.createdAt).toLocaleDateString('id-ID')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <footer className="admin-orders__pagination">
          <span>Total {activeTotal} data</span>
          <div>
            <button
              className="btn"
              type="button"
              disabled={activePage <= 1 || loading}
              onClick={() => (tab === 'users' ? setUserPage((p) => p - 1) : setInvPage((p) => p - 1))}
            >
              Sebelumnya
            </button>
            <span>Halaman {activePage} / {pageCount}</span>
            <button
              className="btn"
              type="button"
              disabled={activePage >= pageCount || loading}
              onClick={() => (tab === 'users' ? setUserPage((p) => p + 1) : setInvPage((p) => p + 1))}
            >
              Berikutnya
            </button>
          </div>
        </footer>
      </section>
    </Layout>
  );
}
