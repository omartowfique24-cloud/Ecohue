import DOMPurify from 'dompurify';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Layers,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';

interface SvgLayerStudioModalProps {
  open: boolean;
  onClose: () => void;
  storeName: string;
}

interface ParsedLayer {
  index: number;
  label: string;
  visible: boolean;
  fill: string;
}

interface ParsedTextNode {
  index: number;
  text: string;
}

const BRAND_SWATCHES = ['#059669', '#047857', '#0f172a', '#334155', '#ecfdf5', '#ffffff'];
const MAX_SVG_UPLOAD_BYTES = 250 * 1024;
const SVG_SANITIZE_CONFIG = {
  USE_PROFILES: { svg: true },
  FORBID_TAGS: [
    'script',
    'foreignObject',
    'iframe',
    'object',
    'embed',
    'image',
    'use',
    'animate',
    'set',
    'a',
  ],
  FORBID_ATTR: [
    'href',
    'xlink:href',
    'style',
    'onload',
    'onerror',
    'onclick',
    'onmouseover',
  ],
};

const SVG_TEMPLATES: { id: string; title: string; svg: string }[] = [
  {
    id: 'promo-banner',
    title: 'প্রোমো ব্যানার',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320" width="800" height="320">
  <g id="background" data-name="ব্যাকগ্রাউন্ড">
    <rect x="0" y="0" width="800" height="320" rx="24" fill="#0f172a"/>
    <circle cx="690" cy="80" r="140" fill="#059669" opacity="0.28"/>
  </g>
  <g id="emblem" data-name="ইকো হেক্সাগন লোগো">
    <polygon points="110,96 158,124 158,180 110,208 62,180 62,124" fill="none" stroke="#10b981" stroke-width="6"/>
    <path d="M110 182c26-18 28-44 26-56-16 6-34 20-34 40 0 6 3 12 8 16z" fill="#10b981"/>
  </g>
  <g id="headline" data-name="মূল শিরোনাম">
    <text x="200" y="142" fill="#ffffff" font-family="Hind Siliguri, Plus Jakarta Sans, sans-serif" font-size="44" font-weight="700">KalyxBD ২০২৬ কালেকশন</text>
    <text x="200" y="190" fill="#cbd5e1" font-family="Hind Siliguri, Plus Jakarta Sans, sans-serif" font-size="22" font-weight="500">পোশাক ও আধুনিক ইলেকট্রনিক্স — সারা দেশে ডেলিভারি</text>
  </g>
  <g id="offer" data-name="অফার ট্যাগ">
    <rect x="200" y="218" width="210" height="44" rx="10" fill="#059669"/>
    <text x="305" y="247" text-anchor="middle" fill="#ffffff" font-family="Hind Siliguri, Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700">ক্যাশ অন ডেলিভারি</text>
  </g>
</svg>`,
  },
  {
    id: 'clothing-tag',
    title: 'পোশাকের ট্যাগ',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500" width="500" height="500">
  <g id="card-base" data-name="কার্ড বেস">
    <rect x="40" y="40" width="420" height="420" rx="32" fill="#ecfdf5"/>
    <rect x="64" y="64" width="372" height="372" rx="22" fill="none" stroke="#059669" stroke-width="3"/>
  </g>
  <g id="leaf-mark" data-name="ব্র্যান্ড চিহ্ন">
    <circle cx="250" cy="185" r="56" fill="#059669"/>
    <path d="M250 218c22-16 26-38 24-50-16 4-36 18-36 38 0 6 4 10 12 12z" fill="#ffffff"/>
  </g>
  <g id="copy" data-name="টেক্সট কপি">
    <text x="250" y="302" text-anchor="middle" fill="#0f172a" font-family="Plus Jakarta Sans, Hind Siliguri, sans-serif" font-size="38" font-weight="800">KalyxBD</text>
    <text x="250" y="346" text-anchor="middle" fill="#047857" font-family="Hind Siliguri, sans-serif" font-size="22" font-weight="600">১০০% অর্গানিক কটন</text>
    <text x="250" y="388" text-anchor="middle" fill="#475569" font-family="Hind Siliguri, sans-serif" font-size="16" font-weight="500">Eco-Friendly Apparel</text>
  </g>
</svg>`,
  },
  {
    id: 'tech-badge',
    title: 'ইলেকট্রনিক্স ব্যাজ',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500" width="500" height="500">
  <g id="bg" data-name="সার্কেল ব্যাকগ্রাউন্ড">
    <rect x="30" y="30" width="440" height="440" rx="48" fill="#0f172a"/>
    <circle cx="250" cy="250" r="170" fill="none" stroke="#059669" stroke-width="4" stroke-dasharray="14 10"/>
  </g>
  <g id="icon" data-name="টেক আইকন">
    <rect x="195" y="135" width="110" height="120" rx="22" fill="#059669"/>
    <path d="M256 158l-24 38h22l-8 34 28-42h-22l4-30z" fill="#ffffff"/>
  </g>
  <g id="labels" data-name="টাইটেল ও সাবটাইটেল">
    <text x="250" y="318" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans, Hind Siliguri, sans-serif" font-size="32" font-weight="700">KalyxBD Tech</text>
    <text x="250" y="360" text-anchor="middle" fill="#6ee7b7" font-family="Hind Siliguri, sans-serif" font-size="21" font-weight="600">প্রিমিয়াম ইলেকট্রনিক্স</text>
  </g>
</svg>`,
  },
];

function parseSvgDoc(rawSvg: string): Document | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvg, 'image/svg+xml');
  if (doc.querySelector('parsererror')) return null;
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return null;
  return doc;
}

function getTopGroups(doc: Document): Element[] {
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return [];
  return Array.from(svgEl.children).filter((el) => el.tagName.toLowerCase() === 'g');
}

function serializeSvg(doc: Document): string {
  const svgEl = doc.querySelector('svg');
  if (!svgEl) return '';
  return new XMLSerializer().serializeToString(svgEl);
}

export function SvgLayerStudioModal({
  open,
  onClose,
  storeName,
}: SvgLayerStudioModalProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState(SVG_TEMPLATES[0].id);
  const [rawSvg, setRawSvg] = useState(SVG_TEMPLATES[0].svg);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setUploadError('');
  }, [open]);

  const sanitizedPreview = useMemo(() => {
    return DOMPurify.sanitize(rawSvg, SVG_SANITIZE_CONFIG);
  }, [rawSvg]);

  const { layers, texts } = useMemo<{
    layers: ParsedLayer[];
    texts: ParsedTextNode[];
  }>(() => {
    const doc = parseSvgDoc(rawSvg);
    if (!doc) return { layers: [], texts: [] };
    const groups = getTopGroups(doc);
    const parsedLayers: ParsedLayer[] = groups.map((g, idx) => {
      const styleDisplay = g.getAttribute('display');
      const firstShape = g.querySelector('rect, circle, path, polygon, ellipse, text');
      const detectedFill = firstShape?.getAttribute('fill') || '#059669';
      return {
        index: idx,
        label: g.getAttribute('data-name') || g.getAttribute('id') || `লেয়ার ${idx + 1}`,
        visible: styleDisplay !== 'none',
        fill: /^#[0-9a-fA-F]{6}$/.test(detectedFill) ? detectedFill : '#059669',
      };
    });

    const textEls = Array.from(doc.querySelectorAll('text'));
    const parsedTexts: ParsedTextNode[] = textEls.map((el, idx) => ({
      index: idx,
      text: el.textContent || '',
    }));

    return { layers: parsedLayers, texts: parsedTexts };
  }, [rawSvg]);

  if (!open) return null;

  const updateSvg = (mutator: (doc: Document) => void) => {
    const doc = parseSvgDoc(rawSvg);
    if (!doc) return;
    mutator(doc);
    setRawSvg(serializeSvg(doc));
  };

  const toggleLayerVisibility = (layerIdx: number) => {
    updateSvg((doc) => {
      const groups = getTopGroups(doc);
      const target = groups[layerIdx];
      if (!target) return;
      if (target.getAttribute('display') === 'none') {
        target.removeAttribute('display');
      } else {
        target.setAttribute('display', 'none');
      }
    });
  };

  const moveLayer = (layerIdx: number, direction: -1 | 1) => {
    updateSvg((doc) => {
      const svgEl = doc.querySelector('svg');
      const groups = getTopGroups(doc);
      const targetIdx = layerIdx + direction;
      if (!svgEl || targetIdx < 0 || targetIdx >= groups.length) return;
      const a = groups[layerIdx];
      const b = groups[targetIdx];
      if (direction === -1) {
        svgEl.insertBefore(a, b);
      } else {
        svgEl.insertBefore(b, a);
      }
    });
  };

  const recolorLayer = (layerIdx: number, color: string) => {
    updateSvg((doc) => {
      const groups = getTopGroups(doc);
      const group = groups[layerIdx];
      if (!group) return;
      const elements = Array.from(
        group.querySelectorAll('rect, circle, path, polygon, ellipse, text')
      );
      elements.forEach((el) => {
        if (el.getAttribute('fill') && el.getAttribute('fill') !== 'none') {
          el.setAttribute('fill', color);
        } else if (el.getAttribute('stroke') && el.getAttribute('stroke') !== 'none') {
          el.setAttribute('stroke', color);
        }
      });
    });
  };

  const updateTextContent = (textIdx: number, value: string) => {
    updateSvg((doc) => {
      const els = doc.querySelectorAll('text');
      const target = els[textIdx];
      if (target) target.textContent = value;
    });
  };

  const handleUploadSvg = (e: ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.svg')) {
      setUploadError('অনুগ্রহ করে একটি বৈধ .svg ফাইল নির্বাচন করুন।');
      return;
    }
    if (file.size > MAX_SVG_UPLOAD_BYTES) {
      setUploadError('SVG ফাইলটি সর্বোচ্চ ২৫০ KB হতে হবে।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const clean = DOMPurify.sanitize(text, SVG_SANITIZE_CONFIG);
      if (!parseSvgDoc(clean)) {
        setUploadError('এই SVG ফাইলটি পড়া যায়নি।');
        return;
      }
      setSelectedTemplateId('custom');
      setRawSvg(clean);
    };
    reader.readAsText(file);
  };

  const handleExportSvg = () => {
    const clean = DOMPurify.sanitize(rawSvg, SVG_SANITIZE_CONFIG);
    const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeName =
      storeName
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'kalyxbd';
    link.download = `${safeName}-graphic.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-5xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="লোগো ও ব্যানার SVG স্টুডিও"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                লোগো ও ব্যানার SVG স্টুডিও
              </h2>
              <p className="text-xs text-slate-500">
                লেয়ার সাজান, লেখা ও রঙ পরিবর্তন করুন এবং সরাসরি .svg এক্সপোর্ট করুন
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportSvg}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.SVG ডাউনলোড</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Workspace */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Preview Canvas */}
          <div className="lg:col-span-7 bg-slate-100 p-5 flex flex-col gap-4 border-b lg:border-b-0 lg:border-r border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {SVG_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTemplateId(tpl.id);
                      setRawSvg(tpl.svg);
                      setUploadError('');
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      selectedTemplateId === tpl.id
                        ? 'bg-white border-emerald-600 text-emerald-700 shadow-sm'
                        : 'bg-slate-200/60 border-transparent text-slate-700 hover:bg-white'
                    }`}
                  >
                    {tpl.title}
                  </button>
                ))}
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".svg,image/svg+xml"
                  onChange={handleUploadSvg}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:border-emerald-600 rounded-lg text-slate-700 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>নিজের SVG খুলুন</span>
                </button>
              </div>
            </div>

            {uploadError && (
              <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {uploadError}
              </p>
            )}

            <div className="flex-1 min-h-[280px] rounded-xl bg-white border border-slate-200 p-4 flex items-center justify-center overflow-hidden">
              <div
                className="w-full max-w-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-[360px] [&>svg]:h-auto"
                // Sanitized strictly via DOMPurify SVG profile before mounting
                dangerouslySetInnerHTML={{ __html: sanitizedPreview }}
              />
            </div>
          </div>

          {/* Controls */}
          <div className="lg:col-span-5 p-5 space-y-6 bg-white">
            {/* Layers */}
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-3">লেয়ার তালিকা</h3>
              {layers.length === 0 ? (
                <p className="text-xs text-slate-500">এই SVG-তে কোনো গ্রুপিং (&lt;g&gt;) লেয়ার পাওয়া যায়নি।</p>
              ) : (
                <div className="space-y-2.5">
                  {layers.map((layer) => (
                    <div
                      key={`${layer.index}-${layer.label}`}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          {layer.label}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveLayer(layer.index, -1)}
                            disabled={layer.index === 0}
                            className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                            aria-label="নিচে পাঠান"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveLayer(layer.index, 1)}
                            disabled={layer.index === layers.length - 1}
                            className="p-1 rounded hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                            aria-label="উপরে তুলুন"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleLayerVisibility(layer.index)}
                            className="p-1 rounded hover:bg-slate-200 text-slate-700 cursor-pointer"
                            aria-label="লেয়ার দেখান বা লুকান"
                          >
                            {layer.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={layer.fill}
                          onChange={(e) => recolorLayer(layer.index, e.target.value)}
                          className="w-6 h-6 rounded border border-slate-300 cursor-pointer bg-white"
                          aria-label={`${layer.label} রঙ`}
                        />
                        {BRAND_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() => recolorLayer(layer.index, swatch)}
                            style={{ backgroundColor: swatch }}
                            className="w-5 h-5 rounded-full border border-slate-300 cursor-pointer transition-transform hover:scale-110"
                            aria-label={`রঙ ${swatch}`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Editable text copy */}
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-3">টেক্সট পরিবর্তন</h3>
              {texts.length === 0 ? (
                <p className="text-xs text-slate-500">কোনো সম্পাদনাযোগ্য টেক্সট পাওয়া যায়নি।</p>
              ) : (
                <div className="space-y-2.5">
                  {texts.map((node) => (
                    <input
                      key={node.index}
                      type="text"
                      value={node.text}
                      onChange={(e) => updateTextContent(node.index, e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
