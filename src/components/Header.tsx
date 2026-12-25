import {
  Bell,
  Menu,
  QrCode,
  Search,
  ShoppingBag,
  Smartphone,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatBDT,
  formatOrderRef,
  getDiscountPercent,
  isWomensClothing,
  type CategoryFilter,
  type Product,
} from '../lib/types';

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
  products?: Product[];
  isAdmin: boolean;
  isSignedIn: boolean;
  cancelAlerts?: CancelAlertItem[];
  notificationPermission?: NotificationPermission | 'unsupported';
  onEnableBrowserNotifications?: () => void;
  onViewCancelledOrder?: (orderId: string) => void;
  onMarkAllAlertsRead?: () => void;
  onSelectCategory: (cat: CategoryFilter) => void;
  onSelectProduct?: (product: Product) => void;
  onFocusSearch?: () => void;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
  onOpenOrders: () => void;
  onOpenStudio: () => void;
  onOpenQr?: () => void;
  onSignIn: () => void;
}

type MegaKey = 'all' | 'men' | 'women' | 'electronics';

const MEGA_META: Record<
  MegaKey,
  { kicker: string; title: string; desc: string; label: string }
> = {
  all: {
    kicker: 'KalyxBD কালেকশন',
    title: 'সব পণ্য একসাথে',
    desc: 'ছেলেদের হ্যাঙ্গিং ফ্যাশন, মেয়েদের শাড়ি ও আধুনিক স্মার্ট ইলেকট্রনিক্স সরাসরি সারা দেশে ডেলিভারি।',
    label: 'জনপ্রিয় পণ্যসমূহ',
  },
  men: {
    kicker: 'পুরুষদের ফ্যাশন',
    title: 'ছেলেদের পোশাক',
    desc: 'টি-শার্ট, পোলো, পাঞ্জাবি, ফরমাল শার্ট, হুডি ও ডেনিম জ্যাকেট — ৩৬০° ভিউ ও প্রিমিয়াম হ্যাঙ্গিং র‍্যাক সহ।',
    label: 'ছেলেদের কালেকশন',
  },
  women: {
    kicker: 'নারীদের কালেকশন',
    title: 'মেয়েদের পোশাক ও শাড়ি',
    desc: 'বেনারসি, কাতান, জামদানি ও মসলিন শাড়িসহ আধুনিক কুর্তি, থ্রি-পিস ও আবায়া সংগ্রহ।',
    label: 'মেয়েদের কালেকশন',
  },
  electronics: {
    kicker: 'স্মার্ট টেক',
    title: 'ইলেকট্রনিক্স ও গ্যাজেট',
    desc: 'অ্যামোলেড স্মার্টওয়াচ, ওয়্যারলেস ইয়ারবাডস, ক্রোনোগ্রাফ ঘড়ি ও ফাস্ট চার্জিং পাওয়ার ব্যাংক।',
    label: 'ইলেকট্রনিক্স লাইন',
  },
};

