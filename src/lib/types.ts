export type ProductCategory = 'clothing' | 'electronics';
export type CategoryFilter = 'all' | 'men' | 'women' | 'electronics';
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
  | 'kurti'
  | 'saree'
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
  stockQty?: number;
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
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankBranch?: string;
  supportPhone?: string;
  supportEmail?: string;
  facebookPageUrl?: string;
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
  stockQty?: number;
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
  PRODUCT_DESC_MAX: 5000,
  PRODUCT_PRICE_MAX: 10000000,
  STOCK_QTY_MAX: 1000000,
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
  BANK_NAME_MAX: 80,
  BANK_HOLDER_MAX: 100,
  BANK_ACCOUNT_MAX: 40,
  BANK_BRANCH_MAX: 100,
  SUPPORT_PHONE_MAX: 30,
  SUPPORT_EMAIL_MAX: 200,
  FACEBOOK_URL_MAX: 300,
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
  { key: 'ecohue', label: 'KalyxBD' },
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
      return 'KalyxBD';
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
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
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

export function isValidEmail(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length < 3 || trimmed.length > LIMITS.SUPPORT_EMAIL_MAX) return false;
  return /^[^\s@<>"'\r\n]+@[^\s@<>"'\r\n]+\.[^\s@<>"'\r\n]+$/.test(trimmed);
}

export function isValidPhone(val: string, minLen = 6, maxLen = 25): boolean {
  const trimmed = val.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) return false;
  return /^[+0-9\-\s]+$/.test(trimmed);
}

/** Rejects accidental full payment card numbers (13–19 digits) to keep checkout PCI-safe. */
export function looksLikeFullCardNumber(val: string): boolean {
  const digitsOnly = val.replace(/[\s\-]/g, '');
  return /^\d{13,19}$/.test(digitsOnly);
}

