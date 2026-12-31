import { useEffect, useState } from 'react';
import { CivicPulseLogo } from './components/CivicPulseLogo';
import { DashboardSkeleton } from './components/DashboardSkeleton';
import { LandingPage } from './components/LandingPage';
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
import type { DepartmentInfo, SectionName, User } from './types/auth';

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
    'Maintain BETTERBLOCK, manage portal roles, and monitor overall system health.',
};

function getInitialSectionFromPath(): SectionName {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/authority') || path.startsWith('/officer')) {
    return 'authority';
  }
  return 'citizen';
}

function isLoginPath(path: string): boolean {
  const lower = path.replace(/\/+$/, '').toLowerCase();
  return (
    lower === '/login' ||
    lower === '/citizen' ||
    lower.startsWith('/citizen/') ||
    lower === '/authority' ||
    lower.startsWith('/authority/') ||
    lower === '/officer' ||
    lower.startsWith('/officer/') ||
    lower === '/admin' ||
    lower.startsWith('/admin/')
  );
}

function isAllowedSubPath(path: string, section: SectionName): boolean {
  const lower = path.toLowerCase();
  return lower === `/${section}` || lower.startsWith(`/${section}/`);
}

function defaultPathForSection(
  section: SectionName,
  department?: DepartmentInfo | null,
): string {
  if (section === 'citizen') return '/citizen/overview';
  if (section === 'authority') {
    return department
      ? `/authority/${department.slug}/overview`
      : '/authority/overview';
  }
  return `/${section}`;
}

export function App() {
  const [sessionState, setSessionState] = useState<SessionState>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [activeSection, setActiveSection] = useState<SectionName | null>(null);
  const [activeDepartment, setActiveDepartment] =
    useState<DepartmentInfo | null>(null);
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

  // Read any ?auth_error=... redirect param once on load, open /login, and clear query.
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
        '/login' +
        (params.toString() ? `?${params.toString()}` : '') +
        window.location.hash;
      window.history.replaceState({}, '', nextUrl);
      setCurrentPath('/login');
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

  // Support browser Back/Forward across landing (/), login (/login), and portal sub-routes.
  useEffect(() => {
    if (sessionState === 'loading') return;

    const handlePopState = () => {
      const nextPath = window.location.pathname;
      if (sessionState === 'authenticated' && activeSection) {
        if (isAllowedSubPath(nextPath, activeSection)) {
          setCurrentPath(nextPath);
        } else {
          const fallback = defaultPathForSection(
            activeSection,
            activeDepartment,
          );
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
  }, [sessionState, activeSection, activeDepartment]);

  // Check current session on load.
  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((session) => {
        if (!active) return;
        if (session) {
          setUser(session.user);
          setActiveSection(session.section);
          setActiveDepartment(session.department ?? null);
          setSessionState('authenticated');

          const existing = window.location.pathname;
          const deptBase =
            session.section === 'authority' && session.department
              ? `/authority/${session.department.slug}`
              : null;
          const matchesOfficerDept =
            !deptBase ||
            existing.toLowerCase() === deptBase ||
            existing.toLowerCase().startsWith(`${deptBase}/`);

          if (
            isAllowedSubPath(existing, session.section) &&
            !(session.section === 'citizen' && existing === '/citizen') &&
            !(session.section === 'authority' && existing === '/authority') &&
            matchesOfficerDept
          ) {
            setCurrentPath(existing);
          } else {
            const target = defaultPathForSection(
              session.section,
              session.department ?? null,
            );
            window.history.replaceState({}, '', target);
            setCurrentPath(target);
          }
        } else {
          setSessionState('unauthenticated');
          const existing = window.location.pathname;
          if (isLoginPath(existing) && existing !== '/login') {
            window.history.replaceState({}, '', '/login');
            setCurrentPath('/login');
          } else {
            setCurrentPath(existing);
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setSessionState('unauthenticated');
        setCurrentPath(window.location.pathname);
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
        'Cannot reach the BETTERBLOCK backend right now. Make sure the server is running on port 5000 and try again.',
      );
      setButtonLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    setUser(null);
    setActiveSection(null);
    setActiveDepartment(null);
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
      return (
        <AuthoritySection
          user={user}
          assignedDepartmentHint={activeDepartment}
          pathname={currentPath}
          onNavigate={(path) => navigate(path)}
          onLogout={handleLogout}
        />
      );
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

  // Show the public landing page on "/" (and any non-/login route) before login.
  const onLoginRoute =
    currentPath.replace(/\/+$/, '').toLowerCase() === '/login';
  if (!onLoginRoute && !authError) {
    return (
      <LandingPage
        onGoToLogin={() => {
          setAuthError(null);
          navigate('/login');
        }}
      />
    );
  }

  return (
    <main className="split-login">
      <IndiaCivicMap />

      <section className="auth-panel" aria-label="Sign in to BETTERBLOCK">
        <div className="auth-panel__inner">
          <header className="auth-topbar auth-topbar--split">
            <CivicPulseLogo size="lg" />
            <a
              href="/"
              className="btn-link"
              onClick={(e) => {
                if (
                  e.metaKey ||
                  e.ctrlKey ||
                  e.shiftKey ||
                  e.altKey ||
                  e.button !== 0
                ) {
                  return;
                }
                e.preventDefault();
                setAuthError(null);
                navigate('/');
              }}
            >
              ← Home
            </a>
          </header>

          <div className="auth-overview">
            <h1 className="auth-brand__headline">
              Report local civic issues with exact map precision.
            </h1>

            <ul className="auth-pillars" aria-label="How BETTERBLOCK works">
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

              <MagneticButton
                disabled={buttonLoading}
                className="auth-magnetic"
              >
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
