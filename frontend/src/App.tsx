import { useEffect, useState } from 'react';
import { CivicPulseLogo } from './components/CivicPulseLogo';
import { DashboardSkeleton } from './components/DashboardSkeleton';
import { GoogleSignInButton } from './components/login/GoogleSignInButton';
import { IndiaCivicMap } from './components/login/IndiaCivicMap';
import { MagneticButton } from './components/login/MagneticButton';
import { AdminSection } from './components/sections/AdminSection';
import { AuthoritySection } from './components/sections/AuthoritySection';
import { CitizenSection } from './components/sections/CitizenSection';
import { TabPillGlide } from './components/ui';
import {
  fetchAuthConfig,
  fetchCurrentUser,
  getAuthErrorMessage,
  getGoogleLoginUrl,
  logoutUser,
  sectionLabel,
  sectionToRole,
} from './services/authApi';
import type { SectionName, User } from './types/auth';

type SessionState = 'loading' | 'authenticated' | 'unauthenticated';

const LOGIN_SECTIONS = [
  { id: 'citizen', label: 'Citizen' },
  { id: 'authority', label: 'Authority' },
  { id: 'admin', label: 'Admin' },
];

const SECTION_COPY: Record<SectionName, string> = {
  citizen:
    'Report local civic issues with photos and track updates from your neighborhood.',
  authority:
    'Review incoming complaints, assign departments, and update resolution progress.',
  admin:
    'Maintain CivicPulse, manage portal roles, and monitor overall system health.',
};

function getInitialSectionFromPath(): SectionName {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/authority') || path.startsWith('/officer')) {
    return 'authority';
  }
  return 'citizen';
}

function isAllowedSubPath(path: string, section: SectionName): boolean {
  const lower = path.toLowerCase();
  return lower === `/${section}` || lower.startsWith(`/${section}/`);
}

function defaultPathForSection(section: SectionName): string {
  return section === 'citizen' ? '/citizen/overview' : `/${section}`;
}

