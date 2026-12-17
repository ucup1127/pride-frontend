import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { RequireAdmin, RequireAuth } from './auth';
import Home from './pages/Home';
import Login from './pages/Login';

const Katalog = lazy(() => import('./pages/Katalog'));
const Undangan = lazy(() => import('./pages/Undangan'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Guests = lazy(() => import('./pages/Guests'));
const Tutorial = lazy(() => import('./pages/Tutorial'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Acara = lazy(() => import('./pages/Acara'));
const Fitur = lazy(() => import('./pages/Fitur'));
const Paket = lazy(() => import('./pages/Paket'));
const Checkout = lazy(() => import('./pages/Checkout'));
const EditorTemplate = lazy(() => import('./pages/EditorTemplate'));
const FAQ = lazy(() => import('./pages/FAQ'));
const Bantuan = lazy(() => import('./pages/Bantuan'));
const RequirePaidPlan = lazy(() => import('./components/RequirePaidPlan'));
const AdminPayments = lazy(() => import('./pages/AdminPayments'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const AdminSettings = lazy(() => import('./pages/AdminSettings'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollManager />
      <Suspense fallback={<div className="container package-access-loading" role="status">Memuat halaman…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/acara" element={<Acara />} />
          <Route path="/fitur" element={<Fitur />} />
          <Route path="/paket" element={<Paket />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/katalog" element={<Katalog />} />
          <Route path="/editor" element={<RequireAuth><RequirePaidPlan><EditorTemplate /></RequirePaidPlan></RequireAuth>} />
          <Route path="/undangan" element={<Undangan />} />
          <Route path="/undangan/:slug" element={<Undangan />} />
          <Route path="/u/:slug" element={<Undangan />} />
          <Route path="/tutorial" element={<Tutorial />} />
          <Route path="/faq" element={<FAQ />} />
          <Route path="/bantuan" element={<Bantuan />} />
          <Route path="/masuk" element={<Login />} />
          <Route path="/lupa-sandi" element={<ForgotPassword />} />
          <Route path="/reset-sandi" element={<ResetPassword />} />
          <Route path="/dashboard" element={<RequireAuth><RequirePaidPlan><Dashboard /></RequirePaidPlan></RequireAuth>} />
          <Route path="/dashboard/tamu" element={<RequireAuth><RequirePaidPlan><Guests /></RequirePaidPlan></RequireAuth>} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<RequireAdmin><AdminDashboard /></RequireAdmin>} />
          <Route path="/admin/payments" element={<RequireAdmin><AdminPayments /></RequireAdmin>} />
          <Route path="/admin/users" element={<RequireAdmin><AdminUsers /></RequireAdmin>} />
          <Route path="/admin/settings" element={<RequireAdmin><AdminSettings /></RequireAdmin>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}
