import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  categoryLabelBn,
  formatBDT,
  getDiscountPercent,
  isValidExternalUrl,
  platformLabel,
  sanitizeProductDescription,
  type Product,
} from '../lib/types';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  selectedVariant: string;
  onSelectVariant: (productId: string, variant: string) => void;
  onAddToCart: (product: Product, variant: string) => void;
  isAdmin: boolean;
  onEdit?: (product: Product) => void;
  onDelete?: (product: Product) => void;
}

export function ProductCard({
  product,
  selectedVariant,
  onSelectVariant,
  onAddToCart,
  isAdmin,
  onEdit,
  onDelete,
}: ProductCardProps) {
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
    typeof product.stockQty === 'number' && Number.isFinite(product.stockQty) && product.stockQty >= 0;
  const stockCount = hasStockCount ? Math.round(product.stockQty as number) : undefined;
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

  // Combine cover photo + any extra gallery photos (external URLs or uploaded base64)
  const allImages = [
    ...(product.imageUrl?.trim() ? [product.imageUrl.trim()] : []),
    ...(product.galleryImages || []).filter(
      (u) => typeof u === 'string' && u.trim().length > 0
    ),
  ];
  const uniqueImages = Array.from(new Set(allImages));
  const [photoIdx, setPhotoIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setPhotoIdx(0);
  }, [product.id, uniqueImages.length]);

  const activePhoto = uniqueImages[photoIdx] || product.imageUrl;
  const hasGallery = uniqueImages.length > 1;

  const goPrev = () =>
    setPhotoIdx((i) => (i - 1 + uniqueImages.length) % uniqueImages.length);
  const goNext = () => setPhotoIdx((i) => (i + 1) % uniqueImages.length);

  return (
    <>
      <article className="group bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5">
        {/* Uniform 4:3 product image container — clickable gallery */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-white border-b border-slate-100">
          <button
            type="button"
            onClick={() => {
              if (uniqueImages.length > 0) setLightboxOpen(true);
            }}
            className="w-full h-full block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-inset"
            aria-label={`${product.name} ছবি বড় করে দেখুন`}
          >
            <ProductVisual
              imageUrl={activePhoto}
              alt={product.name}
              category={product.category}
              iconKey={product.iconKey}
            />
          </button>

          {discountPct > 0 && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-bold shadow-sm tabular-nums pointer-events-none">
              -{discountPct}% ছাড়
            </span>
          )}

          {hasGallery && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                aria-label="আগের ছবি"
                className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-sm border border-slate-200/80 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                aria-label="পরের ছবি"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-slate-800 shadow-sm border border-slate-200/80 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-900/60 backdrop-blur-[2px]">
                {uniqueImages.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPhotoIdx(idx);
                    }}
                    aria-label={`ছবি ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === photoIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/55'
                    }`}
                  />
                ))}
              </div>

              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-slate-900/60 text-white text-[10px] font-semibold tabular-nums">
                {photoIdx + 1}/{uniqueImages.length}
              </span>
            </>
          )}
        </div>

        {/* Card body */}
        <div className="p-4 sm:p-5 flex flex-col flex-1">
          {/* Clean unboxed metadata + unobtrusive Admin actions */}
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 min-w-0">
              <span>{categoryLabelBn(product.category)}</span>
              <span aria-hidden="true">·</span>
              <span className={stockToneClass}>{stockLabel}</span>
              {showSource && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-slate-700">
                    ডেলিভারি: {platformLabel(product.sourcePlatform)}
                  </span>
                </>
              )}
            </div>

            {isAdmin && !product.isStarterPreview && (
              <div className="flex items-center gap-1 shrink-0 -mt-0.5">
                <button
                  type="button"
                  onClick={() => onEdit?.(product)}
                  className="w-7 h-7 rounded-md bg-slate-50 hover:bg-emerald-600 text-slate-600 hover:text-white border border-slate-200/90 flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={`${product.name} সম্পাদনা করুন`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete?.(product)}
                  className="w-7 h-7 rounded-md bg-slate-50 hover:bg-red-600 text-slate-600 hover:text-white border border-slate-200/90 flex items-center justify-center transition-colors cursor-pointer"
                  aria-label={`${product.name} মুছুন`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <h3 className="text-base font-bold text-slate-900 leading-snug mb-1 line-clamp-2">
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="text-left hover:text-emerald-700 transition-colors cursor-pointer"
            >
              {product.name}
            </button>
          </h3>

          {product.brandName && (
            <p className="text-xs font-medium text-slate-500 mb-1.5 truncate">
              {product.brandName}
            </p>
          )}

          {!hideRedundantDesc && (
            <div className="mb-3.5">
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line line-clamp-3">
                {cleanDescription}
              </p>
              {cleanDescription.length > 90 && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="mt-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                >
                  বিস্তারিত দেখুন
                </button>
              )}
            </div>
          )}

          {/* Interactive variant selection buttons */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {product.variants.map((variant) => {
              const active = variant === selectedVariant;
              return (
                <button
                  key={variant}
                  type="button"
                  onClick={() => onSelectVariant(product.id, variant)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {variant}
                </button>
              );
            })}
          </div>

          {/* Baseline-aligned price & CTA button */}
          <div className="mt-auto pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-1.5 leading-tight">
                <span className="text-lg font-bold text-emerald-700 tabular-nums">
                  {formatBDT(product.price)}
                </span>
                {discountPct > 0 && product.originalPrice && (
                  <span className="text-xs text-slate-400 line-through tabular-nums">
                    {formatBDT(product.originalPrice)}
                  </span>
                )}
              </div>
              {showSource && !isAffiliate && (
                <span className="block text-[10px] font-medium text-slate-500 mt-0.5">
                  {platformLabel(product.sourcePlatform)} মূল্য
                </span>
              )}
            </div>
            {isAffiliate ? (
              <a
                href={product.sourceUrl}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <span>এখনই কিনুন</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <button
                type="button"
                disabled={!effectiveInStock}
                onClick={() => onAddToCart(product, selectedVariant)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  effectiveInStock
                    ? 'bg-slate-900 hover:bg-emerald-600 text-white cursor-pointer'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>{effectiveInStock ? 'ব্যাগে যোগ' : 'নেই'}</span>
              </button>
            )}
          </div>
        </div>
      </article>

      {/* Clean Product Photo Lightbox / Quick Detail Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          <div
            className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px]"
            onClick={() => setLightboxOpen(false)}
          />
          <div className="relative z-10 w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-white/95 hover:bg-slate-100 text-slate-800 shadow border border-slate-200 flex items-center justify-center cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="overflow-y-auto flex-1">
              <div className="relative aspect-[4/3] sm:aspect-[16/11] w-full bg-white border-b border-slate-100">
                <ProductVisual
                  imageUrl={activePhoto}
                  alt={product.name}
                  category={product.category}
                  iconKey={product.iconKey}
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
                  </>
                )}
              </div>

              {hasGallery && (
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-2 overflow-x-auto">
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

              <div className="p-5 space-y-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  <span>{categoryLabelBn(product.category)}</span>
                  <span aria-hidden="true">·</span>
                  <span className={stockToneClass}>{stockLabel}</span>
                  {showSource && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-700">
                        ডেলিভারি করবে: {platformLabel(product.sourcePlatform)}
                      </span>
                    </>
                  )}
                </div>

                <h3 className="text-lg font-bold text-slate-900 leading-snug">
                  {product.name}
                </h3>

                {!hideRedundantDesc && (
                  <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line break-words max-h-80 overflow-y-auto pr-1">
                    {cleanDescription}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {product.variants.map((variant) => {
                    const active = variant === selectedVariant;
                    return (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => onSelectVariant(product.id, variant)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {variant}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-2xl font-bold text-emerald-700 tabular-nums">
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
                      <p className="text-[11px] text-slate-500">
                        {platformLabel(product.sourcePlatform)} মূল্য · অর্ডার KalyxBD-তে
                      </p>
                    )}
                  </div>
                  {isAffiliate ? (
                    <a
                      href={product.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      <span>এখনই কিনুন</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={!effectiveInStock}
                      onClick={() => {
                        onAddToCart(product, selectedVariant);
                        setLightboxOpen(false);
                      }}
                      className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold ${
                        effectiveInStock
                          ? 'bg-slate-900 hover:bg-emerald-600 text-white cursor-pointer'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                      <span>{effectiveInStock ? 'ব্যাগে যোগ করুন' : 'স্টক আউট'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
