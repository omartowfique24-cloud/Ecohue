import { ArrowDown, Plus, ShieldCheck, Truck, Wallet } from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/starterProducts';
import { formatBDT } from '../lib/types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeroSectionProps {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  deliveryInsideDhaka: number;
  deliveryOutsideDhaka: number;
  isAdmin: boolean;
  onOpenAdmin: () => void;
}

export function HeroSection({
  storeName,
  storeTagline,
  logoUrl,
  deliveryInsideDhaka,
  deliveryOutsideDhaka,
  isAdmin,
  onOpenAdmin,
}: HeroSectionProps) {
  return (
    <section id="top" className="bg-white border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10 lg:pt-12 lg:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left editorial column */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="flex items-center gap-3 mb-5">
              <img
                src={logoUrl}
                alt={`${storeName} brand emblem`}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-contain shrink-0 shadow-sm"
              />
              <div className="text-sm text-slate-600 leading-snug">
                <span className="font-semibold text-slate-900">{storeName}</span>
                <span aria-hidden="true" className="mx-1.5 text-slate-300">
                  ·
                </span>
                <span>কালেকশন ২০২৬</span>
              </div>
            </div>

            <h1
              className="text-3xl sm:text-4xl lg:text-[2.6rem] font-bold text-slate-900 tracking-tight leading-[1.2] mb-4"
              style={{ textWrap: 'balance' }}
            >
              স্টাইলিশ পোশাক ও আধুনিক ইলেকট্রনিক্সের বিশ্বস্ত ঠিকানা
            </h1>

            <p className="text-base text-slate-600 leading-relaxed mb-7 max-w-lg">
              {storeTagline}। সেরা মানের পণ্য, সাশ্রয়ী দাম এবং সারা বাংলাদেশে দ্রুত হোম ডেলিভারি।
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#products-section"
                className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors duration-200 whitespace-nowrap"
              >
                <span>শপিং শুরু করুন</span>
                <ArrowDown className="w-4 h-4" />
              </a>

              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-slate-100 hover:bg-slate-200/80 text-slate-900 text-sm font-semibold rounded-lg transition-colors duration-200 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>পণ্য যোগ করুন</span>
                </button>
              )}
              <PWAInstallButton variant="subtle" />
            </div>
          </div>

          {/* Right custom studio hero photography */}
          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[260px] sm:min-h-[340px] lg:min-h-[400px] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80">
              <img
                src={HERO_IMAGE_URL}
                alt="Ecohue organic clothing and modern electronics studio collection"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-right"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-900/10 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4 text-white">
                <p className="text-sm font-medium text-white/95">
                  বিশ্বমানের পোশাক ও স্মার্ট ইলেকট্রনিক্স — সারা দেশে হোম ডেলিভারি
                </p>
                <span className="hidden sm:inline text-xs text-white/80 whitespace-nowrap">
                  মোবাইল অ্যাপ সাপোর্টসহ
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Clean 3-column store assurance row below hero */}
        <div className="mt-10 pt-7 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">সরাসরি ডেলিভারি ও লোকেশন ট্র্যাক</h2>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {deliveryInsideDhaka === deliveryOutsideDhaka
                  ? `সারাদেশে ডেলিভারি চার্জ ${formatBDT(deliveryInsideDhaka)}`
                  : `ঢাকার ভেতরে ${formatBDT(deliveryInsideDhaka)} · বাইরে ${formatBDT(deliveryOutsideDhaka)}`}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Wallet className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">ক্যাশ অন ডেলিভারি ও অনলাইন পেমেন্ট</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                COD · bKash · Nagad · Rocket · Visa · Mastercard · AMEX · Nexus · TakaPay · Q-Cash
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">মূল কোম্পানি থেকে ডেলিভারি</h2>
              <p className="text-xs text-slate-600 mt-0.5">অর্ডার কনফার্ম হলে সরাসরি মূল কোম্পানিতে যায়</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
