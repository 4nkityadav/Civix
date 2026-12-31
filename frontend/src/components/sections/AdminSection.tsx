import { useEffect, useState } from 'react';
import { fetchAdminOverview } from '../../services/authApi';
import type { AdminOverview, User } from '../../types/auth';
import { CitizenGroupSvg, MaintenanceGearSvg } from '../CivicIllustrations';
import { SectionShell } from './SectionShell';

interface AdminSectionProps {
  user: User;
  onLogout: () => Promise<void>;
}

export function AdminSection({ user, onLogout }: AdminSectionProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const lastLogin = new Date(user.lastLoginAt).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <SectionShell
      user={user}
      sectionTitle="Admin Console"
      roleTag="Admin"
      heading={overview?.message ?? `Welcome, ${user.name}`}
      subtitle="Manage BETTERBLOCK accounts, site status, and overall maintenance."
      onLogout={onLogout}
    >
      {error && (
        <div className="alert-box" role="alert" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      <section className="dashboard-grid" aria-label="Site status">
        <article className="info-card">
          <span className="info-card__label">Total Accounts</span>
          <strong className="info-card__value">
            {overview ? overview.userCounts.total : '—'}
          </strong>
          <span className="info-card__meta">
            {overview
              ? `${overview.userCounts.citizen} Citizen · ${overview.userCounts.staff} Authority · ${overview.userCounts.admin} Admin`
              : 'Loading...'}
          </span>
        </article>

        <article className="info-card">
          <span className="info-card__label">Site Status</span>
          <strong className="info-card__value">
            {overview
              ? overview.databaseConnected
                ? 'Online'
                : 'Offline'
              : 'Checking...'}
          </strong>
          <span className="info-card__meta">All saved records connected</span>
        </article>

        <article className="info-card">
          <span className="info-card__label">Signed-in Admin</span>
          <strong className="info-card__value">{user.email}</strong>
          <span className="info-card__meta">Last signed in: {lastLogin}</span>
        </article>
      </section>

      <section className="section-next-grid" aria-label="Upcoming admin tools">
        <article className="info-card info-card--dashed">
          <CitizenGroupSvg size={60} />
          <span className="info-card__label">Coming Soon</span>
          <strong className="info-card__value">Manage Accounts</strong>
          <span className="info-card__meta">
            Give or remove Authority and Admin access directly from this page.
          </span>
        </article>

        <article className="info-card info-card--dashed">
          <MaintenanceGearSvg size={60} />
          <span className="info-card__label">Coming Soon</span>
          <strong className="info-card__value">Activity &amp; Updates</strong>
          <span className="info-card__meta">
            Check site health, departments, and recent changes in one place.
          </span>
        </article>
      </section>
    </SectionShell>
  );
}
