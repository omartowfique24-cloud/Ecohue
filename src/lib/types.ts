export type ProductCategory = 'clothing' | 'electronics';
export type CategoryFilter = 'all' | ProductCategory;
export type SaleMode = 'dropship' | 'affiliate';
export type SourcePlatform = 'ecohue' | 'amazon' | 'daraz' | 'alibaba' | 'other';
export type SourceFilter = 'all' | SourcePlatform;
export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
export type DeliveryArea = 'inside_dhaka' | 'outside_dhaka';
export type PaymentMethod = 'COD' | 'bKash' | 'Nagad' | 'Rocket' | 'Card';

export type IconKey =
  | 'tshirt'
  | 'jacket'
  | 'panjabi'
  | 'formal'
  | 'earbuds'
  | 'watch'
  | 'powerbank'
  | 'speaker';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  saleMode?: SaleMode;
  price: number;
  originalPrice?: number;
  description: string;
  variants: string[];
  imageUrl: string;
  galleryUrls?: string[];
  galleryImageIds?: string[];
  galleryImages?: string[];
  iconKey?: IconKey;
  sourcePlatform?: SourcePlatform;
  sourceUrl?: string;
  brandName?: string;
  inStock: boolean;
  ownerId: string;
  isStarterPreview?: boolean;
}

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  whatsappNumber: string;
  deliveryInsideDhaka: number;
  deliveryOutsideDhaka: number;
  paymentNumber?: string;
  supportPhone?: string;
  supportEmail?: string;
  forwardEmail?: string;
  supplierWhatsapp?: string;
  amazonAffiliateTag?: string;
}

export interface UserAccountRecord {
  id: string;
  displayName: string;
  email: string;
  photoURL?: string;
  createdAtMs: number;
  lastLoginAtMs: number;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  variant: string;
  price: number;
  qty: number;
  imageUrl: string;
  category: ProductCategory;
  sourcePlatform?: SourcePlatform;
}

export interface OrderRecord {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryArea: DeliveryArea;
  deliveryCharge: number;
  deliveryAddress: string;
  paymentMethod: PaymentMethod;
  paymentTrxId?: string;
  paymentSender?: string;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  total: number;
  status: OrderStatus;
  fulfillmentPartner?: string;
  supplierOrderId?: string;
  courierName?: string;
  trackingCode?: string;
  trackingUrl?: string;
  currentLocation?: string;
  supplierDispatched?: boolean;
  deliveryOtp?: string;
  otpVerified?: boolean;
  userId: string;
  createdAtMs: number;
}

// Validation limits synced verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  PRODUCT_NAME_MAX: 120,
  PRODUCT_DESC_MAX: 600,
  PRODUCT_PRICE_MAX: 10000000,
  PRODUCT_VARIANTS_MIN: 1,
  PRODUCT_VARIANTS_MAX: 10,
  VARIANT_LABEL_MAX: 40,
  BRAND_NAME_MAX: 80,
  URL_MAX: 500,
  IMAGE_URL_MAX: 1500,
  PRODUCT_GALLERY_MAX: 4,
  STORE_NAME_MAX: 80,
  STORE_TAGLINE_MAX: 180,
  WHATSAPP_MIN: 6,
  WHATSAPP_MAX: 20,
  DELIVERY_CHARGE_MAX: 5000,
  PAYMENT_NUMBER_MAX: 30,
  SUPPORT_PHONE_MAX: 30,
  SUPPORT_EMAIL_MAX: 200,
  FORWARD_EMAIL_MAX: 200,
  SUPPLIER_WA_MAX: 20,
  AFFILIATE_TAG_MAX: 60,
  PAYMENT_TRX_MIN: 4,
  PAYMENT_TRX_MAX: 60,
  PAYMENT_SENDER_MAX: 30,
  CUSTOMER_NAME_MAX: 100,
  CUSTOMER_PHONE_MIN: 6,
  CUSTOMER_PHONE_MAX: 25,
  ADDRESS_MIN: 4,
  ADDRESS_MAX: 400,
  ITEMS_SUMMARY_MAX: 2000,
  FULFILLMENT_PARTNER_MAX: 120,
  SUPPLIER_ORDER_ID_MAX: 80,
  COURIER_NAME_MAX: 80,
  TRACKING_CODE_MAX: 80,
  CURRENT_LOCATION_MAX: 160,
} as const;

export const WHATSAPP_PATTERN = /^[0-9]+$/;

export const SOURCE_PLATFORMS: { key: SourcePlatform; label: string }[] = [
  { key: 'ecohue', label: 'Ecohue' },
  { key: 'amazon', label: 'Amazon' },
  { key: 'daraz', label: 'Daraz' },
  { key: 'alibaba', label: 'Alibaba' },
  { key: 'other', label: 'অন্যান্য ব্র্যান্ড' },
];

export function platformLabel(platform?: SourcePlatform): string {
  switch (platform) {
    case 'amazon':
      return 'Amazon';
    case 'daraz':
      return 'Daraz';
    case 'alibaba':
      return 'Alibaba';
    case 'other':
      return 'পার্টনার ব্র্যান্ড';
    default:
      return 'Ecohue';
  }
}

export function detectPlatformFromUrl(url: string): SourcePlatform {
  const lower = url.trim().toLowerCase();
  if (
    lower.includes('amazon.') ||
    lower.includes('amzn.') ||
    lower.includes('a.co/')
  ) {
    return 'amazon';
  }
  if (lower.includes('daraz.') || lower.includes('s.daraz.')) return 'daraz';
  if (
    lower.includes('alibaba.') ||
    lower.includes('aliexpress.') ||
    lower.includes('ali.pub')
  ) {
    return 'alibaba';
  }
  if (lower.startsWith('http://') || lower.startsWith('https://')) return 'other';
  return 'ecohue';
}

