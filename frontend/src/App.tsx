import { useEffect, useRef, useState } from 'react';
import { DashboardSkeleton } from './components/DashboardSkeleton';
import { DashboardView } from './components/DashboardView';
import { GoogleSignInButton } from './components/login/GoogleSignInButton';
import { MagneticButton } from './components/login/MagneticButton';
import { MascotCarStage } from './components/login/MascotCarStage';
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
  const [googleHover, setGoogleHover] = useState(false);
  const googleButtonRef = useRef<HTMLButtonElement>(null);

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
    <main className="login-page">
      <div className="login-container">
        <header className="login-header">
          <p className="brand-wordmark">CivicPulse</p>
          <h1 className="login-heading">Login with Google</h1>
        </header>

        <MascotCarStage
          googleButtonHovered={googleHover}
          googleButtonRef={googleButtonRef}
        >
          <section className="login-card" aria-label="Sign in options">
            {authError && (
              <div className="alert-box" role="alert">
                {authError}
              </div>
            )}

            <MagneticButton disabled={buttonLoading}>
              <GoogleSignInButton
                buttonRef={googleButtonRef}
                loading={buttonLoading}
                onClick={handleGoogleLogin}
                onHoverChange={setGoogleHover}
              />
            </MagneticButton>

            <p className="login-privacy">
              We only use your name, email, and profile picture to sign you in.
              Your Google password is never shared with CivicPulse.
            </p>
          </section>
        </MascotCarStage>
      </div>
    </main>
  );
}

export default App;
