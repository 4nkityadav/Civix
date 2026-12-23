import { useEffect, useState } from 'react';
import { fetchProtectedSummary } from '../services/authApi';
import type { User } from '../types/auth';
import { CivicPulseLogo } from './CivicPulseLogo';

interface DashboardViewProps {
  user: User;
  onLogout: () => Promise<void>;
}

export function DashboardView({ user, onLogout }: DashboardViewProps) {
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summaryMessage, setSummaryMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchProtectedSummary()
      .then((data) => {
        if (active) setSummaryMessage(data.message);
      })
      .catch(() => {
        if (active) setSummaryMessage(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogoutClick = async () => {
    setLoggingOut(true);
    setError(null);
    try {
      await onLogout();
    } catch (err) {
      setError((err as Error).message);
      setLoggingOut(false);
    }
  };

  const formattedLastLogin = new Date(user.lastLoginAt).toLocaleString(
    undefined,
    {
      dateStyle: 'medium',
      timeStyle: 'short',
    },
  );

  return (
    <main className="dashboard-page">
      <header className="dashboard-nav">
        <CivicPulseLogo size="sm" />
        <div className="dashboard-nav__right">
          {user.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="dashboard-avatar"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="dashboard-avatar dashboard-avatar--fallback" aria-hidden="true">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
          )}
          <button
            type="button"
            className="outline-btn"
            onClick={handleLogoutClick}
            disabled={loggingOut}
          >
            {loggingOut ? 'Signing out...' : 'Log out'}
          </button>
        </div>
      </header>

      <section className="dashboard-hero">
        <p className="dashboard-eyebrow">Signed in successfully</p>
        <h1 className="dashboard-title">
          {summaryMessage ?? `Welcome, ${user.name}`}
        </h1>
        <p className="dashboard-subtitle">
          Your Google account is connected and saved in PostgreSQL. Ready for
          civic complaint reporting when you build the next module.
        </p>
      </section>

      {error && (
        <div className="alert-box" role="alert">
          {error}
        </div>
      )}

      <section className="dashboard-grid" aria-label="Account details">
        <article className="info-card">
          <span className="info-card__label">Account</span>
          <strong className="info-card__value">{user.name}</strong>
          <span className="info-card__meta">{user.email}</span>
        </article>

        <article className="info-card">
          <span className="info-card__label">Role</span>
          <strong className="info-card__value info-card__value--cap">
            {user.role}
          </strong>
          <span className="info-card__meta">Verified Google identity</span>
        </article>

        <article className="info-card">
          <span className="info-card__label">Last login</span>
          <strong className="info-card__value">{formattedLastLogin}</strong>
          <span className="info-card__meta">Protected HttpOnly session active</span>
        </article>
      </section>
    </main>
  );
}