export function extractTitleHintFromUrl(url: string): string {
  try {
    const parsed = new URL(url.trim());
    const segments = parsed.pathname
      .split('/')
      .filter((s) => s.length > 3 && !s.startsWith('dp') && !s.startsWith('product-detail'));
    const best = segments
      .map((s) => s.replace(/\.html?$/i, '').replace(/[-_]+/g, ' ').trim())
      .find((s) => s.split(' ').length >= 2 && !/^[A-Z0-9]{8,}$/.test(s));
    if (!best) return '';
    return best
      .split(' ')
      .slice(0, 10)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')
      .slice(0, LIMITS.PRODUCT_NAME_MAX);
  } catch {
    return '';
  }
}

/**
 * Remove marketplace share boilerplate (e.g., "I found this great deal on Daraz! Check it out!")
 * and raw URLs from product descriptions both on save and on display.
 */
export function sanitizeProductDescription(raw: string): string {
  if (!raw) return '';
  let text = raw
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/i found this great deal on [a-z0-9\s]+!\s*(check it out!)?/gi, ' ')
    .replace(/check (this|it) out on [a-z0-9\s]+!?/gi, ' ')
    .replace(/shop now on [a-z0-9\s]+!?/gi, ' ')
    .replace(/^\s*(product\s*name|title)\s*:\s*/gim, '')
    .replace(/product\s*price\s*:\s*[^\n|]+/gi, ' ')
    .replace(/share\s*link\s*:\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Drop leftover leading/trailing punctuation separators
  text = text.replace(/^[\s|•\-–—:]+|[\s|•\-–—:]+$/g, '').trim();
  return text.slice(0, LIMITS.PRODUCT_DESC_MAX);
}

/**
 * Parse a pasted marketplace share snippet (Daraz, Amazon, Alibaba) into clean URL,
 * optional product title, and optional price.
 */
export function parseSharedProductText(raw: string): {
  url: string;
  titleHint: string;
  priceHint: string;
} {
  const urlMatch = raw.match(/https?:\/\/[^\s"'<>]+/i);
  const url = urlMatch ? urlMatch[0].replace(/[),.;]+$/, '') : raw.trim();

  let titleHint = '';
  const nameLineMatch = raw.match(/product\s*name\s*:\s*([^\n\r]+)/i);
  if (nameLineMatch) {
    titleHint = nameLineMatch[1]
      .split(/\s*\|\s*/)[0]
      .replace(/https?:\/\/\S+/gi, '')
      .trim()
      .slice(0, LIMITS.PRODUCT_NAME_MAX);
  }
  if (!titleHint && (url.startsWith('http://') || url.startsWith('https://'))) {
    titleHint = extractTitleHintFromUrl(url);
  }

  let priceHint = '';
  const priceMatch = raw.match(/(?:price|৳|bdt|tk\.?)\s*[:.]?\s*৳?\s*([0-9][0-9,]{1,8})/i);
  if (priceMatch) {
    priceHint = priceMatch[1].replace(/,/g, '');
  }

  return { url, titleHint, priceHint };
}

export function isValidUrlOrPath(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length > LIMITS.IMAGE_URL_MAX) return false;
  if (trimmed.length === 0) return true;
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

export function isValidExternalUrl(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length > LIMITS.URL_MAX) return false;
  if (trimmed.length === 0) return true;
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

export function categoryLabelBn(cat: ProductCategory): string {
  return cat === 'clothing' ? 'পোশাক' : 'ইলেকট্রনিক্স';
}

export function statusLabelBn(status: OrderStatus): string {
  switch (status) {
    case 'pending':
      return 'পেন্ডিং';
    case 'confirmed':
      return 'কনফার্মড';
    case 'shipped':
      return 'শিপড';
    case 'delivered':
      return 'ডেলিভারড';
    case 'cancelled':
      return 'বাতিল';
  }
}

export function paymentMethodLabelBn(method: PaymentMethod | string): string {
  switch (method) {
    case 'COD':
      return 'ক্যাশ অন ডেলিভারি (COD)';
    case 'bKash':
      return 'বিকাশ (bKash)';
    case 'Nagad':
      return 'নগদ (Nagad)';
    case 'Rocket':
      return 'রকেট (Rocket)';
    case 'Card':
      return 'কার্ড (Card)';
    default:
      return String(method);
  }
}

export function formatOrderRef(orderId: string): string {
  return `EC-${orderId.slice(0, 6).toUpperCase()}`;
}

export function normalizeBdPhoneForWa(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('01')) return `88${digits}`;
  return digits;
}

export function generateDeliveryOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

export function appendAmazonAffiliateTag(rawUrl: string, tag: string): string {
  const cleanUrl = rawUrl.trim();
  const cleanTag = tag.trim();
  if (!cleanUrl || !cleanTag) return cleanUrl;
  try {
    const parsed = new URL(cleanUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return cleanUrl;
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('amazon.')) return cleanUrl;
    parsed.searchParams.set('tag', cleanTag);
    return parsed.toString().slice(0, LIMITS.URL_MAX);
  } catch {
    return cleanUrl;
  }
}

export function getDiscountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || !Number.isFinite(originalPrice) || !Number.isFinite(price)) {
    return 0;
  }
  if (originalPrice <= price || originalPrice <= 0) return 0;
  return Math.min(99, Math.round(((originalPrice - price) / originalPrice) * 100));
}

export function formatBDT(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}
