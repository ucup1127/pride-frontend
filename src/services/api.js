import { API_BASE_URL, DEMO_MODE } from '../config';
import { TEMPLATES } from '../data/templates';

const TOKEN_KEY = 'pride_token';
const ADMIN_TOKEN_KEY = 'pride_admin_token';
const DEMO_UNDANGAN_KEY = 'pride_demo_undangan';
const DEMO_GUESTS_KEY = 'pride_demo_guests';
const DEMO_ORDERS_KEY = 'pride_demo_orders';
const DEMO_PAYMENT_OPTIONS = [
  { method: 'bank_transfer', provider: 'SeaBank', accountNumber: '0000000000', accountHolder: 'Luthfi Yusuf', isPlaceholder: true },
  { method: 'ewallet', provider: 'DANA', accountNumber: '081225367526', accountHolder: 'Luthfi Yusuf' },
];
let packageAccessCache = { data: null, expiresAt: 0, pending: null };
let adminSummaryCache = { data: null, expiresAt: 0, pending: null };
let lastWarmUpAt = 0;

export function invalidatePackageAccessCache() {
  packageAccessCache = { data: null, expiresAt: 0, pending: null };
}

export function invalidateAdminSummaryCache() {
  adminSummaryCache = { data: null, expiresAt: 0, pending: null };
}

export function warmUpServer() {
  if (DEMO_MODE || typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastWarmUpAt < 45_000) return;
  lastWarmUpAt = now;
  fetch(`${API_BASE_URL}/health`, { method: 'GET' }).catch(() => {});
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => {
  invalidatePackageAccessCache();
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
};

export const getAdminToken = () => {
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setAdminToken = (t) => {
  invalidateAdminSummaryCache();
  try {
    if (t) window.sessionStorage.setItem(ADMIN_TOKEN_KEY, t);
    else window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // Abaikan jika sessionStorage diblokir
  }
};

function getDemoUndangan() {
  const saved = JSON.parse(localStorage.getItem(DEMO_UNDANGAN_KEY) || 'null');
  if (saved) return saved;
  return [{
    id: 'demo-undangan',
    judul: 'Undangan demo',
    templateId: 'aurelia',
    status: 'draft',
  }];
}

function getDemoGuests() {
  return JSON.parse(localStorage.getItem(DEMO_GUESTS_KEY) || '[]');
}

function getDemoOrders() {
  return JSON.parse(localStorage.getItem(DEMO_ORDERS_KEY) || '[]');
}

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth === 'admin') {
    const t = getAdminToken();
    if (t) headers.Authorization = `Bearer ${t}`;
  } else if (auth) {
    const t = getToken();
    if (t) headers.Authorization = `Bearer ${t}`;
  }
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke server Pride. Periksa koneksi internet atau konfigurasi server API.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (auth === 'admin' && (res.status === 401 || res.status === 403)) {
      setAdminToken(null);
      try {
        window.sessionStorage.removeItem('pride_admin_session');
        window.dispatchEvent(new CustomEvent('pride-admin-expired'));
      } catch {
        // Abaikan jika sessionStorage diblokir
      }
    }
    throw new Error(json.message || `HTTP ${res.status}`);
  }
  return json.data ?? json;
}

