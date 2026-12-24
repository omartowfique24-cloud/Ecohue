import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  RotateCw,
  Shirt,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  formatBDT,
  getDiscountPercent,
  isHangingCutoutUrl,
  resolveHangingDisplayUrl,
  sanitizeProductDescription,
  type Product,
} from '../lib/types';
import { ProductDetailModal } from './ProductDetailModal';
import { ProductVisual } from './ProductVisual';

interface ClothingRackShowcaseProps {
  products: Product[];
  selectedVariants: Record<string, string>;
  onSelectVariant: (productId: string, variant: string) => void;
  onAddToCart: (product: Product, variant: string) => void;
  isAdmin: boolean;
  onEdit?: (product: Product) => void;
  onDelete?: (product: Product) => void;
  onSwitchToGrid?: () => void;
}

const REST_ANGLES = [-1.8, 1.3, -0.9, 1.6, -1.3, 1.1, -1.6, 1.4];

function catenaryY(t: number, y0: number, cy: number): number {
  const u = 1 - t;
  return u * u * y0 + 2 * u * t * cy + t * t * y0;
}

function catenarySlopeDeg(t: number, width: number, y0: number, cy: number): number {
  const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y0 - cy);
  return Math.atan2(dy, width) * (180 / Math.PI);
}

export function ClothingRackShowcase({
  products,
  selectedVariants,
  onSelectVariant,
  onAddToCart,
  isAdmin,
  onEdit,
  onDelete,
  onSwitchToGrid,
}: ClothingRackShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailInitialView, setDetailInitialView] = useState<'photos' | '360'>('photos');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    setActiveIndex((prev) =>
      products.length === 0 ? 0 : Math.min(prev, products.length - 1)
    );
  }, [products.length]);

  const updateScrollArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateScrollArrows();
    window.addEventListener('resize', updateScrollArrows);
    return () => window.removeEventListener('resize', updateScrollArrows);
  }, [products.length, updateScrollArrows]);

  const scrollRack = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * Math.max(260, el.clientWidth * 0.65),
      behavior: 'smooth',
    });
  };

  const spotlightIdx = hoveredIndex ?? activeIndex;
  const activeProduct = products[spotlightIdx] || products[0];

  const railLayout = useMemo(() => {
    const count = Math.max(products.length, 1);
    const minSlotWidth = 188;
    const edgePadding = 64;
    const svgWidth = Math.max(1060, count * minSlotWidth + edgePadding * 2);
    const y0 = 28;
    const sagControlY = count <= 4 ? 72 : 84;
    return { count, svgWidth, y0, sagControlY, edgePadding };
  }, [products.length]);

  if (products.length === 0) return null;

  const openDetail = (product: Product, mode: 'photos' | '360' = 'photos') => {
    setDetailInitialView(mode);
    setDetailProduct(product);
  };

  const activeDesc = activeProduct
    ? sanitizeProductDescription(activeProduct.description)
    : '';
  const activeDiscount = activeProduct
    ? getDiscountPercent(activeProduct.price, activeProduct.originalPrice)
    : 0;
  const activeHasStock =
    activeProduct &&
    typeof activeProduct.stockQty === 'number' &&
    Number.isFinite(activeProduct.stockQty) &&
    activeProduct.stockQty >= 0;
  const activeStockCount = activeHasStock
    ? Math.round(activeProduct.stockQty as number)
    : undefined;
  const activeInStock = Boolean(
    activeProduct &&
      activeProduct.inStock &&
      (activeStockCount === undefined || activeStockCount > 0)
  );
  const activeStockLabel = !activeInStock
    ? 'স্টক আউট'
    : activeStockCount !== undefined
    ? activeStockCount <= 5
      ? `মাত্র ${activeStockCount} টি বাকি`
      : `স্টকে আছে: ${activeStockCount} টি`
    : 'স্টকে আছে';

  return (
    <>
      <section
        id="mens-section"
        aria-label="ছেলেদের পোশাকের হ্যাঙ্গিং র‍্যাক"
        className="relative rounded-2xl border border-stone-200/90 bg-[#f6f5f1] overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 0%, rgba(255,255,255,0.96) 0%, rgba(246,245,241,1) 62%, rgba(238,236,229,1) 100%)',
        }}
      >
        {/* Top quiet editorial bar */}
        <div className="px-5 sm:px-8 pt-6 sm:pt-7 pb-2 flex flex-wrap items-start justify-between gap-3">
          <div className="mx-auto sm:mx-0 text-center sm:text-left">
            <p className="text-xs font-semibold text-emerald-800 flex items-center justify-center sm:justify-start gap-1.5">
              <Shirt className="w-3.5 h-3.5" />
              <span>ছেলেদের কালেকশন · {products.length}টি হ্যাঙ্গিং পোশাক</span>
            </p>
            <h3
              className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-0.5"
              style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
            >
              ছেলেদের পোশাকের র‍্যাক
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              যেকোনো পোশাকের ওপর ক্লিক করে নাম, দাম, সাইজ, বিবরণ ও ৩৬০° ভিউ দেখুন।
            </p>
          </div>

          <div className="flex items-center gap-2 mx-auto sm:mx-0">
            {onSwitchToGrid && (
              <button
                type="button"
                onClick={onSwitchToGrid}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-stone-700 bg-white/85 hover:bg-white border border-stone-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>গ্রিড ভিউ</span>
              </button>
            )}
          </div>
        </div>

        {/* Full-width Curved Clothesline Wire with Borderless Hanging Men's Garments */}
        <div className="relative min-w-0">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollRack(-1)}
              aria-label="বামে সরান"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-slate-900 border border-stone-200 shadow-md flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollRack(1)}
              aria-label="ডানে সরান"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-10 h-10 rounded-full bg-white/95 hover:bg-white text-slate-900 border border-stone-200 shadow-md flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          <div
            ref={scrollRef}
            onScroll={updateScrollArrows}
            className="overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth"
          >
            <div
              className="relative mx-auto pb-8 pt-4"
              style={{
                width:
                  products.length > 5
                    ? `${railLayout.svgWidth}px`
                    : '100%',
                minWidth: products.length >= 4 ? '940px' : '640px',
                height: '400px',
              }}
            >
              {/* Curved twisted natural rope (দড়ি) clothesline */}
              <svg
                viewBox={`0 0 ${railLayout.svgWidth} 120`}
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute top-4 left-0 w-full h-[120px] z-10"
              >
                {/* Soft shadow cast by rope onto studio wall */}
                <path
                  d={`M 0,${railLayout.y0 + 12} Q ${railLayout.svgWidth / 2},${
                    railLayout.sagControlY + 15
                  } ${railLayout.svgWidth},${railLayout.y0 + 12}`}
                  fill="none"
                  stroke="rgba(15,23,42,0.11)"
                  strokeWidth="5"
                />
                {/* Rope dark hemp core */}
                <path
                  d={`M 0,${railLayout.y0} Q ${railLayout.svgWidth / 2},${
                    railLayout.sagControlY
                  } ${railLayout.svgWidth},${railLayout.y0}`}
                  fill="none"
                  stroke="#715336"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                {/* Twisted rope strand pattern */}
                <path
                  d={`M 0,${railLayout.y0} Q ${railLayout.svgWidth / 2},${
                    railLayout.sagControlY
                  } ${railLayout.svgWidth},${railLayout.y0}`}
                  fill="none"
                  stroke="#c09a6b"
                  strokeWidth="3.1"
                  strokeDasharray="6 5"
                />
                {/* Subtle top sunlit fiber highlight */}
                <path
                  d={`M 0,${railLayout.y0 - 1.1} Q ${railLayout.svgWidth / 2},${
                    railLayout.sagControlY - 1.1
                  } ${railLayout.svgWidth},${railLayout.y0 - 1.1}`}
                  fill="none"
                  stroke="rgba(255,248,235,0.58)"
                  strokeWidth="1"
                />
                {/* Brass/iron end wall mounts */}
                <circle cx="10" cy={railLayout.y0} r="6.5" fill="#44403c" />
                <circle cx="10" cy={railLayout.y0} r="3" fill="#b48d5e" />
                <circle
                  cx={railLayout.svgWidth - 10}
                  cy={railLayout.y0}
                  r="6.5"
                  fill="#44403c"
                />
                <circle
                  cx={railLayout.svgWidth - 10}
                  cy={railLayout.y0}
                  r="3"
                  fill="#b48d5e"
                />
              </svg>

              {/* Men's garments hanging directly on the twisted rope */}
              {products.map((product, idx) => {
                const count = products.length;
                const t = count === 1 ? 0.5 : 0.09 + (idx / (count - 1)) * 0.82;
                const leftPct = t * 100;
                const wireY =
                  16 + catenaryY(t, railLayout.y0, railLayout.sagControlY);
                const slopeDeg = catenarySlopeDeg(
                  t,
                  railLayout.svgWidth,
                  railLayout.y0,
                  railLayout.sagControlY
                );
                const restAngle = REST_ANGLES[idx % REST_ANGLES.length];
                const isSpotlight = spotlightIdx === idx;
                const dimOthers = hoveredIndex !== null && hoveredIndex !== idx;
                const discountPct = getDiscountPercent(
                  product.price,
                  product.originalPrice
                );
                const hasStock =
                  typeof product.stockQty === 'number' &&
                  Number.isFinite(product.stockQty) &&
                  product.stockQty >= 0;
                const isOut =
                  !product.inStock ||
                  (hasStock && Math.round(product.stockQty!) <= 0);

                const displayUrl = resolveHangingDisplayUrl(product.imageUrl);
                const isCutout = isHangingCutoutUrl(displayUrl);

                return (
                  <div
                    key={product.id}
                    className={`absolute snap-center ${
                      isSpotlight ? 'z-20' : 'z-10'
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      top: isCutout ? `${wireY - 4}px` : `${wireY - 12}px`,
                      transform: 'translateX(-50%)',
                    }}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => {
                        setHoveredIndex(idx);
                        setActiveIndex(idx);
                      }}
                      onMouseLeave={() => setHoveredIndex(null)}
                      onFocus={() => {
                        setHoveredIndex(idx);
                        setActiveIndex(idx);
                      }}
                      onBlur={() => setHoveredIndex(null)}
                      onClick={() => {
                        setActiveIndex(idx);
                        openDetail(product, 'photos');
                      }}
                      aria-label={`${product.name} — ${formatBDT(
                        product.price
                      )} বিস্তারিত ও ৩৬০° ভিউ`}
                      className={`garment-hang group relative flex flex-col items-center cursor-pointer focus-visible:outline-none ${
                        dimOthers ? 'opacity-65' : 'opacity-100'
                      }`}
                      style={
                        {
                          '--rest-angle': `${restAngle}deg`,
                        } as CSSProperties
                      }
                    >
                      {/* Angled paper price tag pinned near the hanger hook */}
                      <span
                        className="absolute -top-4 left-1/2 translate-x-2 z-20 px-1.5 py-0.5 bg-white/95 border border-stone-300 shadow-xs text-[10px] font-bold text-slate-900 tabular-nums whitespace-nowrap rounded-[2px] transition-all duration-200 group-hover:scale-105 group-hover:border-emerald-600 group-hover:text-emerald-800"
                        style={{
                          transform: `rotate(${(
                            slopeDeg * 0.4 +
                            (idx % 2 === 0 ? -5 : 5)
                          ).toFixed(1)}deg)`,
                        }}
                      >
                        {formatBDT(product.price)}
                        {discountPct > 0 && (
                          <span className="ml-1 text-red-600">
                            -{discountPct}%
                          </span>
                        )}
                      </span>

                      {isCutout ? (
                        <div className="relative w-[178px] sm:w-[198px] lg:w-[216px] h-[272px] sm:h-[296px] lg:h-[312px] flex items-start justify-center origin-top transition-transform duration-200 group-hover:scale-[1.06]">
                          <img
                            src={displayUrl}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain object-top bg-transparent drop-shadow-[0_18px_20px_rgba(15,23,42,0.22)]"
                          />
                          {isOut && (
                            <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 bg-slate-900/90 text-white text-[11px] font-semibold rounded">
                              স্টক আউট
                            </span>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="relative flex flex-col items-center pointer-events-none">
                            <svg
                              width="24"
                              height="24"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                              className="relative z-10 drop-shadow-xs"
                            >
                              <path
                                d="M12 18V9.5a3 3 0 1 1 3-3"
                                fill="none"
                                stroke="#57534e"
                                strokeWidth="2.1"
                                strokeLinecap="round"
                              />
                              <rect
                                x="9"
                                y="9"
                                width="6"
                                height="11"
                                rx="1.5"
                                fill="#c29568"
                                stroke="#8d653f"
                                strokeWidth="0.9"
                              />
                            </svg>
                            <svg
                              width="92"
                              height="15"
                              viewBox="0 0 96 16"
                              aria-hidden="true"
                              className="-mt-1.5 drop-shadow-xs"
                            >
                              <path
                                d="M48 2 L8 14 L88 14 Z"
                                fill="#b6895b"
                                stroke="#8d653f"
                                strokeWidth="1"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </div>
                          <div
                            className={`relative -mt-1 w-[132px] sm:w-[146px] aspect-[4/5] rounded-sm overflow-hidden bg-stone-100 border border-stone-200/90 transition-all duration-200 ${
                              isSpotlight
                                ? 'shadow-[0_22px_34px_-14px_rgba(15,23,42,0.34)] scale-[1.05]'
                                : 'shadow-[0_14px_22px_-14px_rgba(15,23,42,0.22)]'
                            }`}
                          >
                            <ProductVisual
                              imageUrl={displayUrl}
                              alt={product.name}
                              category="clothing"
                              iconKey={product.iconKey}
                              className="object-cover"
                            />
                            {isOut && (
                              <div className="absolute inset-0 bg-white/60 flex items-center justify-center">
                                <span className="px-2 py-0.5 bg-slate-900/90 text-white text-[11px] font-semibold">
                                  স্টক আউট
                                </span>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom editorial spotlight console */}
        {activeProduct && (
          <div className="border-t border-stone-200/80 bg-white/80 px-5 sm:px-8 py-4 sm:py-5">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-4">
              <div className="min-w-0 text-center lg:text-left">
                <p className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {activeProduct.name}
                </p>
                <div className="flex flex-wrap items-baseline justify-center lg:justify-start gap-2 mt-0.5">
                  <span className="text-base font-bold text-emerald-700 tabular-nums">
                    {formatBDT(activeProduct.price)}
                  </span>
                  {activeDiscount > 0 && activeProduct.originalPrice && (
                    <span className="text-xs text-slate-400 line-through tabular-nums">
                      {formatBDT(activeProduct.originalPrice)}
                    </span>
                  )}
                  <span aria-hidden="true" className="text-stone-300 text-xs">
                    ·
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      !activeInStock
                        ? 'text-red-600'
                        : activeStockCount !== undefined && activeStockCount <= 5
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                    }`}
                  >
                    {activeStockLabel}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-1.5">
                {products.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setActiveIndex(idx);
                      const btn = scrollRef.current?.querySelectorAll<HTMLButtonElement>(
                        'button.garment-hang'
                      )[idx];
                      btn?.scrollIntoView({
                        behavior: 'smooth',
                        inline: 'center',
                        block: 'nearest',
                      });
                    }}
                    aria-label={`${p.name} নির্বাচন করুন`}
                    className={`h-1 rounded-full transition-all duration-200 cursor-pointer ${
                      idx === spotlightIdx
                        ? 'w-7 bg-slate-900'
                        : 'w-2.5 bg-stone-300 hover:bg-stone-400'
                    }`}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2.5 min-w-0">
                {activeDesc && (
                  <p className="hidden 2xl:block text-xs text-stone-600 line-clamp-2 text-right max-w-[200px]">
                    {activeDesc}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => openDetail(activeProduct, '360')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>360° ঘোরান</span>
                </button>
                <button
                  type="button"
                  onClick={() => openDetail(activeProduct, 'photos')}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-emerald-600 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  বিস্তারিত দেখুন
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <ProductDetailModal
        product={detailProduct}
        open={Boolean(detailProduct)}
        initialViewMode={detailInitialView}
        selectedVariant={
          detailProduct
            ? selectedVariants[detailProduct.id] ||
              detailProduct.variants[0] ||
              'Standard'
            : 'Standard'
        }
        onSelectVariant={onSelectVariant}
        onAddToCart={onAddToCart}
        onClose={() => setDetailProduct(null)}
        isAdmin={isAdmin}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </>
  );
}
