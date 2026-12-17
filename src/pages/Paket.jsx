import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../auth';
import { formatPackagePrice, getPackage, PACKAGES } from '../data/packages';
import { getPackageAccess } from '../services/api';

export default function Paket() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const [activePackage, setActivePackage] = useState(null);
  const initialPackage = getPackage(params.get('paket') || localStorage.getItem('pride-plan')) || PACKAGES[0];
  const [chosen, setChosen] = useState(initialPackage.id);
  const selectedPackage = getPackage(chosen) || PACKAGES[0];
  const checkoutPath = session
    ? `/checkout?paket=${selectedPackage.id}`
    : `/masuk?paket=${selectedPackage.id}`;

  useEffect(() => {
    if (!session) {
      setActivePackage(null);
      return undefined;
    }
    let active = true;
    getPackageAccess()
      .then((res) => {
        if (active && res?.active) setActivePackage(res.package);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [session]);

  const selectAndProceed = (id) => {
    setChosen(id);
    localStorage.setItem('pride-plan', id);
    if (activePackage) {
      navigate('/dashboard');
      return;
    }
    navigate(session ? `/checkout?paket=${id}` : `/masuk?paket=${id}`);
  };

  return (
    <Layout>
      <section className="container page-head">
        <div className="eyebrow">PAKET PRIDE</div>
        <h1 className="display page-head__title">Pilih paket untuk undanganmu.</h1>
        <p className="lead page-head__text">
          Klik paket yang kamu inginkan untuk langsung melanjutkan ke tahap berikutnya.
        </p>
      </section>

      <div className="container plan-grid" role="list" aria-label="Pilih paket Pride">
        {PACKAGES.map((plan) => (
          <article
            role="listitem"
            className={`plan-card${chosen === plan.id ? ' plan-card--selected' : ''}${plan.featured ? ' plan-card--popular' : ''}`}
            key={plan.id}
            onClick={() => selectAndProceed(plan.id)}
          >
            {plan.featured && <span className="plan-ribbon">Pilihan populer</span>}
            <span className="eyebrow">PAKET {plan.name.toUpperCase()}</span>
            <span className="display plan-card__title">{plan.name}</span>
            <span className="plan-card__description">{plan.description}</span>
            <span className="plan-price">
              {formatPackagePrice(plan.price)}
              <small> / paket</small>
            </span>
            <ul>
              {plan.features.map((feature) => <li key={feature}>{feature}</li>)}
            </ul>
            <button
              type="button"
              className="plan-card__selection"
              onClick={(event) => {
                event.stopPropagation();
                selectAndProceed(plan.id);
              }}
            >
              {activePackage
                ? 'Buka dashboard →'
                : chosen === plan.id
                  ? `Lanjut dengan ${plan.name} →`
                  : `Pilih paket ${plan.name} →`}
            </button>
          </article>
        ))}
      </div>

      <section className="container checkout-strip">
        <div>
          <h2 className="display">{activePackage ? `Paket aktif: ${activePackage.name}` : 'Lanjut ke pembayaran'}</h2>
          <p>
            {activePackage
              ? `Anda sudah memiliki paket ${activePackage.name} aktif. Buka dashboard untuk mengelola undangan atau hubungi admin untuk upgrade paket.`
              : (
                <>
                  Paket terpilih: <strong>{selectedPackage.name}</strong> · {formatPackagePrice(selectedPackage.price)}.
                  {' '}Admin akan memverifikasi pembayaran sebelum paket diaktifkan.
                </>
              )}
          </p>
        </div>
        <Link className="btn btn--primary" to={activePackage ? '/dashboard' : checkoutPath}>
          {activePackage ? 'Buka dashboard' : 'Lanjut pembayaran'} <span aria-hidden="true">→</span>
        </Link>
      </section>
    </Layout>
  );
}
