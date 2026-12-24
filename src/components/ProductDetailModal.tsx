import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Images,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  categoryLabelBn,
  formatBDT,
  getDiscountPercent,
  isCutoutPngUrl,
  isValidExternalUrl,
  isWomensClothing,
  platformLabel,
  resolveBackViewUrl,
  resolveHangingDisplayUrl,
  sanitizeProductDescription,
  type Product,
} from '../lib/types';
import { Garment360Viewer } from './Garment360Viewer';
import { ProductVisual } from './ProductVisual';

interface ProductDetailModalProps {
  product: Product | null;
  open: boolean;
  initialPhotoIdx?: number;
  initialViewMode?: 'photos' | '360';
  selectedVariant: string;
  onSelectVariant: (productId: string, variant: string) => void;
  onAddToCart: (product: Product, variant: string) => void;
  onClose: () => void;
  isAdmin?: boolean;
  onEdit?: (product: Product) => void;
  onDelete?: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  open,
  initialPhotoIdx = 0,
  initialViewMode = 'photos',
  selectedVariant,
  onSelectVariant,
  onAddToCart,
  onClose,
  isAdmin = false,
  onEdit,
  onDelete,
}: ProductDetailModalProps) {
  const [photoIdx, setPhotoIdx] = useState(initialPhotoIdx);
  const [viewMode, setViewMode] = useState<'photos' | '360'>(initialViewMode);

  const rawAllImages = product
    ? [
        ...(product.imageUrl?.trim() ? [product.imageUrl.trim()] : []),
        ...(product.galleryUrls || []).filter(
          (u) => typeof u === 'string' && u.trim().length > 0
        ),
        ...(product.galleryImages || []).filter(
          (u) => typeof u === 'string' && u.trim().length > 0
        ),
      ]
    : [];
  const resolvedList =
    product?.category === 'clothing'
      ? rawAllImages.map((u) => resolveHangingDisplayUrl(u))
      : rawAllImages;
  const autoBack =
    product?.category === 'clothing'
      ? resolveBackViewUrl(resolvedList[0])
      : null;
  const uniqueImages = Array.from(
    new Set(
      autoBack && !resolvedList.includes(autoBack)
        ? [resolvedList[0], autoBack, ...resolvedList.slice(1)]
        : resolvedList
    )
  );

  const allow360 = Boolean(
    product && product.category === 'clothing' && !isWomensClothing(product)
  );

  useEffect(() => {
    if (!open || !product) return;
    setViewMode(allow360 ? initialViewMode : 'photos');
    setPhotoIdx(
      Math.min(
        Math.max(0, initialPhotoIdx),
        Math.max(0, uniqueImages.length - 1)
      )
    );
  }, [open, product?.id, allow360, initialPhotoIdx, initialViewMode, uniqueImages.length]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (uniqueImages.length > 1 && e.key === 'ArrowLeft') {
        setPhotoIdx((i) => (i - 1 + uniqueImages.length) % uniqueImages.length);
      }
      if (uniqueImages.length > 1 && e.key === 'ArrowRight') {
        setPhotoIdx((i) => (i + 1) % uniqueImages.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, uniqueImages.length]);

  if (!open || !product) return null;

  const showSource = Boolean(
    product.sourcePlatform && product.sourcePlatform !== 'ecohue'
  );
  const validSourceLink = Boolean(
    product.sourceUrl &&
      product.sourceUrl.trim().length > 0 &&
      isValidExternalUrl(product.sourceUrl)
  );
  const isAffiliate = product.saleMode === 'affiliate' && validSourceLink;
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
  const stockToneClass = !effectiveInStock
    ? 'text-red-600 font-medium'
    : stockCount !== undefined && stockCount <= 5
    ? 'text-amber-700 font-semibold'
    : 'text-emerald-700 font-medium';

  const cleanDescription = sanitizeProductDescription(product.description);
  const hideRedundantDesc =
    !cleanDescription ||
    cleanDescription.toLowerCase() === product.name.trim().toLowerCase();

  const activePhoto = uniqueImages[photoIdx] || product.imageUrl;
  const hasGallery = uniqueImages.length > 1;
  const activeVar = selectedVariant || product.variants[0] || 'Standard';

  const goPrev = () =>
    setPhotoIdx((i) => (i - 1 + uniqueImages.length) % uniqueImages.length);
  const goNext = () => setPhotoIdx((i) => (i + 1) % uniqueImages.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-5xl max-h-[92vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full bg-white/95 hover:bg-slate-100 text-slate-800 shadow border border-slate-200 flex items-center justify-center cursor-pointer transition-colors"
          aria-label="বন্ধ করুন"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-[1.08fr_0.92fr] items-stretch">
          {/* Left column: Tall Studio Stage (Photo or 360° Turntable) */}
          <div className="flex flex-col bg-[#f6f5f1] border-b md:border-b-0 md:border-r border-stone-200/80">
            {product.category === 'clothing' && (
              <div className="px-4 py-2.5 border-b border-stone-200/70 flex items-center justify-between gap-3">
                {allow360 ? (
                  <div className="inline-flex items-center gap-1 p-1 bg-white/90 border border-stone-200 rounded-lg shadow-xs">
                    <button
                      type="button"
                      onClick={() => setViewMode('photos')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        viewMode === 'photos'
                          ? 'bg-slate-900 text-white'
                          : 'text-stone-600 hover:text-slate-900'
                      }`}
                    >
                      <Images className="w-3.5 h-3.5" />
                      <span>ছবি ভিউ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('360')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        viewMode === '360'
                          ? 'bg-emerald-600 text-white'
                          : 'text-stone-600 hover:text-emerald-700'
                      }`}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>360° ঘোরান</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-rose-800 whitespace-nowrap">
                    মেয়েদের · মডেল ভিউ
                  </span>
                )}
              </div>
            )}

            {allow360 && viewMode === '360' ? (
              <div className="relative h-[380px] sm:h-[440px] md:min-h-[500px] w-full flex-1">
                <Garment360Viewer
                  images={uniqueImages}
                  alt={product.name}
                  iconKey={product.iconKey}
                />
              </div>
            ) : (
              <div className="relative h-[340px] sm:h-[420px] md:min-h-[480px] w-full flex-1 flex items-center justify-center p-3">
                <ProductVisual
                  imageUrl={activePhoto}
                  alt={product.name}
                  category={product.category}
                  iconKey={product.iconKey}
                  className={
                    isCutoutPngUrl(activePhoto)
                      ? 'bg-transparent drop-shadow-[0_20px_24px_rgba(15,23,42,0.2)]'
                      : product.category === 'clothing'
                      ? 'mix-blend-multiply bg-transparent'
                      : ''
                  }
                />
                {discountPct > 0 && (
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-bold shadow tabular-nums pointer-events-none">
                    -{discountPct}% ছাড়
                  </span>
                )}
                {hasGallery && (
                  <>
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="আগের ছবি"
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-slate-800 shadow border border-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="পরের ছবি"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-slate-800 shadow border border-slate-200 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded bg-slate-900/65 text-white text-xs font-semibold tabular-nums">
                      {photoIdx + 1}/{uniqueImages.length}
                    </span>
                  </>
                )}
              </div>
            )}

            {hasGallery && viewMode === 'photos' && (
              <div className="px-4 py-3 bg-white/75 border-t border-stone-200/70 flex items-center gap-2 overflow-x-auto">
                {uniqueImages.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhotoIdx(idx)}
                    className={`w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 bg-white cursor-pointer ${
                      idx === photoIdx
                        ? 'border-emerald-600'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} ছবি ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right column: Clean minimalist details & purchase panel */}
          <div className="p-5 sm:p-7 md:p-8 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 pr-8">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span>
                    {product.category === 'clothing'
                      ? isWomensClothing(product)
                        ? 'মেয়েদের পোশাক'
                        : 'ছেলেদের পোশাক'
                      : categoryLabelBn(product.category)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={stockToneClass}>{stockLabel}</span>
                  {product.brandName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-700 font-medium">
                        {product.brandName}
                      </span>
                    </>
                  )}
                  {showSource && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-700">
                        ডেলিভারি: {platformLabel(product.sourcePlatform)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <h3
                className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug tracking-tight"
                style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
              >
                {product.name}
              </h3>

              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="text-2xl sm:text-3xl font-bold text-emerald-700 tabular-nums">
                  {formatBDT(product.price)}
                </span>
                {discountPct > 0 && product.originalPrice && (
                  <>
                    <span className="text-sm text-slate-400 line-through tabular-nums">
                      {formatBDT(product.originalPrice)}
                    </span>
                    <span className="text-xs font-bold text-red-600 tabular-nums">
                      -{discountPct}% ছাড়
                    </span>
                  </>
                )}
              </div>

              {showSource && !isAffiliate && (
                <p className="text-[11px] text-slate-500 -mt-2">
                  {platformLabel(product.sourcePlatform)} মূল্য · অর্ডার KalyxBD-তে
                </p>
              )}

              <div className="pt-1">
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  {product.category === 'clothing'
                    ? 'সাইজ / ভ্যারিয়েন্ট'
                    : 'ভ্যারিয়েন্ট'}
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
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {variant}
                      </button>
                    );
                  })}
                </div>
              </div>

              {!hideRedundantDesc && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500 mb-1.5">
                    পণ্যের বিবরণ
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words max-h-56 overflow-y-auto pr-1">
                    {cleanDescription}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              {isAffiliate ? (
                <a
                  href={product.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                >
                  <span>এখনই কিনুন</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  disabled={!effectiveInStock}
                  onClick={() => {
                    onAddToCart(product, activeVar);
                    onClose();
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold transition-colors ${
                    effectiveInStock
                      ? 'bg-slate-900 hover:bg-emerald-600 text-white cursor-pointer'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {effectiveInStock ? 'ব্যাগে যোগ করুন' : 'স্টক আউট'}
                  </span>
                </button>
              )}

              {isAdmin && !product.isStarterPreview && (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEdit?.(product);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-50 hover:bg-emerald-600 text-slate-700 hover:text-white border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>সম্পাদনা</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onDelete?.(product);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-50 hover:bg-red-600 text-slate-700 hover:text-white border border-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>মুছুন</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