export function App() {
  const [sessionState, setSessionState] = useState<SessionState>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [activeSection, setActiveSection] = useState<SectionName | null>(null);
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname,
  );
  const [selectedSection, setSelectedSection] = useState<SectionName>(
    getInitialSectionFromPath,
  );
  const [buttonLoading, setButtonLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const navigate = (nextPath: string, replace = false) => {
    if (replace) {
      window.history.replaceState({}, '', nextPath);
    } else if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setCurrentPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  // Read any ?auth_error=... redirect param once on load and clear it cleanly.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errorCode = params.get('auth_error');
    const attempted = params.get('attempted');
    const actual = params.get('actual');

    if (
      attempted === 'admin' ||
      attempted === 'authority' ||
      attempted === 'citizen'
    ) {
      setSelectedSection(attempted);
    }

    if (errorCode) {
      setAuthError(getAuthErrorMessage(errorCode, attempted, actual));
      params.delete('auth_error');
      params.delete('attempted');
      params.delete('actual');
      const nextUrl =
        window.location.pathname +
        (params.toString() ? `?${params.toString()}` : '') +
        window.location.hash;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  // Reset button loading state if the user hits browser Back from Google.
  useEffect(() => {
    const handlePageShow = () => {
      setButtonLoading(false);
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  // Allow sub-routes within the user's own portal; block cross-portal URLs.
  useEffect(() => {
    if (sessionState === 'loading') return;

    const handlePopState = () => {
      const nextPath = window.location.pathname;
      if (sessionState === 'authenticated' && activeSection) {
        if (isAllowedSubPath(nextPath, activeSection)) {
          setCurrentPath(nextPath);
        } else {
          const fallback = defaultPathForSection(activeSection);
          window.history.replaceState({}, '', fallback);
          setCurrentPath(fallback);
        }
      } else if (sessionState === 'unauthenticated') {
        setSelectedSection(getInitialSectionFromPath());
        setCurrentPath(nextPath);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [sessionState, activeSection]);

  // Check current session with skeleton handoff for signed-in users.
  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((session) => {
        if (!active) return;
        if (session) {
          setUser(session.user);
          setActiveSection(session.section);
          setSessionState('authenticated');

          const existing = window.location.pathname;
          if (
            isAllowedSubPath(existing, session.section) &&
            !(session.section === 'citizen' && existing === '/citizen')
          ) {
            setCurrentPath(existing);
          } else {
            const target = defaultPathForSection(session.section);
            window.history.replaceState({}, '', target);
            setCurrentPath(target);
          }
        } else {
          setSessionState('unauthenticated');
          if (window.location.pathname !== '/') {
            window.history.replaceState({}, '', '/');
            setCurrentPath('/');
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setSessionState('unauthenticated');
        if (window.location.pathname !== '/') {
          window.history.replaceState({}, '', '/');
          setCurrentPath('/');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleGoogleLogin = async () => {
    if (buttonLoading) return;
    setButtonLoading(true);
    setAuthError(null);

    try {
      const config = await fetchAuthConfig();
      if (!config.googleConfigured) {
        setAuthError(getAuthErrorMessage('not_configured'));
        setButtonLoading(false);
        return;
      }
      if (!config.databaseConfigured) {
        setAuthError(getAuthErrorMessage('db_not_configured'));
        setButtonLoading(false);
        return;
      }

      const role = sectionToRole(selectedSection);
      window.location.assign(getGoogleLoginUrl(role));
    } catch {
      setAuthError(
        'Cannot reach the CivicPulse backend right now. Make sure the server is running on port 5000 and try again.',
      );
      setButtonLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
    setActiveSection(null);
    setSessionState('unauthenticated');
    setAuthError(null);
    navigate('/', true);
  };

  if (sessionState === 'loading') {
    return <DashboardSkeleton />;
  }

  if (sessionState === 'authenticated' && user && activeSection) {
    if (activeSection === 'admin') {
      return <AdminSection user={user} onLogout={handleLogout} />;
    }
    if (activeSection === 'authority') {
      return <AuthoritySection user={user} onLogout={handleLogout} />;
    }
    return (
      <CitizenSection
        user={user}
        pathname={currentPath}
        onNavigate={(path) => navigate(path)}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <main className="split-login">
      <IndiaCivicMap />

      <section className="auth-panel" aria-label="Sign in to CivicPulse">
        <div className="auth-panel__inner">
          <header className="auth-topbar">
            <CivicPulseLogo size="lg" />
          </header>

          <div className="auth-overview">
            <h1 className="auth-brand__headline">
              Report local civic issues with exact map precision.
            </h1>

            <ul className="auth-pillars" aria-label="How CivicPulse works">
              <li className="auth-pillar">
                <span className="auth-pillar__num">01</span>
                <span className="auth-pillar__text">
                  <strong>Citizen Portal</strong> — Submit a photograph tied to
                  the exact street location and track progress.
                </span>
              </li>
              <li className="auth-pillar">
                <span className="auth-pillar__num">02</span>
                <span className="auth-pillar__text">
                  <strong>Authority Portal</strong> — Review complaints, assign
                  teams, and upload resolution evidence.
                </span>
              </li>
              <li className="auth-pillar">
                <span className="auth-pillar__num">03</span>
                <span className="auth-pillar__text">
                  <strong>Admin Console</strong> — Maintain the platform,
                  accounts, and overall system health.
                </span>
              </li>
            </ul>
          </div>

          <div className="auth-action-area">
            <div className="auth-card">
              <div className="auth-action-header">
                <h2 className="auth-action-title">
                  {sectionLabel(selectedSection)} Login
                </h2>
                <p className="auth-action-sub">
                  {SECTION_COPY[selectedSection]}
                </p>
              </div>

              <div className="login-as-row">
                <span className="login-as-label" id="login-as-label">
                  Login as
                </span>
                <TabPillGlide
                  tabs={LOGIN_SECTIONS}
                  activeId={selectedSection}
                  onChange={(id) => {
                    setSelectedSection(id as SectionName);
                    setAuthError(null);
                  }}
                  ariaLabel="Select portal"
                />
              </div>

              {authError && (
                <div className="alert-box" role="alert">
                  {authError}
                </div>
              )}

              <MagneticButton disabled={buttonLoading} className="auth-magnetic">
                <GoogleSignInButton
                  loading={buttonLoading}
                  onClick={handleGoogleLogin}
                />
              </MagneticButton>

              <p className="auth-privacy">
                Only authorized {sectionLabel(selectedSection).toLowerCase()}{' '}
                accounts can open this section. New Google accounts start as
                Citizen accounts.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
