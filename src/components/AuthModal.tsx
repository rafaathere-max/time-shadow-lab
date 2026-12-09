import React, { useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface AuthModalProps {
  open: boolean;
  initialMode: 'signin' | 'signup';
  onClose: () => void;
  onSuccess: (snapshot: unknown) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, initialMode, onClose, onSuccess }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    setMode(initialMode);
    setError(null);
    if (initialMode === 'signup' && email === 'demo@timeshadow.example') {
      setEmail('');
      setPassword('');
    }
  }, [initialMode, open]);

  if (!open) return null;

  const parseResponseSafe = async (res: Response) => {
    let rawText = '';
    try {
      rawText = await res.text();
      if (!rawText) return { data: null, rawText: '' };
      return { data: JSON.parse(rawText), rawText };
    } catch {
      return { data: null, rawText };
    }
  };

  const handleQuickDemo = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        credentials: 'same-origin',
      });
      const { data } = await parseResponseSafe(res);
      if (!res.ok || !data?.user || !data?.workspace) {
        throw new Error(
          data?.error || `Could not sign into demo workspace (status ${res.status}).`
        );
      }
      onSuccess(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to enter demo workspace.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    const cleanName = name.trim();

    if (mode === 'signup' && !cleanName) {
      setError('Please enter your name.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'signin' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'signin'
          ? { email: cleanEmail, password }
          : { email: cleanEmail, password, name: cleanName };
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, rawText } = await parseResponseSafe(res);
      if (!res.ok || !data?.user || !data?.workspace) {
        const isHtml = rawText.trim().startsWith('<');
        if (data?.error) {
          throw new Error(data.error);
        }
        if (isHtml || res.redirected) {
          throw new Error(
            `Preview session interrupted the ${mode === 'signup' ? 'sign up' : 'sign in'} request (status ${res.status}). Please refresh the page and try again.`
          );
        }
        throw new Error(
          `Authentication failed (status ${res.status}). Please check your inputs and try again.`
        );
      }
      onSuccess(data);
    } catch (err) {
      if (err instanceof TypeError) {
        setError('Network or session error prevented authentication. Please refresh the page and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = () => {
    setMode('signin');
    setEmail('demo@timeshadow.example');
    setPassword('ShadowDemo123');
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-[var(--ts-backdrop)] backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto bg-[var(--ts-card)] text-[var(--ts-ink)] border border-[var(--ts-border)] rounded-lg shadow-2xl p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <BrandLogo size="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 rounded-md text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)] hover:bg-[var(--ts-hover)] min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2 className="font-display text-2xl text-[var(--ts-ink-strong)] mb-1">
          {mode === 'signin' ? 'Sign in to Time Shadow' : 'Create your demo account'}
        </h2>
        <p className="text-xs text-[var(--ts-muted)] mb-5">
          Prototype authentication — fictional sample credentials, no verification emails sent.
        </p>

        {/* Instant Sample Workspace Banner */}
        <div className="p-4 rounded-md bg-[var(--ts-panel)] border border-[var(--ts-border)] mb-6">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <p className="text-xs font-semibold text-[var(--ts-ink-strong)]">Explore the sample workspace</p>
              <p className="text-xs text-[var(--ts-muted)] mt-0.5">
                Northstar Creative Studio · Meridian Retail
              </p>
              <p className="font-mono text-[11px] text-[var(--ts-accent-text)] mt-1.5">
                demo@timeshadow.example / ShadowDemo123
              </p>
            </div>
            <button
              type="button"
              onClick={fillDemoCredentials}
              className="text-xs underline text-[var(--ts-ink)] hover:text-[var(--ts-ink-strong)] shrink-0 cursor-pointer"
            >
              Fill
            </button>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={handleQuickDemo}
            className="w-full py-2.5 px-4 rounded-md bg-[var(--ts-accent)] text-[var(--ts-accent-on)] text-sm font-medium hover:bg-[var(--ts-accent-hover)] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer min-h-[44px]"
          >
            <span>{loading ? 'Entering workspace...' : 'Enter Demo Workspace'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border)] mb-4">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              mode === 'signin'
                ? 'bg-[var(--ts-secondary-btn-bg)] text-[var(--ts-secondary-btn-on)]'
                : 'text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
              if (email === 'demo@timeshadow.example') {
                setEmail('');
                setPassword('');
              }
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              mode === 'signup'
                ? 'bg-[var(--ts-secondary-btn-bg)] text-[var(--ts-secondary-btn-on)]'
                : 'text-[var(--ts-muted)] hover:text-[var(--ts-ink-strong)]'
            }`}
          >
            Sign up
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-md bg-[var(--ts-accent-soft)] border border-[var(--ts-accent-border)] text-xs text-[var(--ts-ink-strong)]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Your name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. Jordan Ellis"
                className="w-full px-3 py-2.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70 focus:outline-none focus:border-[var(--ts-focus)]"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="name@company.example"
              className="w-full px-3 py-2.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70 focus:outline-none focus:border-[var(--ts-focus)]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ts-ink)] mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2.5 rounded-md bg-[var(--ts-inset)] border border-[var(--ts-border-strong)] text-sm text-[var(--ts-ink)] placeholder:text-[var(--ts-muted)]/70 focus:outline-none focus:border-[var(--ts-focus)]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-md bg-[var(--ts-secondary-btn-bg)] text-[var(--ts-secondary-btn-on)] hover:opacity-90 text-sm font-medium transition-opacity disabled:opacity-60 cursor-pointer min-h-[44px]"
          >
            {loading ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Sign up'}
          </button>
        </form>
      </div>
    </div>
  );
};
