import { CheckCircle2, Download, Monitor, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'default' | 'subtle' | 'header';
}

export function PWAInstallButton({ variant = 'default' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowModal(true);
      }
      return;
    }
    setShowModal(true);
  };

  let buttonClass =
    'inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-emerald-600 rounded-lg transition-colors cursor-pointer whitespace-nowrap';

  if (variant === 'subtle') {
    buttonClass =
      'inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap';
  } else if (variant === 'header') {
    buttonClass =
      'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0';
  }

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>
          {isInstalled
            ? 'অ্যাপ চালু আছে'
            : variant === 'header'
            ? 'অ্যাপ'
            : 'অ্যাপ ডাউনলোড / ইনস্টল'}
        </span>
      </button>

      {showModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
            onClick={() => setShowModal(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ecohue অ্যাপ ভার্সন"
            className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-2xl p-6 shadow-2xl border border-slate-200"
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Ecohue app icon"
                  className="w-14 h-14 rounded-2xl border border-slate-200 bg-white p-0.5 shrink-0"
                />
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Ecohue অ্যাপ ভার্সন
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ভার্সন ১.০ · মোবাইল ও ডেস্কটপ অ্যাপ (PWA)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isInstalled ? (
              <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-sm font-semibold text-emerald-800">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
                <span>Ecohue অ্যাপটি ইতিমধ্যেই আপনার ডিভাইসে ইনস্টল করা আছে।</span>
              </div>
            ) : isInstallable ? (
              <button
                type="button"
                onClick={() => void install()}
                className="w-full mb-4 inline-flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>এখনই Ecohue অ্যাপ ইনস্টল করুন</span>
              </button>
            ) : null}

            <div className="space-y-3 text-sm text-slate-700">
              {/* Android guide */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex items-center gap-2 font-bold text-slate-900 mb-1.5 text-xs">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  <span>Android ফোনে ইনস্টল</span>
                </div>
                <ol className="text-xs leading-relaxed space-y-1 list-decimal list-inside text-slate-600">
                  <li>
                    পাবলিশ করা লিংকটি Chrome ব্রাউজারে খুলুন।
                  </li>
                  <li>
                    উপরে ডানদিকের <strong>⋮ (Menu)</strong> বাটনে চাপুন।
                  </li>
                  <li>
                    <strong>Install app</strong> বা <strong>Add to Home screen</strong> সিলেক্ট করুন।
                  </li>
                </ol>
              </div>

              {/* iPhone guide */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex items-center gap-2 font-bold text-slate-900 mb-1.5 text-xs">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  <span>iPhone / iPad (Safari)</span>
                </div>
                <ol className="text-xs leading-relaxed space-y-1 list-decimal list-inside text-slate-600">
                  <li>
                    Safari-তে লিংকটি খুলে নিচের <strong>Share</strong> আইকনে চাপুন।
                  </li>
                  <li>
                    <strong>Add to Home Screen</strong> নির্বাচন করে <strong>Add</strong> চাপুন।
                  </li>
                </ol>
              </div>

              {/* Desktop guide */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="flex items-center gap-2 font-bold text-slate-900 mb-1.5 text-xs">
                  <Monitor className="w-4 h-4 text-emerald-600" />
                  <span>কম্পিউটার (Chrome / Edge)</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  অ্যাড্রেস বারের ডানদিকের <strong>Install Ecohue</strong> আইকনে ক্লিক করলেই ডেস্কটপ অ্যাপ হিসেবে ইনস্টল হয়ে যাবে।
                </p>
              </div>

              {/* APK / Play Store honest note */}
              <p className="text-[11px] leading-relaxed text-slate-500 pt-1">
                {isIOS
                  ? 'এটি একটি ইনস্টলযোগ্য ওয়েব অ্যাপ (PWA)—সরাসরি হোম স্ক্রিন থেকে অ্যাপের মতো চলবে।'
                  : 'এটি সরাসরি ইনস্টলযোগ্য ওয়েব অ্যাপ (PWA)। আপনি পাবলিশ করার পর এই URL-টি pwabuilder.com-এ দিলে Android-এর জন্য .APK ফাইলও তৈরি করে নিতে পারবেন।'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="mt-4 w-full py-2.5 bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}
    </>
  );
}
