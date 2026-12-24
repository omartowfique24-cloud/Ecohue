import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatBDT,
  getDiscountPercent,
  isValidExternalUrl,
  platformLabel,
  resolveBackViewUrl,
  resolveHangingDisplayUrl,
  sanitizeProductDescription,
  type Product,
} from '../lib/types';
import { ProductCard } from './ProductCard';

interface WomensBoutiqueSectionProps {
  products: Product[];
  selectedVariants: Record<string, string>;
  onSelectVariant: (productId: string, variant: string) => void;
  onAddToCart: (product: Product, variant: string) => void;
  isAdmin: boolean;
  onEdit?: (product: Product) => void;
  onDelete?: (product: Product) => void;
}

type WomensViewMode = 'lookbook' | 'rail' | 'grid';

function isSareeProduct(product: Product): boolean {
  const hay = `${product.id} ${product.name}`.toLowerCase();
  if (/lehenga|লেহেঙ্গা|anarkali|আনারকলি|abaya|আবায়া|kurti|কুর্তি|three.?piece|থ্রি.?পিস/.test(hay)) {
    return false;
  }
  return (
    product.iconKey === 'saree' ||
    /saree|শাড়ি|শাড়ি|বেনারসি|জামদানি|কাতান|অর্গানজা|সিল্ক/.test(hay)
  );
}

function getSilkPalette(product: Product): {
  base: string;
  deep: string;
  highlight: string;
  zari: string;
  zariDark: string;
} {
  const hay = `${product.id} ${product.name}`.toLowerCase();
  if (/crimson|লাল|বেনারসি/.test(hay)) {
    return {
      base: '#9f1239',
      deep: '#6b0f26',
      highlight: '#dc2626',
      zari: '#e8c468',
      zariDark: '#b4832c',
    };
  }
  if (/royal|blue|ব্লু|জামদানি/.test(hay)) {
    return {
      base: '#1d4ed8',
      deep: '#1e3a8a',
      highlight: '#3b82f6',
      zari: '#dbeafe',
      zariDark: '#94a3b8',
    };
  }
  if (/mustard|gold|সোনালী|কাতান/.test(hay)) {
    return {
      base: '#d97706',
      deep: '#92400e',
      highlight: '#f59e0b',
      zari: '#fef08a',
      zariDark: '#ca8a04',
    };
  }
  if (/teal|টিল/.test(hay)) {
    return {
      base: '#0f766e',
      deep: '#115e59',
      highlight: '#14b8a6',
      zari: '#e8c97a',
      zariDark: '#a17c36',
    };
  }
  if (/purple|পার্পল|অর্গানজা/.test(hay)) {
    return {
      base: '#6b21a8',
      deep: '#4c1d95',
      highlight: '#9333ea',
      zari: '#ebd18a',
      zariDark: '#a67f33',
    };
  }
  return {
    base: '#881337',
    deep: '#4c0519',
    highlight: '#be123c',
    zari: '#e6c675',
    zariDark: '#aa7e2c',
  };
}

