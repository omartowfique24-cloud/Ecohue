import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { CategoryFilter } from '../lib/types';

interface HeaderProps {
  storeName: string;
  logoUrl: string;
  cartCount: number;
  activeCategory: CategoryFilter;
  isAdmin: boolean;
  isSignedIn: boolean;
  onSelectCategory: (cat: CategoryFilter) => void;
  onOpenCart: () => void;
  onOpenAdmin: () => void;
  onOpenOrders: () => void;
  onOpenStudio: () => void;
  onSignIn: () => void;
}

export function Header({
  storeName,
  logoUrl,
  cartCount,
  activeCategory,
  isAdmin,
  isSignedIn,
  onSelectCategory,
  onOpenCart,
  onOpenAdmin,
  onOpenOrders,
  onOpenStudio,
  onSignIn,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavCategory = (cat: CategoryFilter) => {
    onSelectCategory(cat);
    setMobileMenuOpen(false);
    document
      .getElementById('products-section')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand logo + single-line wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
        >
          <img
            src={logoUrl}
            alt={`${storeName} logo`}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-lg object-contain bg-white border border-slate-200/80 p-0.5 shrink-0"
          />
          <span
            className="text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {storeName.startsWith('Eco') ? (
              <>
                <span className="text-emerald-600">Eco</span>
                {storeName.slice(3)}
              </>
            ) : (
              storeName
            )}
          </span>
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
            onClick={() => handleNavCategory('clothing')}
            className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
              activeCategory === 'clothing'
                ? 'text-slate-900 border-emerald-600'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            পোশাক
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

        {/* Zone 3: 1 primary action (Cart) + mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
            aria-label="শপিং কার্ট খুলুন"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>কার্ট</span>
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
            onClick={() => handleNavCategory('clothing')}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            পোশাক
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
