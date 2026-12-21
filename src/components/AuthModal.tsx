import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { Eye, EyeOff, Lock, Mail, User as UserIcon, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { auth, formatAuthErrorBn } from '../lib/firebase';

export type AuthModalMode = 'login' | 'signup';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  storeName: string;
  logoUrl: string;
  signingInGoogle: boolean;
  externalError: string;
  onClose: () => void;
  onGoogleSignIn: () => Promise<boolean>;
  onEmailAuthSuccess: (message: string) => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  storeName,
  logoUrl,
  signingInGoogle,
  externalError,
  onClose,
  onGoogleSignIn,
  onEmailAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setInfo('');
  }, [open, initialMode]);

  if (!open) return null;

  const displayedError = error || externalError;
  const busy = submitting || signingInGoogle || resetSending;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setError('');
    setInfo('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim();
    const cleanName = fullName.trim().slice(0, 120);

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('সঠিক ইমেইল ঠিকানা লিখুন।');
      return;
    }

    if (mode === 'signup') {
      if (cleanName.length < 2) {
        setError('আপনার পূর্ণ নাম লিখুন।');
        return;
      }
      if (password.length < 6) {
        setError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
        return;
      }
      if (password !== confirmPassword) {
        setError('পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড এক হয়নি।');
        return;
      }
    } else if (!password) {
      setError('অনুগ্রহ করে পাসওয়ার্ড লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user).catch(() => {
          // User can resend verification email from the banner if needed
        });
        setPassword('');
        setConfirmPassword('');
        onEmailAuthSuccess(
          'অ্যাকাউন্ট তৈরি হয়েছে! ইমেইলের ইনবক্স/Spam থেকে ভেরিফিকেশন লিংকে ক্লিক করুন।'
        );
        onClose();
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        setPassword('');
        onEmailAuthSuccess(
          cred.user.email
            ? `${cred.user.email} দিয়ে লগ ইন হয়েছে!`
            : 'সফলভাবে লগ ইন হয়েছে!'
        );
        onClose();
      }
    } catch (err) {
      const formatted = formatAuthErrorBn(err);
      setError(formatted.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setError('');
    setInfo('');
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('পাসওয়ার্ড রিসেট করতে আগে আপনার ইমেইল ঠিকানা লিখুন।');
      return;
    }
    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfo(
        `${cleanEmail}-এ পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। ইনবক্স ও Spam ফোল্ডার চেক করুন।`
      );
    } catch (err) {
      const formatted = formatAuthErrorBn(err);
      setError(formatted.message);
    } finally {
      setResetSending(false);
    }
  };

  const handleGoogleClick = async () => {
    setError('');
    setInfo('');
    const ok = await onGoogleSignIn();
    if (ok) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={`${storeName} অ্যাকাউন্ট`}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={logoUrl}
              alt={storeName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-contain border border-slate-200 p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {mode === 'login'
                  ? `${storeName}-তে লগ ইন`
                  : `${storeName}-তে নতুন অ্যাকাউন্ট`}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Google অথবা ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Google Sign-In */}
          <button
            type="button"
            onClick={() => void handleGoogleClick()}
            disabled={busy}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>
              {signingInGoogle
                ? 'Google দিয়ে লগ ইন হচ্ছে...'
                : 'Google অ্যাকাউন্ট দিয়ে চালিয়ে যান'}
            </span>
          </button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-1 border-t border-slate-200" />
            <span className="px-3 text-xs font-medium text-slate-400">অথবা</span>
            <div className="flex-1 border-t border-slate-200" />
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              লগ ইন
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              নতুন অ্যাকাউন্ট খুলুন
            </button>
          </div>

          {displayedError && (
            <p
              role="alert"
              className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 leading-relaxed"
            >
              {displayedError}
            </p>
          )}

          {info && (
            <p
              role="status"
              className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 leading-relaxed"
            >
              {info}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  আপনার নাম *
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="যেমন: তানভীর আহমেদ"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ইমেইল ঠিকানা *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@email.com"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  পাসওয়ার্ড *
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => void handlePasswordReset()}
                    disabled={busy}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {resetSending ? 'পাঠানো হচ্ছে...' : 'পাসওয়ার্ড ভুলে গেছেন?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 6 : 1}
                  autoComplete={
                    mode === 'signup' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'signup' ? 'কমপক্ষে ৬ অক্ষর' : 'আপনার পাসওয়ার্ড লিখুন'
                  }
                  className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer p-0.5"
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  পাসওয়ার্ড নিশ্চিত করুন *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="আবার একই পাসওয়ার্ড লিখুন"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-bold rounded-lg transition-colors cursor-pointer"
            >
              {submitting
                ? mode === 'signup'
                  ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                  : 'লগ ইন হচ্ছে...'
                : mode === 'signup'
                ? 'নতুন অ্যাকাউন্ট তৈরি করুন'
                : 'ইমেইল দিয়ে লগ ইন করুন'}
            </button>
          </form>

          <p className="text-[11px] text-center text-slate-500 leading-relaxed">
            {mode === 'signup'
              ? 'নতুন অ্যাকাউন্ট খোলার পর ইমেইলে একটি ভেরিফিকেশন লিংক যাবে। ভেরিফাই করলেই অর্ডার করতে পারবেন।'
              : 'নতুন ব্যবহারকারী হলে উপরের "নতুন অ্যাকাউন্ট খুলুন" ট্যাবে ক্লিক করুন।'}
          </p>
        </div>
      </div>
    </div>
  );
}