export function isValidUrlOrPath(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length > LIMITS.IMAGE_URL_MAX) return false;
  if (trimmed.length === 0) return true;
  if (/[\s<>"'\\]/.test(trimmed)) return false;
  if (trimmed.startsWith('/')) {
    // Reject protocol-relative paths like //evil.com
    return trimmed === '/' || !trimmed.startsWith('//');
  }
  return isValidExternalUrl(trimmed, LIMITS.IMAGE_URL_MAX);
}

export function isValidExternalUrl(val: string, maxLen: number = LIMITS.URL_MAX): boolean {
  const trimmed = val.trim();
  if (trimmed.length > maxLen) return false;
  if (trimmed.length === 0) return true;
  if (/[\s<>"'\\]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (!parsed.hostname) return false;
    if (parsed.username || parsed.password) return false;
    return true;
  } catch {
    return false;
  }
}

export function isValidFacebookUrl(val: string): boolean {
  const trimmed = val.trim();
  if (trimmed.length === 0) return true;
  if (trimmed.length > LIMITS.FACEBOOK_URL_MAX) return false;
  if (/[\s<>"'\\]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'facebook.com' ||
      host === 'www.facebook.com' ||
      host === 'm.facebook.com' ||
      host === 'web.facebook.com' ||
      host === 'fb.com' ||
      host === 'www.fb.com' ||
      host === 'fb.me'
    );
  } catch {
    return false;
  }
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

export const CARD_NETWORKS = [
  { key: 'Visa', label: 'Visa', sub: 'Credit / Debit' },
  { key: 'Mastercard', label: 'Mastercard', sub: 'Credit / Debit' },
  { key: 'AMEX', label: 'AMEX', sub: 'American Express' },
  { key: 'Nexus', label: 'DBBL Nexus', sub: 'ডাচ্-বাংলা দেশীয়' },
  { key: 'TakaPay', label: 'TakaPay', sub: 'দেশীয় কার্ড' },
  { key: 'Q-Cash', label: 'Q-Cash', sub: 'দেশীয় নেটওয়ার্ক' },
  { key: 'UnionPay', label: 'UnionPay', sub: 'Credit / Debit' },
  { key: 'Bank', label: 'অন্যান্য', sub: 'দেশীয় ব্যাংক কার্ড' },
] as const;

export const BD_BANKS = [
  { code: 'DBBL', label: 'ডাচ্-বাংলা ব্যাংক (DBBL)' },
  { code: 'BRAC', label: 'ব্র্যাক ব্যাংক (BRAC Bank)' },
  { code: 'City', label: 'সিটি ব্যাংক (The City Bank)' },
  { code: 'EBL', label: 'ইস্টার্ন ব্যাংক (EBL)' },
  { code: 'IBBL', label: 'ইসলামী ব্যাংক বাংলাদেশ (IBBL)' },
  { code: 'Sonali', label: 'সোনালী ব্যাংক' },
  { code: 'Rupali', label: 'রূপালী ব্যাংক' },
  { code: 'Janata', label: 'জনতা ব্যাংক' },
  { code: 'Agrani', label: 'অগ্রণী ব্যাংক' },
  { code: 'Pubali', label: 'পূবালী ব্যাংক' },
  { code: 'Prime', label: 'প্রাইম ব্যাংক' },
  { code: 'MTB', label: 'মিউচুয়াল ট্রাস্ট ব্যাংক (MTB)' },
  { code: 'UCB', label: 'ইউনাইটেড কমার্শিয়াল ব্যাংক (UCB)' },
  { code: 'BankAsia', label: 'ব্যাংক এশিয়া' },
  { code: 'Trust', label: 'ট্রাস্ট ব্যাংক' },
  { code: 'Dhaka', label: 'ঢাকা ব্যাংক' },
  { code: 'Southeast', label: 'সাউথইস্ট ব্যাংক' },
  { code: 'SCB', label: 'স্ট্যান্ডার্ড চার্টার্ড (SCB)' },
  { code: 'HSBC', label: 'HSBC বাংলাদেশ' },
  { code: 'ONE', label: 'ওয়ান ব্যাংক (ONE Bank)' },
  { code: 'AlArafah', label: 'আল-আরাফাহ ইসলামী ব্যাংক' },
  { code: 'EXIM', label: 'এক্সিম ব্যাংক' },
  { code: 'AB', label: 'এবি ব্যাংক (AB Bank)' },
  { code: 'Premier', label: 'প্রিমিয়ার ব্যাংক' },
  { code: 'Jamuna', label: 'যমুনা ব্যাংক' },
  { code: 'NCC', label: 'এনসিসি ব্যাংক (NCC)' },
  { code: 'Mercantile', label: 'মার্কেন্টাইল ব্যাংক' },
  { code: 'Modhumoti', label: 'মধুমতি ব্যাংক' },
  { code: 'Other', label: 'অন্যান্য দেশীয় ব্যাংক' },
] as const;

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
      return 'ব্যাংক কার্ড (Visa / দেশীয়)';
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
  const raw = ((originalPrice - price) / originalPrice) * 100;
  const rounded = Math.round(raw * 10) / 10;
  return Math.min(99.9, Math.max(0.1, rounded));
}

export function formatBDT(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

const LEGACY_TO_HANGING_STUDIO: Record<string, string> = {
  // Legacy flatlay studio → transparent hanging cutout PNG
  '/src/assets/images/product_cotton_tshirt_1797784962726.jpg':
    '/assets/cutouts/hanging_tshirt_front.png',
  '/src/assets/images/product_denim_jacket_1797784964720.jpg':
    '/assets/cutouts/hanging_jacket_front.png',
  '/src/assets/images/product_cotton_panjabi_1797784962612.jpg':
    '/assets/cutouts/hanging_panjabi_front.png',
  '/src/assets/images/hoodie_studio_1798089497505.jpg':
    '/assets/cutouts/hanging_hoodie_front.png',
  '/src/assets/images/formal_shirt_studio_1798089496464.jpg':
    '/assets/cutouts/hanging_formal_front.png',
  '/src/assets/images/polo_shirt_studio_1798089495774.jpg':
    '/assets/cutouts/hanging_polo_front.png',
  // Raw hanging JPG fronts → transparent cutout PNGs
  '/src/assets/images/hanging_polo_front_1798099961790.jpg':
    '/assets/cutouts/hanging_polo_front.png',
  '/src/assets/images/hanging_tshirt_studio_1798097982976.jpg':
    '/assets/cutouts/hanging_tshirt_front.png',
  '/src/assets/images/hanging_jacket_studio_1798097983416.jpg':
    '/assets/cutouts/hanging_jacket_front.png',
  '/src/assets/images/hanging_panjabi_studio_1798097982901.jpg':
    '/assets/cutouts/hanging_panjabi_front.png',
  '/src/assets/images/hanging_hoodie_studio_1798097985341.jpg':
    '/assets/cutouts/hanging_hoodie_front.png',
  '/src/assets/images/hanging_formal_shirt_studio_1798097983400.jpg':
    '/assets/cutouts/hanging_formal_front.png',
  // Raw hanging JPG backs → transparent cutout PNGs
  '/src/assets/images/hanging_tshirt_back_1798099044799.jpg':
    '/assets/cutouts/hanging_tshirt_back.png',
  '/src/assets/images/hanging_jacket_back_1798099044175.jpg':
    '/assets/cutouts/hanging_jacket_back.png',
  '/src/assets/images/hanging_panjabi_back_1798099041489.jpg':
    '/assets/cutouts/hanging_panjabi_back.png',
  '/src/assets/images/hanging_hoodie_back_1798099046257.jpg':
    '/assets/cutouts/hanging_hoodie_back.png',
  '/src/assets/images/hanging_formal_shirt_back_1798099047200.jpg':
    '/assets/cutouts/hanging_formal_back.png',
  '/src/assets/images/hanging_polo_back_1798099961546.jpg':
    '/assets/cutouts/hanging_polo_back.png',
  // Raw women's model JPGs → transparent cutout PNGs
  '/src/assets/images/womens_model_kurti_studio_1798097984418.jpg':
    '/assets/cutouts/womens_kurti_front.png',
  '/src/assets/images/womens_model_crimson_saree_1798098535232.jpg':
    '/assets/cutouts/womens_crimson_saree_front.png',
  '/src/assets/images/womens_model_crimson_back_1798099044315.jpg':
    '/assets/cutouts/womens_crimson_saree_back.png',
  '/src/assets/images/womens_model_royalblue_saree_1798098536218.jpg':
    '/assets/cutouts/womens_royalblue_saree_front.png',
  '/src/assets/images/womens_model_mustard_saree_1798098537048.jpg':
    '/assets/cutouts/womens_mustard_saree_front.png',
  '/src/assets/images/womens_model_teal_saree_1798098536566.jpg':
    '/assets/cutouts/womens_teal_saree_front.png',
  '/src/assets/images/womens_model_purple_saree_1798098535791.jpg':
    '/assets/cutouts/womens_purple_saree_front.png',
  '/src/assets/images/womens_model_pink_threepiece_1798100391476.jpg':
    '/assets/cutouts/womens_pink_threepiece_front.png',
  '/src/assets/images/womens_model_maroon_anarkali_1798100392313.jpg':
    '/assets/cutouts/womens_maroon_anarkali_front.png',
  '/src/assets/images/womens_model_sage_abaya_1798100393031.jpg':
    '/assets/cutouts/womens_lavender_abaya_front.png',
  '/src/assets/images/womens_model_coral_kurti_1798100392544.jpg':
    '/assets/cutouts/womens_coral_kurti_front.png',
  '/src/assets/images/womens_model_champagne_lehenga_1798100393737.jpg':
    '/assets/cutouts/womens_champagne_lehenga_front.png',
};

const STUDIO_BACK_VIEW_MAP: Record<string, string> = {
  '/assets/cutouts/hanging_tshirt_front.png':
    '/assets/cutouts/hanging_tshirt_back.png',
  '/assets/cutouts/hanging_jacket_front.png':
    '/assets/cutouts/hanging_jacket_back.png',
  '/assets/cutouts/hanging_panjabi_front.png':
    '/assets/cutouts/hanging_panjabi_back.png',
  '/assets/cutouts/hanging_hoodie_front.png':
    '/assets/cutouts/hanging_hoodie_back.png',
  '/assets/cutouts/hanging_formal_front.png':
    '/assets/cutouts/hanging_formal_back.png',
  '/assets/cutouts/hanging_polo_front.png':
    '/assets/cutouts/hanging_polo_back.png',
  '/assets/cutouts/womens_crimson_saree_front.png':
    '/assets/cutouts/womens_crimson_saree_back.png',
};

export function resolveHangingDisplayUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  return LEGACY_TO_HANGING_STUDIO[trimmed] || trimmed;
}

export function resolveBackViewUrl(url?: string): string | null {
  if (!url) return null;
  const resolved = resolveHangingDisplayUrl(url);
  return STUDIO_BACK_VIEW_MAP[resolved] || null;
}

export function isCutoutPngUrl(url?: string): boolean {
  if (!url) return false;
  return /^\/assets\/cutouts\/[a-z0-9_]+\.png$/i.test(url.trim());
}

export function isHangingCutoutUrl(url?: string): boolean {
  if (!url) return false;
  return (
    /^\/assets\/cutouts\/hanging_[a-z0-9_]+\.png$/i.test(url.trim()) ||
    /\/hanging_[a-z0-9_]+_studio_\d+\.jpg$/i.test(url.trim())
  );
}

export function isModelStudioUrl(url?: string): boolean {
  if (!url) return false;
  return (
    /^\/assets\/cutouts\/womens_[a-z0-9_]+\.png$/i.test(url.trim()) ||
    /\/womens_model_[a-z0-9_]+_\d+\.jpg$/i.test(url.trim())
  );
}

export function isWomensClothing(
  product: Pick<Product, 'category' | 'iconKey' | 'name' | 'description'>
): boolean {
  if (product.category !== 'clothing') return false;
  if (product.iconKey === 'kurti' || product.iconKey === 'saree') return true;
  const hay = `${product.name} ${product.description}`.toLowerCase();
  return /মেয়ে|নারী|মহিলা|কুর্তি|কামিজ|শাড়ি|শাড়ি|থ্রি.?পিস|সালোয়ার|ওড়না|লেহেঙ্গা|আবায়া|বোরকা|হিজাব|women|ladies|girl|kurti|kameez|saree|three.?piece|lehenga|abaya|hijab|dress/.test(
    hay
  );
}
