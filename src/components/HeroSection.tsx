import {
  ArrowRight,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Truck,
  Wallet,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { formatBDT, getDiscountPercent, type Product } from '../lib/types';
import { PWAInstallButton } from './PWAInstallButton';

const AIR_HERO_PORTRAIT_URL =
  '/src/assets/images/kalyxbd_air_hero_male_1798204376906.jpg';

interface HeroSectionProps {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  deliveryInsideDhaka: number;
  deliveryOutsideDhaka: number;
  featuredProduct?: Product | null;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onSelectProduct?: (product: Product) => void;
  onOpenQr?: () => void;
  isAdmin: boolean;
  onOpenAdmin: () => void;
}

export function HeroSection({
  storeName,
  storeTagline,
  deliveryInsideDhaka,
  deliveryOutsideDhaka,
  featuredProduct,
  searchQuery,
  onSearchChange,
  onSelectProduct,
  onOpenQr,
  isAdmin,
  onOpenAdmin,
}: HeroSectionProps) {
  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    document
      .getElementById('products-section')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  const featuredDiscount = featuredProduct
    ? getDiscountPercent(featuredProduct.price, featuredProduct.originalPrice)
    : 0;

  return (
    <section id="top" className="kalyx-air-hero border-b border-slate-200/70">
      {/* Full-bleed atmospheric studio hero canvas */}
      <div className="relative overflow-hidden pt-20 pb-8 sm:pt-24 sm:pb-12 lg:min-h-[640px] flex flex-col justify-between">
        {/* Centered editorial studio portrait with soft seamless edge blend */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
        >
          <img
            src={AIR_HERO_PORTRAIT_URL}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full max-w-[1600px] object-cover object-top opacity-95"
          />
          {/* Subtle vertical haze so top nav & bottom floating bar stay ultra crisp */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#eaf1f9]/75 via-transparent to-[#e8f0f8]/92" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#e5edf6]/85 via-transparent to-[#e5edf6]/85" />
        </div>

        {/* Floating Frosted-Glass Feature Cards (Desktop negative-space wings) */}
        <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center py-6 lg:py-8">
          {/* Left Floating Glass Stack */}
          <div className="hidden lg:flex lg:col-span-4 flex-col gap-5 items-start">
            {/* Glass Card 1: Real Delivery Route & ETA */}
            <div className="kalyx-glass-card kalyx-float-slow w-full max-w-[270px] rounded-2xl p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-600 mb-2">
                <span className="font-semibold text-slate-800">সারা দেশে ডেলিভারি</span>
                <span className="tabular-nums">২৪–৭২ ঘন্টা</span>
              </div>
              <svg
                viewBox="0 0 220 62"
                className="w-full h-14 mb-2"
                aria-hidden="true"
              >
                <path
                  d="M8 46 H74 L112 18 H206"
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M8 46 H74 L112 18 H172"
                  fill="none"
                  stroke="#0066ff"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="8" cy="46" r="4.5" fill="#0066ff" />
                <circle cx="172" cy="18" r="5" fill="#10b981" stroke="#ffffff" strokeWidth="2" />
              </svg>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800 tabular-nums">
                <span>ঢাকা {formatBDT(deliveryInsideDhaka)}</span>
                <span className="text-slate-400">·</span>
                <span>বাইরে {formatBDT(deliveryOutsideDhaka)}</span>
              </div>
            </div>

            {/* Glass Card 2: Verified Payment Methods */}
            <div className="kalyx-glass-card kalyx-float-delayed ml-8 max-w-[240px] rounded-2xl px-4 py-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 mb-1">
                <Wallet className="w-3.5 h-3.5 text-[#0066ff]" />
                <span>সহজ পেমেন্ট ও COD</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                bKash · Nagad · Rocket · Visa · Mastercard · ক্যাশ অন ডেলিভারি
              </p>
            </div>
          </div>

          {/* Center spacer for the studio model portrait (mobile shows crisp headline) */}
          <div className="lg:col-span-4 min-h-[260px] sm:min-h-[320px] flex flex-col justify-end items-center text-center">
            <h1
              className="lg:sr-only text-xl sm:text-2xl font-bold text-slate-900 leading-tight bg-white/75 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/85 shadow-xs"
              style={{ textWrap: 'balance' }}
            >
              {storeName} — পোশাক ও আধুনিক ইলেকট্রনিক্স
            </h1>
          </div>

          {/* Right Floating Glass Stack */}
          <div className="hidden lg:flex lg:col-span-4 flex-col gap-5 items-end">
            {/* Glass Card 3: Seasonal Collection Note */}
            <div className="kalyx-glass-card kalyx-float-delayed w-full max-w-[265px] rounded-2xl p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1.5">
                <span className="font-semibold text-slate-800">কালেকশন ২০২৬</span>
                <span className="tabular-nums">লাইভ স্টোর</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                ছেলেদের ৩৬০° হ্যাঙ্গিং র‍্যাক, মেয়েদের শাড়ি ও স্মার্ট গ্যাজেট — এক ঠিকানায়।
              </p>
            </div>

            {/* Glass Card 4: Live Featured Product Preview (clickable!) */}
            {featuredProduct && (
              <button
                type="button"
                onClick={() => onSelectProduct?.(featuredProduct)}
                className="kalyx-glass-card kalyx-float-slow mr-4 w-full max-w-[285px] rounded-2xl p-3.5 flex items-center gap-3.5 text-left hover:bg-white/80 transition-colors cursor-pointer group"
              >
                <div className="relative w-16 h-16 rounded-xl bg-white/90 border border-white overflow-hidden shrink-0 flex items-center justify-center p-1">
                  <img
                    src={featuredProduct.imageUrl}
                    alt={featuredProduct.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                  />
                  {featuredDiscount > 0 && (
                    <span className="absolute top-0 left-0 px-1 py-0.5 bg-[#0066ff] text-white text-[9px] font-bold leading-none rounded-br">
                      -{featuredDiscount}%
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-slate-500">
                    ফিচার্ড পণ্য
                  </p>
                  <p className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug mt-0.5">
                    {featuredProduct.name}
                  </p>
                  <p className="text-xs font-bold text-[#0066ff] mt-1 tabular-nums">
                    {formatBDT(featuredProduct.price)}
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Signature Floating Frosted-Glass Bottom Bar (matching screenshot 1) */}
        <div className="relative z-10 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div className="kalyx-glass-bar rounded-3xl px-5 py-4 sm:px-8 sm:py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="text-center md:text-left">
              <div
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-none"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {storeName === 'KalyxBD' ? (
                  <>
                    Kalyx<span className="kalyx-gradient-word">BD</span>
                  </>
                ) : (
                  storeName
                )}
              </div>
              <p className="text-xs text-slate-600 mt-1.5">
                {storeTagline}
              </p>
            </div>

            <form
              onSubmit={handleHeroSearch}
              className="flex items-center gap-2 w-full md:w-auto md:min-w-[360px] bg-white/90 rounded-full p-1.5 pl-4 border border-slate-200/80 shadow-xs focus-within:ring-2 focus-within:ring-[#0066ff]/25"
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="পোশাক, শাড়ি বা গ্যাজেট খুঁজুন..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none min-w-0"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-[#0066ff] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>দেখুন</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {/* Quiet functional utility row beneath floating bar */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {onOpenQr && (
              <button
                type="button"
                onClick={onOpenQr}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/75 hover:bg-white border border-white text-xs font-semibold text-slate-800 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-[#0066ff]" />
                <span>দোকানের QR ও স্ক্যানার</span>
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>পণ্য যোগ করুন</span>
              </button>
            )}
            <PWAInstallButton variant="subtle" />
          </div>
        </div>
      </div>

      {/* Clean 3-column store assurance strip */}
      <div className="bg-white border-t border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-[#0066ff] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                সরাসরি ডেলিভারি ও লোকেশন ট্র্যাক
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {deliveryInsideDhaka === deliveryOutsideDhaka
                  ? `সারাদেশে ডেলিভারি চার্জ ${formatBDT(deliveryInsideDhaka)}`
                  : `ঢাকার ভেতরে ${formatBDT(deliveryInsideDhaka)} · বাইরে ${formatBDT(deliveryOutsideDhaka)}`}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Wallet className="w-5 h-5 text-[#0066ff] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                ক্যাশ অন ডেলিভারি ও অনলাইন পেমেন্ট
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                COD · bKash · Nagad · Rocket · Visa · Mastercard · AMEX · Nexus · TakaPay
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#0066ff] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                মূল কোম্পানি থেকে ডেলিভারি
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                অর্ডার কনফার্ম হলে সরাসরি মূল কোম্পানিতে যায়
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