// ============ MOCK (DEMO_MODE) ============
const mock = {
  async register({ email, name }) {
    if (!email || !name) throw new Error('Nama dan email wajib diisi');
    return {
      token: `demo-token-${email}`,
      user: { id: 'demo-user', email, name, role: 'USER' },
    };
  },
  async login({ email, password }) {
    if (!email || !password) throw new Error('Email dan kata sandi wajib diisi');
    return {
      token: `demo-token-${email}`,
      user: { id: 'demo-user', email, name: email.split('@')[0], role: 'USER' },
    };
  },
  async googleLogin() {
    throw new Error('Login Google tidak tersedia pada mode demo.');
  },
  async me() {
    const session = JSON.parse(localStorage.getItem('pride_session') || '{}');
    return { phone: session.phone, name: 'Demo User' };
  },
  async listTemplates() { return TEMPLATES; },
  async detailTemplate(id) { return TEMPLATES.find((t) => t.id === id); },

  async listUndangan() { return getDemoUndangan(); },
  async createUndangan(data) {
    const created = { id: `demo-${Date.now()}`, ...data };
    const invitations = [...getDemoUndangan(), created];
    localStorage.setItem(DEMO_UNDANGAN_KEY, JSON.stringify(invitations));
    return created;
  },
  async updateUndangan(id, data) {
    const invitations = getDemoUndangan().map((item) =>
      item.id === id ? { ...item, ...data } : item,
    );
    localStorage.setItem(DEMO_UNDANGAN_KEY, JSON.stringify(invitations));
    return invitations.find((item) => item.id === id);
  },
  async deleteUndangan(id) {
    localStorage.setItem(
      DEMO_UNDANGAN_KEY,
      JSON.stringify(getDemoUndangan().filter((item) => item.id !== id)),
    );
    return { ok: true };
  },

  // Guests / tamu
  async listGuests(undanganId) {
    return getDemoGuests().filter((guest) => guest.undanganId === undanganId);
  },
  async addGuest(data) {
    const created = {
      id: `guest-${Date.now()}`,
      status: 'pending',
      slug: `tamu-${Date.now()}`,
      ...data,
    };
    localStorage.setItem(DEMO_GUESTS_KEY, JSON.stringify([...getDemoGuests(), created]));
    return created;
  },
  async bulkAddGuests(undanganId, guests) {
    const created = guests.map((guest, index) => ({
      id: `guest-${Date.now()}-${index}`,
      undanganId,
      status: 'pending',
      slug: `tamu-${Date.now()}-${index}`,
      ...guest,
    }));
    localStorage.setItem(DEMO_GUESTS_KEY, JSON.stringify([...getDemoGuests(), ...created]));
    return { count: created.length };
  },
  async deleteGuest(id) {
    localStorage.setItem(
      DEMO_GUESTS_KEY,
      JSON.stringify(getDemoGuests().filter((guest) => guest.id !== id)),
    );
    return { ok: true };
  },

  // Wishes / ucapan
  async listWishes() { return []; },
  async submitRsvp(data) {
    return { id: 'rsvp-' + Date.now(), ...data, createdAt: new Date().toISOString() };
  },
  async getPaymentOptions() {
    return DEMO_PAYMENT_OPTIONS;
  },
  async createManualOrder(data) {
    const prices = { basic: 39000, premium: 79000, exclusive: 149000 };
    const order = {
      id: `demo-order-${Date.now()}`,
      plan: data.plan,
      amount: prices[data.plan],
      paymentMethod: data.paymentMethod,
      contactPhone: data.phone,
      status: 'pending',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    };
    const instructions = DEMO_PAYMENT_OPTIONS.find((option) => option.method === data.paymentMethod);
    localStorage.setItem(DEMO_ORDERS_KEY, JSON.stringify([...getDemoOrders(), order]));
    return { order, instructions };
  },
  async getManualOrder(id) {
    const order = getDemoOrders().find((item) => item.id === id);
    if (!order) throw new Error('Pesanan demo tidak ditemukan');
    return {
      order,
      instructions: DEMO_PAYMENT_OPTIONS.find((option) => option.method === order.paymentMethod),
    };
  },
  async submitManualTransfer(id, details) {
    const orders = getDemoOrders();
    const order = orders.find((item) => item.id === id);
    if (!order || order.status !== 'pending') throw new Error('Pesanan tidak dapat dilaporkan');
    const updated = {
      ...order,
      transferAmount: Number(details.amount),
      transferSenderName: details.senderName,
      transferReference: details.reference,
      transferDate: details.transferDate,
      status: Number(details.amount) === order.amount
        ? 'review'
        : Number(details.amount) < order.amount ? 'underpaid' : 'overpaid',
    };
    localStorage.setItem(
      DEMO_ORDERS_KEY,
      JSON.stringify(orders.map((item) => item.id === id ? updated : item)),
    );
    return updated;
  },
  async getPackageAccess() {
    return { active: false, package: null, invitationCount: 0, remainingInvitations: 0 };
  },
  async listAdminOrders() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async getAdminSummary() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async approveAdminOrder() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async rejectAdminOrder() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async refundAdminOrder() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async listAdminUsers() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async updateAdminUserRole() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async listAdminInvitations() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async getAdminPaymentSettings() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async updateAdminPaymentSettings() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async createAdminResetLink() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async assignAdminUserPackage() {
    throw new Error('Panel admin memerlukan backend aktif.');
  },
  async getAdminAuthConfig() {
    return { requiresSecurityCode: false };
  },
  async adminLogin() {
    throw new Error('Portal admin memerlukan backend aktif.');
  },
  async getAdminSession() {
    throw new Error('Portal admin memerlukan backend aktif.');
  },
  async adminLogout() {
    return { loggedOut: true };
  },
  async setupAdmin2FA() {
    throw new Error('Portal admin memerlukan backend aktif.');
  },
  async enableAdmin2FA() {
    throw new Error('Portal admin memerlukan backend aktif.');
  },
  async disableAdmin2FA() {
    throw new Error('Portal admin memerlukan backend aktif.');
  },
  async listAdminAuditLogs() {
    throw new Error('Portal admin memerlukan backend aktif.');
  },
  async forgotPassword() {
    return { requested: true };
  },
  async verifyResetToken() {
    throw new Error('Verifikasi token reset memerlukan backend aktif.');
  },
  async resetPassword() {
    throw new Error('Reset kata sandi memerlukan backend aktif.');
  },
  async changePassword() {
    throw new Error('Ubah kata sandi memerlukan backend aktif.');
  },
  async publishUndangan(id) {
    const invitations = getDemoUndangan().map((item) =>
      item.id === id ? { ...item, status: 'published', isPublic: true } : item,
    );
    localStorage.setItem(DEMO_UNDANGAN_KEY, JSON.stringify(invitations));
    return invitations.find((item) => item.id === id);
  },
  async getPublicUndangan() {
    return null;
  },
  async getGuestBySlug() {
    return null;
  },
  async submitGuestRsvpBySlug(data) {
    return { id: `guest-rsvp-${Date.now()}`, ...data };
  },
  async cancelManualOrder(id) {
    const orders = getDemoOrders().map((item) =>
      item.id === id ? { ...item, status: 'cancelled' } : item,
    );
    localStorage.setItem(DEMO_ORDERS_KEY, JSON.stringify(orders));
    return orders.find((item) => item.id === id);
  },
};