export function Header({
  storeName,
  logoUrl,
  cartCount,
  activeCategory,
  products = [],
  isAdmin,
  isSignedIn,
  cancelAlerts = [],
  notificationPermission = 'unsupported',
  onEnableBrowserNotifications,
  onViewCancelledOrder,
  onMarkAllAlertsRead,
  onSelectCategory,
  onSelectProduct,
  onFocusSearch,
  onOpenCart,
  onOpenAdmin,
  onOpenOrders,
  onOpenStudio,
  onOpenQr,
  onSignIn,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [megaKey, setMegaKey] = useState<MegaKey | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const openMega = (key: MegaKey) => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    setMegaKey(key);
  };

  const scheduleCloseMega = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setMegaKey(null), 160);
  };

  const handleNavCategory = (cat: CategoryFilter) => {
    onSelectCategory(cat);
    setMegaKey(null);
    setMobileMenuOpen(false);
    document
      .getElementById('products-section')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  const megaProducts = useMemo(() => {
    if (!megaKey) return [];
    const list = products.filter((p) => {
      const womens = isWomensClothing(p);
      if (megaKey === 'all') return true;
      if (megaKey === 'electronics') return p.category === 'electronics';
      if (megaKey === 'men') return p.category === 'clothing' && !womens;
      return p.category === 'clothing' && womens;
    });
    return list.slice(0, 3);
  }, [megaKey, products]);

  const solidHeader = scrolled || Boolean(megaKey) || mobileMenuOpen;

  const navItems: { key: MegaKey; label: string }[] = [
    { key: 'all', label: 'সবগুলো' },
    { key: 'men', label: 'ছেলেদের' },
    { key: 'women', label: 'মেয়েদের' },
    { key: 'electronics', label: 'ইলেকট্রনিক্স' },
  ];

  return (
    <header
      onMouseLeave={scheduleCloseMega}
      className={`sticky top-0 -mb-16 z-40 transition-colors duration-200 ${
        solidHeader
          ? 'bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand mark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setMegaKey(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded-lg"
        >
          {logoUrl === '/kalyxbd-logo.png' ? (
            <img
              src={logoUrl}
              alt={`${storeName} logo`}
              referrerPolicy="no-referrer"
              className="h-8 sm:h-9 w-auto object-contain shrink-0"
            />
          ) : (
            <>
              <img
                src={logoUrl}
                alt={`${storeName} logo`}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-xl object-contain shrink-0"
              />
              <span
                className="text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {storeName === 'KalyxBD' ? (
                  <>
                    Kalyx<span className="text-[#0066ff]">BD</span>
                  </>
                ) : (
                  storeName
                )}
              </span>
            </>
          )}
        </a>

        {/* Zone 2: Minimalist single-line navigation links with mega-menu */}
        <nav className="hidden md:flex items-center gap-8 text-[14px] font-medium text-slate-800">
          {navItems.map((item) => {
            const isHighlighted =
              megaKey === item.key || (!megaKey && activeCategory === item.key);
            return (
              <button
                key={item.key}
                type="button"
                onMouseEnter={() => openMega(item.key)}
                onFocus={() => openMega(item.key)}
                onClick={() => handleNavCategory(item.key)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-5 -mb-px border-b-2 ${
                  isHighlighted
                    ? 'text-slate-950 font-semibold border-slate-900'
                    : 'border-transparent text-slate-700 hover:text-slate-950'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMegaKey(null);
                onOpenAdmin();
              }}
              className="whitespace-nowrap shrink-0 transition-colors cursor-pointer py-5 -mb-px border-b-2 border-transparent text-emerald-700 font-semibold hover:border-emerald-600"
            >
              অ্যাডমিন প্যানেল
            </button>
          )}
        </nav>

        {/* Zone 3: Minimal outline icons matching reference (Search, QR, Account, Bag) */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {isAdmin && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className={`relative inline-flex items-center justify-center w-9 h-9 rounded-full transition-colors cursor-pointer ${
                  cancelAlerts.length > 0
                    ? 'bg-red-50 text-red-700 hover:bg-red-100'
                    : 'text-slate-800 hover:bg-slate-900/5'
                }`}
                aria-label="অর্ডার বাতিলের নোটিফিকেশন"
              >
                <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
                {cancelAlerts.length > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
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
                          className="text-[11px] font-semibold text-[#0066ff] hover:underline cursor-pointer"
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
                            className="w-full py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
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

          {onFocusSearch && (
            <button
              type="button"
              onClick={onFocusSearch}
              className="hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-full text-slate-800 hover:bg-slate-900/5 transition-colors cursor-pointer shrink-0"
              aria-label="পণ্য খুঁজুন"
              title="পণ্য খুঁজুন"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
          )}

          {onOpenQr && (
            <button
              type="button"
              onClick={onOpenQr}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full text-slate-800 hover:bg-slate-900/5 transition-colors cursor-pointer shrink-0"
              aria-label="দোকানের QR ও স্ক্যানার"
              title="দোকানের QR ও স্ক্যানার"
            >
              <QrCode className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>
          )}

          <button
            type="button"
            onClick={isSignedIn ? onOpenOrders : onSignIn}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full text-slate-800 hover:bg-slate-900/5 transition-colors cursor-pointer shrink-0"
            aria-label={isSignedIn ? 'আমার অর্ডার' : 'লগ ইন'}
            title={isSignedIn ? 'আমার অর্ডার' : 'লগ ইন / সাইন আপ'}
          >
            <UserIcon className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded-full text-slate-900 hover:bg-slate-900/5 transition-colors cursor-pointer shrink-0"
            aria-label={`শপিং ব্যাগ (${cartCount}টি পণ্য)`}
            title="শপিং ব্যাগ খুলুন"
          >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.75} />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#0066ff] text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none shadow-xs">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full text-slate-800 hover:bg-slate-900/5 transition-colors cursor-pointer"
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

      {/* Desktop Minimalist White Mega-Dropdown (inspired by reference screenshot 2) */}
      {megaKey && (
        <div
          onMouseEnter={() => openMega(megaKey)}
          onMouseLeave={scheduleCloseMega}
          className="hidden md:block absolute left-0 right-0 top-full bg-white border-b border-slate-200 shadow-xl shadow-slate-900/8 z-40"
        >
          <div className="max-w-7xl mx-auto px-6 lg:px-8 py-9 grid grid-cols-12 gap-10">
            {/* Left Intro & Action Column */}
            <div className="col-span-4 flex flex-col justify-between pr-4 border-r border-slate-100">
              <div>
                <p className="text-xs font-medium text-slate-400 mb-2">
                  {MEGA_META[megaKey].kicker}
                </p>
                <h3 className="text-xl font-bold text-slate-900 tracking-tight mb-2">
                  {MEGA_META[megaKey].title}
                </h3>
                <p className="text-sm text-slate-500 leading-relaxed mb-6">
                  {MEGA_META[megaKey].desc}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {onOpenQr && (
                  <button
                    type="button"
                    onClick={() => {
                      setMegaKey(null);
                      onOpenQr();
                    }}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-900/80 text-xs font-semibold text-slate-900 hover:bg-slate-900 hover:text-white transition-colors cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>দোকানের QR ও স্ক্যানার</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMegaKey(null);
                    if (isSignedIn) onOpenOrders();
                    else onSignIn();
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-800 hover:border-slate-900 transition-colors cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>{isSignedIn ? 'আমার অর্ডার' : 'লগ ইন / অ্যাকাউন্ট'}</span>
                </button>
              </div>
            </div>

            {/* Right Soft Gray Product Showcase Cards with Signature Electric Blue Corner Discount Tag */}
            <div className="col-span-8">
              <div className="flex items-baseline gap-4 mb-5">
                <h4 className="text-lg font-bold text-slate-900 tracking-tight">
                  {MEGA_META[megaKey].label}
                </h4>
                <button
                  type="button"
                  onClick={() => handleNavCategory(megaKey)}
                  className="text-sm text-slate-500 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
                >
                  সবগুলো দেখুন
                </button>
              </div>

              {megaProducts.length === 0 ? (
                <p className="text-sm text-slate-500 py-8">
                  এই বিভাগে এখনো কোনো পণ্য যোগ করা হয়নি।
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-5">
                  {megaProducts.map((p) => {
                    const discountPct = getDiscountPercent(
                      p.price,
                      p.originalPrice
                    );
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setMegaKey(null);
                          if (onSelectProduct) {
                            onSelectProduct(p);
                          } else {
                            handleNavCategory(megaKey);
                          }
                        }}
                        className="group relative bg-[#f3f4f6] hover:bg-[#ebedf2] rounded-2xl overflow-hidden text-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col"
                      >
                        {discountPct > 0 && (
                          <span className="absolute top-0 left-0 z-10 px-3 py-1.5 rounded-br-lg bg-[#0066ff] text-white text-[11px] font-bold tracking-wide tabular-nums">
                            {discountPct}% ছাড়
                          </span>
                        )}
                        <div className="w-full aspect-[4/3] p-4 flex items-center justify-center">
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <div className="px-4 pb-5 pt-1 mt-auto">
                          <p className="text-sm font-semibold text-slate-900 line-clamp-2 leading-snug">
                            {p.name}
                          </p>
                          <p className="text-xs font-bold text-[#0066ff] mt-1 tabular-nums">
                            {formatBDT(p.price)}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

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
            মেয়েদের পোশাক ও শাড়ি
          </button>
          <button
            type="button"
            onClick={() => handleNavCategory('electronics')}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            ইলেকট্রনিক্স ও গ্যাজেট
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
              className="text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0066ff] hover:bg-blue-50 cursor-pointer flex items-center gap-2"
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
