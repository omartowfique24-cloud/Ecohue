import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { Eye, EyeOff, Mail, User as UserIcon, X } from 'lucide-react';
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

const PIN_SLOTS = [0, 1, 2, 3, 4, 5];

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
  const [dodgeOffset, setDodgeOffset] = useState(0);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setInfo('');
    setDodgeOffset(0);
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const cleanEmail = email.trim();
  const cleanName = fullName.trim().slice(0, 120);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
  const isFormReady =
    mode === 'login'
      ? emailValid && password.length >= 6
      : emailValid &&
        cleanName.length >= 2 &&
        password.length >= 6 &&
        confirmPassword === password;

  // Snap the shy button right back to center as soon as form becomes valid
  useEffect(() => {
    if (isFormReady && dodgeOffset !== 0) {
      setDodgeOffset(0);
    }
  }, [isFormReady, dodgeOffset]);

  if (!open) return null;

  const displayedError = error || externalError;
  const busy = submitting || signingInGoogle || resetSending;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setError('');
    setInfo('');
    setDodgeOffset(0);
  };

  // Playful shy button nudge while form is incomplete (keeps desktop playful & never breaks mobile submit)
  const handleButtonDodge = () => {
    if (busy || isFormReady) return;
    setDodgeOffset((prev) => {
      if (prev === 0) return 26;
      return prev > 0 ? -26 : 26;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!emailValid) {
      setError('সঠিক ইমেইল ঠিকানা লিখুন।');
      handleButtonDodge();
      return;
    }

    if (mode === 'signup') {
      if (cleanName.length < 2) {
        setError('আপনার পূর্ণ নাম লিখুন।');
        handleButtonDodge();
        return;
      }
      if (password.length < 6) {
        setError('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
        handleButtonDodge();
        return;
      }
      if (password !== confirmPassword) {
        setError('পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড এক হয়নি।');
        handleButtonDodge();
        return;
      }
    } else if (!password) {
      setError('অনুগ্রহ করে পাসওয়ার্ড লিখুন।');
      handleButtonDodge();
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
    if (!emailValid) {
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
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-3 sm:p-5">
      <div
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[3px]"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-[820px] max-h-[93vh] overflow-y-auto neu-card rounded-[28px] sm:rounded-[34px] p-4 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-label={`${storeName} অ্যাকাউন্ট`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 sm:top-5 sm:right-5 z-20 w-9 h-9 rounded-full neu-btn-raised text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer transition-all"
          aria-label="বন্ধ করুন"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[0.95fr_1.05fr] gap-5 sm:gap-7 items-stretch">
          {/* Left: Sculpted 3D Neumorphic Padlock Chamber */}
          <div className="relative neu-chamber rounded-[24px] sm:rounded-[28px] px-5 py-6 sm:py-8 flex flex-col justify-between items-center min-h-[210px] sm:min-h-[410px] overflow-hidden">
            {/* Soft top ambient brand mark */}
            <div className="w-full flex items-center gap-2 z-10">
              <img
                src={logoUrl}
                alt={storeName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-lg object-contain bg-white/80 p-0.5 shadow-xs"
              />
              <span className="text-xs font-bold tracking-wide text-slate-600">
                {storeName}
              </span>
            </div>

            {/* Concentric raised/inset rings + tactile 3D padlock */}
            <div className="relative flex items-center justify-center my-4 sm:my-0 w-44 h-44 sm:w-56 sm:h-56">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full neu-ring opacity-90"
              />
              <div
                aria-hidden="true"
                className="absolute inset-5 sm:inset-7 rounded-full neu-ring opacity-75"
              />

              {/* Floating 3D Padlock Assembly */}
              <div className="relative flex flex-col items-center">
                {/* Metallic-ceramic shackle that smoothly lifts when form is valid */}
                <svg
                  viewBox="0 0 84 62"
                  aria-hidden="true"
                  className="w-16 h-12 sm:w-[76px] sm:h-[56px] -mb-2 transition-transform duration-500 ease-out"
                  style={{
                    transform: isFormReady
                      ? 'translateY(-11px) rotate(-6deg)'
                      : 'translateY(0px)',
                    transformOrigin: '20% 90%',
                  }}
                >
                  <defs>
                    <linearGradient id="neuShackle" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="55%" stopColor="#dde4ef" />
                      <stop offset="100%" stopColor="#c4d0e2" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M22 58V28a20 20 0 0 1 40 0v30"
                    fill="none"
                    stroke="rgba(148,163,184,0.4)"
                    strokeWidth="15"
                    strokeLinecap="round"
                  />
                  <path
                    d="M22 56V26a20 20 0 0 1 40 0v30"
                    fill="none"
                    stroke="url(#neuShackle)"
                    strokeWidth="11.5"
                    strokeLinecap="round"
                  />
                </svg>

                {/* Raised white-ceramic padlock body */}
                <div className="relative w-24 h-20 sm:w-28 sm:h-[94px] rounded-[22px] sm:rounded-[26px] neu-lock-body flex items-center justify-center">
                  {/* Live LED corner dot: glowing blue while locked, emerald when valid */}
                  <span
                    aria-hidden="true"
                    className={`absolute top-3.5 right-3.5 w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                      isFormReady
                        ? 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.9)]'
                        : 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.8)]'
                    }`}
                  />

                  {/* Deep sculpted keyhole */}
                  <div className="flex flex-col items-center">
                    <span className="w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full bg-slate-800 shadow-[inset_1px_2px_4px_rgba(0,0,0,0.6)]" />
                    <span className="w-2.5 h-4 sm:w-3 sm:h-5 -mt-1.5 rounded-b-md bg-slate-800 shadow-[inset_1px_2px_3px_rgba(0,0,0,0.6)]" />
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom quiet security strip matching reference */}
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 z-10">
              <span>নিরাপদ প্রবেশ</span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    isFormReady ? 'bg-emerald-500' : 'bg-blue-500'
                  }`}
                />
                <span className="text-slate-600">
                  {isFormReady ? 'প্রস্তুত' : 'সুরক্ষিত'}
                </span>
              </span>
            </div>
          </div>

          {/* Right: 3D Neumorphic Login / Sign-Up Form Panel */}
          <div className="flex flex-col justify-center px-1 sm:px-2 py-1">
            <div className="pr-8">
              <p className="text-[11px] font-bold tracking-[0.14em] text-blue-600 uppercase">
                অথেনটিকেশন
              </p>
              <h2
                className="text-2xl sm:text-[28px] font-extrabold text-slate-800 tracking-tight mt-0.5 leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {mode === 'login' ? 'স্বাগতম ফিরে!' : 'নতুন অ্যাকাউন্ট'}
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-500 mt-1 leading-relaxed">
                {isFormReady
                  ? 'সব তথ্য সঠিক! এখন বাটনে ক্লিক করে সহজেই প্রবেশ করুন।'
                  : 'ফর্ম পূরণ না করলে বাটনটি লজ্জা পেয়ে সরে যাবে!'}
              </p>
            </div>

            {/* Neumorphic Mode Toggle */}
            <div className="mt-4 p-1 rounded-xl neu-inset grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'neu-btn-raised text-slate-900'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                লগ ইন
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'neu-btn-raised text-emerald-700'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                সাইন আপ
              </button>
            </div>

            {displayedError && (
              <p
                role="alert"
                className="mt-3 text-xs font-medium text-red-700 bg-red-50/90 border border-red-200 rounded-xl px-3 py-2 leading-relaxed"
              >
                {displayedError}
              </p>
            )}

            {info && (
              <p
                role="status"
                className="mt-3 text-xs font-medium text-emerald-800 bg-emerald-50/90 border border-emerald-200 rounded-xl px-3 py-2 leading-relaxed"
              >
                {info}
              </p>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {mode === 'signup' && (
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="আপনার পূর্ণ নাম"
                    aria-label="আপনার পূর্ণ নাম"
                    className="w-full pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 rounded-xl neu-inset focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                </div>
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hello@kalyxbd.com"
                  aria-label="ইমেইল ঠিকানা"
                  className="w-full pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 rounded-xl neu-inset focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
              </div>

              <div>
                <div className="relative">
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
                      mode === 'signup'
                        ? 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)'
                        : 'আপনার পাসওয়ার্ড লিখুন'
                    }
                    aria-label="পাসওয়ার্ড"
                    className="w-full pl-4 pr-10 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 rounded-xl neu-inset focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer p-1"
                    aria-label={
                      showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Iconic 6 recessed neumorphic password character boxes */}
                <div
                  aria-hidden="true"
                  className="mt-2.5 grid grid-cols-6 gap-2"
                >
                  {PIN_SLOTS.map((slot) => {
                    const filled = password.length > slot;
                    const ch =
                      showPassword && filled ? password.charAt(slot) : '';
                    return (
                      <div
                        key={slot}
                        className={`h-9 rounded-lg neu-inset-slot flex items-center justify-center transition-all ${
                          filled ? 'ring-1 ring-blue-400/50' : ''
                        }`}
                      >
                        {filled ? (
                          showPassword ? (
                            <span className="text-xs font-bold text-slate-700">
                              {ch}
                            </span>
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-slate-700" />
                          )
                        ) : (
                          <span className="w-1 h-1 rounded-full bg-slate-300" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="পাসওয়ার্ড আবার নিশ্চিত করুন"
                    aria-label="পাসওয়ার্ড নিশ্চিত করুন"
                    className="w-full px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 rounded-xl neu-inset focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                  />
                </div>
              )}

              {/* Shy / Runaway Raised Neumorphic Submit Button */}
              <div className="py-2 px-1 flex justify-center overflow-x-clip">
                <button
                  type="submit"
                  disabled={busy}
                  onMouseEnter={handleButtonDodge}
                  style={{
                    transform: `translateX(${isFormReady ? 0 : dodgeOffset}px)`,
                  }}
                  className={`w-[82%] py-3 rounded-xl text-xs sm:text-sm font-bold tracking-wide transition-all duration-300 ease-out cursor-pointer disabled:opacity-60 ${
                    isFormReady
                      ? 'bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow-[0_10px_22px_-6px_rgba(37,99,235,0.45)] hover:brightness-105'
                      : 'neu-btn-raised text-blue-600'
                  }`}
                >
                  {submitting
                    ? mode === 'signup'
                      ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                      : 'লগ ইন হচ্ছে...'
                    : mode === 'signup'
                    ? 'সাইন আপ করুন'
                    : 'সাইন ইন করুন'}
                </button>
              </div>
            </form>

            {/* Footer links row matching reference */}
            <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-400 font-medium">
                {mode === 'signup'
                  ? 'ইমেইল ভেরিফিকেশন লিংক পাঠানো হবে'
                  : 'এনক্রিপ্টেড ভেরিফিকেশন'}
              </span>
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => void handlePasswordReset()}
                  disabled={busy}
                  className="font-bold text-blue-600 hover:text-blue-800 cursor-pointer disabled:opacity-50"
                >
                  {resetSending ? 'পাঠানো হচ্ছে...' : 'পাসওয়ার্ড ভুলে গেছেন?'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                >
                  আগে থেকেই অ্যাকাউন্ট আছে?
                </button>
              )}
            </div>

            {/* Subtle Neumorphic Divider + Google Sign-In */}
            <div className="mt-3.5 pt-3.5 border-t border-slate-300/50">
              <button
                type="button"
                onClick={() => void handleGoogleClick()}
                disabled={busy}
                className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl neu-btn-raised text-slate-800 text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-60"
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
                    : 'Google দিয়ে চালিয়ে যান'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
