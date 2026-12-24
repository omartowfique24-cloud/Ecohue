import { useEffect, useState } from 'react';
import type { IconKey, ProductCategory } from '../lib/types';

interface ProductVisualProps {
  imageUrl: string;
  alt: string;
  category: ProductCategory;
  iconKey?: IconKey;
  className?: string;
}

function FallbackArtwork({
  iconKey,
  category,
}: {
  iconKey?: IconKey;
  category: ProductCategory;
}) {
  const key: IconKey = iconKey || (category === 'clothing' ? 'tshirt' : 'earbuds');

  switch (key) {
    case 'formal':
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-slate-700" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <path
            d="M44 28l16 9 16-9 18 11-7 22h-9v33H42V61h-9l-7-22 18-11z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            className="fill-slate-100"
          />
          <path d="M60 37v57" stroke="#059669" strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="50" r="1.8" fill="#0f172a" />
          <circle cx="60" cy="64" r="1.8" fill="#0f172a" />
          <circle cx="60" cy="78" r="1.8" fill="#0f172a" />
        </svg>
      );
    case 'powerbank':
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-slate-800" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <rect
            x="38"
            y="24"
            width="44"
            height="72"
            rx="10"
            stroke="currentColor"
            strokeWidth="2.5"
            className="fill-slate-900"
          />
          <path
            d="M62 43l-11 19h10l-4 17 13-21H60l2-15z"
            fill="#10b981"
          />
          <rect x="51" y="31" width="18" height="3" rx="1.5" fill="#475569" />
          <circle cx="53" cy="86" r="2" fill="#10b981" />
          <circle cx="60" cy="86" r="2" fill="#10b981" />
          <circle cx="67" cy="86" r="2" fill="#10b981" />
        </svg>
      );
    case 'speaker':
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-slate-800" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <rect
            x="34"
            y="26"
            width="52"
            height="68"
            rx="14"
            stroke="currentColor"
            strokeWidth="2.5"
            className="fill-slate-100"
          />
          <circle cx="60" cy="43" r="6" stroke="#059669" strokeWidth="2.2" />
          <circle cx="60" cy="68" r="15" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="60" cy="68" r="6" fill="#059669" />
        </svg>
      );
    case 'jacket':
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-slate-800" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <path
            d="M44 30h32l14 14-6 22h-8v26H44V66h-8l-6-22 14-14z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            className="fill-slate-200/70"
          />
          <path d="M60 30v62" stroke="#059669" strokeWidth="2" />
        </svg>
      );
    case 'panjabi':
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-emerald-700" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <path
            d="M45 28h30l15 16-6 18h-8v32H44V62h-8l-6-18 15-16z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            className="fill-emerald-50"
          />
          <path d="M60 28v26" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'kurti':
    case 'saree':
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-emerald-700" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <path
            d="M47 26c4 6 22 6 26 0l12 14-6 16-6-2 6 40H41l6-40-6 2-6-16 12-14z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            className="fill-emerald-50"
          />
          <path d="M52 38l8 8 8-8" stroke="#b45309" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'watch':
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-slate-800" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <path d="M47 26h26l2 14H45l2-14zM45 80h30l-2 14H47l-2-14z" fill="#334155" />
          <rect
            x="38"
            y="38"
            width="44"
            height="44"
            rx="12"
            stroke="currentColor"
            strokeWidth="2.5"
            className="fill-slate-900"
          />
          <path d="M60 50v11l7 5" stroke="#10b981" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'earbuds':
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-emerald-700" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <path
            d="M32 66a28 28 0 0156 0"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect x="28" y="64" width="14" height="22" rx="7" fill="#0f172a" />
          <rect x="78" y="64" width="14" height="22" rx="7" fill="#0f172a" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 120" className="w-24 h-24 text-emerald-700" fill="none">
          <rect x="18" y="18" width="84" height="84" rx="22" className="fill-white/75" />
          <path
            d="M46 30c4 5 24 5 28 0l16 12-7 17-9-3v36H46V56l-9 3-7-17 16-12z"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            className="fill-emerald-50"
          />
        </svg>
      );
  }
}

export function ProductVisual({
  imageUrl,
  alt,
  category,
  iconKey,
  className = '',
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const showImage = Boolean(imageUrl && imageUrl.trim().length > 0 && !failed);

  const isStudioLocal = imageUrl.startsWith('/src/assets/images/');
  const isTransparentCutout = /^\/assets\/cutouts\/[a-z0-9_]+\.png$/i.test(
    imageUrl.trim()
  );
  const isPortraitOrCutout =
    isTransparentCutout || /\/(hanging_|womens_model_)/i.test(imageUrl);

  if (showImage) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full transition-transform duration-300 group-hover:scale-[1.03] ${
          isTransparentCutout
            ? 'object-contain bg-transparent drop-shadow-[0_10px_14px_rgba(15,23,42,0.14)]'
            : isPortraitOrCutout
            ? 'object-contain bg-white'
            : isStudioLocal
            ? 'object-cover'
            : 'object-contain bg-white p-1.5'
        } ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center gap-2 ${
        category === 'clothing'
          ? 'bg-gradient-to-br from-emerald-50 via-slate-100 to-slate-200/70'
          : 'bg-gradient-to-br from-slate-100 via-slate-200/60 to-emerald-50/70'
      }`}
    >
      <FallbackArtwork iconKey={iconKey} category={category} />
      <span className="text-xs font-medium text-slate-500 px-3 text-center truncate max-w-full">
        {alt}
      </span>
    </div>
  );
}
