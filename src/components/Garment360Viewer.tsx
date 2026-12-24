import { MoveHorizontal, Pause, Play, RotateCw } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  isCutoutPngUrl,
  resolveBackViewUrl,
  resolveHangingDisplayUrl,
  type IconKey,
} from '../lib/types';

interface Garment360ViewerProps {
  images: string[];
  alt: string;
  iconKey?: IconKey;
  isWomensModel?: boolean;
}

const ANGLE_PRESETS = [
  { deg: 0, label: 'সামনে' },
  { deg: 90, label: 'ডানে' },
  { deg: 180, label: 'পিছনে' },
  { deg: 270, label: 'বামে' },
];

const TICK_DEGREES = Array.from({ length: 24 }, (_, i) => i * 15);
const DEPTH_LAYERS = [1, 2, 3, 4, 5, 6];

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function getAngleLabel(deg: number): string {
  const n = normalizeDeg(Math.round(deg));
  if (n < 45 || n >= 315) return 'সামনে';
  if (n < 135) return 'ডান পাশ';
  if (n < 225) return 'পিছনে';
  return 'বাম পাশ';
}

function shortestDelta(from: number, to: number): number {
  const diff = ((to - from + 540) % 360) - 180;
  return diff;
}

export function Garment360Viewer({
  images,
  alt,
  isWomensModel = false,
}: Garment360ViewerProps) {
  const [targetAngle, setTargetAngle] = useState(0);
  const [displayAngle, setDisplayAngle] = useState(0);
  const [autoSpin, setAutoSpin] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const dragStartRef = useRef<{ x: number; startAngle: number } | null>(null);
  const animRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);
  const displayAngleRef = useRef<number>(0);
  const targetAngleRef = useRef<number>(0);

  // Keep refs synchronized for silky rAF interpolation
  useEffect(() => {
    targetAngleRef.current = targetAngle;
  }, [targetAngle]);

  // Normalize URLs to transparent PNG cutouts and auto-attach matching studio back view
  const effectiveImages = useMemo(() => {
    const normalizedList = Array.from(
      new Set(
        images
          .map((u) => resolveHangingDisplayUrl(u))
          .filter((u) => u && u.trim().length > 0)
      )
    );
    const primaryFront = normalizedList[0] || '';
    const autoBack = resolveBackViewUrl(primaryFront);
    return autoBack && !normalizedList.includes(autoBack)
      ? [primaryFront, autoBack, ...normalizedList.slice(1)]
      : normalizedList;
  }, [images]);

  const primaryFront = effectiveImages[0] || '';
  const hasRealBack = effectiveImages.length === 2;
  const hasMultiAngles = effectiveImages.length > 2;

  // Reset failed flag when product changes
  useEffect(() => {
    setImgFailed(false);
    setTargetAngle(0);
    setDisplayAngle(0);
    displayAngleRef.current = 0;
    targetAngleRef.current = 0;
  }, [primaryFront]);

  // Smooth continuous 3D animation loop (handles auto-spin, button easing, AND drag smoothing)
  useEffect(() => {
    lastTsRef.current = 0;
    const tick = (ts: number) => {
      if (!lastTsRef.current) lastTsRef.current = ts;
      const dt = Math.min(50, ts - lastTsRef.current);
      lastTsRef.current = ts;

      if (autoSpin && !isDragging) {
        const next = normalizeDeg(displayAngleRef.current + dt * 0.055);
        displayAngleRef.current = next;
        targetAngleRef.current = next;
        setDisplayAngle(next);
        setTargetAngle(next);
      } else {
        const delta = shortestDelta(
          displayAngleRef.current,
          targetAngleRef.current
        );
        if (Math.abs(delta) > 0.15) {
          const factor = isDragging ? 0.42 : 0.13;
          const next = normalizeDeg(displayAngleRef.current + delta * factor);
          displayAngleRef.current = next;
          setDisplayAngle(next);
        } else if (displayAngleRef.current !== targetAngleRef.current) {
          const next = normalizeDeg(targetAngleRef.current);
          displayAngleRef.current = next;
          setDisplayAngle(next);
        }
      }
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => {
      if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    };
  }, [autoSpin, isDragging]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setAutoSpin(false);
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, startAngle: displayAngleRef.current };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const next = normalizeDeg(dragStartRef.current.startAngle + dx * 0.9);
    targetAngleRef.current = next;
    setTargetAngle(next);
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
    setIsDragging(false);
  };

  const normalizedAngle = normalizeDeg(Math.round(displayAngle));
  const rad = (displayAngle * Math.PI) / 180;
  const sinA = Math.sin(rad);
  const cosA = Math.cos(rad);
  const isBackSector = displayAngle >= 90 && displayAngle <= 270;

  // Choose active image safely
  const activeImageIdx = hasRealBack
    ? isBackSector
      ? 1
      : 0
    : hasMultiAngles
    ? Math.floor(
        ((displayAngle + 360 / (effectiveImages.length * 2)) % 360) /
          (360 / effectiveImages.length)
      ) % effectiveImages.length
    : 0;
  const activeSrc = effectiveImages[activeImageIdx] || primaryFront;
  const activeIsCutout = isCutoutPngUrl(activeSrc);

  // CORE FIX: NEVER turn a 2D garment edge-on at 90°/270° (which made it invisible!).
  // Instead, map 0°–360° smoothly onto a sculpted 3D orbital tilt (-40°..+40°) with
  // real depth extrusion, dynamic lighting sweep, gentle hover breathing, and rotating 3D pedestal.
  const maxTiltDeg = hasRealBack ? 42 : 38;
  const tiltY = sinA * maxTiltDeg;
  const tiltX = Math.cos(rad * 2) * 2.2 - 1.5;
  const orbitShiftX = sinA * 10;
  const floatY = Math.sin(rad * 2) * 4;
  const scalePop = 1 + (1 - Math.abs(cosA)) * 0.045;
  const isMirrorBack = !hasRealBack && !hasMultiAngles && isBackSector;

  // Volumetric side-thickness extrusion vector
  const extrudeX = -sinA * 2.8;
  const depthStrength = 0.25 + 0.75 * Math.abs(sinA);

  // Dynamic studio sheen sweep across fabric as garment rotates
  const sheenPos = 50 + sinA * 52;
  const ambientGlowX = 50 - sinA * 28;
  const shadowScaleX = 0.88 + Math.abs(cosA) * 0.16;

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between select-none overflow-hidden"
      style={{
        backgroundImage: `radial-gradient(circle at ${ambientGlowX.toFixed(
          1
        )}% 24%, #ffffff 0%, #f5f3ee 58%, #e4dfd3 100%)`,
      }}
    >
      {/* Top quiet angle & view indicator */}
      <div className="px-4 pt-3 flex items-center justify-between gap-2 z-20 pointer-events-none">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 border border-stone-200/90 text-xs font-semibold text-slate-800 shadow-xs">
          <RotateCw
            className={`w-3.5 h-3.5 text-emerald-700 ${
              autoSpin ? 'animate-spin' : ''
            }`}
            style={{ animationDuration: '5s' }}
          />
          <span className="tabular-nums">{normalizedAngle}°</span>
          <span className="text-stone-400">·</span>
          <span>{getAngleLabel(normalizedAngle)}</span>
        </div>

        <span
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold shadow-xs ${
            hasRealBack || hasMultiAngles
              ? 'bg-emerald-700 text-white'
              : isWomensModel
              ? 'bg-rose-800 text-white'
              : 'bg-slate-800 text-white'
          }`}
        >
          {hasRealBack
            ? isBackSector
              ? 'পিছনের আসল ছবি'
              : 'সামনের আসল ছবি'
            : hasMultiAngles
            ? `${effectiveImages.length}টি অ্যাঙ্গেল`
            : '৩ডি অ্যানিমেশন ভিউ'}
        </span>
      </div>

      {/* Interactive 3D Sculpted Animation Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex-1 flex items-center justify-center overflow-hidden min-h-[290px] sm:min-h-[360px] ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{
          perspective: '1050px',
          touchAction: 'pan-y',
        }}
        aria-label={`${alt} ৩ডি অ্যানিমেশন ঘোরান`}
      >
        {/* Subtle studio rope indicator for hanging garments */}
        {!isWomensModel && activeIsCutout && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-5 inset-x-0 h-[3px] bg-gradient-to-r from-transparent via-[#9b7850]/65 to-transparent z-10"
          />
        )}

        {/* Dynamic soft studio spotlight beam */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 w-64 h-[85%] opacity-60 blur-2xl"
          style={{
            transform: `translateX(${(-50 - sinA * 18).toFixed(1)}%)`,
            background:
              'radial-gradient(ellipse at top, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 70%)',
          }}
        />

        {/* Real 3D Rotating Turntable Pedestal with degree tick marks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-5 sm:bottom-6 left-1/2 -translate-x-1/2 flex items-center justify-center"
          style={{
            width: '264px',
            height: '264px',
            transform: 'translateX(-50%) rotateX(76deg)',
            transformStyle: 'preserve-3d',
            marginBottom: '-104px',
          }}
        >
          <div
            className="relative w-full h-full rounded-full border-2 border-stone-300/85 bg-gradient-to-b from-white/75 via-stone-100/70 to-stone-300/75 shadow-[0_14px_30px_rgba(15,23,42,0.16)]"
            style={{
              transform: `rotateZ(${displayAngle.toFixed(1)}deg)`,
            }}
          >
            {/* Inner engraved ring */}
            <div className="absolute inset-6 rounded-full border border-stone-300/60" />
            {/* Front emerald indicator arrow spinning with pedestal */}
            <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-emerald-600 shadow-[0_0_10px_rgba(5,150,105,0.6)]" />
            {/* 24 degree tick marks around the disc */}
            {TICK_DEGREES.map((t) => (
              <span
                key={t}
                className={`absolute left-1/2 top-1 origin-[50%_128px] -translate-x-1/2 rounded-full ${
                  t % 90 === 0
                    ? 'w-1 h-4 bg-emerald-700/80'
                    : 'w-0.5 h-2 bg-stone-400/65'
                }`}
                style={{
                  transform: `translateX(-50%) rotate(${t}deg)`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Grounded dynamic soft contact shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-7 sm:bottom-8 left-1/2 h-5 w-44 rounded-[50%] bg-slate-900/20 blur-md"
          style={{
            transform: `translateX(${(-50 + orbitShiftX * 0.4).toFixed(
              1
            )}%) scaleX(${shadowScaleX.toFixed(2)})`,
          }}
        />

        {/* Volumetric 3D Garment / Model Assembly */}
        <div
          className="relative z-10 h-[84%] max-h-[348px] aspect-[3/4] flex items-center justify-center will-change-transform"
          style={{
            transform: `translate3d(${orbitShiftX.toFixed(1)}px, ${floatY.toFixed(
              1
            )}px, 18px) rotateY(${tiltY.toFixed(1)}deg) rotateX(${tiltX.toFixed(
              1
            )}deg) scale(${scalePop.toFixed(3)})`,
            transformStyle: 'preserve-3d',
          }}
        >
          {activeSrc && !imgFailed ? (
            <div className="relative w-full h-full flex items-center justify-center">
              {/* 6-Layer 3D Volumetric Extrusion Slices for real solid left/right thickness */}
              {activeIsCutout &&
                DEPTH_LAYERS.map((layer) => (
                  <img
                    key={layer}
                    src={activeSrc}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="pointer-events-none absolute inset-0 w-full h-full object-contain bg-transparent"
                    style={{
                      transform: `translate3d(${(
                        extrudeX *
                        layer *
                        0.68
                      ).toFixed(1)}px, ${(layer * 0.45).toFixed(1)}px, ${(
                        -layer * 2.4
                      ).toFixed(1)}px)${isMirrorBack ? ' scaleX(-1)' : ''}`,
                      filter: `brightness(${(
                        0.92 -
                        layer * 0.045
                      ).toFixed(2)}) contrast(0.96)`,
                      opacity: Math.max(
                        0.12,
                        (0.42 - layer * 0.05) * depthStrength
                      ),
                    }}
                  />
                ))}

              {/* Active Front / Real Back Layer */}
              <img
                key={activeSrc}
                src={activeSrc}
                alt={`${alt} — ${normalizedAngle}°`}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setImgFailed(true)}
                className={`relative z-10 w-full h-full object-contain pointer-events-none transition-opacity duration-200 ${
                  activeIsCutout
                    ? 'bg-transparent drop-shadow-[0_22px_24px_rgba(15,23,42,0.24)]'
                    : 'mix-blend-multiply'
                }`}
                style={{
                  transform: isMirrorBack ? 'scaleX(-1)' : undefined,
                  filter: `brightness(${(
                    0.96 +
                    Math.abs(cosA) * 0.06
                  ).toFixed(2)})`,
                }}
              />

              {/* Subtle dynamic silk / fabric rim highlight gliding across during spin */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 rounded-full mix-blend-soft-light opacity-55"
                style={{
                  background: `linear-gradient(108deg, transparent ${(
                    sheenPos - 24
                  ).toFixed(0)}%, rgba(255,255,255,0.68) ${sheenPos.toFixed(
                    0
                  )}%, transparent ${(sheenPos + 24).toFixed(0)}%)`,
                }}
              />
            </div>
          ) : (
            <div className="text-sm font-medium text-stone-500">
              ছবি লোড হয়নি
            </div>
          )}
        </div>

        {/* Quiet drag hint */}
        {!isDragging && (
          <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900/72 text-white text-[11px] font-medium whitespace-nowrap">
            <MoveHorizontal className="w-3.5 h-3.5" />
            <span>ডানে-বামে টেনে ৩ডি ঘোরান</span>
          </div>
        )}
      </div>

      {/* Bottom Controls — Smoothly animated Front / Right / Back / Left buttons */}
      <div className="px-4 py-3 bg-white/95 border-t border-stone-200/80 space-y-2.5 z-20">
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          {ANGLE_PRESETS.map((preset) => {
            const diff = Math.abs(shortestDelta(normalizedAngle, preset.deg));
            const isActive = diff < 28;
            return (
              <button
                key={preset.deg}
                type="button"
                onClick={() => {
                  setAutoSpin(false);
                  setTargetAngle(preset.deg);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-700 border-emerald-700 text-white shadow-xs'
                    : 'bg-white border-stone-200 text-slate-700 hover:border-emerald-400 hover:text-emerald-800'
                }`}
              >
                {preset.label} ({preset.deg}°)
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAutoSpin((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              autoSpin
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-slate-900 text-white hover:bg-emerald-600'
            }`}
          >
            {autoSpin ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>থামান</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>অটো ঘোরান</span>
              </>
            )}
          </button>

          <input
            type="range"
            min={0}
            max={360}
            step={1}
            value={normalizedAngle}
            onChange={(e) => {
              setAutoSpin(false);
              setTargetAngle(Number(e.target.value));
            }}
            aria-label="৩৬০ ডিগ্রি কোণ নিয়ন্ত্রণ"
            className="flex-1 accent-emerald-600 cursor-pointer"
          />
        </div>

        <p className="text-[11px] text-stone-500 text-center">
          {hasRealBack
            ? 'সামনে ও পিছনের আসল ছবিসহ স্মুথ ৩ডি অ্যানিমেশন ঘোরানো সক্রিয় আছে।'
            : hasMultiAngles
            ? `${effectiveImages.length}টি অ্যাঙ্গেল ছবিসহ স্মুথ ৩ডি অ্যানিমেশন ঘোরানো হচ্ছে।`
            : 'স্মুথ ৩ডি অরবিট অ্যানিমেশন — অ্যাডমিন থেকে পিছনের ছবি আপলোড করলে আসল ব্যাক ভিউও দেখা যাবে।'}
        </p>
      </div>
    </div>
  );
}
