import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Globe,
  LogOut,
  Package,
  Plus,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  DEFAULT_LOGO_URL,
  ICON_KEY_OPTIONS,
  STARTER_PRODUCTS,
  STUDIO_PHOTO_GALLERY,
} from '../data/starterProducts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  detectPlatformFromUrl,
  extractTitleHintFromUrl,
  formatBDT,
  isValidExternalUrl,
  isValidUrlOrPath,
  LIMITS,
  SOURCE_PLATFORMS,
  statusLabelBn,
  WHATSAPP_PATTERN,
  type IconKey,
  type OrderRecord,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type SourcePlatform,
  type StoreSettings,
} from '../lib/types';
import { ProductVisual } from './ProductVisual';

export type ManagerTab = 'product' | 'orders' | 'settings';

interface ProductManagerModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  editingProduct: Product | null;
  cloudProductCount: number;
  settings: StoreSettings;
  onProductsChanged: () => void;
  onSettingsSaved: (next: StoreSettings) => void;
  onToast: (message: string) => void;
  initialTab?: ManagerTab;
}

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
];

export function ProductManagerModal({
  open,
  onClose,
  user,
  isAdmin,
  authLoading,
  onSignIn,
  onSignOut,
  editingProduct,
  cloudProductCount,
  settings,
  onProductsChanged,
  onSettingsSaved,
  onToast,
  initialTab = 'orders',
}: ProductManagerModalProps) {
  const [activeTab, setActiveTab] = useState<ManagerTab>(
    isAdmin ? initialTab : 'orders'
  );

  // Product form state (Admin only)
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('clothing');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [variantsInput, setVariantsInput] = useState('M, L, XL');
  const [imageUrl, setImageUrl] = useState('');
  const [iconKey, setIconKey] = useState<IconKey>('tshirt');
  const [sourcePlatform, setSourcePlatform] = useState<SourcePlatform>('ecohue');
  const [sourceUrl, setSourceUrl] = useState('');
  const [brandName, setBrandName] = useState('');
  const [inStock, setInStock] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [productError, setProductError] = useState('');

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  // Settings form state (Admin only)
  const [storeName, setStoreName] = useState(settings.storeName);
  const [storeTagline, setStoreTagline] = useState(settings.storeTagline);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [insideDhaka, setInsideDhaka] = useState(
    String(settings.deliveryInsideDhaka)
  );
  const [outsideDhaka, setOutsideDhaka] = useState(
    String(settings.deliveryOutsideDhaka)
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (!isAdmin) {
      setActiveTab('orders');
      return;
    }
    if (editingProduct) {
      setActiveTab('product');
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setPrice(String(editingProduct.price));
      setDescription(editingProduct.description);
      setVariantsInput(editingProduct.variants.join(', '));
      setImageUrl(editingProduct.imageUrl);
      setIconKey(editingProduct.iconKey || 'tshirt');
      setSourcePlatform(editingProduct.sourcePlatform || 'ecohue');
      setSourceUrl(editingProduct.sourceUrl || '');
      setBrandName(editingProduct.brandName || '');
      setInStock(editingProduct.inStock);
      setProductError('');
    } else {
      setActiveTab(initialTab);
      setName('');
      setCategory('clothing');
      setPrice('');
      setDescription('');
      setVariantsInput('M, L, XL');
      setImageUrl('');
      setIconKey('tshirt');
      setSourcePlatform('ecohue');
      setSourceUrl('');
      setBrandName('');
      setInStock(true);
      setProductError('');
    }
  }, [open, editingProduct, isAdmin, initialTab]);

  useEffect(() => {
    if (!open) return;
    setStoreName(settings.storeName);
    setStoreTagline(settings.storeTagline);
    setLogoUrl(settings.logoUrl);
    setWhatsappNumber(settings.whatsappNumber);
    setInsideDhaka(String(settings.deliveryInsideDhaka));
    setOutsideDhaka(String(settings.deliveryOutsideDhaka));
    setSettingsError('');
  }, [open, settings]);

  useEffect(() => {
    if (!open || activeTab !== 'orders' || !user) return;
    const loadOrders = async () => {
      setLoadingOrders(true);
      setOrdersError('');
      try {
        const colRef = collection(db, 'orders');
        const q = isAdmin
          ? query(colRef, orderBy('createdAt', 'desc'), limit(50))
          : query(
              colRef,
              where('userId', '==', user.uid),
              orderBy('createdAt', 'desc'),
              limit(30)
            );
        const snap = await getDocs(q);
        const loaded: OrderRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            customerName: String(data.customerName || ''),
            customerPhone: String(data.customerPhone || ''),
            deliveryArea:
              data.deliveryArea === 'outside_dhaka'
                ? 'outside_dhaka'
                : 'inside_dhaka',
            deliveryCharge: Number(data.deliveryCharge || 0),
            deliveryAddress: String(data.deliveryAddress || ''),
            paymentMethod: data.paymentMethod || 'Cash on Delivery',
            itemsSummary: String(data.itemsSummary || ''),
            itemCount: Number(data.itemCount || 0),
            subtotal: Number(data.subtotal || 0),
            total: Number(data.total || 0),
            status: (data.status as OrderStatus) || 'pending',
            userId: String(data.userId || ''),
            createdAtMs: data.createdAt?.toMillis
              ? data.createdAt.toMillis()
              : Date.now(),
          };
        });
        setOrders(loaded);
      } catch (err) {
        setOrdersError('অর্ডার তালিকা লোড করতে সমস্যা হয়েছে।');
        handleFirestoreError(err, OperationType.LIST, 'orders');
      } finally {
        setLoadingOrders(false);
      }
    };
    void loadOrders();
  }, [open, activeTab, user, isAdmin]);

  if (!open) return null;

  const handleSourceUrlChange = (value: string) => {
    setSourceUrl(value);
    const trimmed = value.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const detected = detectPlatformFromUrl(trimmed);
      setSourcePlatform(detected);
      if (!name.trim()) {
        const hint = extractTitleHintFromUrl(trimmed);
        if (hint) setName(hint);
      }
    }
  };

  const handleProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setProductError('');

    const cleanName = name.trim().slice(0, LIMITS.PRODUCT_NAME_MAX);
    const parsedPrice = Number(price);
    const cleanDesc = description.trim().slice(0, LIMITS.PRODUCT_DESC_MAX);
    const cleanImageUrl = imageUrl.trim();
    const cleanSourceUrl = sourceUrl.trim();
    const cleanBrandName = brandName.trim().slice(0, LIMITS.BRAND_NAME_MAX);
    const parsedVariants = variantsInput
      .split(',')
      .map((v) => v.trim().slice(0, LIMITS.VARIANT_LABEL_MAX))
      .filter((v) => v.length > 0)
      .slice(0, LIMITS.PRODUCT_VARIANTS_MAX);

    if (!cleanName) {
      setProductError('পণ্যের নাম অবশ্যই লিখতে হবে।');
      return;
    }
    if (
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0 ||
      parsedPrice > LIMITS.PRODUCT_PRICE_MAX
    ) {
      setProductError('সঠিক দাম (সংখ্যা) লিখুন।');
      return;
    }
    if (parsedVariants.length === 0) {
      setProductError(
        'কমপক্ষে ১টি সাইজ বা ভ্যারিয়েন্ট লিখুন (যেমন: M, L, XL)।'
      );
      return;
    }
    if (!isValidUrlOrPath(cleanImageUrl)) {
      setProductError(
        'ছবির লিংকটি অবশ্যই / অথবা https:// দিয়ে শুরু হতে হবে (সর্বোচ্চ ৫০০ অক্ষর)।'
      );
      return;
    }
    if (!isValidExternalUrl(cleanSourceUrl)) {
      setProductError(
        'Amazon/Daraz/Alibaba লিংকটি অবশ্যই https:// অথবা http:// দিয়ে শুরু হতে হবে।'
      );
      return;
    }

    setSavingProduct(true);
    try {
      if (editingProduct && !editingProduct.isStarterPreview) {
        await updateDoc(doc(db, 'products', editingProduct.id), {
          name: cleanName,
          category,
          price: Math.round(parsedPrice),
          description: cleanDesc,
          variants: parsedVariants,
          imageUrl: cleanImageUrl,
          iconKey,
          sourcePlatform,
          sourceUrl: cleanSourceUrl,
          brandName: cleanBrandName,
          inStock,
          updatedAt: serverTimestamp(),
        });
        onToast('পণ্য ও দাম সফলভাবে আপডেট হয়েছে!');
      } else {
        const newId = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await setDoc(doc(db, 'products', newId), {
          name: cleanName,
          category,
          price: Math.round(parsedPrice),
          description: cleanDesc,
          variants: parsedVariants,
          imageUrl: cleanImageUrl,
          iconKey,
          sourcePlatform,
          sourceUrl: cleanSourceUrl,
          brandName: cleanBrandName,
          inStock,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        onToast('নতুন পণ্য সফলভাবে যোগ হয়েছে!');
      }
      onProductsChanged();
      onClose();
    } catch (err) {
      setProductError('পণ্য সংরক্ষণ করা যায়নি। অ্যাডমিন অনুমতি যাচাই করুন।');
      handleFirestoreError(
        err,
        editingProduct ? OperationType.UPDATE : OperationType.CREATE,
        editingProduct ? `products/${editingProduct.id}` : 'products'
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleSeedStarter = async () => {
    if (!user || !isAdmin || seeding) return;
    setSeeding(true);
    setProductError('');
    try {
      await Promise.all(
        STARTER_PRODUCTS.map((item) => {
          const id = item.id.replace(/[^a-zA-Z0-9_-]/g, '-');
          return setDoc(doc(db, 'products', id), {
            name: item.name,
            category: item.category,
            price: item.price,
            description: item.description,
            variants: item.variants,
            imageUrl: item.imageUrl,
            iconKey: item.iconKey || 'tshirt',
            sourcePlatform: item.sourcePlatform || 'ecohue',
            sourceUrl: item.sourceUrl || '',
            brandName: item.brandName || 'Ecohue',
            inStock: item.inStock,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        })
      );
      onProductsChanged();
      onToast('৮টি স্টার্টার পণ্য ক্লাউডে সংরক্ষিত হয়েছে!');
    } catch (err) {
      setProductError('স্টার্টার পণ্য যোগ করতে সমস্যা হয়েছে।');
      handleFirestoreError(err, OperationType.WRITE, 'products');
    } finally {
      setSeeding(false);
    }
  };

  const handleOrderStatusChange = async (
    orderId: string,
    nextStatus: OrderStatus
  ) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
      onToast(`অর্ডার স্ট্যাটাস "${statusLabelBn(nextStatus)}" করা হয়েছে।`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'orders', orderId));
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      onToast('অর্ডার মুছে ফেলা হয়েছে।');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
    }
  };

  const handleSettingsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setSettingsError('');

    const cleanStoreName = storeName.trim().slice(0, LIMITS.STORE_NAME_MAX);
    const cleanTagline = storeTagline.trim().slice(0, LIMITS.STORE_TAGLINE_MAX);
    const cleanLogo = logoUrl.trim() || DEFAULT_LOGO_URL;
    const cleanWa = whatsappNumber.replace(/[^0-9]/g, '');
    const feeIn = Number(insideDhaka);
    const feeOut = Number(outsideDhaka);

    if (!cleanStoreName) {
      setSettingsError('দোকানের নাম অবশ্যই লিখুন।');
      return;
    }
    if (!isValidUrlOrPath(cleanLogo)) {
      setSettingsError('লোগো URL অবশ্যই / অথবা https:// দিয়ে শুরু হতে হবে।');
      return;
    }
    if (
      !WHATSAPP_PATTERN.test(cleanWa) ||
      cleanWa.length < LIMITS.WHATSAPP_MIN ||
      cleanWa.length > LIMITS.WHATSAPP_MAX
    ) {
      setSettingsError('সঠিক WhatsApp নম্বর লিখুন (যেমন: 8801712345678)।');
      return;
    }
    if (
      !Number.isFinite(feeIn) ||
      feeIn < 0 ||
      feeIn > LIMITS.DELIVERY_CHARGE_MAX ||
      !Number.isFinite(feeOut) ||
      feeOut < 0 ||
      feeOut > LIMITS.DELIVERY_CHARGE_MAX
    ) {
      setSettingsError('ডেলিভারি চার্জ ০ থেকে ৫০০০ এর মধ্যে হতে হবে।');
      return;
    }

    setSavingSettings(true);
    try {
      const nextSettings: StoreSettings = {
        storeName: cleanStoreName,
        storeTagline: cleanTagline,
        logoUrl: cleanLogo,
        whatsappNumber: cleanWa,
        deliveryInsideDhaka: Math.round(feeIn),
        deliveryOutsideDhaka: Math.round(feeOut),
      };
      await setDoc(doc(db, 'storeSettings', 'main'), {
        ...nextSettings,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      onSettingsSaved(nextSettings);
      onToast('লোগো ও শপ সেটিংস সংরক্ষিত হয়েছে!');
    } catch (err) {
      setSettingsError('সেটিংস সেভ করতে সমস্যা হয়েছে।');
      handleFirestoreError(err, OperationType.WRITE, 'storeSettings/main');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        className="relative z-10 w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label={isAdmin ? 'অ্যাডমিন প্যানেল' : 'আমার অর্ডারসমূহ'}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={settings.logoUrl}
              alt={settings.storeName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-contain border border-slate-200 p-0.5 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">
                {isAdmin
                  ? editingProduct
                    ? 'পণ্য ও দাম সম্পাদনা (অ্যাডমিন)'
                    : 'অ্যাডমিন প্যানেল'
                  : 'আমার অর্ডারসমূহ'}
              </h2>
              {user && (
                <p className="text-xs text-slate-500 truncate">
                  {user.email} · {isAdmin ? 'স্টোর অ্যাডমিন' : 'ক্রেতা অ্যাকাউন্ট'}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>লগ আউট</span>
              </button>
            )}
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

        {/* Auth Gate */}
        {authLoading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            অ্যাকাউন্ট যাচাই হচ্ছে...
          </div>
        ) : !user ? (
          <div className="p-10 text-center">
            <img
              src={settings.logoUrl}
              alt={settings.storeName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 mx-auto mb-4 rounded-2xl object-contain border border-slate-200 p-1.5"
            />
            <h3 className="text-xl font-bold text-slate-900 mb-2">
              সাইন আপ বা লগ ইন করুন
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto mb-6 leading-relaxed">
              Google অ্যাকাউন্ট দিয়ে এক ক্লিকেই সাইন আপ বা লগ ইন করে অর্ডার করতে ও আপনার অর্ডারের অবস্থা দেখতে পারবেন।
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2.5 px-6 py-3 bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <span>Google দিয়ে সাইন আপ / লগ ইন করুন</span>
            </button>
          </div>
        ) : (
          <>
            {/* Navigation Tabs — strictly admin-only product & settings tabs */}
            {isAdmin && (
              <div className="px-5 pt-3 border-b border-slate-200 flex items-center gap-2 overflow-x-auto bg-slate-50/70">
                <button
                  type="button"
                  onClick={() => setActiveTab('product')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'product'
                      ? 'text-emerald-700 border-emerald-600 bg-white rounded-t-lg'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  <Package className="w-4 h-4" />
                  <span>{editingProduct ? 'পণ্য আপডেট' : 'পণ্য যোগ করুন'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'orders'
                      ? 'text-emerald-700 border-emerald-600 bg-white rounded-t-lg'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>সব অর্ডার</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'settings'
                      ? 'text-emerald-700 border-emerald-600 bg-white rounded-t-lg'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  <span>লোগো ও সেটিংস</span>
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5">
              {/* TAB 1: Product Form (ADMIN ONLY) */}
              {isAdmin && activeTab === 'product' && (
                <form onSubmit={handleProductSubmit} className="space-y-4">
                  {cloudProductCount === 0 && !editingProduct && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-emerald-900">
                          প্রস্তুত ৮টি স্টার্টার পণ্য ক্লাউডে যোগ করবেন?
                        </h4>
                        <p className="text-xs text-emerald-800/80 mt-0.5">
                          এক ক্লিকেই নমুনা পণ্যগুলো আপনার ডাটাবেসে সেভ হবে — পরে দাম ও তথ্য পরিবর্তন করতে পারবেন।
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={handleSeedStarter}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {seeding ? 'সেভ হচ্ছে...' : 'স্টার্টার পণ্য সেভ করুন'}
                        </span>
                      </button>
                    </div>
                  )}

                  {productError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {productError}
                    </p>
                  )}

                  {/* Partner Marketplace URL auto-detection (Amazon / Daraz / Alibaba) */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Globe className="w-4 h-4 text-emerald-600" />
                      <span>Amazon, Daraz বা Alibaba পণ্য যুক্ত করুন</span>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        মূল পণ্যের লিংক (URL) — ঐচ্ছিক
                      </label>
                      <input
                        type="url"
                        maxLength={LIMITS.URL_MAX}
                        value={sourceUrl}
                        onChange={(e) => handleSourceUrlChange(e.target.value)}
                        placeholder="https://www.amazon.com/... বা https://www.daraz.com.bd/... বা alibaba.com/..."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        লিংক পেস্ট করলে মার্কেটপ্লেস (Amazon / Daraz / Alibaba) স্বয়ংক্রিয়ভাবে সিলেক্ট হবে; বিক্রয়মূল্য আপনি নিজে নির্ধারণ করবেন।
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          সোর্স মার্কেটপ্লেস
                        </label>
                        <select
                          value={sourcePlatform}
                          onChange={(e) =>
                            setSourcePlatform(e.target.value as SourcePlatform)
                          }
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          {SOURCE_PLATFORMS.map((pl) => (
                            <option key={pl.key} value={pl.key}>
                              {pl.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          ব্র্যান্ডের নাম (ঐচ্ছিক)
                        </label>
                        <input
                          type="text"
                          maxLength={LIMITS.BRAND_NAME_MAX}
                          value={brandName}
                          onChange={(e) => setBrandName(e.target.value)}
                          placeholder="যেমন: Anker, Xiaomi, Nike"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        পণ্যের নাম *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={LIMITS.PRODUCT_NAME_MAX}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="যেমন: প্রিমিয়াম লিনেন শার্ট"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ক্যাটাগরি *
                      </label>
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as ProductCategory)
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                      >
                        <option value="clothing">পোশাক (Clothing)</option>
                        <option value="electronics">ইলেকট্রনিক্স (Electronics)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        বিক্রয়মূল্য (টাকা ৳) — শুধু আপনি নিয়ন্ত্রণ করবেন *
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        max={LIMITS.PRODUCT_PRICE_MAX}
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="যেমন: 950"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        সাইজ / কালার (কমা দিয়ে লিখুন) *
                      </label>
                      <input
                        type="text"
                        required
                        value={variantsInput}
                        onChange={(e) => setVariantsInput(e.target.value)}
                        placeholder="M, L, XL অথবা Black, White"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      পণ্যের বিবরণ
                    </label>
                    <textarea
                      rows={2}
                      maxLength={LIMITS.PRODUCT_DESC_MAX}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="ফ্যাব্রিক, ফিটিং, ব্যাটারি ব্যাকআপ বা গুরুত্বপূর্ণ তথ্য লিখুন..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                    <div className="sm:col-span-2 space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          ছবির লিংক (URL) — ঐচ্ছিক
                        </label>
                        <input
                          type="text"
                          maxLength={LIMITS.URL_MAX}
                          value={imageUrl}
                          onChange={(e) => setImageUrl(e.target.value)}
                          placeholder="https://... অথবা নিচের গ্যালারি থেকে বেছে নিন"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                        />
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-600 mb-1.5">
                          স্টুডিও গ্যালারি থেকে দ্রুত ছবি নির্বাচন করুন:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {STUDIO_PHOTO_GALLERY.map((opt) => (
                            <button
                              key={opt.url}
                              type="button"
                              onClick={() => setImageUrl(opt.url)}
                              className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                                imageUrl === opt.url
                                  ? 'bg-emerald-50 border-emerald-600 text-emerald-800 font-semibold'
                                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                          {imageUrl && (
                            <button
                              type="button"
                              onClick={() => setImageUrl('')}
                              className="px-2.5 py-1 text-xs rounded-md border border-slate-200 text-slate-500 hover:text-red-600 cursor-pointer"
                            >
                              ছবি সরান
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            ফলব্যাক আইকন
                          </label>
                          <select
                            value={iconKey}
                            onChange={(e) => setIconKey(e.target.value as IconKey)}
                            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            {ICON_KEY_OPTIONS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 mt-4 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={inStock}
                            onChange={(e) => setInStock(e.target.checked)}
                            className="w-4 h-4 accent-emerald-600 rounded"
                          />
                          <span>স্টকে আছে (In Stock)</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-600 mb-1.5">
                        প্রিভিউ
                      </p>
                      <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                        <ProductVisual
                          imageUrl={imageUrl}
                          alt={name || 'নতুন পণ্য'}
                          category={category}
                          iconKey={iconKey}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      disabled={savingProduct}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {savingProduct
                          ? 'সংরক্ষণ হচ্ছে...'
                          : editingProduct && !editingProduct.isStarterPreview
                          ? 'আপডেট সেভ করুন'
                          : 'পণ্য যোগ করুন'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: Orders (Buyers see own orders; Admin sees all) */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  {ordersError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {ordersError}
                    </p>
                  )}
                  {loadingOrders ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      অর্ডার লোড হচ্ছে...
                    </p>
                  ) : orders.length === 0 ? (
                    <div className="py-12 text-center text-slate-500">
                      <ShoppingBag className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-medium text-slate-700">
                        এখনো কোনো অর্ডার পাওয়া যায়নি।
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {orders.map((order) => (
                        <div
                          key={order.id}
                          className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-sm">
                              <span className="font-bold text-slate-900">
                                {order.customerName}
                              </span>
                              <span className="mx-1.5 text-slate-300">·</span>
                              <span className="text-slate-600 tabular-nums">
                                {order.customerPhone}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {isAdmin ? (
                                <select
                                  value={order.status}
                                  onChange={(e) =>
                                    handleOrderStatusChange(
                                      order.id,
                                      e.target.value as OrderStatus
                                    )
                                  }
                                  className="px-2.5 py-1 text-xs font-semibold rounded-md border border-slate-300 bg-slate-50"
                                >
                                  {ORDER_STATUSES.map((st) => (
                                    <option key={st} value={st}>
                                      {statusLabelBn(st)}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <>
                                  <span className="text-xs font-semibold text-emerald-700">
                                    {statusLabelBn(order.status)}
                                  </span>
                                  {order.status === 'pending' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleOrderStatusChange(
                                          order.id,
                                          'cancelled'
                                        )
                                      }
                                      className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                                    >
                                      বাতিল
                                    </button>
                                  )}
                                </>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOrder(order.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                                  aria-label="অর্ডার মুছুন"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 whitespace-pre-line bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                            {order.itemsSummary}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                            <span className="truncate max-w-sm">
                              {order.deliveryAddress} · {order.paymentMethod}
                            </span>
                            <span className="font-bold text-emerald-700 tabular-nums text-sm">
                              মোট: {formatBDT(order.total)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Store Branding & Logo Settings (ADMIN ONLY) */}
              {isAdmin && activeTab === 'settings' && (
                <form onSubmit={handleSettingsSubmit} className="space-y-4">
                  {settingsError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {settingsError}
                    </p>
                  )}

                  <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <img
                      src={logoUrl || DEFAULT_LOGO_URL}
                      alt="লোগো প্রিভিউ"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-bold text-slate-900">
                        URL লোগো (Favicon) ও অ্যাপ লোগো
                      </h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        এই লোগোটি ব্রাউজার ট্যাব (URL আইকন), হেডার, ফুটার ও শেয়ার প্রিভিউতে দেখানো হয়।
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      লোগো ইমেজ URL
                    </label>
                    <input
                      type="text"
                      maxLength={LIMITS.URL_MAX}
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="/assets/aistudio/image_df55d068.png"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setLogoUrl(DEFAULT_LOGO_URL)}
                      className="mt-1.5 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      ডিফল্ট Ecohue লোগো ব্যবহার করুন
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        দোকানের নাম
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={LIMITS.STORE_NAME_MAX}
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        WhatsApp নম্বর (88 সহ)
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={LIMITS.WHATSAPP_MAX}
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="8801700000000"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ট্যাগলাইন
                    </label>
                    <input
                      type="text"
                      maxLength={LIMITS.STORE_TAGLINE_MAX}
                      value={storeTagline}
                      onChange={(e) => setStoreTagline(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ডেলিভারি চার্জ — ঢাকার ভেতরে (৳)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={LIMITS.DELIVERY_CHARGE_MAX}
                        value={insideDhaka}
                        onChange={(e) => setInsideDhaka(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ডেলিভারি চার্জ — ঢাকার বাইরে (৳)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={LIMITS.DELIVERY_CHARGE_MAX}
                        value={outsideDhaka}
                        onChange={(e) => setOutsideDhaka(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 rounded-lg transition-colors cursor-pointer"
                    >
                      {savingSettings ? 'সেভ হচ্ছে...' : 'লোগো ও সেটিংস সেভ করুন'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
