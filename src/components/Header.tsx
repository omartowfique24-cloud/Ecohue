import { Bell, Menu, QrCode, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { formatBDT, formatOrderRef, type CategoryFilter } from '../lib/types';

export interface CancelAlertItem {
  id: string;
  customerName: string;
  customerPhone: string;
  total: number;
  createdAtMs: number;
}

interface HeaderProps {
  storeName: string;
  logoUrl: string;
  cartCount: number;
  activeCategory: CategoryFilter;
  isAdmin: boolean;
  isSignedIn: boolean;
  cancelAlerts?: CancelAlertItem[];
  notificationPermission?: NotificationPermission | 'unsupported';
  onEnableBrowserNotifications?: () => void;
  onViewCancelledOrder?: (orderId: string) => void;
  onMarkAllAlertsRead?: () => void;
  onSelectCategory: (cat: CategoryFilter) => void;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
  onOpenOrders: () => void;
  onOpenStudio: () => void;
  onOpenQr?: () => void;
  onSignIn: () => void;
}

export function Header({
  storeName,
  logoUrl,
  cartCount,
  activeCategory,
  isAdmin,
  isSignedIn,
  cancelAlerts = [],
  notificationPermission = 'unsupported',
  onEnableBrowserNotifications,
  onViewCancelledOrder,
  onMarkAllAlertsRead,
  onSelectCategory,
  onOpenCart,
  onOpenAdmin,
  onOpenOrders,
  onOpenStudio,
  onOpenQr,
  onSignIn,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const handleNavCategory = (cat: CategoryFilter) => {
    onSelectCategory(cat);
    setMobileMenuOpen(false);
    document
      .getElementById('products-section')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Brand logo + single-line wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
        >
          {logoUrl === '/kalyxbd-logo.png' ? (
            <img
              src={logoUrl}
              alt={`${storeName} logo`}
              referrerPolicy="no-referrer"
              className="h-9 sm:h-10 w-auto object-contain shrink-0"
            />
          ) : (
            <>
              <img
                src={logoUrl}
                alt={`${storeName} logo`}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-contain shrink-0 shadow-xs"
              />
              <span
                className="text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {storeName === 'KalyxBD' ? (
                  <>
                    Kalyx<span className="text-emerald-600">BD</span>
                  </>
                ) : (
                  storeName
                )}
              </span>
            </>
          )}
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => handleNavCategory('all')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
              activeCategory === 'all'
                ? 'text-slate-900 border-emerald-600'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            সবগুলো
          </button>
          <button
            type="button"
            onClick={() => handleNavCategory('men')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
              activeCategory === 'men'
                ? 'text-slate-900 border-emerald-600'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            ছেলেদের
          </button>
          <button
            type="button"
            onClick={() => handleNavCategory('women')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
              activeCategory === 'women'
                ? 'text-rose-900 border-rose-700'
                : 'border-transparent hover:text-rose-800'
            }`}
          >
            মেয়েদের
          </button>
          <button
            type="button"
            onClick={() => handleNavCategory('electronics')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
              activeCategory === 'electronics'
                ? 'text-slate-900 border-emerald-600'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            ইলেকট্রনিক্স
          </button>
          <button
            type="button"
            onClick={isSignedIn ? onOpenOrders : onSignIn}
            className="whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 border-transparent hover:text-emerald-700 hover:border-emerald-600/50"
          >
            {isSignedIn ? 'আমার অর্ডার' : 'লগ ইন'}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 border-transparent text-emerald-700 font-semibold hover:border-emerald-600"
            >
              অ্যাডমিন প্যানেল
            </button>
          )}
        </nav>

        {/* Zone 3: Admin Notification Bell + Primary Action (Bag) + mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className={`relative inline-flex items-center justify-center w-10 h-10 rounded-lg border transition-colors cursor-pointer ${
                  cancelAlerts.length > 0
                    ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
                aria-label="অর্ডার বাতিলের নোটিফিকেশন"
              >
                <Bell className="w-4 h-4" />
                {cancelAlerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none">
                    {cancelAlerts.length > 9 ? '9+' : cancelAlerts.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                      <span className="text-sm font-bold text-slate-900">
                        নোটিফিকেশন
                      </span>
                      {cancelAlerts.length > 0 && onMarkAllAlertsRead && (
                        <button
                          type="button"
                          onClick={() => {
                            onMarkAllAlertsRead();
                            setNotifOpen(false);
                          }}
                          className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                        >
                          সব পড়া হয়েছে
                        </button>
                      )}
                    </div>

                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {cancelAlerts.length === 0 ? (
                        <p className="px-4 py-6 text-xs text-slate-500 text-center">
                          নতুন কোনো অর্ডার বাতিলের নোটিফিকেশন নেই।
                        </p>
                      ) : (
                        cancelAlerts.map((alert) => (
                          <button
                            key={alert.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              onViewCancelledOrder?.(alert.id);
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-red-50/50 transition-colors cursor-pointer"
                          >
                            <p className="text-xs font-bold text-red-700">
                              অর্ডার বাতিল · {formatOrderRef(alert.id)}
                            </p>
                            <p className="text-xs font-semibold text-slate-900 mt-0.5 truncate">
                              {alert.customerName} ({alert.customerPhone})
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                              মোট: {formatBDT(alert.total)} · বিস্তারিত দেখতে ক্লিক করুন
                            </p>
                          </button>
                        ))
                      )}
                    </div>

                    {notificationPermission === 'default' &&
                      onEnableBrowserNotifications && (
                        <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50">
                          <button
                            type="button"
                            onClick={() => {
                              onEnableBrowserNotifications();
                              setNotifOpen(false);
                            }}
                            className="w-full py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
                          >
                            ফোন/ব্রাউজার নোটিফিকেশন চালু করুন
                          </button>
                        </div>
                      )}
                    {notificationPermission === 'denied' && (
                      <p className="px-4 py-2 text-[11px] text-slate-500 border-t border-slate-100 bg-slate-50">
                        ব্রাউজার সেটিংস থেকে নোটিফিকেশন অনুমতি বন্ধ আছে।
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {onOpenQr && (
            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white text-slate-700 hover:border-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer shrink-0"
              aria-label="দোকানের QR ও স্ক্যানার"
              title="দোকানের QR ও স্ক্যানার"
            >
              <QrCode className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            aria-label="শপিং ব্যাগ খুলুন"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>ব্যাগ</span>
            <span className="tabular-nums text-emerald-300 font-bold">
              {cartCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="মেনু"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => handleNavCategory('all')}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            সব পণ্য
          </button>
          <button
            type="button"
            onClick={() => handleNavCategory('men')}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            ছেলেদের পোশাক
          </button>
          <button
            type="button"
            onClick={() => handleNavCategory('women')}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-rose-800 hover:bg-rose-50 cursor-pointer"
          >
            মেয়েদের পোশাক
          </button>
          <button
            type="button"
            onClick={() => handleNavCategory('electronics')}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            ইলেকট্রনিক্স
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (isSignedIn) onOpenOrders();
              else onSignIn();
            }}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            {isSignedIn ? 'আমার অর্ডারসমূহ' : 'সাইন আপ / লগ ইন'}
          </button>
          {onOpenQr && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenQr();
              }}
              className="text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer flex items-center gap-2"
            >
              <QrCode className="w-4 h-4" />
              <span>দোকানের QR ও স্ক্যানার</span>
            </button>
          )}
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAdmin();
                }}
                className="text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-emerald-700 hover:bg-emerald-50 cursor-pointer"
              >
                অ্যাডমিন প্যানেল (পণ্য ও দাম নিয়ন্ত্রণ)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenStudio();
                }}
                className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                লোগো ও ব্যানার SVG স্টুডিও
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}
