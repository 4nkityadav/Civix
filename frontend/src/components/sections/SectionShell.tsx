import { useLayoutEffect, useRef, useState } from 'react';
import type { User } from '../../types/auth';
import { CivicPulseLogo } from '../CivicPulseLogo';

export interface SidebarSubItem {
  id: string;
  label: string;
  path: string;
}

export interface SidebarNavItem {
  id: string;
  label: string;
  path: string;
  children?: SidebarSubItem[];
}

interface SectionShellProps {
  user: User;
  sectionTitle?: string;
  roleTag: string;
  heading: string;
  subtitle: string;
  onLogout: () => Promise<void>;
  /** Optional left sidebar navigation (used in full-screen portals like Citizen). */
  navItems?: SidebarNavItem[];
  activeNavId?: string;
  onSelectNav?: (id: string, path: string) => void;
  /** Dedicated Profile button next to the email avatar. */
  showProfileButton?: boolean;
  isProfileActive?: boolean;
  onOpenProfile?: () => void;
  onQuickReport?: () => void;
  children: React.ReactNode;
}

export function SectionShell({
  user,
  roleTag,
  heading,
  subtitle,
  onLogout,
  navItems,
  activeNavId,
  onSelectNav,
  showProfileButton = false,
  isProfileActive = false,
  onOpenProfile,
  children,
}: SectionShellProps) {
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pill, setPill] = useState<{
    top: number;
    height: number;
    left: number;
    width: number;
    visible: boolean;
  }>({
    top: 0,
    height: 0,
    left: 0,
    width: 0,
    visible: false,
  });

  // Smooth gliding highlight indicator aligned accurately to parent or sub-route link.
  useLayoutEffect(() => {
    if (!navItems || !activeNavId) {
      setPill((prev) => ({ ...prev, visible: false }));
      return;
    }

    const update = () => {
      const navEl = navRef.current;
      const activeEl = itemRefs.current[activeNavId];
      if (!navEl || !activeEl) {
        setPill((prev) => ({ ...prev, visible: false }));
        return;
      }
      const navRect = navEl.getBoundingClientRect();
      const itemRect = activeEl.getBoundingClientRect();
      setPill({
        top: itemRect.top - navRect.top,
        height: itemRect.height,
        left: itemRect.left - navRect.left,
        width: itemRect.width,
        visible: true,
      });
    };

    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [navItems, activeNavId]);

  // Reset main content scroll when switching portal views.
  useLayoutEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [activeNavId, isProfileActive]);

  const handleLogoutClick = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setError(null);
    try {
      await onLogout();
    } catch (err) {
      setError((err as Error).message);
      setLoggingOut(false);
    }
  };

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    id: string,
    path: string,
  ) => {
    // Allow Ctrl/Cmd-click to open in a new tab naturally.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onSelectNav?.(id, path);
  };

  return (
    <div className="portal-shell">
      {/* Full-width formal top bar matching the Home Page header */}
      <header className="portal-topbar">
        <div className="portal-topbar__left">
          <CivicPulseLogo size="sm" />
          <span className="section-role-tag">{roleTag}</span>
        </div>

        <p className="portal-motto">
          Report locally. Respond thoughtfully. Build better communities.
        </p>

        <div className="portal-topbar__right">
          {!navItems &&
            (user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                className="dashboard-avatar"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div
                className="dashboard-avatar dashboard-avatar--fallback"
                aria-hidden="true"
              >
                {user.name.slice(0, 1).toUpperCase()}
              </div>
            ))}

          <button
            type="button"
            className="btn-action btn-action--secondary signout-btn"
            onClick={() => void handleLogoutClick()}
            disabled={loggingOut}
            aria-busy={loggingOut}
          >
            {loggingOut && (
              <span
                className="btn-spinner btn-spinner--dark"
                aria-hidden="true"
              />
            )}
            <span>{loggingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </header>

      {/* Full-screen body: sticky non-scrollable sidebar + scrolling content */}
      <div className={`portal-body${navItems ? ' has-sidebar' : ''}`}>
        {navItems && onSelectNav && (
          <aside className="portal-sidebar" aria-label="Portal navigation">
            <p className="portal-sidebar__title">Portal Menu</p>
            <nav
              ref={navRef}
              className="portal-sidebar__nav"
              aria-label="Citizen sections"
            >
              {pill.visible && (
                <span
                  className="portal-sidebar__pill"
                  aria-hidden="true"
                  style={{
                    transform: `translate(${pill.left}px, ${pill.top}px)`,
                    width: `${pill.width}px`,
                    height: `${pill.height}px`,
                  }}
                />
              )}

              {navItems.map((item) => {
                const isSelected = item.id === activeNavId;
                const hasActiveChild = item.children?.some(
                  (c) => c.id === activeNavId,
                );

                return (
                  <div key={item.id} className="sidebar-group">
                    <a
                      ref={(el) => {
                        itemRefs.current[item.id] = el;
                      }}
                      href={item.path}
                      className={`portal-sidebar__item${isSelected ? ' is-active' : hasActiveChild ? ' is-parent-active' : ''}`}
                      aria-current={isSelected ? 'page' : undefined}
                      onClick={(e) => handleLinkClick(e, item.id, item.path)}
                    >
                      <span>{item.label}</span>
                    </a>

                    {item.children && item.children.length > 0 && (
                      <div
                        className="sidebar-sublist"
                        role="group"
                        aria-label={`${item.label} sub-pages`}
                      >
                        {item.children.map((sub) => {
                          const subSelected = sub.id === activeNavId;
                          return (
                            <a
                              key={sub.id}
                              ref={(el) => {
                                itemRefs.current[sub.id] = el;
                              }}
                              href={sub.path}
                              className={`portal-sidebar__subitem${subSelected ? ' is-active' : ''}`}
                              aria-current={subSelected ? 'page' : undefined}
                              onClick={(e) =>
                                handleLinkClick(e, sub.id, sub.path)
                              }
                            >
                              {sub.label}
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="portal-sidebar__foot">
              <div className="sidebar-profile-row">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="dashboard-avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="dashboard-avatar dashboard-avatar--fallback"
                    aria-hidden="true"
                  >
                    {user.name.slice(0, 1).toUpperCase()}
                  </div>
                )}

                {showProfileButton && onOpenProfile && (
                  <button
                    type="button"
                    className={`profile-nav-btn sidebar-profile-btn${isProfileActive ? ' is-active' : ''}`}
                    aria-pressed={isProfileActive}
                    onClick={onOpenProfile}
                  >
                    Profile
                  </button>
                )}
              </div>

              <span className="portal-sidebar__foot-label">Signed in as</span>
              <span className="portal-sidebar__foot-email">{user.email}</span>
            </div>
          </aside>
        )}

        <main ref={mainRef} className="portal-main">
          <section className="portal-heading-block">
            <h1 className="dashboard-title">{heading}</h1>
            <p className="dashboard-subtitle">{subtitle}</p>
          </section>

          {error && (
            <div
              className="alert-box"
              role="alert"
              style={{ marginBottom: 20 }}
            >
              {error}
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
