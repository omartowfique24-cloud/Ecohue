import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  categoryLabelBn,
  formatBDT,
  isValidExternalUrl,
  platformLabel,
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

  return (
    <article className="group bg-white border border-slate-200/80 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5">
      {/* Uniform 4:3 product image container */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <ProductVisual
          imageUrl={product.imageUrl}
          alt={product.name}
          category={product.category}
          iconKey={product.iconKey}
        />

        {isAdmin && !product.isStarterPreview && (
          <div className="absolute top-3 right-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit?.(product)}
              className="w-8 h-8 rounded-lg bg-white/95 hover:bg-emerald-600 text-slate-700 hover:text-white border border-slate-200/80 flex items-center justify-center transition-colors cursor-pointer"
              aria-label={`${product.name} সম্পাদনা করুন`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete?.(product)}
              className="w-8 h-8 rounded-lg bg-white/95 hover:bg-red-600 text-slate-700 hover:text-white border border-slate-200/80 flex items-center justify-center transition-colors cursor-pointer"
              aria-label={`${product.name} মুছুন`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Card body */}
      <div className="p-4 sm:p-5 flex flex-col flex-1">
        {/* Clean unboxed metadata (zero pill spam) */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-1.5">
          <span>{categoryLabelBn(product.category)}</span>
          <span aria-hidden="true">·</span>
          <span
            className={
              product.inStock
                ? 'text-emerald-700 font-medium'
                : 'text-red-600 font-medium'
            }
          >
            {product.inStock ? 'স্টকে আছে' : 'স্টক আউট'}
          </span>
          {showSource && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-700">
                ডেলিভারি: {platformLabel(product.sourcePlatform)}
              </span>
            </>
          )}
        </div>

        <h3 className="text-base font-bold text-slate-900 leading-snug mb-1">
          {product.name}
        </h3>

        {(product.brandName || (validSourceLink && !isAffiliate)) && (
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
            {product.brandName && <span className="truncate">{product.brandName}</span>}
            {product.brandName && validSourceLink && !isAffiliate && (
              <span aria-hidden="true">·</span>
            )}
            {validSourceLink && !isAffiliate && (
              <a
                href={product.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium whitespace-nowrap"
              >
                <span>উৎস দেখুন</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        <p className="text-sm text-slate-600 leading-relaxed line-clamp-2 mb-3.5">
          {product.description}
        </p>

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

        {/* Baseline-aligned price & CTA button (affiliate link vs dropship cart) */}
        <div className="mt-auto pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
          <span className="text-lg font-bold text-emerald-700 tabular-nums">
            {formatBDT(product.price)}
          </span>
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
              disabled={!product.inStock}
              onClick={() => onAddToCart(product, selectedVariant)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                product.inStock
                  ? 'bg-slate-900 hover:bg-emerald-600 text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>{product.inStock ? 'কার্টে যোগ' : 'নেই'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
