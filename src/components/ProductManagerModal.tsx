import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  QrCode,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  DEFAULT_LOGO_URL,
  ICON_KEY_OPTIONS,
  STARTER_PRODUCTS,
  STUDIO_PHOTO_GALLERY,
} from '../data/starterProducts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressImageFile } from '../lib/imageUpload';
import {
  appendAmazonAffiliateTag,
  detectPlatformFromUrl,
  extractTitleHintFromUrl,
  formatBDT,
  formatOrderRef,
  generateDeliveryOtp,
  getDiscountPercent,
  isValidEmail,
  isValidExternalUrl,
  isValidFacebookUrl,
  isValidUrlOrPath,
  LIMITS,
  normalizeBdPhoneForWa,
  parseSharedProductText,
  paymentMethodLabelBn,
  platformLabel,
  sanitizeProductDescription,
  SOURCE_PLATFORMS,
  statusLabelBn,
  WHATSAPP_PATTERN,
  type IconKey,
  type OrderRecord,
  type OrderStatus,
  type Product,
  type ProductCategory,
  type SaleMode,
  type SourcePlatform,
  type StoreSettings,
  type UserAccountRecord,
} from '../lib/types';
import { ProductVisual } from './ProductVisual';

export type ManagerTab = 'product' | 'orders' | 'accounts' | 'settings';

