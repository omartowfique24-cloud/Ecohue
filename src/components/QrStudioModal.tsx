import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  ExternalLink,
  ImageUp,
  Printer,
  QrCode,
  ReceiptText,
  ScanLine,
  Search,
  ShoppingBag,
  Store,
  Tag,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  formatBDT,
  formatOrderRef,
  isValidExternalUrl,
  paymentMethodLabelBn,
  statusLabelBn,
  type OrderRecord,
  type Product,
  type StoreSettings,
} from '../lib/types';

export type QrStudioTab = 'shop' | 'product' | 'receipt' | 'scanner';

interface QrStudioModalProps {
  open: boolean;
  initialTab?: QrStudioTab;
  initialProductId?: string;
  initialOrder?: OrderRecord | null;
  onClose: () => void;
  settings: StoreSettings;
  products: Product[];
  isAdmin: boolean;
  onSelectScannedProduct?: (product: Product) => void;
  onOpenOrderByRef?: (ref: string) => void;
  onToast: (msg: string) => void;
}

const LIVE_STORE_URL = 'https://ecohue.vercel.app';

type PrintPayload =
  | { kind: 'shop'; qrDataUrl: string; targetUrl: string }
  | {
      kind: 'product';
      items: { product: Product; qrDataUrl: string; url: string }[];
    }
  | { kind: 'receipt'; order: OrderRecord; qrDataUrl: string; qrText: string };

interface ScanResult {
  raw: string;
  type: 'product' | 'order' | 'store' | 'url' | 'text';
  product?: Product;
  orderRef?: string;
  orderId?: string;
  trxId?: string;
  amount?: string;
  safeUrl?: string;
}

function buildOrderQrPayload(order: OrderRecord): string {
  const ref = formatOrderRef(order.id);
  const trx = (order.paymentTrxId || 'COD').replace(/\|/g, '');
  return `KALYXBD|ORDER:${order.id}|REF:${ref}|TRX:${trx}|AMT:${Math.round(
    order.total
  )}|METHOD:${order.paymentMethod}`;
}

