import type { IconKey, Product, StoreSettings } from '../lib/types';

export const DEFAULT_LOGO_URL = '/pwa-192x192.png';
export const HERO_IMAGE_URL = '/src/assets/images/hero_ecohue_showcase_1797784962896.jpg';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'Ecohue',
  storeTagline: 'পোশাক ও ইলেকট্রনিক্স — Eco-Friendly Clothing & Electronics',
  logoUrl: DEFAULT_LOGO_URL,
  whatsappNumber: '8801700000000',
  deliveryInsideDhaka: 60,
  deliveryOutsideDhaka: 120,
  paymentNumber: '01700000000',
  bankName: '',
  bankAccountName: '',
  bankAccountNumber: '',
  bankBranch: '',
  supportPhone: '',
  supportEmail: '',
  forwardEmail: '',
  supplierWhatsapp: '',
  amazonAffiliateTag: '',
};

export interface StudioPhotoOption {
  label: string;
  url: string;
  category: 'clothing' | 'electronics';
}

export const STUDIO_PHOTO_GALLERY: StudioPhotoOption[] = [
  {
    label: 'কটন টি-শার্ট',
    url: '/src/assets/images/product_cotton_tshirt_1797784962726.jpg',
    category: 'clothing',
  },
  {
    label: 'ডেনিম জ্যাকেট',
    url: '/src/assets/images/product_denim_jacket_1797784964720.jpg',
    category: 'clothing',
  },
  {
    label: 'কটন পাঞ্জাবি',
    url: '/src/assets/images/product_cotton_panjabi_1797784962612.jpg',
    category: 'clothing',
  },
  {
    label: 'ওয়্যারলেস ইয়ারবাডস',
    url: '/src/assets/images/product_wireless_earbuds_1797784963772.jpg',
    category: 'electronics',
  },
  {
    label: 'অ্যামোলেড স্মার্টওয়াচ',
    url: '/src/assets/images/product_smartwatch_amoled_1797784966017.jpg',
    category: 'electronics',
  },
  {
    label: 'Ecohue কালেকশন',
    url: HERO_IMAGE_URL,
    category: 'clothing',
  },
];

export const ICON_KEY_OPTIONS: { key: IconKey; label: string }[] = [
  { key: 'tshirt', label: 'টি-শার্ট' },
  { key: 'jacket', label: 'জ্যাকেট' },
  { key: 'panjabi', label: 'পাঞ্জাবি' },
  { key: 'formal', label: 'শার্ট' },
  { key: 'earbuds', label: 'ইয়ারবাডস' },
  { key: 'watch', label: 'স্মার্টওয়াচ' },
  { key: 'powerbank', label: 'পাওয়ার ব্যাংক' },
  { key: 'speaker', label: 'স্পিকার' },
];

export const STARTER_PRODUCTS: Product[] = [
  {
    id: 'starter-tshirt',
    name: 'প্রিমিয়াম কটন টি-শার্ট',
    category: 'clothing',
    price: 550,
    description: '১০০% আরামদায়ক অর্গানিক কটন ফ্যাব্রিক, প্রতিদিনের ব্যবহারের জন্য সেরা।',
    variants: ['M', 'L', 'XL'],
    imageUrl: '/src/assets/images/product_cotton_tshirt_1797784962726.jpg',
    iconKey: 'tshirt',
    inStock: true,
    ownerId: 'starter',
    isStarterPreview: true,
  },
  {
    id: 'starter-jacket',
    name: 'স্টাইলিশ ডেনিম জ্যাকেট',
    category: 'clothing',
    price: 1650,
    description: 'স্মার্ট ফিট ও মজবুত ডেনিম, যেকোনো মৌসুমের জন্য পারফেক্ট।',
    variants: ['M', 'L', 'XL'],
    imageUrl: '/src/assets/images/product_denim_jacket_1797784964720.jpg',
    iconKey: 'jacket',
    inStock: true,
    ownerId: 'starter',
    isStarterPreview: true,
  },
  {
    id: 'starter-panjabi',
    name: 'এক্সক্লুসিভ কটন পাঞ্জাবি',
    category: 'clothing',
    price: 1250,
    description: 'উৎসব ও অনুষ্ঠানের জন্য আভিজাত্যপূর্ণ ও আরামদায়ক সুতির পাঞ্জাবি।',
    variants: ['38', '40', '42', '44'],
    imageUrl: '/src/assets/images/product_cotton_panjabi_1797784962612.jpg',
    iconKey: 'panjabi',
    inStock: true,
    ownerId: 'starter',
    isStarterPreview: true,
  },
  {
    id: 'starter-earbuds',
    name: 'প্রো-সাউন্ড ওয়্যারলেস ইয়ারবাডস',
    category: 'electronics',
    price: 1450,
    description: 'ব্লুটুথ ৫.৩, নয়েজ ক্যান্সেলেশন ও ২৪ ঘণ্টা ব্যাটারি ব্যাকআপ।',
    variants: ['Black', 'White'],
    imageUrl: '/src/assets/images/product_wireless_earbuds_1797784963772.jpg',
    iconKey: 'earbuds',
    inStock: true,
    ownerId: 'starter',
    isStarterPreview: true,
  },
  {
    id: 'starter-smartwatch',
    name: 'অ্যামোলেড স্মার্টওয়াচ X5',
    category: 'electronics',
    price: 2600,
    description: 'কলিং ফিচার, হার্ট-রেট মনিটর ও ওয়াটারপ্রুফ অ্যালুমিনিয়াম ডিজাইন।',
    variants: ['Black', 'Silver'],
    imageUrl: '/src/assets/images/product_smartwatch_amoled_1797784966017.jpg',
    iconKey: 'watch',
    inStock: true,
    ownerId: 'starter',
    isStarterPreview: true,
  },
  {
    id: 'starter-formal',
    name: 'ক্যাজুয়াল ফরমাল শার্ট',
    category: 'clothing',
    price: 890,
    description: 'অফিস ও ক্যাজুয়াল আড্ডার জন্য নিখুঁত ফিটিং ব্রিথেবল কটন শার্ট।',
    variants: ['S', 'M', 'L', 'XL'],
    imageUrl: '',
    iconKey: 'formal',
    inStock: true,
    ownerId: 'starter',
    isStarterPreview: true,
  },
  {
    id: 'starter-powerbank',
    name: '২০,০০০ mAh ফাস্ট পাওয়ার ব্যাংক',
    category: 'electronics',
    price: 1850,
    description: '২২.৫ ওয়াট ফাস্ট চার্জিং সাপোর্ট, ডুয়াল ইউএসবি ও টাইপ-সি আউটপুট।',
    variants: ['Black'],
    imageUrl: '',
    iconKey: 'powerbank',
    inStock: true,
    ownerId: 'starter',
    isStarterPreview: true,
  },
  {
    id: 'starter-speaker',
    name: 'মিনি ব্লুটুথ স্পিকার',
    category: 'electronics',
    price: 1100,
    description: 'হাই-বেস ক্রিস্টাল ক্লিয়ার সাউন্ড, হালকা ও সহজে বহনযোগ্য।',
    variants: ['Blue', 'Black'],
    imageUrl: '',
    iconKey: 'speaker',
    inStock: true,
    ownerId: 'starter',
    isStarterPreview: true,
  },
];