interface ProductManagerModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  isAdmin: boolean;
  authLoading: boolean;
  signingIn?: boolean;
  authError?: string;
  verifyingEmail?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onResendVerification?: () => void;
  onCheckVerification?: () => void;
  editingProduct: Product | null;
  allProducts: Product[];
  cloudProductCount: number;
  settings: StoreSettings;
  onProductsChanged: () => void;
  onSettingsSaved: (next: StoreSettings, uploadedLogoData?: string) => void;
  onToast: (message: string) => void;
  initialTab?: ManagerTab;
  unreadCancelledCount?: number;
  initialOrderFilter?: string;
  onOpenQrCenter?: (tab?: 'shop' | 'product' | 'receipt' | 'scanner') => void;
  onPrintOrderReceipt?: (order: OrderRecord) => void;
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
  signingIn = false,
  authError = '',
  verifyingEmail = false,
  onSignIn,
  onSignOut,
  onResendVerification,
  onCheckVerification,
  editingProduct,
  allProducts,
  cloudProductCount,
  settings,
  onProductsChanged,
  onSettingsSaved,
  onToast,
  initialTab = 'orders',
  unreadCancelledCount = 0,
  initialOrderFilter = '',
  onOpenQrCenter,
  onPrintOrderReceipt,
}: ProductManagerModalProps) {
  const [activeTab, setActiveTab] = useState<ManagerTab>(
    isAdmin ? initialTab : 'orders'
  );

  // Product form state (Admin only)
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('clothing');
  const [saleMode, setSaleMode] = useState<SaleMode>('dropship');
  const [price, setPrice] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [discountPercentInput, setDiscountPercentInput] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [supplierNote, setSupplierNote] = useState('');
  const [description, setDescription] = useState('');
  const [variantsInput, setVariantsInput] = useState('M, L, XL');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadedImageData, setUploadedImageData] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [galleryItems, setGalleryItems] = useState<
    { id?: string; kind: 'url' | 'upload'; value: string }[]
  >([]);
  const [galleryUrlDraft, setGalleryUrlDraft] = useState('');
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [iconKey, setIconKey] = useState<IconKey>('tshirt');
  const [sourcePlatform, setSourcePlatform] = useState<SourcePlatform>('daraz');
  const [sourceUrl, setSourceUrl] = useState('');
  const [brandName, setBrandName] = useState('');
  const [inStock, setInStock] = useState(true);
  const [stockQty, setStockQty] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [productError, setProductError] = useState('');
  const productFileInputRef = useRef<HTMLInputElement | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement | null>(null);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [editingTrackingId, setEditingTrackingId] = useState<string | null>(null);
  const [trackPartner, setTrackPartner] = useState('');
  const [trackSupplierOrderId, setTrackSupplierOrderId] = useState('');
  const [trackCourier, setTrackCourier] = useState('');
  const [trackCode, setTrackCode] = useState('');
  const [trackUrl, setTrackUrl] = useState('');
  const [trackLocation, setTrackLocation] = useState('');
  const [trackDispatched, setTrackDispatched] = useState(false);
  const [savingTracking, setSavingTracking] = useState(false);
  const [otpInputByOrder, setOtpInputByOrder] = useState<Record<string, string>>({});
  const [otpErrorByOrder, setOtpErrorByOrder] = useState<Record<string, string>>({});
  const [otpBusyOrderId, setOtpBusyOrderId] = useState<string | null>(null);
  const [orderTrackQuery, setOrderTrackQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setOrderTrackQuery(initialOrderFilter || '');
  }, [open, initialOrderFilter]);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  // Admin-only Accounts state
  const [accounts, setAccounts] = useState<UserAccountRecord[]>([]);
  const [totalAccountCount, setTotalAccountCount] = useState<number | null>(null);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [accountsError, setAccountsError] = useState('');

  // Settings form state (Admin only)
  const [storeName, setStoreName] = useState(settings.storeName);
  const [storeTagline, setStoreTagline] = useState(settings.storeTagline);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [uploadedLogoData, setUploadedLogoData] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone || '');
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail || '');
  const [facebookPageUrl, setFacebookPageUrl] = useState(
    settings.facebookPageUrl || ''
  );
  const [paymentNumber, setPaymentNumber] = useState(
    settings.paymentNumber || ''
  );
  const [bankName, setBankName] = useState(settings.bankName || '');
  const [bankAccountName, setBankAccountName] = useState(
    settings.bankAccountName || ''
  );
  const [bankAccountNumber, setBankAccountNumber] = useState(
    settings.bankAccountNumber || ''
  );
  const [bankBranch, setBankBranch] = useState(settings.bankBranch || '');
  const [forwardEmail, setForwardEmail] = useState(settings.forwardEmail || '');
  const [supplierWhatsapp, setSupplierWhatsapp] = useState(
    settings.supplierWhatsapp || ''
  );
  const [amazonAffiliateTag, setAmazonAffiliateTag] = useState(
    settings.amazonAffiliateTag || ''
  );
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
      setSaleMode(editingProduct.saleMode || 'dropship');
      setPrice(String(editingProduct.price));
      const origNum = Number(editingProduct.originalPrice || 0);
      setOriginalPrice(origNum > 0 ? String(origNum) : '');
      const initialPct = getDiscountPercent(editingProduct.price, origNum);
      setDiscountPercentInput(initialPct > 0 ? String(initialPct) : '');
      setDescription(editingProduct.description);
      setVariantsInput(editingProduct.variants.join(', '));
      if (editingProduct.imageUrl.startsWith('data:image/')) {
        setUploadedImageData(editingProduct.imageUrl);
        setImageUrl('');
      } else {
        setUploadedImageData('');
        setImageUrl(editingProduct.imageUrl);
      }
      setIconKey(editingProduct.iconKey || 'tshirt');
      setSourcePlatform(editingProduct.sourcePlatform || 'daraz');
      setSourceUrl(editingProduct.sourceUrl || '');
      setBrandName(editingProduct.brandName || '');
      setInStock(editingProduct.inStock);
      setStockQty(
        typeof editingProduct.stockQty === 'number'
          ? String(editingProduct.stockQty)
          : ''
      );
      setCostPrice('');
      setSupplierNote('');
      setGalleryUrlDraft('');
      setProductError('');

      const initialGallery: {
        id?: string;
        kind: 'url' | 'upload';
        value: string;
      }[] = (editingProduct.galleryUrls || [])
        .filter((u) => u.trim().length > 0)
        .map((u) => ({ kind: 'url', value: u }));
      setGalleryItems(initialGallery);

      if (
        !editingProduct.isStarterPreview &&
        editingProduct.galleryImageIds &&
        editingProduct.galleryImageIds.length > 0
      ) {
        void Promise.all(
          editingProduct.galleryImageIds.map(async (gid) => {
            try {
              const gSnap = await getDoc(doc(db, 'productImages', gid));
              if (gSnap.exists()) {
                const dataVal = String(gSnap.data().imageData || '');
                if (dataVal.startsWith('data:image/')) {
                  return { id: gid, kind: 'upload' as const, value: dataVal };
                }
              }
            } catch {
              // Ignore missing gallery doc
            }
            return null;
          })
        ).then((loaded) => {
          const validLoaded = loaded.filter(
            (x): x is { id: string; kind: 'upload'; value: string } => x !== null
          );
          if (validLoaded.length > 0) {
            setGalleryItems((prev) => {
              const existingIds = new Set(prev.map((p) => p.id).filter(Boolean));
              const add = validLoaded.filter((v) => !existingIds.has(v.id));
              return [...prev, ...add].slice(0, LIMITS.PRODUCT_GALLERY_MAX);
            });
          }
        });
      }

      if (!editingProduct.isStarterPreview) {
        void getDoc(doc(db, 'productMeta', editingProduct.id))
          .then((snap) => {
            if (snap.exists()) {
              const meta = snap.data();
              setCostPrice(
                meta.costPrice !== undefined ? String(meta.costPrice) : ''
              );
              setSupplierNote(String(meta.supplierNote || ''));
            }
          })
          .catch(() => {
            // Ignore missing meta document
          });
      }
    } else {
      setActiveTab(initialTab);
      setName('');
      setCategory('clothing');
      setSaleMode('dropship');
      setPrice('');
      setOriginalPrice('');
      setDiscountPercentInput('');
      setCostPrice('');
      setSupplierNote('');
      setDescription('');
      setVariantsInput('M, L, XL');
      setImageUrl('');
      setUploadedImageData('');
      setGalleryItems([]);
      setGalleryUrlDraft('');
      setIconKey('tshirt');
      setSourcePlatform('daraz');
      setSourceUrl('');
      setBrandName('');
      setInStock(true);
      setStockQty('');
      setProductError('');
    }
  }, [open, editingProduct, isAdmin, initialTab]);

  useEffect(() => {
    if (!open) return;
    setStoreName(settings.storeName);
    setStoreTagline(settings.storeTagline);
    if (settings.logoUrl.startsWith('data:image/')) {
      setUploadedLogoData(settings.logoUrl);
      setLogoUrl(DEFAULT_LOGO_URL);
    } else {
      setUploadedLogoData('');
      setLogoUrl(settings.logoUrl);
    }
    setWhatsappNumber(settings.whatsappNumber);
    setSupportPhone(settings.supportPhone || '');
    setSupportEmail(settings.supportEmail || '');
    setFacebookPageUrl(settings.facebookPageUrl || '');
    setPaymentNumber(settings.paymentNumber || '');
    setBankName(settings.bankName || '');
    setBankAccountName(settings.bankAccountName || '');
    setBankAccountNumber(settings.bankAccountNumber || '');
    setBankBranch(settings.bankBranch || '');
    setForwardEmail(settings.forwardEmail || '');
    setSupplierWhatsapp(settings.supplierWhatsapp || '');
    setAmazonAffiliateTag(settings.amazonAffiliateTag || '');
    setInsideDhaka(String(settings.deliveryInsideDhaka));
    setOutsideDhaka(String(settings.deliveryOutsideDhaka));
    setSettingsError('');
  }, [open, settings]);

  useEffect(() => {
    setOrders([]);
    setOrdersError('');
    setAccounts([]);
    setTotalAccountCount(null);
    setAccountsError('');
  }, [user?.uid, isAdmin]);

  useEffect(() => {
    if (!open || activeTab !== 'orders' || !user) return;
    setLoadingOrders(true);
    setOrdersError('');
    const colRef = collection(db, 'orders');
    const q = isAdmin
      ? query(colRef, orderBy('createdAt', 'desc'), limit(50))
      : query(colRef, where('userId', '==', user.uid), limit(50));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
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
            paymentMethod: data.paymentMethod || 'bKash',
            paymentTrxId: data.paymentTrxId ? String(data.paymentTrxId) : '',
            paymentSender: data.paymentSender ? String(data.paymentSender) : '',
            itemsSummary: String(data.itemsSummary || ''),
            itemCount: Number(data.itemCount || 0),
            subtotal: Number(data.subtotal || 0),
            total: Number(data.total || 0),
            status: (data.status as OrderStatus) || 'pending',
            fulfillmentPartner: data.fulfillmentPartner
              ? String(data.fulfillmentPartner)
              : '',
            supplierOrderId: data.supplierOrderId
              ? String(data.supplierOrderId)
              : '',
            courierName: data.courierName ? String(data.courierName) : '',
            trackingCode: data.trackingCode ? String(data.trackingCode) : '',
            trackingUrl: data.trackingUrl ? String(data.trackingUrl) : '',
            currentLocation: data.currentLocation
              ? String(data.currentLocation)
              : '',
            supplierDispatched: Boolean(data.supplierDispatched),
            deliveryOtp: data.deliveryOtp ? String(data.deliveryOtp) : '',
            otpVerified: Boolean(data.otpVerified),
            userId: String(data.userId || ''),
            createdAtMs: data.createdAt?.toMillis
              ? data.createdAt.toMillis()
              : Date.now(),
          };
        });
        if (!isAdmin) {
          loaded.sort((a, b) => b.createdAtMs - a.createdAtMs);
        }
        setOrders(loaded);
        setLoadingOrders(false);
      },
      (err) => {
        setOrdersError('অর্ডার তালিকা লোড করতে সমস্যা হয়েছে।');
        setLoadingOrders(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );

    return () => unsubscribe();
  }, [open, activeTab, user, isAdmin]);

  useEffect(() => {
    if (!open || activeTab !== 'accounts' || !user || !isAdmin) return;
    const loadAccounts = async () => {
      setLoadingAccounts(true);
      setAccountsError('');
      try {
        const usersRef = collection(db, 'users');
        const [countSnap, listSnap] = await Promise.all([
          getCountFromServer(usersRef),
          getDocs(query(usersRef, orderBy('createdAt', 'desc'), limit(50))),
        ]);
        setTotalAccountCount(countSnap.data().count);
        const loaded: UserAccountRecord[] = listSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            displayName: String(data.displayName || 'KalyxBD ক্রেতা'),
            email: String(data.email || ''),
            photoURL: data.photoURL ? String(data.photoURL) : '',
            createdAtMs: data.createdAt?.toMillis
              ? data.createdAt.toMillis()
              : Date.now(),
            lastLoginAtMs: data.lastLoginAt?.toMillis
              ? data.lastLoginAt.toMillis()
              : Date.now(),
          };
        });
        setAccounts(loaded);
      } catch (err) {
        setAccountsError('অ্যাকাউন্টের তথ্য লোড করতে সমস্যা হয়েছে।');
        handleFirestoreError(err, OperationType.LIST, 'users');
      } finally {
        setLoadingAccounts(false);
      }
    };
    void loadAccounts();
  }, [open, activeTab, user, isAdmin]);

  if (!open) return null;

  const sellingPriceNum = Number(price);
  const costPriceNum = Number(costPrice);
  const estimatedProfit =
    Number.isFinite(sellingPriceNum) &&
    Number.isFinite(costPriceNum) &&
    price.trim() !== '' &&
    costPrice.trim() !== ''
      ? Math.round(sellingPriceNum - costPriceNum)
      : null;

  const handleSourceUrlChange = (value: string) => {
    const parsed = parseSharedProductText(value);
    const cleanedUrl = parsed.url;
    setSourceUrl(cleanedUrl);
    if (cleanedUrl.startsWith('http://') || cleanedUrl.startsWith('https://')) {
      const detected = detectPlatformFromUrl(cleanedUrl);
      setSourcePlatform(detected);
      if (!name.trim() && parsed.titleHint) {
        setName(parsed.titleHint);
      }
      if (!price.trim() && parsed.priceHint) {
        setPrice(parsed.priceHint);
      }
    }
  };

  const handleProductFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProductError('');
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 720,
        maxHeight: 540,
      });
      setUploadedImageData(compressed);
      setImageUrl('');
    } catch (err) {
      setProductError(
        err instanceof Error ? err.message : 'ছবি আপলোড করতে সমস্যা হয়েছে।'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleGalleryFilesChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    e.target.value = '';
    if (!fileList || fileList.length === 0) return;
    const remaining = LIMITS.PRODUCT_GALLERY_MAX - galleryItems.length;
    if (remaining <= 0) {
      setProductError(`সর্বোচ্চ ${LIMITS.PRODUCT_GALLERY_MAX}টি অতিরিক্ত ছবি যোগ করা যাবে।`);
      return;
    }
    setProductError('');
    setUploadingGallery(true);
    try {
      const files = Array.from(fileList).slice(0, remaining);
      const compressed = await Promise.all(
        files.map((file) =>
          compressImageFile(file, { maxWidth: 720, maxHeight: 540 })
        )
      );
      setGalleryItems((prev) =>
        [
          ...prev,
          ...compressed.map((val) => ({ kind: 'upload' as const, value: val })),
        ].slice(0, LIMITS.PRODUCT_GALLERY_MAX)
      );
    } catch (err) {
      setProductError(
        err instanceof Error
          ? err.message
          : 'অতিরিক্ত ছবি আপলোড করতে সমস্যা হয়েছে।'
      );
    } finally {
      setUploadingGallery(false);
    }
  };

  const handleAddGalleryUrl = () => {
    const clean = galleryUrlDraft.trim();
    if (!clean) return;
    if (galleryItems.length >= LIMITS.PRODUCT_GALLERY_MAX) {
      setProductError(`সর্বোচ্চ ${LIMITS.PRODUCT_GALLERY_MAX}টি অতিরিক্ত ছবি যোগ করা যাবে।`);
      return;
    }
    if (!isValidUrlOrPath(clean)) {
      setProductError('অতিরিক্ত ছবির লিংক অবশ্যই https:// অথবা / দিয়ে শুরু হতে হবে।');
      return;
    }
    setProductError('');
    setGalleryItems((prev) => [...prev, { kind: 'url', value: clean }]);
    setGalleryUrlDraft('');
  };

  const handleLogoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSettingsError('');
    setUploadingLogo(true);
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 320,
        maxHeight: 320,
        keepPngAlpha: true,
      });
      setUploadedLogoData(compressed);
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : 'লোগো আপলোড করতে সমস্যা হয়েছে।'
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setProductError('');

    const cleanName = name.trim().slice(0, LIMITS.PRODUCT_NAME_MAX);
    const parsedPrice = Number(price);
    const parsedOriginalPrice =
      originalPrice.trim() === '' ? 0 : Number(originalPrice);
    const parsedCost = costPrice.trim() === '' ? 0 : Number(costPrice);
    const hasStockQtyInput = stockQty.trim() !== '';
    const parsedStockQty = hasStockQtyInput ? Number(stockQty) : 0;
    const cleanNote = supplierNote.trim().slice(0, 400);
    const cleanDesc = sanitizeProductDescription(description);
    const cleanImageUrl = uploadedImageData ? '' : imageUrl.trim();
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
      setProductError('সঠিক বিক্রয়মূল্য লিখুন।');
      return;
    }
    if (
      !Number.isFinite(parsedOriginalPrice) ||
      parsedOriginalPrice < 0 ||
      parsedOriginalPrice > LIMITS.PRODUCT_PRICE_MAX
    ) {
      setProductError('সঠিক পূর্বের / আসল দাম লিখুন অথবা ফাঁকা রাখুন।');
      return;
    }
    if (
      !Number.isFinite(parsedCost) ||
      parsedCost < 0 ||
      parsedCost > LIMITS.PRODUCT_PRICE_MAX
    ) {
      setProductError('সঠিক সাপ্লায়ার কেনা দাম লিখুন।');
      return;
    }
    if (
      hasStockQtyInput &&
      (!Number.isFinite(parsedStockQty) ||
        parsedStockQty < 0 ||
        parsedStockQty > LIMITS.STOCK_QTY_MAX)
    ) {
      setProductError('সঠিক স্টকের পরিমাণ লিখুন (০ থেকে ১০,০০,০০০) অথবা ফাঁকা রাখুন।');
      return;
    }
    if (parsedVariants.length === 0) {
      setProductError(
        'কমপক্ষে ১টি সাইজ বা ভ্যারিয়েন্ট লিখুন (যেমন: M, L, XL)।'
      );
      return;
    }
    if (!uploadedImageData && !isValidUrlOrPath(cleanImageUrl)) {
      setProductError(
        'ছবির লিংকটি অবশ্যই / অথবা https:// দিয়ে শুরু হতে হবে (অথবা সরাসরি ছবি আপলোড করুন)।'
      );
      return;
    }
    if (!isValidExternalUrl(cleanSourceUrl)) {
      setProductError(
        'সাপ্লায়ার / অ্যাফিলিয়েট লিংকটি অবশ্যই https:// অথবা http:// দিয়ে শুরু হতে হবে।'
      );
      return;
    }
    if (saleMode === 'affiliate' && !cleanSourceUrl) {
      setProductError(
        'অ্যাফিলিয়েট মোডে অবশ্যই আপনার অ্যাফিলিয়েট ট্র্যাকিং লিংক (URL) দিন।'
      );
      return;
    }

    setSavingProduct(true);
    try {
      const targetId =
        editingProduct && !editingProduct.isStarterPreview
          ? editingProduct.id
          : `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const nextGalleryUrls = galleryItems
        .filter((item) => item.kind === 'url' && isValidUrlOrPath(item.value))
        .map((item) => item.value.trim())
        .slice(0, LIMITS.PRODUCT_GALLERY_MAX);

      const usedSlots = new Set<string>();
      const uploadAssignments: { id: string; value: string; isNew: boolean }[] = [];
      galleryItems
        .filter((item) => item.kind === 'upload')
        .slice(0, LIMITS.PRODUCT_GALLERY_MAX)
        .forEach((item) => {
          if (item.id && !usedSlots.has(item.id)) {
            usedSlots.add(item.id);
            uploadAssignments.push({
              id: item.id,
              value: item.value,
              isNew: false,
            });
          } else {
            let slot = 1;
            let candidate = `${targetId}_g${slot}`;
            while (usedSlots.has(candidate)) {
              slot += 1;
              candidate = `${targetId}_g${slot}`;
            }
            usedSlots.add(candidate);
            uploadAssignments.push({
              id: candidate,
              value: item.value,
              isNew: true,
            });
          }
        });
      const nextGalleryImageIds = uploadAssignments.map((u) => u.id);

      const safeOriginalPrice =
        parsedOriginalPrice > parsedPrice ? Math.round(parsedOriginalPrice) : 0;
      const safeStockQty = hasStockQtyInput ? Math.round(parsedStockQty) : undefined;
      const effectiveInStock =
        safeStockQty !== undefined && safeStockQty === 0 ? false : inStock;

      if (editingProduct && !editingProduct.isStarterPreview) {
        await updateDoc(doc(db, 'products', targetId), {
          name: cleanName,
          category,
          saleMode,
          price: Math.round(parsedPrice),
          originalPrice: safeOriginalPrice,
          description: cleanDesc,
          variants: parsedVariants,
          imageUrl: cleanImageUrl,
          galleryUrls: nextGalleryUrls,
          galleryImageIds: nextGalleryImageIds,
          iconKey,
          sourcePlatform,
          sourceUrl: cleanSourceUrl,
          brandName: cleanBrandName,
          inStock: effectiveInStock,
          stockQty: safeStockQty !== undefined ? safeStockQty : deleteField(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const newProductDoc: Record<string, unknown> = {
          name: cleanName,
          category,
          saleMode,
          price: Math.round(parsedPrice),
          originalPrice: safeOriginalPrice,
          description: cleanDesc,
          variants: parsedVariants,
          imageUrl: cleanImageUrl,
          galleryUrls: nextGalleryUrls,
          galleryImageIds: nextGalleryImageIds,
          iconKey,
          sourcePlatform,
          sourceUrl: cleanSourceUrl,
          brandName: cleanBrandName,
          inStock: effectiveInStock,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (safeStockQty !== undefined) {
          newProductDoc.stockQty = safeStockQty;
        }
        await setDoc(doc(db, 'products', targetId), newProductDoc);
      }

      // Save or clear uploaded cover photo in /productImages/{targetId}
      if (uploadedImageData) {
        await setDoc(doc(db, 'productImages', targetId), {
          imageData: uploadedImageData,
          ownerId: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else if (
        editingProduct &&
        !editingProduct.isStarterPreview &&
        editingProduct.imageUrl.startsWith('data:image/')
      ) {
        await deleteDoc(doc(db, 'productImages', targetId)).catch(() => {});
      }

      // Save extra gallery uploads to /productImages/{gid}
      await Promise.all(
        uploadAssignments.map((item) =>
          item.isNew
            ? setDoc(doc(db, 'productImages', item.id), {
                imageData: item.value,
                ownerId: user.uid,
                updatedAt: serverTimestamp(),
              })
            : Promise.resolve()
        )
      );

      // Delete any removed gallery upload docs
      if (
        editingProduct &&
        !editingProduct.isStarterPreview &&
        editingProduct.galleryImageIds
      ) {
        const keepIds = new Set(nextGalleryImageIds);
        await Promise.all(
          editingProduct.galleryImageIds
            .filter((gid) => !keepIds.has(gid))
            .map((gid) =>
              deleteDoc(doc(db, 'productImages', gid)).catch(() => {})
            )
        );
      }

      // Store private supplier cost & notes strictly in admin-only /productMeta
      await setDoc(doc(db, 'productMeta', targetId), {
        costPrice: Math.round(parsedCost),
        supplierNote: cleanNote,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      onToast(
        editingProduct && !editingProduct.isStarterPreview
          ? 'পণ্য ও লাভের হিসাব আপডেট হয়েছে!'
          : 'নতুন পণ্য সফলভাবে যোগ হয়েছে!'
      );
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
      const checks = await Promise.all(
        STARTER_PRODUCTS.map(async (item) => {
          const id = item.id.replace(/[^a-zA-Z0-9_-]/g, '-');
          const snap = await getDoc(doc(db, 'products', id));
          return { item, exists: snap.exists() };
        })
      );
      const toAdd = checks.filter((c) => !c.exists).map((c) => c.item);

      if (toAdd.length === 0) {
        onToast('সব প্রস্তুত পণ্য আগেই আপনার স্টোরে যোগ করা আছে!');
        return;
      }

      await Promise.all(
        toAdd.map((item) => {
          const id = item.id.replace(/[^a-zA-Z0-9_-]/g, '-');
          const docData: Record<string, unknown> = {
            name: item.name,
            category: item.category,
            saleMode: 'dropship',
            price: item.price,
            originalPrice: item.originalPrice ?? 0,
            description: item.description,
            variants: item.variants,
            imageUrl: item.imageUrl,
            iconKey: item.iconKey || 'tshirt',
            sourcePlatform: item.sourcePlatform || 'ecohue',
            sourceUrl: item.sourceUrl || '',
            brandName: item.brandName || '',
            inStock: item.inStock,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (typeof item.stockQty === 'number') {
            docData.stockQty = item.stockQty;
          }
          return setDoc(doc(db, 'products', id), docData);
        })
      );
      onProductsChanged();
      onToast(`নতুন ${toAdd.length} টি প্রস্তুত পণ্য (হ্যাঙ্গিং পোশাক, মেয়েদের কুর্তি মডেলসহ, ঘড়ি ও পাওয়ার ব্যাংক) ক্লাউডে যোগ হয়েছে!`);
    } catch (err) {
      setProductError('প্রস্তুত পণ্য যোগ করতে সমস্যা হয়েছে।');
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
      const targetOrder = orders.find((o) => o.id === orderId);
      const needsOtpBeforeDelivered =
        isAdmin &&
        nextStatus === 'delivered' &&
        targetOrder &&
        !targetOrder.otpVerified;

      const effectiveStatus: OrderStatus = needsOtpBeforeDelivered
        ? 'shipped'
        : nextStatus;

      const shouldAutoOtp =
        isAdmin &&
        (effectiveStatus === 'shipped' || needsOtpBeforeDelivered) &&
        targetOrder &&
        !targetOrder.deliveryOtp;
      const generatedOtp = shouldAutoOtp ? generateDeliveryOtp() : undefined;

      await updateDoc(doc(db, 'orders', orderId), {
        status: effectiveStatus,
        ...(generatedOtp ? { deliveryOtp: generatedOtp, otpVerified: false } : {}),
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: effectiveStatus,
                ...(generatedOtp
                  ? { deliveryOtp: generatedOtp, otpVerified: false }
                  : {}),
              }
            : o
        )
      );
      setConfirmCancelId(null);
      if (needsOtpBeforeDelivered) {
        onToast(
          generatedOtp
            ? `ডেলিভারড করার আগে ক্রেতাকে OTP (${generatedOtp}) পাঠিয়ে নিচে যাচাই করুন!`
            : `ডেলিভারড করার আগে নিচে ক্রেতার OTP (${targetOrder.deliveryOtp}) যাচাই করুন!`
        );
      } else if (generatedOtp) {
        onToast(
          `অর্ডার "শিপড" হয়েছে এবং ডেলিভারি OTP (${generatedOtp}) তৈরি হয়েছে!`
        );
      } else {
        onToast(`অর্ডার স্ট্যাটাস "${statusLabelBn(effectiveStatus)}" করা হয়েছে।`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleGenerateOtp = async (orderId: string) => {
    if (!isAdmin) return;
    setOtpBusyOrderId(orderId);
    setOtpErrorByOrder((prev) => ({ ...prev, [orderId]: '' }));
    try {
      const otp = generateDeliveryOtp();
      await updateDoc(doc(db, 'orders', orderId), {
        deliveryOtp: otp,
        otpVerified: false,
        updatedAt: serverTimestamp(),
      });
      onToast(`নতুন ডেলিভারি OTP তৈরি হয়েছে: ${otp}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    } finally {
      setOtpBusyOrderId(null);
    }
  };

  const handleVerifyDeliveryOtp = async (order: OrderRecord) => {
    if (!isAdmin || !order.deliveryOtp) return;
    const entered = (otpInputByOrder[order.id] || '').trim();
    if (entered !== order.deliveryOtp) {
      setOtpErrorByOrder((prev) => ({
        ...prev,
        [order.id]: 'OTP কোডটি মিলেনি। ক্রেতার কাছ থেকে সঠিক ৬ সংখ্যার OTP নিন।',
      }));
      return;
    }
    setOtpBusyOrderId(order.id);
    setOtpErrorByOrder((prev) => ({ ...prev, [order.id]: '' }));
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'delivered',
        otpVerified: true,
        updatedAt: serverTimestamp(),
      });
      setOtpInputByOrder((prev) => ({ ...prev, [order.id]: '' }));
      onToast('OTP যাচাই সফল! অর্ডারটি ডেলিভারড হিসেবে সংরক্ষিত হয়েছে।');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setOtpBusyOrderId(null);
    }
  };

  const buildCustomerOrderWaUrl = (order: OrderRecord) => {
    const waPhone = normalizeBdPhoneForWa(order.customerPhone);
    const ref = formatOrderRef(order.id);
    const areaText =
      order.deliveryArea === 'inside_dhaka'
        ? `ঢাকার ভেতরে (ডেলিভারি চার্জ ${formatBDT(order.deliveryCharge)})`
        : `ঢাকার বাইরে (ডেলিভারি চার্জ ${formatBDT(order.deliveryCharge)})`;
    const isCOD = order.paymentMethod === 'COD';
    const message =
      `${isCOD ? 'নতুন ক্যাশ অন ডেলিভারি অর্ডার' : 'নতুন অর্ডার কনফার্মেশন'} — ${settings.storeName} (${ref})\n\n` +
      `মূল কোম্পানি (ডেলিভারি): ${order.fulfillmentPartner || settings.storeName}\n` +
      `ক্রেতার নাম: ${order.customerName}\n` +
      `মোবাইল: ${order.customerPhone}\n` +
      `ঠিকানা: ${order.deliveryAddress}\n` +
      `এলাকা: ${areaText}\n` +
      `পেমেন্ট: ${paymentMethodLabelBn(order.paymentMethod)}\n` +
      (order.paymentTrxId ? `TrxID: ${order.paymentTrxId}\n` : '') +
      `\nঅর্ডারকৃত পণ্য:\n${order.itemsSummary}\n\n` +
      `সাবটোটাল: ${formatBDT(order.subtotal)}\n` +
      `ডেলিভারি চার্জ: ${formatBDT(order.deliveryCharge)}\n` +
      `${isCOD ? 'প্রদেয় মোট' : 'সর্বমোট পেইড'}: ${formatBDT(order.total)}` +
      (order.deliveryOtp ? `\n\nডেলিভারি OTP: ${order.deliveryOtp}` : '');
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
  };

  const buildCustomerOtpWaUrl = (order: OrderRecord) => {
    const waPhone = normalizeBdPhoneForWa(order.customerPhone);
    const ref = formatOrderRef(order.id);
    const message =
      `KalyxBD ডেলিভারি OTP — অর্ডার ${ref}\n\n` +
      `প্রিয় ${order.customerName},\n` +
      `আপনার অর্ডারটি ডেলিভারির জন্য প্রস্তুত। পণ্য হাতে পাওয়ার পর ডেলিভারি ম্যানকে এই OTP কোডটি দিন:\n\n` +
      `OTP: ${order.deliveryOtp}\n\n` +
      `ধন্যবাদ — ${settings.storeName}`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
  };

  const buildSupplierForwardWaUrl = (
    order: OrderRecord,
    suppliers: Product[]
  ) => {
    const targetWa =
      (settings.supplierWhatsapp || '').replace(/[^0-9]/g, '') ||
      settings.whatsappNumber.replace(/[^0-9]/g, '');
    const ref = formatOrderRef(order.id);
    const areaText =
      order.deliveryArea === 'inside_dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে';
    const itemsWithoutPrice = order.itemsSummary
      .split('\n')
      .map((line) => line.replace(/\s*=\s*৳[0-9,]+/g, ''))
      .join('\n');
    const supplierLinks = suppliers
      .map((s) => `${s.name}: ${s.sourceUrl}`)
      .join('\n');
    const message =
      `Dropship Dispatch Order — ${settings.storeName} (${ref})\n\n` +
      `ক্রেতার নাম: ${order.customerName}\n` +
      `মোবাইল: ${order.customerPhone}\n` +
      `এলাকা: ${areaText}\n` +
      `ঠিকানা: ${order.deliveryAddress}\n\n` +
      `পণ্য তালিকা:\n${itemsWithoutPrice}` +
      (supplierLinks ? `\n\nপণ্যের লিংক:\n${supplierLinks}` : '');
    return `https://wa.me/${targetWa}?text=${encodeURIComponent(message)}`;
  };

  const buildOrderForwardMailtoUrl = (
    order: OrderRecord,
    suppliers: Product[]
  ) => {
    const ref = formatOrderRef(order.id);
    const areaText =
      order.deliveryArea === 'inside_dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে';
    const itemsWithoutPrice = order.itemsSummary
      .split('\n')
      .map((line) => line.replace(/\s*=\s*৳[0-9,]+/g, ''))
      .join('\n');
    const supplierLinks = suppliers
      .map((s) => `- ${s.name}: ${s.sourceUrl}`)
      .join('\n');
    const subject = `Dropship Order ${ref} — ${settings.storeName}`;
    const body =
      `New Dropship Order (${ref})\n\n` +
      `Customer: ${order.customerName}\n` +
      `Phone: ${order.customerPhone}\n` +
      `Area: ${areaText}\n` +
      `Address: ${order.deliveryAddress}\n` +
      `Payment: ${paymentMethodLabelBn(order.paymentMethod)}\n\n` +
      `Items:\n${itemsWithoutPrice}` +
      (supplierLinks ? `\n\nSupplier Links:\n${supplierLinks}` : '');
    const to = (settings.forwardEmail || '').trim();
    return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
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

  const handleCopyCustomerAddress = async (order: OrderRecord) => {
    const areaText =
      order.deliveryArea === 'inside_dhaka' ? 'ঢাকার ভেতরে' : 'ঢাকার বাইরে';
    const text =
      `নাম: ${order.customerName}\n` +
      `মোবাইল: ${order.customerPhone}\n` +
      `এলাকা: ${areaText}\n` +
      `ঠিকানা: ${order.deliveryAddress}\n` +
      `পেমেন্ট: ${paymentMethodLabelBn(order.paymentMethod)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedOrderId(order.id);
      onToast('ক্রেতার ঠিকানা কপি হয়েছে! এখন সাপ্লায়ার সাইটে পেস্ট করুন।');
      window.setTimeout(() => {
        setCopiedOrderId((prev) => (prev === order.id ? null : prev));
      }, 2200);
    } catch {
      onToast('ঠিকানা কপি করা যায়নি, অনুগ্রহ করে হাতে কপি করুন।');
    }
  };

  const openTrackingEditor = (order: OrderRecord) => {
    if (editingTrackingId === order.id) {
      setEditingTrackingId(null);
      return;
    }
    setEditingTrackingId(order.id);
    setTrackPartner(order.fulfillmentPartner || '');
    setTrackSupplierOrderId(order.supplierOrderId || '');
    setTrackCourier(order.courierName || '');
    setTrackCode(order.trackingCode || '');
    setTrackUrl(order.trackingUrl || '');
    setTrackLocation(order.currentLocation || '');
    setTrackDispatched(Boolean(order.supplierDispatched));
    setOrdersError('');
  };

  const handleSaveTracking = async (e: FormEvent, orderId: string) => {
    e.preventDefault();
    if (!isAdmin) return;
    setOrdersError('');

    const cleanPartner = trackPartner
      .trim()
      .slice(0, LIMITS.FULFILLMENT_PARTNER_MAX);
    const cleanSupplierOrderId = trackSupplierOrderId
      .trim()
      .slice(0, LIMITS.SUPPLIER_ORDER_ID_MAX);
    const cleanCourier = trackCourier.trim().slice(0, LIMITS.COURIER_NAME_MAX);
    const cleanCode = trackCode.trim().slice(0, LIMITS.TRACKING_CODE_MAX);
    const cleanUrl = trackUrl.trim();
    const cleanLocation = trackLocation
      .trim()
      .slice(0, LIMITS.CURRENT_LOCATION_MAX);

    if (!isValidExternalUrl(cleanUrl)) {
      setOrdersError(
        'ট্র্যাকিং লিংক অবশ্যই https:// অথবা http:// দিয়ে শুরু হতে হবে।'
      );
      return;
    }

    setSavingTracking(true);
    try {
      const patch = {
        fulfillmentPartner: cleanPartner,
        supplierOrderId: cleanSupplierOrderId,
        courierName: cleanCourier,
        trackingCode: cleanCode,
        trackingUrl: cleanUrl,
        currentLocation: cleanLocation,
        supplierDispatched: trackDispatched,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'orders', orderId), patch);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                fulfillmentPartner: cleanPartner,
                supplierOrderId: cleanSupplierOrderId,
                courierName: cleanCourier,
                trackingCode: cleanCode,
                trackingUrl: cleanUrl,
                currentLocation: cleanLocation,
                supplierDispatched: trackDispatched,
              }
            : o
        )
      );
      setEditingTrackingId(null);
      onToast('ডেলিভারি লোকেশন ও ট্র্যাকিং তথ্য সংরক্ষিত হয়েছে!');
    } catch (err) {
      setOrdersError('ট্র্যাকিং তথ্য সেভ করা যায়নি।');
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    } finally {
      setSavingTracking(false);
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
    const cleanSupportPhone = supportPhone
      .trim()
      .slice(0, LIMITS.SUPPORT_PHONE_MAX);
    const cleanSupportEmail = supportEmail
      .trim()
      .slice(0, LIMITS.SUPPORT_EMAIL_MAX);
    const cleanFacebookUrl = facebookPageUrl
      .trim()
      .slice(0, LIMITS.FACEBOOK_URL_MAX);
    const cleanPayNum = paymentNumber.trim().slice(0, LIMITS.PAYMENT_NUMBER_MAX);
    const cleanBankName = bankName.trim().slice(0, LIMITS.BANK_NAME_MAX);
    const cleanBankHolder = bankAccountName
      .trim()
      .slice(0, LIMITS.BANK_HOLDER_MAX);
    const cleanBankNumber = bankAccountNumber
      .trim()
      .slice(0, LIMITS.BANK_ACCOUNT_MAX);
    const cleanBankBranch = bankBranch.trim().slice(0, LIMITS.BANK_BRANCH_MAX);
    const cleanForwardEmail = forwardEmail.trim().slice(0, LIMITS.FORWARD_EMAIL_MAX);
    const cleanSupplierWa = supplierWhatsapp.replace(/[^0-9]/g, '');
    const cleanAmazonTag = amazonAffiliateTag
      .trim()
      .slice(0, LIMITS.AFFILIATE_TAG_MAX);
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
      cleanSupplierWa &&
      (!WHATSAPP_PATTERN.test(cleanSupplierWa) ||
        cleanSupplierWa.length < LIMITS.WHATSAPP_MIN ||
        cleanSupplierWa.length > LIMITS.SUPPLIER_WA_MAX)
    ) {
      setSettingsError(
        'সঠিক সাপ্লায়ার WhatsApp নম্বর লিখুন (যেমন: 8801712345678) অথবা ফাঁকা রাখুন।'
      );
      return;
    }
    if (cleanForwardEmail && !isValidEmail(cleanForwardEmail)) {
      setSettingsError('সঠিক ফরওয়ার্ড ইমেইল লিখুন অথবা ফাঁকা রাখুন।');
      return;
    }
    if (cleanSupportEmail && !isValidEmail(cleanSupportEmail)) {
      setSettingsError('সঠিক কাস্টমার কেয়ার ইমেইল লিখুন অথবা ফাঁকা রাখুন।');
      return;
    }
    if (cleanFacebookUrl && !isValidFacebookUrl(cleanFacebookUrl)) {
      setSettingsError(
        'সঠিক Facebook পেজ লিংক লিখুন (https://facebook.com/... অথবা https://fb.com/...) অথবা ফাঁকা রাখুন।'
      );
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
        supportPhone: cleanSupportPhone,
        supportEmail: cleanSupportEmail,
        facebookPageUrl: cleanFacebookUrl,
        deliveryInsideDhaka: Math.round(feeIn),
        deliveryOutsideDhaka: Math.round(feeOut),
        paymentNumber: cleanPayNum,
        bankName: cleanBankName,
        bankAccountName: cleanBankHolder,
        bankAccountNumber: cleanBankNumber,
        bankBranch: cleanBankBranch,
        forwardEmail: cleanForwardEmail,
        supplierWhatsapp: cleanSupplierWa,
        amazonAffiliateTag: cleanAmazonTag,
      };
      await setDoc(doc(db, 'storeSettings', 'main'), {
        ...nextSettings,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      if (uploadedLogoData) {
        await setDoc(doc(db, 'productImages', 'store-logo'), {
          imageData: uploadedLogoData,
          ownerId: user.uid,
          updatedAt: serverTimestamp(),
        });
        onSettingsSaved(nextSettings, uploadedLogoData);
      } else {
        await deleteDoc(doc(db, 'productImages', 'store-logo')).catch(() => {});
        onSettingsSaved(nextSettings, '');
      }
      onToast('লোগো ও শপ সেটিংস সংরক্ষিত হয়েছে!');
    } catch (err) {
      setSettingsError('সেটিংস সেভ করতে সমস্যা হয়েছে।');
      handleFirestoreError(err, OperationType.WRITE, 'storeSettings/main');
    } finally {
      setSavingSettings(false);
    }
  };

  // Match supplier URLs for admin fulfillment inside each order card
  const findOrderSuppliers = (itemsSummary: string): Product[] => {
    return allProducts.filter(
      (p) =>
        p.sourceUrl &&
        isValidExternalUrl(p.sourceUrl) &&
        itemsSummary.includes(p.name)
    );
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
              src="/pwa-192x192.png"
              alt={settings.storeName}
              className="w-9 h-9 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">
                {isAdmin
                  ? editingProduct
                    ? 'পণ্য ও লাভ সম্পাদনা (অ্যাডমিন)'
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
              <>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg border border-emerald-200 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <span className="sm:hidden">{signingIn ? 'হচ্ছে...' : 'বদলান'}</span>
                  <span className="hidden sm:inline">
                    {signingIn ? 'হচ্ছে...' : 'অ্যাকাউন্ট পরিবর্তন'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>লগ আউট</span>
                </button>
              </>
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

        {user && authError && (
          <div className="px-5 pt-3">
            <p
              role="alert"
              className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 leading-relaxed"
            >
              {authError}
            </p>
          </div>
        )}

        {user && !user.emailVerified && (
          <div className="px-5 pt-3">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-amber-950 leading-relaxed">
                <strong>ইমেইল ভেরিফাই বাকি:</strong> অর্ডার করতে <strong>{user.email}</strong>-এ পাঠানো লিংকে ক্লিক করুন (Spam ফোল্ডারও দেখুন)।
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onCheckVerification}
                  disabled={verifyingEmail}
                  className="px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {verifyingEmail ? 'হচ্ছে...' : 'চেক করুন'}
                </button>
                <button
                  type="button"
                  onClick={onResendVerification}
                  disabled={verifyingEmail}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 rounded-lg cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  আবার পাঠান
                </button>
              </div>
            </div>
          </div>
        )}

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
            <p className="text-sm text-slate-600 max-w-md mx-auto mb-5 leading-relaxed">
              Google অ্যাকাউন্ট অথবা KalyxBD-তে নতুন ইমেইল ও পাসওয়ার্ড অ্যাকাউন্ট খুলে অর্ডার করতে পারবেন।
            </p>
            {authError && (
              <p
                role="alert"
                className="max-w-md mx-auto mb-4 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-left leading-relaxed"
              >
                {authError}
              </p>
            )}
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="inline-flex items-center gap-2.5 px-6 py-3 bg-slate-900 hover:bg-emerald-600 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <span>
                {signingIn
                  ? 'লগ ইন হচ্ছে...'
                  : 'Google বা নতুন অ্যাকাউন্ট দিয়ে লগ ইন করুন'}
              </span>
            </button>
          </div>
        ) : (
          <>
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
                  {unreadCancelledCount > 0 && (
                    <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums leading-none">
                      {unreadCancelledCount > 9 ? '9+' : unreadCancelledCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('accounts')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === 'accounts'
                      ? 'text-emerald-700 border-emerald-600 bg-white rounded-t-lg'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>অ্যাকাউন্ট</span>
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
                {onOpenQrCenter && (
                  <button
                    type="button"
                    onClick={() => onOpenQrCenter('shop')}
                    className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 my-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR ও প্রিন্ট</span>
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5">
              {/* TAB 1: Product Form (ADMIN ONLY) */}
              {isAdmin && activeTab === 'product' && (
                <form onSubmit={handleProductSubmit} className="space-y-4">
                  {!editingProduct && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-emerald-900">
                          প্রস্তুত পোশাক, ঘড়ি ও পাওয়ার ব্যাংক যোগ করবেন?
                        </h4>
                        <p className="text-xs text-emerald-800/80 mt-0.5">
                          এক ক্লিকেই যেগুলো এখনো আপনার স্টোরে নেই সেগুলো ক্লাউডে যুক্ত হবে (আগের কোনো পণ্য পরিবর্তন হবে না)।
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
                          {seeding
                            ? 'যোগ হচ্ছে...'
                            : cloudProductCount === 0
                            ? 'সব স্টার্টার পণ্য যোগ করুন'
                            : 'নতুন নমুনা পণ্য যোগ করুন'}
                        </span>
                      </button>
                    </div>
                  )}

                  {productError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {productError}
                    </p>
                  )}

                  {/* Sale mode switch: Dropship vs Affiliate */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSaleMode('dropship')}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        saleMode === 'dropship'
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-sm font-bold">ড্রপশিপ মোড</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        ক্রেতা KalyxBD থেকে অর্ডার করবে; আপনি সাপ্লায়ার থেকে পাঠাবেন।
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSaleMode('affiliate')}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        saleMode === 'affiliate'
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-sm font-bold">অ্যাফিলিয়েট মোড</p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        “এখনই কিনুন” চাপলে সরাসরি আপনার অ্যাফিলিয়েট লিংকে যাবে।
                      </p>
                    </button>
                  </div>

                  {/* Supplier / Affiliate Link Box */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Globe className="w-4 h-4 text-emerald-600" />
                      <span>
                        {saleMode === 'affiliate'
                          ? 'অ্যাফিলিয়েট ট্র্যাকিং লিংক (Daraz / Amazon / Alibaba)'
                          : 'সাপ্লায়ার পণ্যের লিংক (Daraz / Amazon / Alibaba)'}
                      </span>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {saleMode === 'affiliate'
                          ? 'আপনার অ্যাফিলিয়েট লিংক (URL) *'
                          : 'সাপ্লায়ার লিংক (URL — শুধু আপনি অর্ডার করার সময় দেখবেন)'}
                      </label>
                      <input
                        type="url"
                        required={saleMode === 'affiliate'}
                        maxLength={LIMITS.URL_MAX}
                        value={sourceUrl}
                        onChange={(e) => handleSourceUrlChange(e.target.value)}
                        placeholder="https://www.daraz.com.bd/... বা amazon.com/... বা alibaba.com/..."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                      />
                      {sourceUrl.trim() && isValidExternalUrl(sourceUrl.trim()) && (
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <a
                            href={sourceUrl.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white text-emerald-700 border border-emerald-200 rounded-md hover:bg-emerald-50"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>লিংক টেস্ট করুন</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard
                                .writeText(sourceUrl.trim())
                                .then(() => onToast('অ্যাফিলিয়েট/সাপ্লায়ার লিংক কপি হয়েছে!'))
                                .catch(() => onToast('লিংক কপি করা যায়নি।'));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white text-slate-700 border border-slate-300 rounded-md hover:bg-slate-100 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>লিংক কপি</span>
                          </button>
                          {amazonAffiliateTag.trim() &&
                            sourceUrl.toLowerCase().includes('amazon.') && (
                              <button
                                type="button"
                                onClick={() => {
                                  const tagged = appendAmazonAffiliateTag(
                                    sourceUrl,
                                    amazonAffiliateTag
                                  );
                                  setSourceUrl(tagged);
                                  onToast(
                                    `Amazon ট্যাগ (${amazonAffiliateTag.trim()}) যুক্ত হয়েছে!`
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 text-white rounded-md hover:bg-emerald-700 cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>Amazon ট্যাগ যুক্ত করুন</span>
                              </button>
                            )}
                        </div>
                      )}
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

                  {/* Name, Category, Pricing & Private Profit Margin */}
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
                        placeholder="যেমন: ওয়্যারলেস ব্লুটুথ ইয়ারবাডস"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        ক্যাটাগরি *
                      </label>
                      <select
                        value={category}
                        onChange={(e) => {
                          const nextCat = e.target.value as ProductCategory;
                          setCategory(nextCat);
                          const currentTrim = variantsInput.trim();
                          if (
                            nextCat === 'electronics' &&
                            (currentTrim === '' ||
                              currentTrim === 'M, L, XL' ||
                              currentTrim === 'M, L, XL, XXL')
                          ) {
                            setVariantsInput('White, Black');
                          } else if (
                            nextCat === 'clothing' &&
                            (currentTrim === '' ||
                              currentTrim === 'White, Black' ||
                              currentTrim === 'Standard')
                          ) {
                            setVariantsInput('M, L, XL');
                          }
                          if (!editingProduct) {
                            setIconKey(nextCat === 'electronics' ? 'earbuds' : 'tshirt');
                          }
                        }}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="clothing">পোশাক (Clothing)</option>
                        <option value="electronics">ইলেকট্রনিক্স (Electronics)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        বিক্রয়মূল্য / ছাড়ের পরের দাম (৳) *
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        max={LIMITS.PRODUCT_PRICE_MAX}
                        value={price}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setPrice(nextVal);
                          const pNum = Number(nextVal);
                          const oNum = Number(originalPrice);
                          if (nextVal.trim() !== '' && Number.isFinite(pNum) && oNum > pNum) {
                            setDiscountPercentInput(String(getDiscountPercent(pNum, oNum)));
                          } else if (oNum > 0) {
                            setDiscountPercentInput('');
                          }
                        }}
                        placeholder="ক্রেতা যা দেখবে (যেমন: 799)"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                      />
                      {sourceUrl.trim() && isValidExternalUrl(sourceUrl.trim()) && (
                        <a
                          href={sourceUrl.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>
                            {platformLabel(sourcePlatform)} খুলে সঠিক দাম দেখে বসান
                          </span>
                        </a>
                      )}
                    </div>

                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-rose-50/60 border border-rose-200/80 rounded-xl p-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-800 mb-1">
                          পূর্বের / আসল দাম (৳ — ঐচ্ছিক)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={LIMITS.PRODUCT_PRICE_MAX}
                          value={originalPrice}
                          onChange={(e) => {
                            const nextOrig = e.target.value;
                            setOriginalPrice(nextOrig);
                            const oNum = Number(nextOrig);
                            const pNum = Number(price);
                            const pctNum = Number(discountPercentInput);
                            if (nextOrig.trim() === '' || !Number.isFinite(oNum) || oNum <= 0) {
                              setDiscountPercentInput('');
                            } else if (price.trim() !== '' && Number.isFinite(pNum) && pNum > 0) {
                              const pct = getDiscountPercent(pNum, oNum);
                              setDiscountPercentInput(pct > 0 ? String(pct) : '');
                            } else if (Number.isFinite(pctNum) && pctNum >= 1 && pctNum <= 99) {
                              setPrice(String(Math.round(oNum * (1 - pctNum / 100))));
                            }
                          }}
                          placeholder="যেমন: 1500 (কেটে দেখাবে)"
                          className="w-full px-3 py-2 text-sm bg-white border border-rose-200 rounded-lg tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-800 mb-1">
                          ছাড় (%) — অটো হিসাব
                        </label>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          max={99.99}
                          value={discountPercentInput}
                          onChange={(e) => {
                            const nextPctStr = e.target.value;
                            setDiscountPercentInput(nextPctStr);
                            if (nextPctStr.trim() === '') return;
                            const pctNum = Number(nextPctStr);
                            if (!Number.isFinite(pctNum) || pctNum <= 0 || pctNum >= 100) return;
                            const oNum = Number(originalPrice);
                            const pNum = Number(price);
                            if (Number.isFinite(oNum) && oNum > 0) {
                              setPrice(String(Math.round(oNum * (1 - pctNum / 100))));
                            } else if (Number.isFinite(pNum) && pNum > 0) {
                              setOriginalPrice(
                                String(Math.round(pNum / (1 - pctNum / 100)))
                              );
                            }
                          }}
                          placeholder="যেমন: 46.5"
                          className="w-full px-3 py-2 text-sm bg-white border border-rose-200 rounded-lg tabular-nums"
                        />
                      </div>
                      {(() => {
                        const previewPct = getDiscountPercent(
                          Number(price || 0),
                          Number(originalPrice || 0)
                        );
                        if (previewPct > 0) {
                          return (
                            <p className="sm:col-span-2 text-[11px] font-semibold text-rose-700 tabular-nums">
                              ক্রেতা কার্ডে দেখবে: -{previewPct}% ছাড় ({formatBDT(Number(originalPrice))} → {formatBDT(Number(price))})
                            </p>
                          );
                        }
                        if (
                          originalPrice.trim() !== '' &&
                          Number(originalPrice) > 0 &&
                          Number(originalPrice) <= Number(price || 0)
                        ) {
                          return (
                            <p className="sm:col-span-2 text-[11px] font-medium text-amber-700">
                              ছাড় (%) দেখাতে পূর্বের দাম অবশ্যই বিক্রয়মূল্যের চেয়ে বেশি হতে হবে।
                            </p>
                          );
                        }
                        return (
                          <p className="sm:col-span-2 text-[11px] text-slate-600">
                            পূর্বের দাম ও বিক্রয়মূল্য দিলে ছাড়ের % নিজে থেকেই হিসাব হবে; অথবা ছাড় (%) লিখলে দাম অটো হিসাব হবে।
                          </p>
                        );
                      })()}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        কেনা দাম (৳ — গোপন, শুধু আপনি দেখবেন)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={LIMITS.PRODUCT_PRICE_MAX}
                        value={costPrice}
                        onChange={(e) => setCostPrice(e.target.value)}
                        placeholder="সাপ্লায়ার খরচ (যেমন: 1100)"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                      />
                      {estimatedProfit !== null && (
                        <p
                          className={`text-[11px] font-semibold mt-1 tabular-nums ${
                            estimatedProfit >= 0
                              ? 'text-emerald-700'
                              : 'text-red-600'
                          }`}
                        >
                          প্রতি পিসে সম্ভাব্য লাভ: {formatBDT(estimatedProfit)}
                        </p>
                      )}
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
                        placeholder={
                          category === 'electronics'
                            ? 'White, Black অথবা Standard'
                            : 'M, L, XL'
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {(category === 'electronics'
                          ? ['White, Black', 'Black', 'Standard', '64GB, 128GB']
                          : ['M, L, XL', 'M, L, XL, XXL', 'Free Size', 'Black, White']
                        ).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setVariantsInput(preset)}
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded border cursor-pointer ${
                              variantsInput.trim() === preset
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        গোপন সাপ্লায়ার / কমিশন নোট
                      </label>
                      <input
                        type="text"
                        maxLength={400}
                        value={supplierNote}
                        onChange={(e) => setSupplierNote(e.target.value)}
                        placeholder="যেমন: Daraz সেলার, ৮% কমিশন"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        এটি শুধু আপনি দেখবেন (ক্রেতা দেখবে না)। ক্রেতাকে ছাড় (%) দেখাতে উপরের &ldquo;পূর্বের দাম / ছাড় (%)&rdquo; ঘর ব্যবহার করুন।
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-semibold text-slate-700">
                        পণ্যের বিবরণ
                      </label>
                      <span className="text-[11px] text-slate-500 tabular-nums">
                        {description.length}/{LIMITS.PRODUCT_DESC_MAX}
                      </span>
                    </div>
                    <textarea
                      rows={5}
                      maxLength={LIMITS.PRODUCT_DESC_MAX}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      onBlur={(e) => {
                        const cleaned = sanitizeProductDescription(e.target.value);
                        if (cleaned !== e.target.value) setDescription(cleaned);
                      }}
                      placeholder="পণ্যের ফিচার, কোয়ালিটি বা ডেলিভারি সময় বিস্তারিত লিখুন..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-y"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                    <div className="sm:col-span-2 space-y-3">
                      {/* Direct photo upload from phone gallery or computer */}
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={productFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleProductFileChange(e)}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={uploadingPhoto}
                          onClick={() => productFileInputRef.current?.click()}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-lg transition-colors cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {uploadingPhoto
                              ? 'ছবি প্রসেস হচ্ছে...'
                              : uploadedImageData
                              ? 'অন্য ছবি আপলোড করুন'
                              : 'ফোন / পিসি থেকে ছবি আপলোড'}
                          </span>
                        </button>
                        {(uploadedImageData || imageUrl) && (
                          <button
                            type="button"
                            onClick={() => {
                              setUploadedImageData('');
                              setImageUrl('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>ছবি সরান</span>
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          অথবা ছবির লিংক (URL) পেস্ট করুন
                        </label>
                        <input
                          type="text"
                          maxLength={LIMITS.IMAGE_URL_MAX}
                          value={imageUrl}
                          onChange={(e) => {
                            setImageUrl(e.target.value);
                            if (e.target.value.trim()) {
                              setUploadedImageData('');
                            }
                          }}
                          placeholder="https://... (Daraz/Amazon থেকে ছবির লিংক কপি করে দিন)"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          JPG, PNG বা WebP যেকোনো ছবি আপলোড করলে অটো-কম্প্রেস হয়ে সেভ হবে।
                        </p>
                      </div>

                      {/* Additional Multi-Image Product Gallery (up to 4 extra photos) */}
                      <div className="pt-3 border-t border-slate-200/80 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-slate-800">
                            অতিরিক্ত ছবি (গ্যালারি — {galleryItems.length}/
                            {LIMITS.PRODUCT_GALLERY_MAX})
                          </label>
                          <input
                            ref={galleryFileInputRef}
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp,image/*"
                            onChange={(e) => void handleGalleryFilesChange(e)}
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={
                              uploadingGallery ||
                              galleryItems.length >= LIMITS.PRODUCT_GALLERY_MAX
                            }
                            onClick={() => galleryFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold bg-slate-900 hover:bg-emerald-600 disabled:bg-slate-300 text-white rounded-lg transition-colors cursor-pointer"
                          >
                            <Upload className="w-3 h-3" />
                            <span>
                              {uploadingGallery
                                ? 'প্রসেস হচ্ছে...'
                                : 'একাধিক ছবি আপলোড'}
                            </span>
                          </button>
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={LIMITS.IMAGE_URL_MAX}
                            value={galleryUrlDraft}
                            onChange={(e) => setGalleryUrlDraft(e.target.value)}
                            placeholder="অতিরিক্ত ছবির লিংক (https://...)"
                            className="flex-1 min-w-0 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={
                              !galleryUrlDraft.trim() ||
                              galleryItems.length >= LIMITS.PRODUCT_GALLERY_MAX
                            }
                            onClick={handleAddGalleryUrl}
                            className="px-3 py-1.5 text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-50 rounded-lg shrink-0 cursor-pointer"
                          >
                            যোগ করুন
                          </button>
                        </div>

                        {galleryItems.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {galleryItems.map((item, idx) => (
                              <div
                                key={`${item.id || item.kind}-${idx}`}
                                className="relative w-16 h-16 rounded-lg overflow-hidden border border-slate-200 bg-white group"
                              >
                                <img
                                  src={item.value}
                                  alt={`গ্যালারি ছবি ${idx + 1}`}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-contain"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setGalleryItems((prev) =>
                                      prev.filter((_, i) => i !== idx)
                                    )
                                  }
                                  aria-label="ছবি সরান"
                                  className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {STUDIO_PHOTO_GALLERY.map((opt) => (
                          <button
                            key={opt.url}
                            type="button"
                            onClick={() => {
                              setUploadedImageData('');
                              setImageUrl(opt.url);
                            }}
                            className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                              !uploadedImageData && imageUrl === opt.url
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-800 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-1">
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

                        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={inStock}
                            onChange={(e) => setInStock(e.target.checked)}
                            className="w-4 h-4 accent-emerald-600 rounded"
                          />
                          <span>স্টকে আছে</span>
                        </label>
                      </div>

                      <div className="pt-2 flex flex-wrap items-center gap-3">
                        <div className="flex-1 min-w-[180px]">
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            স্টকে কয়টি পণ্য আছে (সংখ্যা — ঐচ্ছিক)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={LIMITS.STOCK_QTY_MAX}
                            step={1}
                            value={stockQty}
                            onChange={(e) => {
                              const v = e.target.value;
                              setStockQty(v);
                              if (v.trim() === '') return;
                              const num = Number(v);
                              if (Number.isFinite(num)) {
                                setInStock(num > 0);
                              }
                            }}
                            placeholder="যেমন: 10 (ফাঁকা রাখলে সংখ্যা দেখাবে না)"
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums"
                          />
                        </div>
                        <p className="text-[11px] text-slate-500 max-w-xs">
                          যেমন <strong>10</strong> লিখলে কার্ডে <strong>&ldquo;স্টকে আছে: 10 টি&rdquo;</strong> দেখাবে, আর <strong>0</strong> লিখলে <strong>&ldquo;স্টক আউট&rdquo;</strong> হয়ে যাবে।
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-slate-600 mb-1.5">
                        প্রিভিউ
                      </p>
                      <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                        <ProductVisual
                          imageUrl={uploadedImageData || imageUrl}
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

              {/* TAB 2: Orders + Admin Dropship Supplier Fulfillment Links */}
              {activeTab === 'orders' && (() => {
                const trackQ = orderTrackQuery.trim().toLowerCase();
                const visibleOrders = trackQ
                  ? orders.filter((o) => {
                      const ref = formatOrderRef(o.id).toLowerCase();
                      const trx = (o.paymentTrxId || '').toLowerCase();
                      const code = (o.trackingCode || '').toLowerCase();
                      const nameMatch = isAdmin
                        ? o.customerName.toLowerCase().includes(trackQ) ||
                          o.customerPhone.toLowerCase().includes(trackQ)
                        : false;
                      return (
                        ref.includes(trackQ) ||
                        o.id.toLowerCase().includes(trackQ) ||
                        trx.includes(trackQ) ||
                        code.includes(trackQ) ||
                        nameMatch
                      );
                    })
                  : orders;

                return (
                <div className="space-y-4">
                  {/* Live tracking search by Transaction ID (TrxID), Order Ref, or Tracking Code */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={orderTrackQuery}
                      onChange={(e) => setOrderTrackQuery(e.target.value)}
                      placeholder={
                        isAdmin
                          ? 'TrxID, অর্ডার নং (EC-...), ফোন বা নাম দিয়ে খুঁজুন...'
                          : 'Transaction ID (TrxID) বা অর্ডার নং (EC-...) দিয়ে ট্র্যাক করুন...'
                      }
                      className="w-full pl-9 pr-16 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                    {orderTrackQuery && (
                      <button
                        type="button"
                        onClick={() => setOrderTrackQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        মুছুন
                      </button>
                    )}
                  </div>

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
                  ) : visibleOrders.length === 0 ? (
                    <div className="py-10 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200 px-4">
                      <p className="text-sm font-semibold text-slate-700 mb-1">
                        এই Transaction ID / অর্ডার নম্বরে কোনো অর্ডার পাওয়া যায়নি।
                      </p>
                      <p className="text-xs text-slate-500">
                        সঠিক TrxID অথবা EC-... নম্বর লিখে আবার চেষ্টা করুন।
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {visibleOrders.map((order) => {
                        const suppliers = isAdmin
                          ? findOrderSuppliers(order.itemsSummary)
                          : [];
                        const canCustomerCancel =
                          order.status === 'pending' ||
                          order.status === 'confirmed';
                        return (
                          <div
                            key={order.id}
                            className="border border-slate-200 rounded-xl p-4 bg-white space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-sm flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                  {formatOrderRef(order.id)}
                                </span>
                                <span className="font-bold text-slate-900">
                                  {order.customerName}
                                </span>
                                <span className="text-slate-300">·</span>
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
                                    <span
                                      className={`text-xs font-semibold ${
                                        order.status === 'cancelled'
                                          ? 'text-red-600'
                                          : 'text-emerald-700'
                                      }`}
                                    >
                                      {statusLabelBn(order.status)}
                                    </span>
                                    {canCustomerCancel &&
                                      (confirmCancelId === order.id ? (
                                        <span className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleOrderStatusChange(
                                                order.id,
                                                'cancelled'
                                              )
                                            }
                                            className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                                          >
                                            নিশ্চিত বাতিল
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setConfirmCancelId(null)
                                            }
                                            className="text-[11px] font-semibold text-slate-600 hover:underline cursor-pointer"
                                          >
                                            না
                                          </button>
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmCancelId(order.id)
                                          }
                                          className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                                        >
                                          বাতিল করুন
                                        </button>
                                      ))}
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

                            {/* Payment verification details */}
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-700 bg-slate-50 border border-slate-200/70 rounded-lg px-2.5 py-1.5">
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                                <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                                <span>পেমেন্ট: {paymentMethodLabelBn(order.paymentMethod)}</span>
                              </span>
                              {order.paymentTrxId && (
                                <span className="font-mono">
                                  TrxID: <strong>{order.paymentTrxId}</strong>
                                </span>
                              )}
                              {order.paymentSender && (
                                <span className="tabular-nums">
                                  প্রেরক: {order.paymentSender}
                                </span>
                              )}
                              {onPrintOrderReceipt && (
                                <button
                                  type="button"
                                  onClick={() => onPrintOrderReceipt(order)}
                                  className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <QrCode className="w-3 h-3" />
                                  <span>QR ও TrxID প্রিন্ট</span>
                                </button>
                              )}
                            </div>

                            {/* Visual delivery progress timeline & live location tracker */}
                            {order.status !== 'cancelled' && (
                              <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-lg p-3 text-xs text-emerald-950 space-y-2.5">
                                <div className="grid grid-cols-4 gap-1 text-center">
                                  {[
                                    { label: 'অর্ডার গৃহীত', done: true },
                                    {
                                      label: 'কোম্পানিতে পাঠানো',
                                      done:
                                        Boolean(order.supplierDispatched) ||
                                        order.status === 'confirmed' ||
                                        order.status === 'shipped' ||
                                        order.status === 'delivered',
                                    },
                                    {
                                      label: 'পথে আছে',
                                      done:
                                        order.status === 'shipped' ||
                                        order.status === 'delivered',
                                    },
                                    {
                                      label: 'ডেলিভারড',
                                      done: order.status === 'delivered',
                                    },
                                  ].map((step) => (
                                    <div key={step.label} className="space-y-1">
                                      <div
                                        className={`h-1.5 rounded-full ${
                                          step.done
                                            ? 'bg-emerald-600'
                                            : 'bg-emerald-200/80'
                                        }`}
                                      />
                                      <p
                                        className={`text-[10px] font-semibold leading-tight ${
                                          step.done
                                            ? 'text-emerald-900'
                                            : 'text-slate-500'
                                        }`}
                                      >
                                        {step.label}
                                      </p>
                                    </div>
                                  ))}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
                                    <Truck className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      ডেলিভারি কোম্পানি:{' '}
                                      {order.fulfillmentPartner || 'পার্টনার কোম্পানি'}
                                      {order.courierName
                                        ? ` (${order.courierName})`
                                        : ''}
                                    </span>
                                  </span>
                                  {order.trackingUrl &&
                                    isValidExternalUrl(order.trackingUrl) && (
                                      <a
                                        href={order.trackingUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                                      >
                                        <span>লাইভ ট্র্যাক</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900/90">
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                    <span>
                                      বর্তমান লোকেশন:{' '}
                                      <strong>
                                        {order.currentLocation ||
                                          (order.status === 'delivered'
                                            ? 'ডেলিভারি সম্পন্ন হয়েছে'
                                            : order.status === 'shipped'
                                            ? 'ডেলিভারির পথে (কুরিয়ার / রাইডার)'
                                            : order.supplierDispatched ||
                                              order.status === 'confirmed'
                                            ? 'মূল কোম্পানিতে প্রসেসিং চলছে'
                                            : order.paymentMethod === 'COD'
                                            ? 'অর্ডার গৃহীত — কনফার্মেশনের অপেক্ষায়'
                                            : 'পেমেন্ট যাচাই ও প্রক্রিয়াধীন')}
                                      </strong>
                                    </span>
                                  </span>
                                  <a
                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                      order.currentLocation || order.deliveryAddress
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline whitespace-nowrap"
                                  >
                                    <span>ম্যাপে দেখুন</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>

                                {(order.trackingCode ||
                                  (isAdmin && order.supplierOrderId)) && (
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-emerald-900/90 tabular-nums pt-0.5 border-t border-emerald-200/70">
                                    {order.trackingCode && (
                                      <span>
                                        ট্র্যাকিং কোড:{' '}
                                        <strong className="font-mono">
                                          {order.trackingCode}
                                        </strong>
                                      </span>
                                    )}
                                    {isAdmin && order.supplierOrderId && (
                                      <span>
                                        কোম্পানি অর্ডার নং:{' '}
                                        <strong className="font-mono">
                                          {order.supplierOrderId}
                                        </strong>
                                      </span>
                                    )}
                                  </div>
                                )}

                                {/* Delivery OTP display (live to customer & admin) */}
                                {order.otpVerified ? (
                                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 pt-1 border-t border-emerald-200/70">
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>OTP যাচাইকৃত ডেলিভারি সম্পন্ন হয়েছে</span>
                                  </div>
                                ) : order.deliveryOtp ? (
                                  <div className="bg-amber-50 border border-amber-300 rounded-lg p-2.5 text-xs text-amber-950 space-y-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="inline-flex items-center gap-1.5 font-semibold">
                                        <ShieldCheck className="w-3.5 h-3.5 text-amber-700" />
                                        <span>ডেলিভারি OTP:</span>
                                      </span>
                                      <span className="font-mono text-base font-extrabold tracking-widest text-slate-900 bg-white px-2.5 py-0.5 rounded border border-amber-300">
                                        {order.deliveryOtp}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-amber-900/90">
                                      {isAdmin
                                        ? 'ক্রেতাকে WhatsApp-এ OTP পাঠান এবং ডেলিভারির সময় ক্রেতার কাছ থেকে এই কোড মিলিয়ে নিন।'
                                        : 'পণ্য হাতে পাওয়ার পর এই OTP কোডটি ডেলিভারি ম্যানকে দিন।'}
                                    </p>
                                  </div>
                                ) : null}
                              </div>
                            )}

                            {/* Admin dropship fulfillment actions: send order & OTP to customer, copy address, supplier links, tracking editor */}
                            {isAdmin && (
                              <div className="space-y-2 pt-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <a
                                    href={buildCustomerOrderWaUrl(order)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 text-white rounded-md hover:bg-emerald-700 transition-colors"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>ক্রেতাকে অর্ডার পাঠান</span>
                                  </a>

                                  {order.status !== 'cancelled' &&
                                    order.status !== 'delivered' &&
                                    (!order.deliveryOtp ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleGenerateOtp(order.id)
                                        }
                                        disabled={otpBusyOrderId === order.id}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-amber-500 text-white rounded-md hover:bg-amber-600 transition-colors cursor-pointer disabled:opacity-60"
                                      >
                                        <ShieldCheck className="w-3 h-3" />
                                        <span>OTP তৈরি করুন</span>
                                      </button>
                                    ) : (
                                      <a
                                        href={buildCustomerOtpWaUrl(order)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-300 rounded-md hover:bg-amber-100 transition-colors"
                                      >
                                        <Send className="w-3 h-3" />
                                        <span>WhatsApp-এ OTP পাঠান</span>
                                      </a>
                                    ))}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopyCustomerAddress(order)
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-900 text-white rounded-md hover:bg-emerald-600 transition-colors cursor-pointer"
                                  >
                                    {copiedOrderId === order.id ? (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>ঠিকানা কপি হয়েছে</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        <span>ঠিকানা কপি (কোম্পানিতে দিন)</span>
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openTrackingEditor(order)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white text-slate-700 border border-slate-300 rounded-md hover:border-emerald-600 hover:text-emerald-700 transition-colors cursor-pointer"
                                  >
                                    <MapPin className="w-3 h-3" />
                                    <span>
                                      {editingTrackingId === order.id
                                        ? 'ট্র্যাকিং ফর্ম বন্ধ'
                                        : 'লোকেশন ও ট্র্যাকিং দিন'}
                                    </span>
                                  </button>
                                  <a
                                    href={buildSupplierForwardWaUrl(
                                      order,
                                      suppliers
                                    )}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white text-emerald-800 border border-emerald-300 rounded-md hover:bg-emerald-50 transition-colors"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>সাপ্লায়ার WhatsApp</span>
                                  </a>
                                  <a
                                    href={buildOrderForwardMailtoUrl(
                                      order,
                                      suppliers
                                    )}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white text-slate-700 border border-slate-300 rounded-md hover:border-emerald-600 hover:text-emerald-700 transition-colors"
                                  >
                                    <Mail className="w-3 h-3" />
                                    <span>ইমেইলে ফরওয়ার্ড</span>
                                  </a>
                                  {suppliers
                                    .filter(
                                      (sup) =>
                                        sup.sourceUrl &&
                                        isValidExternalUrl(sup.sourceUrl)
                                    )
                                    .map((sup) => (
                                      <a
                                        key={sup.id}
                                        href={sup.sourceUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md hover:bg-emerald-100"
                                      >
                                        <span>
                                          {platformLabel(sup.sourcePlatform)}-এ পাঠান
                                        </span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    ))}
                                </div>

                                {order.deliveryOtp &&
                                  !order.otpVerified &&
                                  order.status !== 'cancelled' &&
                                  order.status !== 'delivered' && (
                                    <div className="flex flex-wrap items-center gap-2 bg-amber-50/70 border border-amber-200 rounded-lg p-2">
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={10}
                                        value={otpInputByOrder[order.id] || ''}
                                        onChange={(e) =>
                                          setOtpInputByOrder((prev) => ({
                                            ...prev,
                                            [order.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="ক্রেতার OTP লিখুন"
                                        className="flex-1 min-w-[140px] px-2.5 py-1 text-xs font-mono bg-white border border-amber-300 rounded-md"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleVerifyDeliveryOtp(order)
                                        }
                                        disabled={otpBusyOrderId === order.id}
                                        className="px-3 py-1 text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md cursor-pointer disabled:opacity-60"
                                      >
                                        OTP যাচাই করে ডেলিভারড করুন
                                      </button>
                                      {otpErrorByOrder[order.id] && (
                                        <p className="w-full text-[11px] font-medium text-red-700">
                                          {otpErrorByOrder[order.id]}
                                        </p>
                                      )}
                                    </div>
                                  )}

                                {editingTrackingId === order.id && (
                                  <form
                                    onSubmit={(e) =>
                                      void handleSaveTracking(e, order.id)
                                    }
                                    className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5"
                                  >
                                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-900 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={trackDispatched}
                                        onChange={(e) =>
                                          setTrackDispatched(e.target.checked)
                                        }
                                        className="w-4 h-4 accent-emerald-600 rounded"
                                      />
                                      <span>
                                        মূল কোম্পানিতে অর্ডার পাঠানো হয়েছে
                                      </span>
                                    </label>
                                    <input
                                      type="text"
                                      maxLength={LIMITS.CURRENT_LOCATION_MAX}
                                      value={trackLocation}
                                      onChange={(e) =>
                                        setTrackLocation(e.target.value)
                                      }
                                      placeholder="বর্তমান ডেলিভারি লোকেশন (যেমন: ঢাকা সেন্ট্রাল হাব, উত্তরা সেক্টর ৭)"
                                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                    />
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                      <input
                                        type="text"
                                        maxLength={LIMITS.FULFILLMENT_PARTNER_MAX}
                                        value={trackPartner}
                                        onChange={(e) =>
                                          setTrackPartner(e.target.value)
                                        }
                                        placeholder="ডেলিভারি কোম্পানি (যেমন: Daraz / Amazon)"
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                      />
                                      <input
                                        type="text"
                                        maxLength={LIMITS.SUPPLIER_ORDER_ID_MAX}
                                        value={trackSupplierOrderId}
                                        onChange={(e) =>
                                          setTrackSupplierOrderId(e.target.value)
                                        }
                                        placeholder="কোম্পানি অর্ডার আইডি (শুধু আপনি দেখবেন)"
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                      />
                                      <input
                                        type="text"
                                        maxLength={LIMITS.COURIER_NAME_MAX}
                                        value={trackCourier}
                                        onChange={(e) =>
                                          setTrackCourier(e.target.value)
                                        }
                                        placeholder="কুরিয়ার (যেমন: DEX, Steadfast, Pathao)"
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                      />
                                      <input
                                        type="text"
                                        maxLength={LIMITS.TRACKING_CODE_MAX}
                                        value={trackCode}
                                        onChange={(e) =>
                                          setTrackCode(e.target.value)
                                        }
                                        placeholder="ট্র্যাকিং কোড (ক্রেতা দেখতে পাবেন)"
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                      />
                                    </div>
                                    <input
                                      type="url"
                                      maxLength={LIMITS.URL_MAX}
                                      value={trackUrl}
                                      onChange={(e) => setTrackUrl(e.target.value)}
                                      placeholder="ট্র্যাকিং লিংক URL (https://...)"
                                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                    />
                                    <div className="flex justify-end gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setEditingTrackingId(null)}
                                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                                      >
                                        বাতিল
                                      </button>
                                      <button
                                        type="submit"
                                        disabled={savingTracking}
                                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 rounded-md cursor-pointer"
                                      >
                                        {savingTracking
                                          ? 'সেভ হচ্ছে...'
                                          : 'ট্র্যাকিং সেভ করুন'}
                                      </button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                              <span className="truncate max-w-sm">
                                {order.deliveryAddress}
                              </span>
                              <span className="font-bold text-emerald-700 tabular-nums text-sm">
                                মোট: {formatBDT(order.total)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!isAdmin &&
                    (settings.supportPhone ||
                      settings.supportEmail ||
                      (settings.whatsappNumber &&
                        settings.whatsappNumber !== '8801700000000')) && (
                      <div className="mt-4 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 space-y-2">
                        <p className="text-xs font-bold text-slate-900">
                          কাস্টমার কেয়ার / সাহায্য দরকার?
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {settings.supportPhone && (
                            <a
                              href={`tel:${settings.supportPhone.replace(/[^+\d]/g, '')}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 text-xs font-semibold text-slate-800"
                            >
                              <Phone className="w-3.5 h-3.5 text-emerald-700" />
                              <span className="tabular-nums">{settings.supportPhone}</span>
                            </a>
                          )}
                          {settings.whatsappNumber && (
                            <a
                              href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp সাপোর্ট</span>
                            </a>
                          )}
                          {settings.supportEmail && isValidEmail(settings.supportEmail) && (
                            <a
                              href={`mailto:${encodeURIComponent(settings.supportEmail.trim())}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 text-xs font-semibold text-slate-800"
                            >
                              <Mail className="w-3.5 h-3.5 text-emerald-700" />
                              <span>{settings.supportEmail}</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                </div>
                );
              })()}

              {/* TAB: Registered Accounts (STRICTLY ADMIN ONLY) */}
              {isAdmin && activeTab === 'accounts' && (
                <div className="space-y-4">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-emerald-800">
                        KalyxBD — শুধুমাত্র আপনি দেখতে পারবেন
                      </p>
                      <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                        মোট নিবন্ধিত অ্যাকাউন্ট
                      </h3>
                    </div>
                    <div className="text-3xl font-extrabold text-emerald-700 tabular-nums">
                      {loadingAccounts
                        ? '...'
                        : totalAccountCount ?? accounts.length}
                    </div>
                  </div>

                  {accountsError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {accountsError}
                    </p>
                  )}

                  {loadingAccounts ? (
                    <p className="py-10 text-center text-sm text-slate-500">
                      অ্যাকাউন্টের তালিকা লোড হচ্ছে...
                    </p>
                  ) : accounts.length === 0 ? (
                    <div className="py-12 text-center text-slate-500">
                      <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                      <p className="text-sm font-medium text-slate-700">
                        এখনো কোনো অ্যাকাউন্ট নথিভুক্ত হয়নি।
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden">
                      {accounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {acc.photoURL && isValidExternalUrl(acc.photoURL) ? (
                              <img
                                src={acc.photoURL}
                                alt={acc.displayName}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-bold text-sm flex items-center justify-center shrink-0">
                                {acc.displayName.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {acc.displayName}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {acc.email}
                              </p>
                            </div>
                          </div>
                          <div className="text-right text-[11px] text-slate-500 shrink-0 tabular-nums">
                            <p>
                              যুক্ত:{' '}
                              {new Date(acc.createdAtMs).toLocaleDateString('bn-BD')}
                            </p>
                            <p className="text-slate-400">
                              শেষ লগ ইন:{' '}
                              {new Date(acc.lastLoginAtMs).toLocaleDateString(
                                'bn-BD'
                              )}
                            </p>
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
                      src={uploadedLogoData || logoUrl || DEFAULT_LOGO_URL}
                      alt="লোগো প্রিভিউ"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-contain bg-white border border-slate-200 p-1 shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900">
                          URL লোগো (Favicon) ও অ্যাপ লোগো
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5">
                          ফোন/পিসি থেকে সরাসরি লোগো আপলোড করুন অথবা নিচে লিংক দিন।
                        </p>
                      </div>
                      <input
                        ref={logoFileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleLogoFileChange(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingLogo}
                        onClick={() => logoFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-lg cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingLogo ? 'প্রসেস হচ্ছে...' : 'লোগো আপলোড করুন'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      অথবা লোগো ইমেজ URL
                    </label>
                    <input
                      type="text"
                      maxLength={LIMITS.IMAGE_URL_MAX}
                      value={logoUrl}
                      onChange={(e) => {
                        setLogoUrl(e.target.value);
                        if (e.target.value.trim()) {
                          setUploadedLogoData('');
                        }
                      }}
                      placeholder="/assets/aistudio/image_df55d068.png"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setUploadedLogoData('');
                        setLogoUrl(DEFAULT_LOGO_URL);
                      }}
                      className="mt-1.5 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      ডিফল্ট KalyxBD লোগো ব্যবহার করুন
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
                      পেমেন্ট নম্বর (bKash / Nagad / Rocket / ব্যাংক কার্ড)
                    </label>
                    <input
                      type="text"
                      maxLength={LIMITS.PAYMENT_NUMBER_MAX}
                      value={paymentNumber}
                      onChange={(e) => setPaymentNumber(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>

                  {/* Admin Bank Account Details (Shown on Card / Bank Transfer Checkout) */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <CreditCard className="w-4 h-4 text-emerald-700" />
                      <span>আপনার ব্যাংক অ্যাকাউন্ট (কার্ড / ব্যাংক পেমেন্টে দেখাবে)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          ব্যাংকের নাম
                        </label>
                        <input
                          type="text"
                          maxLength={LIMITS.BANK_NAME_MAX}
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          placeholder="যেমন: Dutch-Bangla Bank (DBBL)"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          অ্যাকাউন্টের নাম (Account Holder)
                        </label>
                        <input
                          type="text"
                          maxLength={LIMITS.BANK_HOLDER_MAX}
                          value={bankAccountName}
                          onChange={(e) => setBankAccountName(e.target.value)}
                          placeholder="যেমন: KalyxBD / আপনার নাম"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          ব্যাংক অ্যাকাউন্ট নম্বর
                        </label>
                        <input
                          type="text"
                          maxLength={LIMITS.BANK_ACCOUNT_MAX}
                          value={bankAccountNumber}
                          onChange={(e) => setBankAccountNumber(e.target.value)}
                          placeholder="যেমন: 123.105.0045678"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          শাখা ও রাউটিং নম্বর (ঐচ্ছিক)
                        </label>
                        <input
                          type="text"
                          maxLength={LIMITS.BANK_BRANCH_MAX}
                          value={bankBranch}
                          onChange={(e) => setBankBranch(e.target.value)}
                          placeholder="যেমন: Mirpur Branch · Routing 090..."
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      ক্রেতা কার্ড/ব্যাংক ট্রান্সফার অপশন বেছে নিলে এই অ্যাকাউন্ট নম্বরটি দেখবেন। সরাসরি অটোমেটিক কার্ড চার্জিং (Visa/Mastercard/TakaPay) করতে আপনার এই ব্যাংক অ্যাকাউন্টের সাথে যুক্ত <strong>SSLCommerz / aamarPay</strong> মার্চেন্ট গেটওয়ে লাগবে।
                    </p>
                  </div>

                  {/* Customer Care Contact Info (Shown in Storefront Footer) */}
                  <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Phone className="w-4 h-4 text-emerald-700" />
                      <span>কাস্টমার কেয়ার তথ্য (ফুটারে দেখাবে)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          কাস্টমার কেয়ার ফোন নম্বর
                        </label>
                        <input
                          type="tel"
                          maxLength={LIMITS.SUPPORT_PHONE_MAX}
                          value={supportPhone}
                          onChange={(e) => setSupportPhone(e.target.value)}
                          placeholder="01XXXXXXXXX"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          কাস্টমার কেয়ার ইমেইল
                        </label>
                        <input
                          type="email"
                          maxLength={LIMITS.SUPPORT_EMAIL_MAX}
                          value={supportEmail}
                          onChange={(e) => setSupportEmail(e.target.value)}
                          placeholder="support@kalyxbd.com"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Facebook পেজ লিংক (ঐচ্ছিক)
                        </label>
                        <input
                          type="url"
                          maxLength={LIMITS.FACEBOOK_URL_MAX}
                          value={facebookPageUrl}
                          onChange={(e) => setFacebookPageUrl(e.target.value)}
                          placeholder="https://facebook.com/yourpage"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      উপরের <span className="font-semibold">WhatsApp নম্বর</span>-টিই WhatsApp চ্যাট বাটনে এবং <span className="font-semibold">Facebook পেজ</span>-এর লিংকটি ওয়েবসাইটের ফুটারে যুক্ত হবে।
                    </p>
                  </div>

                  {/* Order Forwarding & Affiliate Tag Settings */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Send className="w-4 h-4 text-emerald-600" />
                      <span>অর্ডার ফরওয়ার্ডিং ও অ্যাফিলিয়েট সেটিংস</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          সাপ্লায়ার WhatsApp নম্বর (দেশ কোডসহ)
                        </label>
                        <input
                          type="text"
                          maxLength={LIMITS.SUPPLIER_WA_MAX}
                          value={supplierWhatsapp}
                          onChange={(e) => setSupplierWhatsapp(e.target.value)}
                          placeholder="8801700000000"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          অর্ডার ফরওয়ার্ড ইমেইল (Gmail / Supplier)
                        </label>
                        <input
                          type="email"
                          maxLength={LIMITS.FORWARD_EMAIL_MAX}
                          value={forwardEmail}
                          onChange={(e) => setForwardEmail(e.target.value)}
                          placeholder="supplier@email.com"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Amazon অ্যাফিলিয়েট ট্যাগ (ঐচ্ছিক)
                      </label>
                      <input
                        type="text"
                        maxLength={LIMITS.AFFILIATE_TAG_MAX}
                        value={amazonAffiliateTag}
                        onChange={(e) => setAmazonAffiliateTag(e.target.value)}
                        placeholder="যেমন: kalyxbd-20"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        ট্যাগ সেভ থাকলে পণ্য যোগ করার সময় Amazon লিংকে এক ক্লিকেই আপনার অ্যাফিলিয়েট ট্যাগ যুক্ত করতে পারবেন।
                      </p>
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