function parseScannedQr(raw: string, products: Product[]): ScanResult {
  const trimmed = raw.trim().slice(0, 800);
  if (!trimmed) {
    return { raw: '', type: 'text' };
  }

  // Format 1: Structured KalyxBD Order/TrxID QR
  if (trimmed.startsWith('KALYXBD|ORDER:')) {
    const parts: Record<string, string> = {};
    trimmed
      .slice('KALYXBD|'.length)
      .split('|')
      .forEach((pair) => {
        const idx = pair.indexOf(':');
        if (idx > 0) {
          parts[pair.slice(0, idx)] = pair.slice(idx + 1);
        }
      });
    return {
      raw: trimmed,
      type: 'order',
      orderId: parts.ORDER || '',
      orderRef: parts.REF || '',
      trxId: parts.TRX || '',
      amount: parts.AMT || '',
    };
  }

  // Format 2: URL pointing to product / order / shop
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      const prodId = parsed.searchParams.get('product');
      if (prodId) {
        const found = products.find((p) => p.id === prodId);
        if (found) {
          return {
            raw: trimmed,
            type: 'product',
            product: found,
            safeUrl: isValidExternalUrl(trimmed) ? trimmed : undefined,
          };
        }
      }
      const orderRef = parsed.searchParams.get('order');
      if (orderRef) {
        return {
          raw: trimmed,
          type: 'order',
          orderRef: orderRef.slice(0, 40),
          safeUrl: isValidExternalUrl(trimmed) ? trimmed : undefined,
        };
      }
      const isStoreHost =
        parsed.hostname === 'ecohue.vercel.app' ||
        parsed.hostname === window.location.hostname;
      if (isStoreHost) {
        return { raw: trimmed, type: 'store', safeUrl: trimmed };
      }
      return {
        raw: trimmed,
        type: 'url',
        safeUrl: isValidExternalUrl(trimmed) ? trimmed : undefined,
      };
    }
  } catch {
    // Not a URL — check exact product ID or order ref match
  }

  // Format 3: Direct product ID
  const directProduct = products.find(
    (p) => p.id.toLowerCase() === trimmed.toLowerCase()
  );
  if (directProduct) {
    return { raw: trimmed, type: 'product', product: directProduct };
  }

  // Format 4: Direct order ref like EC-AB12CD
  if (/^EC-[A-Z0-9]{4,12}$/i.test(trimmed)) {
    return { raw: trimmed, type: 'order', orderRef: trimmed.toUpperCase() };
  }

  return { raw: trimmed, type: 'text' };
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const safeName =
    filename
      .toLowerCase()
      .replace(/[^a-z0-9\-_.]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'kalyxbd-qr.png';
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function QrStudioModal({
  open,
  initialTab = 'shop',
  initialProductId,
  initialOrder = null,
  onClose,
  settings,
  products,
  isAdmin,
  onSelectScannedProduct,
  onOpenOrderByRef,
  onToast,
}: QrStudioModalProps) {
  const [activeTab, setActiveTab] = useState<QrStudioTab>(initialTab);
  const [urlSource, setUrlSource] = useState<'live' | 'current'>('live');
  const [shopQrUrl, setShopQrUrl] = useState('');

  // Product QR state
  const [selectedProductId, setSelectedProductId] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [productQrMap, setProductQrMap] = useState<Record<string, string>>({});
  const [generatingAll, setGeneratingAll] = useState(false);

  // Order / TrxID receipt QR state
  const [receiptQrUrl, setReceiptQrUrl] = useState('');
  const [customTrxCode, setCustomTrxCode] = useState('');
  const [customTrxQrUrl, setCustomTrxQrUrl] = useState('');

  // Scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [manualInput, setManualInput] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const uploadScanRef = useRef<HTMLInputElement | null>(null);

  // Dedicated print-only portal payload
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);

  const baseUrl = useMemo(() => {
    if (urlSource === 'live') return LIVE_STORE_URL;
    if (typeof window !== 'undefined' && window.location.origin) {
      return window.location.origin;
    }
    return LIVE_STORE_URL;
  }, [urlSource]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    setActiveTab(initialTab);
    if (initialProductId) {
      setSelectedProductId(initialProductId);
    } else if (!selectedProductId && products.length > 0) {
      setSelectedProductId(products[0].id);
    }
    setScanResult(null);
    setCameraError('');
  }, [open, initialTab, initialProductId, products, selectedProductId, stopCamera]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, stopCamera]);

  // Stop camera when leaving scanner tab
  useEffect(() => {
    if (activeTab !== 'scanner' && cameraActive) {
      stopCamera();
    }
  }, [activeTab, cameraActive, stopCamera]);

  // Generate Shop QR code
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void QRCode.toDataURL(baseUrl, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#063b30', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setShopQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, baseUrl]);

  // Generate Selected Product QR code
  const selectedProduct = useMemo(
    () =>
      products.find((p) => p.id === selectedProductId) || products[0] || null,
    [products, selectedProductId]
  );

  useEffect(() => {
    if (!open || !selectedProduct) return;
    let cancelled = false;
    const targetUrl = `${baseUrl}/?product=${encodeURIComponent(
      selectedProduct.id
    )}`;
    void QRCode.toDataURL(targetUrl, {
      width: 420,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) {
          setProductQrMap((prev) => ({
            ...prev,
            [`${baseUrl}::${selectedProduct.id}`]: url,
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, selectedProduct, baseUrl]);

  // Generate Order / TrxID Receipt QR code
  useEffect(() => {
    if (!open || !initialOrder) {
      setReceiptQrUrl('');
      return;
    }
    let cancelled = false;
    const payload = buildOrderQrPayload(initialOrder);
    void QRCode.toDataURL(payload, {
      width: 380,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#063b30', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setReceiptQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, initialOrder]);

  // Generate custom quick TrxID QR sticker when user types a TrxID
  useEffect(() => {
    const clean = customTrxCode.trim().slice(0, 80);
    if (!open || !clean) {
      setCustomTrxQrUrl('');
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(`KALYXBD|TRX:${clean}`, {
      width: 380,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setCustomTrxQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, customTrxCode]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        (p.brandName && p.brandName.toLowerCase().includes(q))
    );
  }, [products, productSearch]);

  const triggerPrint = useCallback((payload: PrintPayload) => {
    setPrintPayload(payload);
    document.body.classList.add('kalyx-printing');
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove('kalyx-printing');
      }, 300);
    }, 180);
  }, []);

  const handlePrintShopPoster = () => {
    if (!shopQrUrl) return;
    triggerPrint({ kind: 'shop', qrDataUrl: shopQrUrl, targetUrl: baseUrl });
  };

  const handleDownloadShopPosterPng = async () => {
    if (!shopQrUrl) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1180;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Crisp emerald header + white card background
      ctx.fillStyle = '#063b30';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Inner white poster card
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(54, 54, 792, 1072, 36);
      ctx.fill();

      // Title & subtitle
      ctx.fillStyle = '#063b30';
      ctx.font = 'bold 64px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(settings.storeName || 'KalyxBD', 450, 165);

      ctx.fillStyle = '#475569';
      ctx.font = '600 28px "Hind Siliguri", sans-serif';
      ctx.fillText('স্ক্যান করে অনলাইন শপ ভিজিট করুন', 450, 222);

      // QR frame
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#d1fae5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(175, 275, 550, 550, 28);
      ctx.fill();
      ctx.stroke();

      const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = shopQrUrl;
      });
      ctx.drawImage(qrImg, 200, 300, 500, 500);

      // URL pill text
      ctx.fillStyle = '#047857';
      ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(baseUrl.replace(/^https?:\/\//, ''), 450, 895);

      // Divider
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(150, 940);
      ctx.lineTo(750, 940);
      ctx.stroke();

      // Customer care
      const phone = (settings.supportPhone || settings.whatsappNumber || '').trim();
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 24px "Hind Siliguri", sans-serif';
      ctx.fillText('পোশাক ও আধুনিক ইলেকট্রনিক্স · সারা দেশে ডেলিভারি', 450, 995);
      if (phone) {
        ctx.fillStyle = '#475569';
        ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`কাস্টমার কেয়ার: ${phone}`, 450, 1045);
      }

      downloadDataUrl(
        canvas.toDataURL('image/png'),
        `${settings.storeName}-shop-qr-poster.png`
      );
      onToast('দোকানের QR পোস্টার PNG ডাউনলোড হয়েছে!');
    } catch {
      downloadDataUrl(shopQrUrl, `${settings.storeName}-qr.png`);
    }
  };

  const handlePrintSingleProduct = async () => {
    if (!selectedProduct) return;
    const key = `${baseUrl}::${selectedProduct.id}`;
    const url = `${baseUrl}/?product=${encodeURIComponent(selectedProduct.id)}`;
    let qrDataUrl = productQrMap[key];
    if (!qrDataUrl) {
      qrDataUrl = await QRCode.toDataURL(url, {
        width: 420,
        margin: 2,
        errorCorrectionLevel: 'H',
      });
    }
    triggerPrint({
      kind: 'product',
      items: [{ product: selectedProduct, qrDataUrl, url }],
    });
  };

  const handlePrintAllProductsSheet = async () => {
    if (products.length === 0 || generatingAll) return;
    setGeneratingAll(true);
    try {
      const subset = products.slice(0, 24);
      const items = await Promise.all(
        subset.map(async (product) => {
          const url = `${baseUrl}/?product=${encodeURIComponent(product.id)}`;
          const key = `${baseUrl}::${product.id}`;
          const qrDataUrl =
            productQrMap[key] ||
            (await QRCode.toDataURL(url, {
              width: 300,
              margin: 1,
              errorCorrectionLevel: 'M',
            }));
          return { product, qrDataUrl, url };
        })
      );
      triggerPrint({ kind: 'product', items });
    } catch {
      onToast('সব পণ্যের QR তৈরি করা যায়নি।');
    } finally {
      setGeneratingAll(false);
    }
  };

  const handlePrintReceipt = () => {
    if (!initialOrder || !receiptQrUrl) return;
    triggerPrint({
      kind: 'receipt',
      order: initialOrder,
      qrDataUrl: receiptQrUrl,
      qrText: buildOrderQrPayload(initialOrder),
    });
  };

  const handleDownloadReceiptPng = async () => {
    if (!initialOrder || !receiptQrUrl) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 760;
      canvas.height = 980;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#063b30';
      ctx.fillRect(0, 0, canvas.width, 130);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 46px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(settings.storeName || 'KalyxBD', 380, 68);
      ctx.font = '600 22px "Hind Siliguri", sans-serif';
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText(
        `অর্ডার ও পেমেন্ট রশিদ · ${formatOrderRef(initialOrder.id)}`,
        380,
        106
      );

      ctx.textAlign = 'left';
      ctx.fillStyle = '#0f172a';
      let y = 185;
      const row = (label: string, val: string, bold = false) => {
        ctx.fillStyle = '#64748b';
        ctx.font = '500 22px "Hind Siliguri", sans-serif';
        ctx.fillText(label, 52, y);
        ctx.fillStyle = bold ? '#047857' : '#0f172a';
        ctx.font = `${bold ? 'bold' : '600'} 23px "Plus Jakarta Sans", "Hind Siliguri", sans-serif`;
        ctx.fillText(val.slice(0, 38), 270, y);
        y += 42;
      };

      row('ক্রেতার নাম:', initialOrder.customerName);
      row('মোবাইল:', initialOrder.customerPhone);
      row('পেমেন্ট পদ্ধতি:', paymentMethodLabelBn(initialOrder.paymentMethod));
      row('TrxID:', initialOrder.paymentTrxId || 'COD (নগদ)', true);
      row('স্ট্যাটাস:', statusLabelBn(initialOrder.status));
      row('সর্বমোট বিল:', formatBDT(initialOrder.total), true);
      if (initialOrder.deliveryOtp) {
        row('ডেলিভারি OTP:', initialOrder.deliveryOtp, true);
      }

      const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = receiptQrUrl;
      });
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(205, y + 25, 350, 350);
      ctx.drawImage(qrImg, 220, y + 40, 320, 320);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#475569';
      ctx.font = '500 20px "Hind Siliguri", sans-serif';
      ctx.fillText('অর্ডার ও TrxID যাচাই করতে এই QR কোডটি স্ক্যান করুন', 380, y + 415);

      downloadDataUrl(
        canvas.toDataURL('image/png'),
        `kalyxbd-receipt-${formatOrderRef(initialOrder.id)}.png`
      );
      onToast('অর্ডার ও TrxID QR রশিদ ডাউনলোড হয়েছে!');
    } catch {
      downloadDataUrl(
        receiptQrUrl,
        `kalyxbd-trx-${formatOrderRef(initialOrder.id)}.png`
      );
    }
  };

  const handlePrintCustomTrxSticker = () => {
    const clean = customTrxCode.trim();
    if (!clean || !customTrxQrUrl) return;
    const pseudoOrder: OrderRecord = {
      id: clean.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12) || 'TRXTAG',
      customerName: settings.storeName,
      customerPhone: settings.supportPhone || settings.whatsappNumber || '',
      deliveryArea: 'inside_dhaka',
      deliveryCharge: 0,
      deliveryAddress: '',
      paymentMethod: 'bKash',
      paymentTrxId: clean,
      itemsSummary: 'ম্যানুয়াল TrxID QR ট্যাগ',
      itemCount: 1,
      subtotal: 0,
      total: 0,
      status: 'confirmed',
      userId: '',
      createdAtMs: Date.now(),
    };
    triggerPrint({
      kind: 'receipt',
      order: pseudoOrder,
      qrDataUrl: customTrxQrUrl,
      qrText: `KALYXBD|TRX:${clean}`,
    });
  };

  const handleDecodedRaw = useCallback(
    (raw: string) => {
      const result = parseScannedQr(raw, products);
      setScanResult(result);
      stopCamera();
      onToast('QR কোড সফলভাবে স্ক্যান হয়েছে!');
    },
    [products, stopCamera, onToast]
  );

  const startCameraScanner = async () => {
    setCameraError('');
    setScanResult(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'এই ব্রাউজারে ক্যামেরা স্ক্যান সাপোর্ট করে না। নিচে থেকে QR ছবি আপলোড করুন।'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play().catch(() => {});

        const scanLoop = () => {
          const v = videoRef.current;
          const c = canvasRef.current;
          if (!v || !c || !streamRef.current) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            const scale = Math.min(1, 640 / v.videoWidth);
            c.width = Math.round(v.videoWidth * scale);
            c.height = Math.round(v.videoHeight * scale);
            const ctx = c.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const imgData = ctx.getImageData(0, 0, c.width, c.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (code && code.data) {
                handleDecodedRaw(code.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
      }, 120);
    } catch {
      setCameraError(
        'ক্যামেরা চালু করা যায়নি। ব্রাউজার থেকে ক্যামেরার অনুমতি দিন অথবা নিচে QR ছবি আপলোড করুন।'
      );
      stopCamera();
    }
  };

  const handleScanImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    setCameraError('');
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setCameraError('শুধুমাত্র JPG, PNG বা WebP QR ছবি নির্বাচন করুন।');
      return;
    }

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = dataUrl;
      });
      const canvas = document.createElement('canvas');
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height);
      if (decoded && decoded.data) {
        handleDecodedRaw(decoded.data);
      } else {
        setCameraError('এই ছবিতে কোনো পরিষ্কার QR কোড পাওয়া যায়নি।');
      }
    } catch {
      setCameraError('ছবিটি স্ক্যান করা যায়নি। আবার চেষ্টা করুন।');
    }
  };

  if (!open) return null;

  const activeProductQr = selectedProduct
    ? productQrMap[`${baseUrl}::${selectedProduct.id}`] || ''
    : '';
  const activeProductUrl = selectedProduct
    ? `${baseUrl}/?product=${encodeURIComponent(selectedProduct.id)}`
    : baseUrl;

  const printPortalTarget =
    typeof document !== 'undefined'
      ? document.getElementById('kalyx-print-root')
      : null;

  return (
    <>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
        <div
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => {
            stopCamera();
            onClose();
          }}
        />

        <div
          className="relative z-10 w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="দোকানের QR ও স্ক্যানার সেন্টার"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0 bg-slate-50/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {settings.storeName} — QR কোড ও স্ক্যানার
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  দোকানের QR পোস্টার, পণ্যের QR ট্যাগ ও অর্ডার/TrxID রশিদ প্রিন্ট এবং স্ক্যান করুন
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="w-9 h-9 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
              aria-label="বন্ধ করুন"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab Bar */}
          <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 bg-white flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {[
              { id: 'shop' as QrStudioTab, label: 'দোকানের QR', icon: Store },
              { id: 'product' as QrStudioTab, label: 'পণ্যের QR ট্যাগ', icon: Tag },
              {
                id: 'receipt' as QrStudioTab,
                label: 'TrxID ও রশিদ QR',
                icon: ReceiptText,
              },
              {
                id: 'scanner' as QrStudioTab,
                label: 'ক্যামেরা স্ক্যানার',
                icon: ScanLine,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6">
            {/* TAB 1: Shop QR Poster */}
            {activeTab === 'shop' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                {/* Preview Poster */}
                <div className="rounded-2xl bg-[#063b30] p-5 shadow-md">
                  <div className="bg-white rounded-xl p-6 text-center space-y-3">
                    <div className="flex items-center justify-center gap-2">
                      <img
                        src={
                          settings.logoUrl === '/kalyxbd-logo.png'
                            ? '/kalyxbd-logo.png'
                            : settings.logoUrl || '/pwa-192x192.png'
                        }
                        alt={settings.storeName}
                        className="h-9 w-auto object-contain"
                      />
                    </div>
                    <p className="text-xs font-semibold text-slate-600">
                      স্ক্যান করে সরাসরি শপিং করুন
                    </p>
                    <div className="inline-flex p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200/80">
                      {shopQrUrl ? (
                        <img
                          src={shopQrUrl}
                          alt="KalyxBD দোকান QR কোড"
                          className="w-48 h-48 sm:w-52 sm:h-52 object-contain"
                        />
                      ) : (
                        <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                          QR তৈরি হচ্ছে...
                        </div>
                      )}
                    </div>
                    <p className="text-xs font-mono font-bold text-emerald-800 break-all">
                      {baseUrl.replace(/^https?:\/\//, '')}
                    </p>
                    {(settings.supportPhone || settings.whatsappNumber) && (
                      <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 tabular-nums">
                        হেল্পলাইন:{' '}
                        {settings.supportPhone || `+${settings.whatsappNumber}`}
                      </p>
                    )}
                  </div>
                </div>

                {/* Controls */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      প্রিন্ট করার জন্য দোকানের QR পোস্টার
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      এই QR কোডটি দোকানের কাউন্টার, ভিজিটিং কার্ড, প্যাকেট বা ব্যানারে প্রিন্ট করে লাগাতে পারবেন। যেকোনো ফোন দিয়ে স্ক্যান করলেই সরাসরি <strong>{settings.storeName}</strong> খুলে যাবে।
                    </p>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700">
                      কোন ঠিকানার QR হবে?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setUrlSource('live')}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                          urlSource === 'live'
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        লাইভ সাইট (Vercel)
                      </button>
                      <button
                        type="button"
                        onClick={() => setUrlSource('current')}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                          urlSource === 'current'
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        বর্তমান লিংক
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={handlePrintShopPoster}
                      disabled={!shopQrUrl}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-bold rounded-xl cursor-pointer transition-colors"
                    >
                      <Printer className="w-4 h-4" />
                      <span>পোস্টার প্রিন্ট করুন</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadShopPosterPng()}
                      disabled={!shopQrUrl}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-bold rounded-xl cursor-pointer transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>PNG ডাউনলোড</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: Product QR Tags */}
            {activeTab === 'product' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5 space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="পণ্যের নাম বা আইডি খুঁজুন..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                    />
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
                    {filteredProducts.map((p) => {
                      const active = selectedProduct?.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setSelectedProductId(p.id)}
                          className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            active ? 'bg-emerald-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {p.name}
                            </p>
                            <p className="text-[11px] text-slate-500 tabular-nums">
                              {formatBDT(p.price)} · {p.id.slice(0, 14)}
                            </p>
                          </div>
                          {active && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="md:col-span-7 flex flex-col items-center justify-center gap-4">
                  {selectedProduct ? (
                    <>
                      {/* Printable Label Preview */}
                      <div className="w-full max-w-sm border-2 border-dashed border-slate-300 rounded-2xl p-5 bg-white text-center space-y-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                          {settings.storeName} · PRODUCT TAG
                        </p>
                        <h4 className="text-base font-bold text-slate-900 line-clamp-2">
                          {selectedProduct.name}
                        </h4>
                        <div className="flex items-baseline justify-center gap-2">
                          <span className="text-2xl font-extrabold text-emerald-700 tabular-nums">
                            {formatBDT(selectedProduct.price)}
                          </span>
                          {selectedProduct.originalPrice &&
                            selectedProduct.originalPrice >
                              selectedProduct.price && (
                              <span className="text-xs text-slate-400 line-through tabular-nums">
                                {formatBDT(selectedProduct.originalPrice)}
                              </span>
                            )}
                        </div>
                        <div className="inline-flex p-2 bg-white border border-slate-200 rounded-xl">
                          {activeProductQr ? (
                            <img
                              src={activeProductQr}
                              alt={selectedProduct.name}
                              className="w-40 h-40 object-contain"
                            />
                          ) : (
                            <div className="w-40 h-40 flex items-center justify-center text-xs text-slate-400">
                              QR তৈরি হচ্ছে...
                            </div>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          সাইজ/ভ্যারিয়েন্ট: {selectedProduct.variants.join(', ')}
                        </p>
                        <p className="text-[10px] font-mono text-slate-400 truncate">
                          ID: {selectedProduct.id}
                        </p>
                      </div>

                      <div className="flex flex-wrap justify-center gap-2.5 w-full">
                        <button
                          type="button"
                          onClick={() => void handlePrintSingleProduct()}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                          <span>এই পণ্যের QR প্রিন্ট</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (activeProductQr) {
                              downloadDataUrl(
                                activeProductQr,
                                `${selectedProduct.id}-qr.png`
                              );
                              onToast('পণ্যের QR PNG ডাউনলোড হয়েছে!');
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>PNG ডাউনলোড</span>
                        </button>
                        <button
                          type="button"
                          disabled={generatingAll}
                          onClick={() => void handlePrintAllProductsSheet()}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-slate-300 hover:border-emerald-600 text-slate-800 text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60"
                        >
                          <Printer className="w-4 h-4 text-emerald-700" />
                          <span>
                            {generatingAll
                              ? 'তৈরি হচ্ছে...'
                              : 'সব পণ্যের শিট প্রিন্ট'}
                          </span>
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 text-center break-all">
                        স্ক্যান লিংক: {activeProductUrl}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-500 py-10">
                      কোনো পণ্য পাওয়া যায়নি।
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: Order & TrxID QR Receipt */}
            {activeTab === 'receipt' && (
              <div className="space-y-5">
                {initialOrder ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    <div className="border-2 border-dashed border-slate-300 rounded-2xl p-5 bg-white space-y-3">
                      <div className="text-center border-b border-slate-200 pb-3">
                        <p className="text-lg font-extrabold text-emerald-800">
                          {settings.storeName}
                        </p>
                        <p className="text-xs font-semibold text-slate-600">
                          অর্ডার ও TrxID ভেরিফিকেশন রশিদ
                        </p>
                        <p className="text-xs font-mono font-bold text-slate-900 mt-1">
                          {formatOrderRef(initialOrder.id)}
                        </p>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">ক্রেতা:</span>
                          <span className="font-bold text-slate-900">
                            {initialOrder.customerName}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">মোবাইল:</span>
                          <span className="font-mono text-slate-800">
                            {initialOrder.customerPhone}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">পেমেন্ট:</span>
                          <span className="font-bold text-slate-900">
                            {paymentMethodLabelBn(initialOrder.paymentMethod)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                          <span className="font-semibold text-emerald-900">
                            TrxID:
                          </span>
                          <span className="font-mono font-extrabold text-emerald-900">
                            {initialOrder.paymentTrxId || 'COD (নগদ)'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">মোট বিল:</span>
                          <span className="font-extrabold text-emerald-700 tabular-nums">
                            {formatBDT(initialOrder.total)}
                          </span>
                        </div>
                        {initialOrder.deliveryOtp && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">ডেলিভারি OTP:</span>
                            <span className="font-mono font-bold text-amber-800">
                              {initialOrder.deliveryOtp}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="text-center pt-2 border-t border-slate-100">
                        {receiptQrUrl && (
                          <img
                            src={receiptQrUrl}
                            alt="Order TrxID QR"
                            className="w-40 h-40 mx-auto object-contain border border-slate-200 rounded-lg p-1"
                          />
                        )}
                        <p className="text-[10px] text-slate-500 mt-1.5">
                          প্যাকেটে লাগান — স্ক্যান করলেই অর্ডার ও TrxID যাচাই হবে
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h3 className="text-lg font-bold text-slate-900">
                        অর্ডার ও TrxID রশিদ প্রিন্ট
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        পার্সেল প্যাকেটে লাগানোর জন্য অথবা ক্রেতাকে পাঠানোর জন্য এই QR রশিদটি প্রিন্ট বা PNG ডাউনলোড করুন। আমাদের ক্যামেরা স্ক্যানার দিয়ে স্ক্যান করলেই সাথে সাথে অর্ডার নম্বর ও TrxID যাচাই হবে।
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <button
                          type="button"
                          onClick={handlePrintReceipt}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                          <span>রশিদ প্রিন্ট করুন</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadReceiptPng()}
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold rounded-xl cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>PNG ডাউনলোড</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-center space-y-2">
                    <ReceiptText className="w-8 h-8 text-emerald-700 mx-auto" />
                    <p className="text-sm font-bold text-slate-900">
                      নির্দিষ্ট অর্ডারের রশিদ প্রিন্ট করতে “আমার অর্ডার” / “অ্যাডমিন প্যানেল → অর্ডারসমূহ” থেকে যেকোনো অর্ডারের “QR ও TrxID প্রিন্ট” বাটনে ক্লিক করুন।
                    </p>
                  </div>
                )}

                {/* Quick manual TrxID QR generator */}
                <div className="border-t border-slate-200 pt-5 space-y-3">
                  <h4 className="text-sm font-bold text-slate-900">
                    তাৎক্ষণিক যেকোনো TrxID-এর QR স্টিকার বানান
                  </h4>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      maxLength={60}
                      value={customTrxCode}
                      onChange={(e) => setCustomTrxCode(e.target.value)}
                      placeholder="যেমন: BL93K28X7Q বা অর্ডার নম্বর"
                      className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                    />
                    <button
                      type="button"
                      disabled={!customTrxQrUrl}
                      onClick={handlePrintCustomTrxSticker}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-4 h-4" />
                      <span>TrxID QR প্রিন্ট</span>
                    </button>
                  </div>
                  {customTrxQrUrl && (
                    <div className="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <img
                        src={customTrxQrUrl}
                        alt="Custom TrxID QR"
                        className="w-24 h-24 rounded-lg bg-white p-1 border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0 space-y-1.5">
                        <p className="text-xs font-bold text-slate-900 font-mono truncate">
                          TrxID: {customTrxCode.trim()}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            downloadDataUrl(
                              customTrxQrUrl,
                              `trx-${customTrxCode.trim()}.png`
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-300 hover:border-emerald-600 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PNG ডাউনলোড</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: Built-in Camera & Image QR Scanner */}
            {activeTab === 'scanner' && (
              <div className="space-y-4">
                <div className="relative rounded-2xl bg-slate-900 overflow-hidden aspect-video max-h-[320px] w-full flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${
                      cameraActive ? 'block' : 'hidden'
                    }`}
                  />
                  <canvas ref={canvasRef} className="hidden" />

                  {cameraActive && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-48 h-48 border-2 border-emerald-400 rounded-2xl shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
                    </div>
                  )}

                  {!cameraActive && (
                    <div className="text-center p-6 space-y-2 text-slate-300">
                      <Camera className="w-10 h-10 mx-auto text-emerald-400" />
                      <p className="text-sm font-semibold text-white">
                        দোকান, পণ্য বা অর্ডার/TrxID QR স্ক্যান করুন
                      </p>
                      <p className="text-xs text-slate-400">
                        ক্যামেরা চালু করুন অথবা নিচ থেকে QR ছবির ফাইল আপলোড করুন
                      </p>
                    </div>
                  )}
                </div>

                {cameraError && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                    {cameraError}
                  </p>
                )}

                <div className="flex flex-wrap gap-2.5">
                  {cameraActive ? (
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-xl cursor-pointer"
                    >
                      <CameraOff className="w-4 h-4" />
                      <span>ক্যামেরা বন্ধ করুন</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startCameraScanner()}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>ক্যামেরা স্ক্যানার চালু করুন</span>
                    </button>
                  )}

                  <input
                    ref={uploadScanRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleScanImageUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => uploadScanRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-slate-300 hover:border-emerald-600 text-slate-800 text-sm font-bold rounded-xl cursor-pointer"
                  >
                    <ImageUp className="w-4 h-4 text-emerald-700" />
                    <span>QR ছবি আপলোড</span>
                  </button>
                </div>

                {/* Manual fallback */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (manualInput.trim()) {
                      handleDecodedRaw(manualInput);
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="অথবা পণ্যের আইডি / অর্ডার নম্বর (EC-XXXXXX) পেস্ট করুন"
                    className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-lg cursor-pointer hover:bg-emerald-600"
                  >
                    যাচাই করুন
                  </button>
                </form>

                {/* Scanned Result Card */}
                {scanResult && (
                  <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/70 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                      <CheckCircle2 className="w-5 h-5" />
                      <span>
                        {scanResult.type === 'product'
                          ? 'পণ্য পাওয়া গেছে!'
                          : scanResult.type === 'order'
                          ? 'অর্ডার / TrxID পাওয়া গেছে!'
                          : 'QR স্ক্যান সম্পন্ন হয়েছে'}
                      </span>
                    </div>

                    {scanResult.type === 'product' && scanResult.product && (
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-emerald-200">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {scanResult.product.name}
                          </p>
                          <p className="text-xs font-bold text-emerald-700 tabular-nums">
                            {formatBDT(scanResult.product.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectScannedProduct?.(scanResult.product!);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg cursor-pointer hover:bg-emerald-700"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>পণ্য দেখুন</span>
                        </button>
                      </div>
                    )}

                    {scanResult.type === 'order' && (
                      <div className="bg-white p-3 rounded-xl border border-emerald-200 space-y-1.5 text-xs">
                        {scanResult.orderRef && (
                          <p>
                            অর্ডার নম্বর:{' '}
                            <strong className="font-mono text-slate-900">
                              {scanResult.orderRef}
                            </strong>
                          </p>
                        )}
                        {scanResult.trxId && (
                          <p>
                            TrxID:{' '}
                            <strong className="font-mono text-emerald-800">
                              {scanResult.trxId}
                            </strong>
                          </p>
                        )}
                        {scanResult.amount && (
                          <p>
                            পরিমাণ:{' '}
                            <strong className="tabular-nums text-emerald-700">
                              {formatBDT(Number(scanResult.amount) || 0)}
                            </strong>
                          </p>
                        )}
                        {(isAdmin || onOpenOrderByRef) && scanResult.orderRef && (
                          <button
                            type="button"
                            onClick={() => {
                              onOpenOrderByRef?.(scanResult.orderRef!);
                              onClose();
                            }}
                            className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg cursor-pointer"
                          >
                            <ReceiptText className="w-3.5 h-3.5" />
                            <span>অর্ডার প্যানেলে খুঁজুন</span>
                          </button>
                        )}
                      </div>
                    )}

                    {(scanResult.type === 'store' || scanResult.type === 'url') &&
                      scanResult.safeUrl && (
                        <div className="bg-white p-3 rounded-xl border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-mono text-slate-700 break-all">
                            {scanResult.safeUrl}
                          </span>
                          <a
                            href={scanResult.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg"
                          >
                            <span>খুলুন</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}

                    {scanResult.type === 'text' && (
                      <p className="text-xs font-mono text-slate-800 bg-white p-3 rounded-xl border border-slate-200 break-all">
                        {scanResult.raw}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Print-Only Area Rendered via Portal */}
      {printPortalTarget &&
        printPayload &&
        createPortal(
          <div className="w-full text-slate-900 bg-white">
            {printPayload.kind === 'shop' && (
              <div className="min-h-[90vh] flex items-center justify-center p-6">
                <div className="w-full max-w-lg rounded-3xl border-[10px] border-[#063b30] p-10 text-center space-y-5 print-avoid-break">
                  <div className="flex justify-center">
                    <img
                      src={
                        settings.logoUrl === '/kalyxbd-logo.png'
                          ? '/kalyxbd-logo.png'
                          : settings.logoUrl || '/pwa-192x192.png'
                      }
                      alt={settings.storeName}
                      className="h-14 w-auto object-contain"
                    />
                  </div>
                  <p className="text-lg font-bold text-slate-700">
                    স্ক্যান করে অনলাইন শপ ভিজিট করুন
                  </p>
                  <div className="inline-block p-5 border-2 border-emerald-200 rounded-2xl bg-white">
                    <img
                      src={printPayload.qrDataUrl}
                      alt="Shop QR"
                      className="w-72 h-72 object-contain"
                    />
                  </div>
                  <p className="text-xl font-mono font-extrabold text-[#063b30]">
                    {printPayload.targetUrl.replace(/^https?:\/\//, '')}
                  </p>
                  <p className="text-sm text-slate-600 pt-3 border-t border-slate-200">
                    পোশাক ও আধুনিক ইলেকট্রনিক্স · সারা দেশে ডেলিভারি
                  </p>
                  {(settings.supportPhone || settings.whatsappNumber) && (
                    <p className="text-sm font-bold text-slate-800 tabular-nums">
                      কাস্টমার কেয়ার:{' '}
                      {settings.supportPhone || `+${settings.whatsappNumber}`}
                    </p>
                  )}
                </div>
              </div>
            )}

            {printPayload.kind === 'product' && (
              <div
                className={
                  printPayload.items.length === 1
                    ? 'flex items-center justify-center min-h-[70vh] p-6'
                    : 'grid grid-cols-3 gap-4 p-2'
                }
              >
                {printPayload.items.map(({ product, qrDataUrl }) => (
                  <div
                    key={product.id}
                    className={`border-2 border-dashed border-slate-400 rounded-xl bg-white text-center print-avoid-break ${
                      printPayload.items.length === 1
                        ? 'p-8 max-w-md w-full space-y-3'
                        : 'p-3 space-y-1.5'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-800">
                      {settings.storeName}
                    </p>
                    <p
                      className={`font-bold text-slate-900 ${
                        printPayload.items.length === 1
                          ? 'text-xl'
                          : 'text-xs line-clamp-2'
                      }`}
                    >
                      {product.name}
                    </p>
                    <p
                      className={`font-extrabold text-emerald-800 tabular-nums ${
                        printPayload.items.length === 1 ? 'text-3xl' : 'text-sm'
                      }`}
                    >
                      {formatBDT(product.price)}
                    </p>
                    <img
                      src={qrDataUrl}
                      alt={product.name}
                      className={`mx-auto object-contain ${
                        printPayload.items.length === 1 ? 'w-56 h-56' : 'w-28 h-28'
                      }`}
                    />
                    <p className="text-[9px] text-slate-500">
                      {product.variants.join(', ')}
                    </p>
                    <p className="text-[8px] font-mono text-slate-400 truncate">
                      {product.id}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {printPayload.kind === 'receipt' && (
              <div className="max-w-md mx-auto p-6 border-2 border-dashed border-slate-500 rounded-2xl space-y-3 print-avoid-break">
                <div className="text-center border-b-2 border-slate-900 pb-3">
                  <p className="text-2xl font-extrabold text-[#063b30]">
                    {settings.storeName}
                  </p>
                  <p className="text-xs font-semibold text-slate-600">
                    অর্ডার ও পেমেন্ট TrxID রশিদ
                  </p>
                  <p className="text-sm font-mono font-bold mt-1">
                    {formatOrderRef(printPayload.order.id)}
                  </p>
                </div>

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">ক্রেতা:</span>
                    <span className="font-bold">
                      {printPayload.order.customerName}
                    </span>
                  </div>
                  {printPayload.order.customerPhone && (
                    <div className="flex justify-between">
                      <span className="text-slate-600">মোবাইল:</span>
                      <span className="font-mono">
                        {printPayload.order.customerPhone}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-600">পেমেন্ট:</span>
                    <span className="font-bold">
                      {paymentMethodLabelBn(printPayload.order.paymentMethod)}
                    </span>
                  </div>
                  <div className="flex justify-between border border-slate-900 rounded px-2 py-1 font-mono font-extrabold">
                    <span>TrxID:</span>
                    <span>
                      {printPayload.order.paymentTrxId || 'COD (নগদ)'}
                    </span>
                  </div>
                  {printPayload.order.total > 0 && (
                    <div className="flex justify-between text-base font-extrabold pt-1">
                      <span>সর্বমোট বিল:</span>
                      <span className="tabular-nums">
                        {formatBDT(printPayload.order.total)}
                      </span>
                    </div>
                  )}
                  {printPayload.order.deliveryOtp && (
                    <div className="flex justify-between font-mono font-bold">
                      <span>ডেলিভারি OTP:</span>
                      <span>{printPayload.order.deliveryOtp}</span>
                    </div>
                  )}
                </div>

                {printPayload.order.itemsSummary && (
                  <div className="pt-2 border-t border-slate-300 text-xs whitespace-pre-line">
                    {printPayload.order.itemsSummary}
                  </div>
                )}

                <div className="text-center pt-3 border-t border-slate-300">
                  <img
                    src={printPayload.qrDataUrl}
                    alt="Receipt QR"
                    className="w-44 h-44 mx-auto object-contain"
                  />
                  <p className="text-[10px] text-slate-600 mt-1">
                    স্ক্যান করে অর্ডার ও TrxID যাচাই করুন
                  </p>
                </div>
              </div>
            )}
          </div>,
          printPortalTarget
        )}
    </>
  );
}