export function WomensBoutiqueSection({
  products,
  selectedVariants,
  onSelectVariant,
  onAddToCart,
  isAdmin,
  onEdit,
  onDelete,
}: WomensBoutiqueSectionProps) {
  const [viewMode, setViewMode] = useState<WomensViewMode>('lookbook');
  const [selectedLookId, setSelectedLookId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  const selectedProduct = selectedLookId
    ? products.find((p) => p.id === selectedLookId) || null
    : null;
  const sareeProducts = products.filter(isSareeProduct);

  useEffect(() => {
    setActivePhotoIdx(0);
  }, [selectedLookId]);

  if (products.length === 0) return null;

  const openLook = (product: Product) => {
    setSelectedLookId(product.id);
    setActivePhotoIdx(0);
    setViewMode('lookbook');
  };

  // Compute inspector fields when a model is selected (Screenshot 4 style)
  const renderLookInspector = (product: Product) => {
    const activeVar =
      selectedVariants[product.id] || product.variants[0] || 'Free Size';
    const discountPct = getDiscountPercent(product.price, product.originalPrice);
    const hasStockCount =
      typeof product.stockQty === 'number' &&
      Number.isFinite(product.stockQty) &&
      product.stockQty >= 0;
    const stockCount = hasStockCount
      ? Math.round(product.stockQty as number)
      : undefined;
    const effectiveInStock =
      product.inStock && (stockCount === undefined || stockCount > 0);
    const stockLabel = !effectiveInStock
      ? 'স্টক আউট'
      : stockCount !== undefined
      ? stockCount <= 5
        ? `মাত্র ${stockCount} টি বাকি`
        : `স্টকে আছে: ${stockCount} টি`
      : 'স্টকে আছে';
    const cleanDesc = sanitizeProductDescription(product.description);
    const showSource = Boolean(
      product.sourcePlatform && product.sourcePlatform !== 'ecohue'
    );
    const validSourceLink = Boolean(
      product.sourceUrl &&
        product.sourceUrl.trim().length > 0 &&
        isValidExternalUrl(product.sourceUrl)
    );
    const isAffiliate = product.saleMode === 'affiliate' && validSourceLink;
    const frontResolved = resolveHangingDisplayUrl(product.imageUrl);
    const autoBack = resolveBackViewUrl(frontResolved);
    const allImages = Array.from(
      new Set([
        ...(frontResolved ? [frontResolved] : []),
        ...(autoBack ? [autoBack] : []),
        ...(product.galleryUrls || [])
          .filter((u) => typeof u === 'string' && u.trim().length > 0)
          .map((u) => resolveHangingDisplayUrl(u)),
        ...(product.galleryImages || [])
          .filter((u) => typeof u === 'string' && u.trim().length > 0)
          .map((u) => resolveHangingDisplayUrl(u)),
      ])
    );

    const currentPhoto =
      allImages[Math.min(activePhotoIdx, Math.max(0, allImages.length - 1))] ||
      frontResolved;
    const hasMultiplePhotos = allImages.length > 1;

    return (
      <div className="px-5 sm:px-8 pb-7 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <button
            type="button"
            onClick={() => setSelectedLookId(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-rose-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>সব লুক দেখুন</span>
          </button>

          {hasMultiplePhotos && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-900">
              <span>{activePhotoIdx === 0 ? 'সামনের ভিউ' : 'পিছনের ভিউ'}</span>
              <span className="text-stone-400">
                ({activePhotoIdx + 1}/{allImages.length})
              </span>
            </div>
          )}
        </div>

        {/* Split editorial view with model wearing the outfit */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,420px)_1fr_132px] gap-6 lg:gap-8 items-start">
          {/* Left: Tall full-length model photo (+ front/back switcher when available) */}
          <div className="relative w-full bg-white rounded-2xl border border-stone-200/70 overflow-hidden shadow-xs">
            <div className="relative h-[420px] sm:h-[470px] w-full flex items-end justify-center bg-gradient-to-b from-[#faf9f6] via-[#f6f5f1] to-[#ebe8e0] p-2">
              <img
                src={currentPhoto}
                alt={product.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain bg-transparent drop-shadow-[0_20px_24px_rgba(15,23,42,0.18)]"
              />
              {discountPct > 0 && (
                <span className="absolute top-3 left-3 px-2 py-0.5 bg-red-600 text-white text-xs font-bold rounded tabular-nums shadow-xs">
                  -{discountPct}% ছাড়
                </span>
              )}
              {hasMultiplePhotos && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePhotoIdx(
                        (i) => (i - 1 + allImages.length) % allImages.length
                      )
                    }
                    aria-label="আগের ছবি"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow border border-stone-200 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePhotoIdx((i) => (i + 1) % allImages.length)
                    }
                    aria-label="পরের ছবি"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow border border-stone-200 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {hasMultiplePhotos && (
              <div className="px-3 py-2.5 bg-white border-t border-stone-100 flex items-center justify-center gap-2">
                {allImages.map((imgUrl, idx) => (
                  <button
                    key={imgUrl}
                    type="button"
                    onClick={() => setActivePhotoIdx(idx)}
                    className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      idx === activePhotoIdx
                        ? 'border-rose-800 bg-rose-50 text-rose-900'
                        : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt=""
                      className="w-7 h-9 object-contain bg-[#f6f5f1] rounded"
                    />
                    <span>{idx === 0 ? 'সামনে' : 'পিছনে'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Middle: Clean editorial product info & purchase controls */}
          <div className="flex flex-col space-y-4 lg:pt-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                <span className="text-rose-800 font-semibold">
                  মেয়েদের পোশাক
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    !effectiveInStock
                      ? 'text-red-600 font-semibold'
                      : stockCount !== undefined && stockCount <= 5
                      ? 'text-amber-700 font-semibold'
                      : 'text-emerald-700 font-medium'
                  }
                >
                  {stockLabel}
                </span>
                {showSource && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>ডেলিভারি: {platformLabel(product.sourcePlatform)}</span>
                  </>
                )}
              </div>

              {isAdmin && !product.isStarterPreview && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onEdit?.(product)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-emerald-600 text-slate-700 hover:text-white border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>সম্পাদনা</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete?.(product)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white hover:bg-red-600 text-slate-700 hover:text-white border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>মুছুন</span>
                  </button>
                </div>
              )}
            </div>

            <h4
              className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug tracking-tight"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              {product.name}
            </h4>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-2xl sm:text-3xl font-bold text-rose-900 tabular-nums">
                {formatBDT(product.price)}
              </span>
              {discountPct > 0 && product.originalPrice && (
                <>
                  <span className="text-sm text-stone-400 line-through tabular-nums">
                    {formatBDT(product.originalPrice)}
                  </span>
                  <span className="text-xs font-bold text-red-600 tabular-nums">
                    -{discountPct}% ছাড়
                  </span>
                </>
              )}
            </div>

            {cleanDesc && (
              <div className="pt-1">
                <p className="text-xs font-semibold text-stone-500 mb-1">
                  পণ্যের বিবরণ
                </p>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words max-h-56 overflow-y-auto pr-1">
                  {cleanDesc}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-semibold text-stone-500 mb-2">
                সাইজ / ধরন বেছে নিন
              </p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const active = variant === activeVar;
                  return (
                    <button
                      key={variant}
                      type="button"
                      onClick={() => onSelectVariant(product.id, variant)}
                      className={`px-3.5 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-rose-50 border-rose-800 text-rose-900'
                          : 'bg-white border-stone-200 text-slate-700 hover:border-stone-300'
                      }`}
                    >
                      {variant}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {isAffiliate ? (
                <a
                  href={product.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-rose-900 hover:bg-rose-800 text-white transition-colors"
                >
                  <span>এখনই কিনুন</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  disabled={!effectiveInStock}
                  onClick={() => onAddToCart(product, activeVar)}
                  className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold transition-colors ${
                    effectiveInStock
                      ? 'bg-slate-900 hover:bg-rose-900 text-white cursor-pointer'
                      : 'bg-stone-100 text-stone-400 cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {effectiveInStock ? 'ব্যাগে যোগ করুন' : 'স্টক আউট'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Right edge: Other women's looks quick switcher rail (Screenshot 4!) */}
          <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto lg:max-h-[470px] no-scrollbar pb-1">
            {products.map((item) => {
              const isCurrent = item.id === product.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedLookId(item.id)}
                  className={`group flex lg:flex-col items-center gap-2 p-1.5 rounded-xl border transition-all cursor-pointer shrink-0 w-[132px] lg:w-full text-left lg:text-center ${
                    isCurrent
                      ? 'bg-rose-50/70 border-rose-800 shadow-xs'
                      : 'bg-white border-stone-200/80 hover:border-rose-300 opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="w-11 h-14 lg:w-full lg:h-20 rounded-lg bg-[#f6f5f1] overflow-hidden shrink-0 flex items-center justify-center p-1">
                    <img
                      src={resolveHangingDisplayUrl(item.imageUrl)}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain bg-transparent"
                    />
                  </div>
                  <div className="min-w-0 flex-1 lg:w-full">
                    <p className="text-[11px] font-semibold text-slate-900 line-clamp-2 lg:line-clamp-1">
                      {item.name}
                    </p>
                    <p className="text-[11px] font-bold text-rose-900 tabular-nums">
                      {formatBDT(item.price)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      id="womens-section"
      aria-label="মেয়েদের পোশাক কালেকশন"
      className="relative rounded-2xl border border-stone-200/90 bg-white overflow-hidden"
    >
      {/* Editorial Top Header */}
      <div className="px-5 sm:px-8 pt-6 sm:pt-7 pb-4 border-b border-stone-100 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-rose-800 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>মেয়েদের পোশাক · {products.length}টি মডেল লুক</span>
          </p>
          <h3
            className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-0.5"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            ট্রাই দ্য <span className="text-rose-800">লুক</span>
          </h3>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            মডেলের ওপর ক্লিক করে পোশাকের নাম, দাম, সাইজ ও সম্পূর্ণ বিবরণ দেখুন।
          </p>
        </div>

        {/* Clean View Switcher */}
        <div className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setViewMode('lookbook');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'lookbook'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-stone-600 hover:text-slate-900'
            }`}
          >
            মডেল লুক
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedLookId(null);
              setViewMode('rail');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'rail'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-stone-600 hover:text-slate-900'
            }`}
          >
            সিল্ক র‍্যাক
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedLookId(null);
              setViewMode('grid');
            }}
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'grid'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-stone-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>গ্রিড</span>
          </button>
        </div>
      </div>

      {/* Mode 1: Lookbook — Full-length South Asian Models side-by-side (Screenshot 3) OR Split Inspector (Screenshot 4) */}
      {viewMode === 'lookbook' &&
        (selectedProduct ? (
          renderLookInspector(selectedProduct)
        ) : (
          <div className="px-4 sm:px-6 pt-5 pb-6 bg-gradient-to-b from-white via-white to-stone-50/60">
            <div className="flex items-end justify-start gap-2 sm:gap-3 lg:gap-4 overflow-x-auto no-scrollbar pb-3 snap-x snap-mandatory">
              {products.map((product) => {
                const isHovered = hoveredId === product.id;
                const dimOthers = hoveredId !== null && hoveredId !== product.id;
                const discountPct = getDiscountPercent(
                  product.price,
                  product.originalPrice
                );
                return (
                  <button
                    key={product.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(product.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onFocus={() => setHoveredId(product.id)}
                    onBlur={() => setHoveredId(null)}
                    onClick={() => openLook(product)}
                    aria-label={`${product.name} — ${formatBDT(product.price)} দেখুন`}
                    className={`group relative snap-center flex flex-col items-center shrink-0 w-[166px] sm:w-[184px] lg:w-[196px] cursor-pointer focus-visible:outline-none transition-all duration-200 ${
                      dimOthers ? 'opacity-65 scale-[0.98]' : 'opacity-100'
                    } ${isHovered ? 'z-20 -translate-y-1.5' : 'z-10'}`}
                  >
                    <div className="relative w-full h-[270px] sm:h-[315px] lg:h-[345px] flex items-end justify-center">
                      <img
                        src={resolveHangingDisplayUrl(product.imageUrl)}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain object-bottom bg-transparent drop-shadow-[0_16px_20px_rgba(15,23,42,0.15)] transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                      {discountPct > 0 && (
                        <span className="absolute top-2 right-3 px-1.5 py-0.5 bg-red-600 text-white text-[10px] font-bold rounded-[2px] tabular-nums shadow-xs">
                          -{discountPct}%
                        </span>
                      )}
                    </div>

                    <div className="w-full pt-2.5 px-1 text-center border-t border-stone-200/70">
                      <p className="text-xs font-bold text-slate-900 group-hover:text-rose-800 transition-colors truncate">
                        {product.name}
                      </p>
                      <div className="flex items-baseline justify-center gap-1.5 mt-0.5">
                        <span className="text-sm font-bold text-rose-900 tabular-nums">
                          {formatBDT(product.price)}
                        </span>
                        {discountPct > 0 && product.originalPrice && (
                          <span className="text-[11px] text-stone-400 line-through tabular-nums">
                            {formatBDT(product.originalPrice)}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-stone-500 text-center mt-1">
              যেকোনো মডেলের ওপর ক্লিক করলে বড় ছবি, দাম, সাইজ ও সম্পূর্ণ বিবরণ খুলে যাবে।
            </p>
          </div>
        ))}

      {/* Mode 2: Silk Rail — ONLY Sarees, shown as folded silk fabric drapes on wooden hangers (click to see model wearing the saree) */}
      {viewMode === 'rail' && (
        <div className="px-4 sm:px-8 pt-6 pb-8 bg-gradient-to-b from-[#faf9f6] to-white">
          <div className="relative overflow-x-auto no-scrollbar pb-4">
            <div className="relative min-w-[740px] pt-8">
              {/* Sleek brushed brass / steel horizontal boutique rail */}
              <div
                aria-hidden="true"
                className="absolute top-8 inset-x-0 h-2 rounded-full bg-gradient-to-b from-[#d7c49a] via-[#9c8256] to-[#635133] shadow-sm"
              />
              <div className="flex items-start justify-around gap-5 px-4 pt-1">
                {sareeProducts.map((product) => {
                  const discountPct = getDiscountPercent(
                    product.price,
                    product.originalPrice
                  );
                  const palette = getSilkPalette(product);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => openLook(product)}
                      className="group relative flex flex-col items-center w-[148px] shrink-0 cursor-pointer focus-visible:outline-none garment-hang"
                    >
                      {/* Wooden hanger hook gripping the brass rail */}
                      <svg
                        width="112"
                        height="34"
                        viewBox="0 0 112 34"
                        aria-hidden="true"
                        className="relative z-10 -mt-3.5 drop-shadow-xs"
                      >
                        <path
                          d="M56 15V7a5 5 0 1 1 5-5"
                          fill="none"
                          stroke="#57534e"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                        />
                        <path
                          d="M56 13 L10 29 L102 29 Z"
                          fill="#b6895b"
                          stroke="#7c5633"
                          strokeWidth="1.2"
                          strokeLinejoin="round"
                        />
                      </svg>

                      {/* Folded Draped Silk Saree Panel hanging over the hanger bar */}
                      <div
                        className="relative -mt-1.5 w-[108px] h-[228px] rounded-b-[4px] overflow-hidden transition-transform duration-300 group-hover:scale-[1.05] shadow-[0_18px_28px_-10px_rgba(15,23,42,0.34)]"
                        style={{
                          backgroundImage: `
                            repeating-linear-gradient(90deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0) 9px, rgba(0,0,0,0.22) 18px, rgba(0,0,0,0) 27px),
                            linear-gradient(165deg, ${palette.highlight} 0%, ${palette.base} 42%, ${palette.deep} 100%)
                          `,
                        }}
                      >
                        {/* Top fold wrap shadow right over the wooden bar */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-5 bg-gradient-to-b from-black/35 to-transparent"
                        />

                        {/* Diagonal woven silk sheen */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 opacity-30"
                          style={{
                            background:
                              'linear-gradient(115deg, transparent 22%, rgba(255,255,255,0.55) 42%, transparent 56%)',
                          }}
                        />

                        {/* Left & right vertical zari border edges */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 w-[6px]"
                          style={{
                            background: `linear-gradient(180deg, ${palette.zari}, ${palette.zariDark}, ${palette.zari})`,
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-y-0 right-0 w-[6px]"
                          style={{
                            background: `linear-gradient(180deg, ${palette.zari}, ${palette.zariDark}, ${palette.zari})`,
                          }}
                        />

                        {/* Woven gold zari motifs */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-3 top-10 bottom-16 opacity-35"
                          style={{
                            backgroundImage: `radial-gradient(${palette.zari} 1.6px, transparent 1.6px)`,
                            backgroundSize: '18px 20px',
                          }}
                        />

                        {/* Ornate bottom zari pallu border */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-14 border-t-2"
                          style={{
                            borderColor: palette.zari,
                            background: `
                              repeating-linear-gradient(45deg, ${palette.zari} 0px, ${palette.zari} 2px, transparent 2px, transparent 9px),
                              repeating-linear-gradient(-45deg, ${palette.zariDark} 0px, ${palette.zariDark} 2px, transparent 2px, transparent 9px),
                              linear-gradient(180deg, ${palette.base}, ${palette.deep})
                            `,
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-2 h-2 border-y"
                          style={{
                            borderColor: palette.zari,
                            backgroundColor: palette.zariDark,
                            opacity: 0.75,
                          }}
                        />

                        {discountPct > 0 && (
                          <span className="absolute top-2.5 right-2.5 px-1.5 py-0.5 bg-red-600 text-white text-[10px] font-bold rounded-[2px] tabular-nums shadow-xs">
                            -{discountPct}%
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-xs font-bold text-slate-900 text-center line-clamp-1 group-hover:text-rose-800">
                        {product.name}
                      </p>
                      <p className="text-xs font-bold text-rose-900 tabular-nums">
                        {formatBDT(product.price)}
                      </p>
                      <span className="text-[10px] font-medium text-stone-500 mt-0.5 group-hover:text-rose-700">
                        মডেলসহ দেখুন
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          {sareeProducts.length === 0 && (
            <p className="text-sm text-stone-500 text-center py-6">
              এই মুহূর্তে কোনো শাড়ি যোগ করা নেই।
            </p>
          )}
          <p className="text-[11px] text-stone-500 text-center mt-2">
            সিল্ক র‍্যাকে শুধু শাড়িগুলো ভাঁজ করে ঝুলানো আছে—যেকোনো শাড়িতে ক্লিক করলেই শাড়ি পরিহিত মডেল ও সম্পূর্ণ বিবরণ দেখা যাবে।
          </p>
        </div>
      )}

      {/* Mode 3: Classic Card Grid */}
      {viewMode === 'grid' && (
        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 bg-slate-50/50">
          {products.map((product) => {
            const activeVar =
              selectedVariants[product.id] ||
              product.variants[0] ||
              'Free Size';
            return (
              <ProductCard
                key={product.id}
                product={product}
                selectedVariant={activeVar}
                onSelectVariant={onSelectVariant}
                onAddToCart={onAddToCart}
                isAdmin={isAdmin}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