// ============ REAL ============
const real = {
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  googleLogin: (credential) =>
    request('/auth/google', { method: 'POST', body: { credential } }),
  forgotPassword: (email) =>
    request('/auth/forgot-password', { method: 'POST', body: { email } }),
  verifyResetToken: (token) =>
    request(`/auth/reset-password/verify?token=${encodeURIComponent(token)}`),
  resetPassword: (data) =>
    request('/auth/reset-password', { method: 'POST', body: data }),
  changePassword: (data) =>
    request('/auth/change-password', { method: 'POST', body: data, auth: true }),
  me: () => request('/auth/me', { auth: true }),

  listTemplates: (category) =>
    request(
      `/templates${
        category && category !== 'Semua'
          ? `?category=${encodeURIComponent(category)}`
          : ''
      }`,
    ),
  detailTemplate: (id) => request(`/templates/${id}`),

  listUndangan: ({ summary = false } = {}) =>
    request(`/undangan${summary ? '?summary=1' : ''}`, { auth: true }),
  getUndangan: (id) => request(`/undangan/${encodeURIComponent(id)}`, { auth: true }),
  getPublicUndangan: (slug) => request(`/undangan/public/${encodeURIComponent(slug)}`),
  createUndangan: (data) => request('/undangan', { method: 'POST', body: data, auth: true }),
  updateUndangan: (id, data) =>
    request(`/undangan/${id}`, { method: 'PUT', body: data, auth: true }),
  publishUndangan: (id) =>
    request(`/undangan/${encodeURIComponent(id)}/publish`, { method: 'POST', auth: true }),
  deleteUndangan: (id) => request(`/undangan/${id}`, { method: 'DELETE', auth: true }),

  // Guests / tamu
  listGuests: (undanganId) =>
    request(`/guests?undanganId=${encodeURIComponent(undanganId)}`, { auth: true }),
  getGuestBySlug: (slug) => request(`/guests/by-slug/${encodeURIComponent(slug)}`),
  submitGuestRsvpBySlug: (data) => request('/guests/rsvp', { method: 'POST', body: data }),
  addGuest: (data) => request('/guests', { method: 'POST', body: data, auth: true }),
  bulkAddGuests: (undanganId, guests) =>
    request('/guests/bulk', { method: 'POST', body: { undanganId, guests }, auth: true }),
  deleteGuest: (id) =>
    request(`/guests/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),

  // Wishes / ucapan (RSVP)
  listWishes: (undanganId) => {
    if (!undanganId) return Promise.resolve([]);
    return request(`/wishes/${encodeURIComponent(undanganId)}`);
  },
  submitRsvp: (data) => request('/rsvp', { method: 'POST', body: data }),
  getPaymentOptions: () => request('/manual-payment/options'),
  createManualOrder: async (data) => {
    const res = await request('/manual-payment/orders', { method: 'POST', body: data, auth: true });
    invalidatePackageAccessCache();
    return res;
  },
  getManualOrder: (id) => request(`/manual-payment/orders/${encodeURIComponent(id)}`, { auth: true }),
  cancelManualOrder: async (id) => {
    const res = await request(`/manual-payment/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST', auth: true });
    invalidatePackageAccessCache();
    return res;
  },
  submitManualTransfer: async (id, data) => {
    const res = await request(`/manual-payment/orders/${encodeURIComponent(id)}/transfer`, {
      method: 'POST',
      body: data,
      auth: true,
    });
    invalidatePackageAccessCache();
    return res;
  },
  getPackageAccess: ({ force = false } = {}) => {
    if (!getToken()) {
      return Promise.resolve({ active: false, package: null, invitationCount: 0, remainingInvitations: 0 });
    }
    const now = Date.now();
    if (!force && packageAccessCache.data && now < packageAccessCache.expiresAt) {
      return Promise.resolve(packageAccessCache.data);
    }
    if (!force && packageAccessCache.pending) {
      return packageAccessCache.pending;
    }
    const req = request('/manual-payment/access', { auth: true })
      .then((data) => {
        packageAccessCache = { data, expiresAt: Date.now() + 15_000, pending: null };
        return data;
      })
      .catch((error) => {
        packageAccessCache.pending = null;
        throw error;
      });
    packageAccessCache.pending = req;
    return req;
  },
  getAdminAuthConfig: () => request('/auth/admin/config'),
  adminLogin: (data) => request('/auth/admin/login', { method: 'POST', body: data }),
  getAdminSession: () => request('/auth/admin/session', { auth: 'admin' }),
  adminLogout: () => request('/auth/admin/logout', { method: 'POST', auth: 'admin' }),
  setupAdmin2FA: () => request('/auth/admin/2fa/setup', { method: 'POST', auth: 'admin' }),
  enableAdmin2FA: (totpCode) =>
    request('/auth/admin/2fa/enable', { method: 'POST', body: { totpCode }, auth: 'admin' }),
  disableAdmin2FA: (data) =>
    request('/auth/admin/2fa/disable', { method: 'POST', body: data, auth: 'admin' }),
  getAdminSummary: ({ force = false } = {}) => {
    if (!getAdminToken()) {
      return Promise.reject(new Error('Sesi admin diperlukan.'));
    }
    const now = Date.now();
    if (!force && adminSummaryCache.data && now < adminSummaryCache.expiresAt) {
      return Promise.resolve(adminSummaryCache.data);
    }
    if (!force && adminSummaryCache.pending) {
      return adminSummaryCache.pending;
    }
    const req = request('/manual-payment/admin/summary', { auth: 'admin' })
      .then((data) => {
        adminSummaryCache = { data, expiresAt: Date.now() + 15_000, pending: null };
        return data;
      })
      .catch((error) => {
        adminSummaryCache.pending = null;
        throw error;
      });
    adminSummaryCache.pending = req;
    return req;
  },
  listAdminOrders: (filters = {}) => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
    });
    return request(`/manual-payment/admin/orders?${query.toString()}`, { auth: 'admin' });
  },
  approveAdminOrder: async (id) => {
    const res = await request(`/manual-payment/admin/orders/${encodeURIComponent(id)}/approve`, { method: 'POST', auth: 'admin' });
    invalidateAdminSummaryCache();
    return res;
  },
  rejectAdminOrder: async (id, data) => {
    const res = await request(`/manual-payment/admin/orders/${encodeURIComponent(id)}/reject`, { method: 'POST', body: data, auth: 'admin' });
    invalidateAdminSummaryCache();
    return res;
  },
  refundAdminOrder: async (id, data) => {
    const res = await request(`/manual-payment/admin/orders/${encodeURIComponent(id)}/refund`, { method: 'POST', body: data, auth: 'admin' });
    invalidateAdminSummaryCache();
    return res;
  },
  listAdminUsers: (filters = {}) => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
    });
    return request(`/manual-payment/admin/users?${query.toString()}`, { auth: 'admin' });
  },
  updateAdminUserRole: (id, role) =>
    request(`/manual-payment/admin/users/${encodeURIComponent(id)}/role`, { method: 'PATCH', body: { role }, auth: 'admin' }),
  createAdminResetLink: (id) =>
    request(`/manual-payment/admin/users/${encodeURIComponent(id)}/reset-link`, { method: 'POST', auth: 'admin' }),
  assignAdminUserPackage: async (id, plan) => {
    const res = await request(`/manual-payment/admin/users/${encodeURIComponent(id)}/package`, { method: 'POST', body: { plan }, auth: 'admin' });
    invalidateAdminSummaryCache();
    return res;
  },
  listAdminInvitations: (filters = {}) => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
    });
    return request(`/manual-payment/admin/invitations?${query.toString()}`, { auth: 'admin' });
  },
  getAdminPaymentSettings: () =>
    request('/manual-payment/admin/payment-settings', { auth: 'admin' }),
  updateAdminPaymentSettings: async (data) => {
    const res = await request('/manual-payment/admin/payment-settings', { method: 'PUT', body: data, auth: 'admin' });
    invalidateAdminSummaryCache();
    return res;
  },
  listAdminAuditLogs: (filters = {}) => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
    });
    return request(`/manual-payment/admin/audit-logs?${query.toString()}`, { auth: 'admin' });
  },
};

