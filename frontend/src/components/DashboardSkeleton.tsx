/**
 * Skeleton handoff shown while the authenticated session loads, matching
 * the layout proportions of the next page (dashboard).
 */
export function DashboardSkeleton() {
  return (
    <main
      className="skeleton-page"
      aria-busy="true"
      aria-label="Loading your BETTERBLOCK dashboard"
    >
      <div className="skeleton-nav">
        <div className="skel-block skel-brand" />
        <div className="skel-nav-right">
          <div className="skel-circle" />
          <div className="skel-block skel-btn" />
        </div>
      </div>

      <section className="skeleton-hero">
        <div className="skel-block skel-title" />
        <div className="skel-block skel-subtitle" />
      </section>

      <section className="skeleton-grid">
        <div className="skeleton-card">
          <div className="skel-block skel-kicker" />
          <div className="skel-block skel-value" />
        </div>
        <div className="skeleton-card">
          <div className="skel-block skel-kicker" />
          <div className="skel-block skel-value" />
        </div>
        <div className="skeleton-card">
          <div className="skel-block skel-kicker" />
          <div className="skel-block skel-value" />
        </div>
      </section>
    </main>
  );
}
