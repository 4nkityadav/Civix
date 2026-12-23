import { useEffect, useState } from 'react';
import { CivicPulseLogo } from './components/CivicPulseLogo';
import { DashboardSkeleton } from './components/DashboardSkeleton';
import { DashboardView } from './components/DashboardView';
import { GoogleSignInButton } from './components/login/GoogleSignInButton';
import { IndiaCivicMap } from './components/login/IndiaCivicMap';
import { MagneticButton } from './components/login/MagneticButton';
import {
  fetchAuthConfig,
  fetchCurrentUser,
  getAuthErrorMessage,
  getGoogleLoginUrl,
  logoutUser,
} from './services/authApi';
import type { User } from './types/auth';

type SessionState = 'loading' | 'authenticated' | 'unauthenticated';

export function App() {
  const [sessionState, setSessionState] = useState<SessionState>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Read any ?auth_error=... redirect param once on load and clear it cleanly.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errorCode = params.get('auth_error');
    if (errorCode) {
      setAuthError(getAuthErrorMessage(errorCode));
      params.delete('auth_error');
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

  // Check current session with skeleton handoff for signed-in users.
  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((loadedUser) => {
        if (!active) return;
        if (loadedUser) {
          setUser(loadedUser);
          setSessionState('authenticated');
        } else {
          setSessionState('unauthenticated');
        }
      })
      .catch(() => {
        if (!active) return;
        setSessionState('unauthenticated');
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

      // Full-page redirect starts Google OAuth 2.0 Authorization Code + PKCE flow.
      window.location.assign(getGoogleLoginUrl());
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
    setSessionState('unauthenticated');
    setAuthError(null);
  };

  if (sessionState === 'loading') {
    return <DashboardSkeleton />;
  }

  if (sessionState === 'authenticated' && user) {
    return <DashboardView user={user} onLogout={handleLogout} />;
  }

  return (
    <main className="split-login">
      {/* Left half: interactive cursor-lit map of India */}
      <IndiaCivicMap />

      {/* Right half: formal bordered header, platform overview, and login card */}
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
                  <strong>Photo &amp; pin</strong> — Submit a photograph tied to the
                  exact street location.
                </span>
              </li>
              <li className="auth-pillar">
                <span className="auth-pillar__num">02</span>
                <span className="auth-pillar__text">
                  <strong>Verified routing</strong> — Staff review reports and assign
                  the right department.
                </span>
              </li>
              <li className="auth-pillar">
                <span className="auth-pillar__num">03</span>
                <span className="auth-pillar__text">
                  <strong>Tracked resolution</strong> — Follow every status update
                  until the issue is closed.
                </span>
              </li>
            </ul>
          </div>

          <div className="auth-action-area">
            <div className="auth-card">
              <div className="auth-action-header">
                <h2 className="auth-action-title">Login with Google</h2>
                <p className="auth-action-sub">
                  Continue with your Google account to submit and track reports.
                </p>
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
                Only your name, email, and profile picture are used to sign you in.
                Your Google password is never shared with CivicPulse.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
