import { useEffect, useState } from 'react';
import { fetchAuthorityOverview } from '../../services/authApi';
import type { AuthorityOverview, User } from '../../types/auth';
import { AuthorityDeskSvg, ReportsListSvg } from '../CivicIllustrations';
import { SectionShell } from './SectionShell';

interface AuthoritySectionProps {
  user: User;
  onLogout: () => Promise<void>;
}

export function AuthoritySection({ user, onLogout }: AuthoritySectionProps) {
  const [overview, setOverview] = useState<AuthorityOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAuthorityOverview()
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
      sectionTitle="Authority Portal"
      roleTag="Authority"
      heading={overview?.message ?? `Welcome, ${user.name}`}
      subtitle="Review problems reported by citizens, assign them to the right team, and share updates."
      onLogout={onLogout}
    >
      {error && (
        <div className="alert-box" role="alert" style={{ marginBottom: 18 }}>
          {error}
        </div>
      )}

      <section className="dashboard-grid" aria-label="Authority account details">
        <article className="info-card">
          <span className="info-card__label">Staff Member</span>
          <strong className="info-card__value">{user.name}</strong>
          <span className="info-card__meta">{user.email}</span>
        </article>

        <article className="info-card">
          <span className="info-card__label">Account Type</span>
          <strong className="info-card__value">Authority</strong>
          <span className="info-card__meta">Can review and update complaints</span>
        </article>

        <article className="info-card">
          <span className="info-card__label">Last Signed In</span>
          <strong className="info-card__value">{lastLogin}</strong>
          <span className="info-card__meta">You are signed in safely</span>
        </article>
      </section>

      <section className="section-next-grid" aria-label="Planned authority tools">
        <article className="info-card info-card--dashed">
          <ReportsListSvg size={58} />
          <span className="info-card__label">Coming Next</span>
          <strong className="info-card__value">Complaints Table &amp; Map</strong>
          <span className="info-card__meta">
            Filter complaints by category, status, area, date, and priority.
          </span>
        </article>

        <article className="info-card info-card--dashed">
          <AuthorityDeskSvg size={58} />
          <span className="info-card__label">Coming Next</span>
          <strong className="info-card__value">Assignments &amp; Resolution Proof</strong>
          <span className="info-card__meta">
            Assign departments, update statuses, and upload after-resolution photos.
          </span>
        </article>
      </section>
    </SectionShell>
  );
}
