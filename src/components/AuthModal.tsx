import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { Eye, EyeOff, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { auth, formatAuthErrorBn } from '../lib/firebase';

export type AuthModalMode = 'login' | 'signup';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  storeName: string;
  logoUrl: string;
  signingInGoogle: boolean;
  signingInApple?: boolean;
  externalError: string;
  onClose: () => void;
  onGoogleSignIn: () => Promise<boolean>;
  onAppleSignIn?: () => Promise<boolean>;
  onEmailAuthSuccess: (message: string) => void;
}

const PIN_SLOTS = [0, 1, 2, 3, 4, 5];

export function AuthModal({
  open,
  initialMode = 'login',
  storeName,
  signingInGoogle,
  signingInApple = false,
  externalError,
  onClose,
  onGoogleSignIn,
  onAppleSignIn,
  onEmailAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pwFocused, setPwFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetSending, setResetSending] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [dodgeOffset, setDodgeOffset] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const pwInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setInfo('');
    setDodgeOffset(0);
  }, [open, initialMode]);

  useEffect(() => {
    if (lockoutUntil <= Date.now()) return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowTick(t);
      if (t >= lockoutUntil) {
        setLockoutUntil(0);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [lockoutUntil]);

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
  const emailValid = /^[^\s@<>"'\r\n]+@[^\s@<>"'\r\n]+\.[^\s@<>"'\r\n]+$/.test(
    cleanEmail
  );
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const signupPasswordStrong = password.length >= 8 && hasLetter && hasNumber;
  const pwStrengthScore =
    (password.length >= 8 ? 1 : 0) +
    (hasLetter ? 1 : 0) +
    (hasNumber ? 1 : 0) +
    (hasSpecial || password.length >= 12 ? 1 : 0);

  const isFormReady =
    mode === 'login'
      ? emailValid && password.length >= 6
      : emailValid &&
        cleanName.length >= 2 &&
        signupPasswordStrong &&
        confirmPassword === password;

  const lockoutRemainingSec = Math.max(
    0,
    Math.ceil((lockoutUntil - nowTick) / 1000)
  );
  const isLockedOut = lockoutRemainingSec > 0;

  // Snap button back to center immediately once form is valid
  useEffect(() => {
    if (isFormReady && dodgeOffset !== 0) {
      setDodgeOffset(0);
    }
  }, [isFormReady, dodgeOffset]);

  if (!open) return null;

  const displayedError = error || externalError;
  const busy =
    submitting || signingInGoogle || signingInApple || resetSending || isLockedOut;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setError('');
    setInfo('');
    setDodgeOffset(0);
  };

  // Playful shy button nudge while form is incomplete
  const handleButtonDodge = () => {
    if (busy || isFormReady) return;
    setDodgeOffset((prev) => (prev >= 0 ? -34 : 34));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (isLockedOut) {
      setError(`অনেকবার ভুল চেষ্টা হয়েছে। ${lockoutRemainingSec} সেকেন্ড অপেক্ষা করুন।`);
      return;
    }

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
      if (!signupPasswordStrong) {
        setError('শক্তিশালী পাসওয়ার্ড দিন: কমপক্ষে ৮ অক্ষর, অন্তত ১টি ইংরেজি অক্ষর ও ১টি সংখ্যা।');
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
        setFailedAttempts(0);
        onEmailAuthSuccess(
          'অ্যাকাউন্ট তৈরি হয়েছে! ইমেইলের ইনবক্স/Spam থেকে ভেরিফিকেশন লিংকে ক্লিক করুন।'
        );
        onClose();
      } else {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        setPassword('');
        setFailedAttempts(0);
        onEmailAuthSuccess(
          cred.user.email
            ? `${cred.user.email} দিয়ে লগ ইন হয়েছে!`
            : 'সফলভাবে লগ ইন হয়েছে!'
        );
        onClose();
      }
    } catch (err) {
      const formatted = formatAuthErrorBn(err);
      const nextFails = failedAttempts + 1;
      setFailedAttempts(nextFails);
      if (nextFails >= 3) {
        const until = Date.now() + 30000;
        setLockoutUntil(until);
        setNowTick(Date.now());
        setFailedAttempts(0);
        setError('নিরাপত্তার জন্য ৩ বার ভুল চেষ্টার পর ৩০ সেকেন্ডের জন্য লগ ইন বিরত রাখা হয়েছে।');
      } else {
        setError(formatted.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setError('');
    setInfo('');
    if (!emailValid) {
      setError('পাসওয়ার্ড রিসেট করতে আগে ইমেইল ঠিকানা লিখুন।');
      return;
    }
    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setInfo(
        `${cleanEmail}-এ পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। ইনবক্স ও Spam চেক করুন।`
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

  const handleAppleClick = async () => {
    if (!onAppleSignIn) return;
    setError('');
    setInfo('');
    const ok = await onAppleSignIn();
    if (ok) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[3px]"
        onClick={onClose}
      />

      {/* Outer compact lavender-ice neumorphic card matching Screenshot (1924) */}
      <div
        className="relative z-10 w-full max-w-[760px] max-h-[94vh] overflow-y-auto neu-card rounded-[26px] sm:rounded-[30px] p-4 sm:p-0"
        role="dialog"
        aria-modal="true"
        aria-label={`${storeName} লগ ইন`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-full neu-btn-raised text-slate-500 hover:text-slate-900 flex items-center justify-center cursor-pointer transition-all"
          aria-label="বন্ধ করুন"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-[46%_54%] items-stretch">
          {/* Left: Sculpted floating 3D padlock card matching Screenshot (1924) */}
          <div className="relative md:py-0 md:-my-2 md:pl-0 md:z-10 flex items-stretch">
            <div className="relative w-full neu-chamber rounded-[24px] sm:rounded-[28px] px-6 py-7 sm:py-8 flex flex-col justify-between items-center min-h-[220px] sm:min-h-[415px] overflow-hidden">
              <div className="h-2" />

              {/* Concentric soft rings + oversized sculpted 3D white padlock */}
              <div className="relative flex items-center justify-center w-48 h-48 sm:w-60 sm:h-60">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full neu-ring opacity-90"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-7 sm:inset-9 rounded-full neu-ring opacity-80"
                />

                <div className="relative flex flex-col items-center">
                  {/* Thick metallic sculpted shackle (lifts open once valid) */}
                  <svg
                    viewBox="0 0 112 78"
                    aria-hidden="true"
                    className="w-24 h-16 sm:w-[106px] sm:h-[70px] -mb-3.5 transition-transform duration-500 ease-out"
                    style={{
                      transform: isFormReady
                        ? 'translateY(-13px) rotate(-7deg)'
                        : 'translateY(0px)',
                      transformOrigin: '24% 88%',
                    }}
                  >
                    <defs>
                      <linearGradient id="neuArchMetal" x1="0" y1="0" x2="1" y2="0.6">
                        <stop offset="0%" stopColor="#d1d7e2" />
                        <stop offset="32%" stopColor="#f5f7fb" />
                        <stop offset="68%" stopColor="#c9d1de" />
                        <stop offset="100%" stopColor="#e9eef5" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M28 74V34a28 28 0 0 1 56 0v40"
                      fill="none"
                      stroke="rgba(148,163,184,0.34)"
                      strokeWidth="22"
                      strokeLinecap="round"
                    />
                    <path
                      d="M28 72V32a28 28 0 0 1 56 0v40"
                      fill="none"
                      stroke="url(#neuArchMetal)"
                      strokeWidth="17"
                      strokeLinecap="round"
                    />
                  </svg>

                  {/* Oversized raised white ceramic padlock body */}
                  <div className="relative w-32 h-[102px] sm:w-[144px] sm:h-[114px] rounded-[24px] sm:rounded-[28px] neu-lock-body flex items-center justify-center">
                    {/* Corner glowing LED dot */}
                    <span
                      aria-hidden="true"
                      className={`absolute top-4 right-4 w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full transition-all duration-300 ${
                        isFormReady
                          ? 'bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.95)]'
                          : 'bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.9)]'
                      }`}
                    />
                    {/* Sculpted dark keyhole */}
                    <div className="flex flex-col items-center">
                      <span className="w-[18px] h-[18px] sm:w-5 sm:h-5 rounded-full bg-slate-900 shadow-[inset_1px_2px_4px_rgba(0,0,0,0.65)]" />
                      <span className="w-2.5 h-4 sm:w-3 sm:h-5 -mt-2 rounded-b-md bg-slate-900 shadow-[inset_1px_2px_3px_rgba(0,0,0,0.65)]" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Exact quiet bottom captions matching Screenshot (1924) */}
              <div className="w-full flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-semibold tracking-wider text-slate-400">
                <span className="uppercase">Secure Access</span>
                <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium tracking-normal">
                  <span
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      isFormReady ? 'bg-emerald-500' : 'bg-emerald-500'
                    }`}
                  />
                  <span>{isFormReady ? 'Unlocked' : 'System Protected'}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Right: Minimal airy form panel matching Screenshot (1924) */}
          <div className="flex flex-col justify-center px-4 sm:px-9 md:px-10 pt-5 pb-6 sm:py-9">
            <div className="pr-7">
              <p className="text-[10px] sm:text-[11px] font-bold tracking-[0.18em] text-blue-600 uppercase">
                Authentication
              </p>
              <h2
                className="text-2xl sm:text-[30px] font-extrabold text-slate-900 tracking-tight mt-0.5 leading-tight"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {mode === 'login' ? 'Welcome back' : 'Create account'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-1.5 leading-relaxed max-w-[270px]">
                {isFormReady
                  ? 'সব ঠিক আছে! এখন নিচে ক্লিক করে সহজেই প্রবেশ করুন।'
                  : 'The button is shy. Fill the form and it might stop running.'}
              </p>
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

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'signup' && (
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="আপনার পূর্ণ নাম"
                  aria-label="আপনার পূর্ণ নাম"
                  className="w-full px-4 py-2.5 text-sm font-medium text-slate-800 placeholder:text-slate-400 rounded-xl neu-inset focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
              )}

              {/* Single sleek recessed email input */}
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hello@kalyxbd.com"
                aria-label="ইমেইল ঠিকানা"
                className="w-full px-4 py-2.5 text-sm font-semibold text-slate-800 placeholder:text-slate-400 rounded-xl neu-inset focus:outline-none focus:ring-2 focus:ring-blue-500/35"
              />

              {/* Direct Interactive 6-slot recessed password input (NO duplicate bar above!) */}
              <div className="relative">
                <input
                  ref={pwInputRef}
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  autoComplete={
                    mode === 'signup' ? 'new-password' : 'current-password'
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setPwFocused(true)}
                  onBlur={() => setPwFocused(false)}
                  aria-label={
                    mode === 'signup'
                      ? 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর, অক্ষর ও সংখ্যা)'
                      : 'পাসওয়ার্ড'
                  }
                  className="absolute inset-0 w-full h-full opacity-0 cursor-text z-10"
                />
                <div
                  onClick={() => pwInputRef.current?.focus()}
                  className="grid grid-cols-6 gap-2 sm:gap-2.5"
                >
                  {PIN_SLOTS.map((slot) => {
                    const filled = password.length > slot;
                    const isExtraOverflow = slot === 5 && password.length > 6;
                    const isActiveCaret =
                      pwFocused &&
                      !isExtraOverflow &&
                      slot === Math.min(password.length, 5) &&
                      !filled;
                    return (
                      <div
                        key={slot}
                        className={`h-11 sm:h-12 rounded-[10px] neu-inset-slot flex items-center justify-center transition-all ${
                          pwFocused && (isActiveCaret || (slot === 5 && password.length >= 6))
                            ? 'ring-2 ring-blue-400/50'
                            : filled
                            ? 'ring-1 ring-blue-300/40'
                            : ''
                        }`}
                      >
                        {isExtraOverflow ? (
                          <span className="text-[11px] font-bold text-blue-600 tabular-nums">
                            +{password.length - 5}
                          </span>
                        ) : filled ? (
                          showPassword ? (
                            <span className="text-sm font-bold text-slate-800">
                              {password.charAt(slot)}
                            </span>
                          ) : (
                            <span className="w-2.5 h-2.5 rounded-full bg-slate-800" />
                          )
                        ) : isActiveCaret ? (
                          <span className="w-[2px] h-5 rounded-full bg-blue-600 neu-caret" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400 px-0.5">
                  <span>
                    {mode === 'signup'
                      ? password.length === 0
                        ? 'কমপক্ষে ৮ অক্ষর (ইংরেজি অক্ষর + সংখ্যা)'
                        : pwStrengthScore >= 4
                        ? `শক্তিশালী পাসওয়ার্ড · ${password.length} অক্ষর`
                        : pwStrengthScore === 3
                        ? `ভালো পাসওয়ার্ড · ${password.length} অক্ষর`
                        : `দুর্বল (অক্ষর + সংখ্যা দিন) · ${password.length} অক্ষর`
                      : `পাসওয়ার্ড লিখুন${password.length > 0 ? ` · ${password.length} অক্ষর` : ''}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-600 cursor-pointer"
                    aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  >
                    {showPassword ? (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>লুকান</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" />
                        <span>দেখুন</span>
                      </>
                    )}
                  </button>
                </div>
                {mode === 'signup' && password.length > 0 && (
                  <div className="mt-1.5 grid grid-cols-4 gap-1 px-0.5" aria-hidden="true">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        className={`h-1 rounded-full transition-colors ${
                          pwStrengthScore >= lvl
                            ? pwStrengthScore >= 4
                              ? 'bg-emerald-500'
                              : pwStrengthScore === 3
                              ? 'bg-blue-500'
                              : 'bg-amber-500'
                            : 'bg-slate-300/70'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {mode === 'signup' && (
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="পাসওয়ার্ড নিশ্চিত করুন"
                  aria-label="পাসওয়ার্ড নিশ্চিত করুন"
                  className="w-full px-4 py-2.5 text-sm font-medium text-slate-800 placeholder:text-slate-400 rounded-xl neu-inset focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
              )}

              {/* Shy raised white-lavender button matching Screenshot (1924) */}
              <div className="py-1.5 px-1 flex justify-center overflow-x-clip">
                <button
                  type="submit"
                  disabled={busy}
                  onMouseEnter={handleButtonDodge}
                  style={{
                    transform: `translateX(${isFormReady ? 0 : dodgeOffset}px)`,
                  }}
                  className={`w-[78%] py-2.5 sm:py-3 rounded-xl text-xs font-extrabold tracking-[0.14em] uppercase transition-all duration-300 ease-out cursor-pointer disabled:opacity-60 ${
                    isFormReady
                      ? 'bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow-[0_10px_22px_-6px_rgba(37,99,235,0.5)] hover:brightness-105'
                      : 'neu-btn-raised text-blue-600'
                  }`}
                >
                  {isLockedOut
                    ? `WAIT ${lockoutRemainingSec}S`
                    : submitting
                    ? mode === 'signup'
                      ? 'CREATING...'
                      : 'SIGNING IN...'
                    : mode === 'signup'
                    ? 'SIGN UP'
                    : 'SIGN IN'}
                </button>
              </div>
            </form>

            {/* Exact bottom captions row matching Screenshot (1924) */}
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-400">
                Protected by secure verification
              </span>
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => void handlePasswordReset()}
                  disabled={busy}
                  className="font-bold tracking-wider uppercase text-blue-600 hover:text-blue-800 cursor-pointer disabled:opacity-50"
                >
                  {resetSending ? '...' : 'FORGOT?'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                >
                  লগ ইন
                </button>
              )}
            </div>

            {/* Discreet single-line Sign Up + Google & Apple Sign-In links */}
            <div className="mt-4 pt-3 border-t border-slate-300/45 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
                className="font-semibold text-slate-600 hover:text-blue-700 cursor-pointer"
              >
                {mode === 'login' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'আগে থেকেই অ্যাকাউন্ট আছে?'}
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleGoogleClick()}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-slate-900 cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                  <span>{signingInGoogle ? 'Google...' : 'Google'}</span>
                </button>

                {onAppleSignIn && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => void handleAppleClick()}
                      disabled={busy}
                      className="inline-flex items-center gap-1 font-semibold text-slate-800 hover:text-black cursor-pointer disabled:opacity-60"
                    >
                      <svg className="w-3.5 h-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                      </svg>
                      <span>{signingInApple ? 'Apple...' : 'Apple'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