const impl = DEMO_MODE ? mock : real;

export const login = impl.login;
export const register = impl.register;
export const googleLogin = impl.googleLogin;
export const forgotPassword = impl.forgotPassword;
export const verifyResetToken = impl.verifyResetToken;
export const resetPassword = impl.resetPassword;
export const changePassword = impl.changePassword;
export const me = impl.me;
export const listTemplates = impl.listTemplates;
export const detailTemplate = impl.detailTemplate;
export const listUndangan = impl.listUndangan;
export const getUndangan = impl.getUndangan;
export const getPublicUndangan = impl.getPublicUndangan;
export const createUndangan = impl.createUndangan;
export const updateUndangan = impl.updateUndangan;
export const publishUndangan = impl.publishUndangan;
export const deleteUndangan = impl.deleteUndangan;
export const listGuests = impl.listGuests;
export const getGuestBySlug = impl.getGuestBySlug;
export const submitGuestRsvpBySlug = impl.submitGuestRsvpBySlug;
export const addGuest = impl.addGuest;
export const bulkAddGuests = impl.bulkAddGuests;
export const deleteGuest = impl.deleteGuest;
export const listWishes = impl.listWishes;
export const submitRsvp = impl.submitRsvp;
export const getPaymentOptions = impl.getPaymentOptions;
export const createManualOrder = impl.createManualOrder;
export const getManualOrder = impl.getManualOrder;
export const cancelManualOrder = impl.cancelManualOrder;
export const submitManualTransfer = impl.submitManualTransfer;
export const getPackageAccess = impl.getPackageAccess;
export const getAdminAuthConfig = impl.getAdminAuthConfig;
export const adminLogin = impl.adminLogin;
export const getAdminSession = impl.getAdminSession;
export const adminLogout = impl.adminLogout;
export const setupAdmin2FA = impl.setupAdmin2FA;
export const enableAdmin2FA = impl.enableAdmin2FA;
export const disableAdmin2FA = impl.disableAdmin2FA;
export const listAdminOrders = impl.listAdminOrders;
export const getAdminSummary = impl.getAdminSummary;
export const approveAdminOrder = impl.approveAdminOrder;
export const rejectAdminOrder = impl.rejectAdminOrder;
export const refundAdminOrder = impl.refundAdminOrder;
export const listAdminUsers = impl.listAdminUsers;
export const updateAdminUserRole = impl.updateAdminUserRole;
export const createAdminResetLink = impl.createAdminResetLink;
export const assignAdminUserPackage = impl.assignAdminUserPackage;
export const listAdminInvitations = impl.listAdminInvitations;
export const getAdminPaymentSettings = impl.getAdminPaymentSettings;
export const updateAdminPaymentSettings = impl.updateAdminPaymentSettings;
export const listAdminAuditLogs = impl.listAdminAuditLogs;