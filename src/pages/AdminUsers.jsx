import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth';
import AdminShell from '../components/AdminShell';
import { ConfirmDialog, useToast } from '../components/Feedback';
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
  const { adminSession } = useAuth();
  const toast = useToast();
  const currentUserId = adminSession?.user?.id;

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

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [pendingRoleUser, setPendingRoleUser] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadUsers = useCallback(async ({ forceSummary = false } = {}) => {
    setLoading(true);
    setError('');
    try {
      const [summary, res] = await Promise.all([
        getAdminSummary({ force: forceSummary }),
        listAdminUsers({ search: userQuery, page: userPage, pageSize: PAGE_SIZE }),
      ]);
      setPendingReviews(summary.pendingReviews || 0);
      setUsers(res.users || []);
      setUserTotal(res.total || 0);
    } catch (err) {
      setError(err.message || 'Daftar pengguna gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [userQuery, userPage]);

  const loadInvitations = useCallback(async ({ forceSummary = false } = {}) => {
    setLoading(true);
    setError('');
    try {
      const [summary, res] = await Promise.all([
        getAdminSummary({ force: forceSummary }),
        listAdminInvitations({ status: invStatus, search: invQuery, page: invPage, pageSize: PAGE_SIZE }),
      ]);
      setPendingReviews(summary.pendingReviews || 0);
      setInvitations(res.invitations || []);
      setInvTotal(res.total || 0);
    } catch (err) {
      setError(err.message || 'Daftar undangan gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [invStatus, invQuery, invPage]);

  useEffect(() => {
    if (tab === 'users') loadUsers();
    else loadInvitations();
  }, [tab, loadUsers, loadInvitations]);

  const confirmRoleToggle = async () => {
    if (!pendingRoleUser) return;
    const user = pendingRoleUser;
    const nextRole = user.role === 'admin' ? 'user' : 'admin';
    setBusyId(user.id);
    setError('');
    setNotice('');
    try {
      await updateAdminUserRole(user.id, nextRole);
      const okMsg = `Role ${user.email} berhasil diubah menjadi ${nextRole}.`;
      setNotice(okMsg);
      toast.success(okMsg);
      setPendingRoleUser(null);
      await loadUsers();
    } catch (err) {
      const errMsg = err.message || 'Gagal mengubah role pengguna.';
      setError(errMsg);
      toast.error(errMsg);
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
      const okMsg = `Tautan reset sekali pakai untuk ${result.email} dibuat (berlaku 30 menit).`;
      setNotice(okMsg);
      toast.success(okMsg);
    } catch (err) {
      const errMsg = err.message || 'Gagal membuat tautan reset.';
      setError(errMsg);
      toast.error(errMsg);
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
      const okMsg = `Paket ${user.email} berhasil diperbarui menjadi ${getPackage(chosenPlan)?.name || chosenPlan}.`;
      setNotice(okMsg);
      toast.success(okMsg);
      await loadUsers({ forceSummary: true });
    } catch (err) {
      const errMsg = err.message || 'Gagal memperbarui paket pengguna.';
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setBusyId('');
    }
  };

  const activeTotal = tab === 'users' ? userTotal : invTotal;
  const activePage = tab === 'users' ? userPage : invPage;
  const pageCount = Math.max(1, Math.ceil(activeTotal / PAGE_SIZE));

  return (
    <AdminShell
      pendingReviews={pendingReviews}
      onRefresh={() => (tab === 'users' ? loadUsers({ forceSummary: true }) : loadInvitations({ forceSummary: true }))}
      refreshing={loading}
    >
      <div className="adm-greeting">
        <div>
          <h1>Pengguna &amp; Undangan Pelanggan</h1>
          <p>Kelola akun terdaftar, upgrade/aktivasi paket manual, terbitkan tautan reset darurat, dan pantau undangan.</p>
        </div>
        <div className="adm-seg-switch">
          <button
            type="button"
            className={tab === 'users' ? 'is-active' : ''}
            onClick={() => setTab('users')}
          >
            Pengguna ({userTotal})
          </button>
          <button
            type="button"
            className={tab === 'invitations' ? 'is-active' : ''}
            onClick={() => setTab('invitations')}
          >
            Undangan ({invTotal})
          </button>
        </div>
      </div>

      {error && <div className="adm-alert adm-alert--error" role="alert">{error}</div>}
      {notice && <div className="adm-alert adm-alert--ok" role="status">{notice}</div>}

      {generatedReset && (
        <div className="adm-card adm-reset-box" role="status">
          <div>
            <strong>Tautan reset kata sandi untuk {generatedReset.email} (berlaku 30 menit, sekali pakai):</strong>
            <code>{generatedReset.resetUrl}</code>
          </div>
          <div className="adm-row-actions">
            <button
              type="button"
              className="adm-btn-dark"
              onClick={() => navigator.clipboard?.writeText(generatedReset.resetUrl)}
            >
              Salin Tautan Reset
            </button>
            <button type="button" className="adm-btn-ghost" onClick={() => setGeneratedReset(null)}>
              Tutup
            </button>
          </div>
        </div>
      )}

      <section className="adm-card">
        {tab === 'users' ? (
          <>
            <div className="adm-table-header">
              <div>
                <h3>Akun Pengguna</h3>
                <p>Kelola paket aktif dan hak akses akun</p>
              </div>
              <form
                className="adm-table-controls"
                onSubmit={(e) => {
                  e.preventDefault();
                  setUserPage(1);
                  setUserQuery(userQueryInput.trim());
                }}
              >
                <input
                  className="adm-search-input"
                  type="search"
                  placeholder="Cari nama atau email…"
                  value={userQueryInput}
                  onChange={(e) => setUserQueryInput(e.target.value)}
                />
                <button className="adm-btn-dark" type="submit">Cari</button>
              </form>
            </div>

            {loading && <p className="adm-empty-inline" role="status">Memuat pengguna…</p>}
            {!loading && users.length === 0 && <p className="adm-empty-inline">Pengguna tidak ditemukan.</p>}
            {!loading && users.length > 0 && (
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Pengguna</th>
                      <th>Role</th>
                      <th>Paket Aktif</th>
                      <th>Pesanan / Undangan</th>
                      <th>Kelola Paket</th>
                      <th>Aksi Akun</th>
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
                            <span className={`adm-status-dot ${user.role === 'admin' ? 'adm-status-dot--paid' : 'adm-status-dot--pending'}`}>
                              <i />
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
                            <div className="adm-row-actions">
                              <select
                                aria-label={`Pilih paket untuk ${user.email}`}
                                className="adm-select-pill"
                                value={selectedPlan}
                                onChange={(e) => setPlanDrafts((prev) => ({ ...prev, [user.id]: e.target.value }))}
                              >
                                <option value="basic">Basic</option>
                                <option value="premium">Premium</option>
                                <option value="exclusive">Exclusive</option>
                              </select>
                              <button
                                type="button"
                                className="adm-btn-xs"
                                disabled={busyId === user.id}
                                onClick={() => handleAssignPackage(user)}
                              >
                                Terapkan
                              </button>
                            </div>
                          </td>
                          <td>
                            <div className="adm-row-actions">
                              <button
                                type="button"
                                className="adm-btn-xs"
                                disabled={isSelf || busyId === user.id}
                                onClick={() => setPendingRoleUser(user)}
                              >
                                {isSelf
                                  ? 'Akun Anda'
                                  : user.role === 'admin'
                                    ? 'Jadikan user'
                                    : 'Jadikan admin'}
                              </button>
                              <button
                                type="button"
                                className="adm-btn-xs"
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
          </>
        ) : (
          <>
            <div className="adm-table-header">
              <div>
                <h3>Undangan Pelanggan</h3>
                <p>Pantau tautan undangan draft dan terbit</p>
              </div>
              <form
                className="adm-table-controls"
                onSubmit={(e) => {
                  e.preventDefault();
                  setInvPage(1);
                  setInvQuery(invQueryInput.trim());
                }}
              >
                <input
                  className="adm-search-input"
                  type="search"
                  placeholder="Judul, slug, atau pemilik…"
                  value={invQueryInput}
                  onChange={(e) => setInvQueryInput(e.target.value)}
                />
                <select
                  className="adm-select-pill"
                  aria-label="Filter status undangan"
                  value={invStatus}
                  onChange={(e) => {
                    setInvPage(1);
                    setInvStatus(e.target.value);
                  }}
                >
                  <option value="all">Semua status</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
                <button className="adm-btn-dark" type="submit">Cari</button>
              </form>
            </div>

            {loading && <p className="adm-empty-inline" role="status">Memuat undangan…</p>}
            {!loading && invitations.length === 0 && <p className="adm-empty-inline">Belum ada undangan.</p>}
            {!loading && invitations.length > 0 && (
              <div className="adm-table-wrap">
                <table className="adm-table">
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
                          <span className={`adm-status-dot ${inv.status === 'published' ? 'adm-status-dot--paid' : 'adm-status-dot--pending'}`}>
                            <i />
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
          </>
        )}

        <footer className="adm-pagination">
          <span>Total {activeTotal} data</span>
          <div>
            <button
              className="adm-btn-xs"
              type="button"
              disabled={activePage <= 1 || loading}
              onClick={() => (tab === 'users' ? setUserPage((p) => p - 1) : setInvPage((p) => p - 1))}
            >
              Sebelumnya
            </button>
            <span>Halaman {activePage} / {pageCount}</span>
            <button
              className="adm-btn-xs"
              type="button"
              disabled={activePage >= pageCount || loading}
              onClick={() => (tab === 'users' ? setUserPage((p) => p + 1) : setInvPage((p) => p + 1))}
            >
              Berikutnya
            </button>
          </div>
        </footer>
      </section>
      <ConfirmDialog
        open={Boolean(pendingRoleUser)}
        eyebrow="UBAH HAK AKSES"
        title={pendingRoleUser?.role === 'admin' ? 'Turunkan ke akun user?' : 'Berikan hak akses admin?'}
        description={
          pendingRoleUser
            ? `Ubah role akun ${pendingRoleUser.email} menjadi ${pendingRoleUser.role === 'admin' ? 'user biasa' : 'admin'}?`
            : ''
        }
        confirmLabel="Ya, ubah role"
        cancelLabel="Batal"
        danger={pendingRoleUser?.role !== 'admin'}
        busy={Boolean(busyId)}
        onCancel={() => setPendingRoleUser(null)}
        onConfirm={confirmRoleToggle}
      />
    </AdminShell>
  );
}
