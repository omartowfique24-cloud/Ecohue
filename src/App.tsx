import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Headphones,
  Home,
  Layers,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ClothingRackShowcase } from './components/ClothingRackShowcase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type CancelAlertItem } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import {
  ProductManagerModal,
  type ManagerTab,
} from './components/ProductManagerModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QrStudioModal, type QrStudioTab } from './components/QrStudioModal';
import { SvgLayerStudioModal } from './components/SvgLayerStudioModal';
import { WomensBoutiqueSection } from './components/WomensBoutiqueSection';
import { DEFAULT_STORE_SETTINGS, STARTER_PRODUCTS } from './data/starterProducts';
import {
  ADMIN_EMAIL,
  appleProvider,
  auth,
  db,
  formatAuthErrorBn,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import {
  formatOrderRef,
  isValidEmail,
  isValidFacebookUrl,
  isWomensClothing,
  type CartItem,
  type CategoryFilter,
  type IconKey,
  type OrderRecord,
  type Product,
  type SaleMode,
  type SourceFilter,
  type SourcePlatform,
  type StoreSettings,
} from './lib/types';

const LEGACY_DEFAULT_LOGO = '/assets/aistudio/image_df55d068.png';
const SEEN_CANCELLED_STORAGE_KEY = 'ecohue_admin_seen_cancelled_v1';

function readSeenCancelledIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_CANCELLED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveSeenCancelledIds(ids: Set<string>) {
  try {
    const recent = Array.from(ids).slice(-200);
    localStorage.setItem(SEEN_CANCELLED_STORAGE_KEY, JSON.stringify(recent));
  } catch {
    // Ignore storage errors
  }
}

function playCancelAlertChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  } catch {
    // Browser autoplay policies may block sound before interaction
  }
}

function resolveLogoUrl(url?: string, customLogo?: string): string {
  if (customLogo) return customLogo;
  if (!url || url === LEGACY_DEFAULT_LOGO || url === '/pwa-192x192.png') {
    return '/kalyxbd-logo.png';
  }
  return url;
}

function syncHeadBranding(settings: StoreSettings) {
  document.title = `${settings.storeName} — পোশাক ও ইলেকট্রনিক্স অনলাইন শপ`;
  const iconLinks = document.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"]'
  );
  iconLinks.forEach((link) => {
    link.href = '/favicon.png';
  });
}

function StorefrontApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [signingInApple, setSigningInApple] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [, setAuthTick] = useState(0);

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [customLogo, setCustomLogo] = useState<string>('');
  const [cloudProducts, setCloudProducts] = useState<Product[]>([]);
  const [customImages, setCustomImages] = useState<Record<string, string>>({});
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);
  const [hasMoreProducts, setHasMoreProducts] = useState(false);
  const lastProductDocRef =
    useRef<QueryDocumentSnapshot<DocumentData> | null>(null);

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [clothingViewMode, setClothingViewMode] = useState<'rack' | 'grid'>('rack');
  const [activeSource, setActiveSource] = useState<SourceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [managerOpen, setManagerOpen] = useState(false);
  const [managerTab, setManagerTab] = useState<ManagerTab>('orders');
  const [orderInitialFilter, setOrderInitialFilter] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrTab, setQrTab] = useState<QrStudioTab>('shop');
  const [qrOrder, setQrOrder] = useState<OrderRecord | null>(null);
  const [scannedProduct, setScannedProduct] = useState<Product | null>(null);
  const deepLinkHandledRef = useRef(false);

  const [toastMsg, setToastMsg] = useState('');

  // Admin real-time cancellation notification state
  const [cancelAlerts, setCancelAlerts] = useState<CancelAlertItem[]>([]);
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const seenCancelledRef = useRef<Set<string>>(readSeenCancelledIds());
  const prevCancelledLiveRef = useRef<Set<string> | null>(null);

  const isAdmin = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(''), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const upsertUserAccount = useCallback((currentUser: User) => {
    if (!currentUser.emailVerified || !currentUser.email) return;
    const userRef = doc(db, 'users', currentUser.uid);
    void getDoc(userRef)
      .then((snap) => {
        const cleanName = (currentUser.displayName || 'KalyxBD ক্রেতা').slice(
          0,
          120
        );
        const cleanEmail = currentUser.email!.slice(0, 200);
        const cleanPhoto =
          currentUser.photoURL &&
          (currentUser.photoURL.startsWith('https://') ||
            currentUser.photoURL.startsWith('http://'))
            ? currentUser.photoURL.slice(0, 500)
            : '';

        if (snap.exists()) {
          return updateDoc(userRef, {
            displayName: cleanName,
            ...(cleanPhoto ? { photoURL: cleanPhoto } : {}),
            lastLoginAt: serverTimestamp(),
          });
        }
        return setDoc(userRef, {
          displayName: cleanName,
          email: cleanEmail,
          ...(cleanPhoto ? { photoURL: cleanPhoto } : {}),
          createdAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        });
      })
      .catch(() => {
        // Do not block storefront rendering if user tracking fails
      });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setAuthError('');
        upsertUserAccount(currentUser);
      }
    });
    return unsubscribe;
  }, [upsertUserAccount]);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const [snap, logoSnap] = await Promise.all([
          getDoc(doc(db, 'storeSettings', 'main')),
          getDoc(doc(db, 'productImages', 'store-logo')),
        ]);
        const uploadedLogo = logoSnap.exists()
          ? String(logoSnap.data().imageData || '')
          : '';
        setCustomLogo(uploadedLogo);

        if (snap.exists()) {
          const d = snap.data();
          const rawName = String(d.storeName || '').trim();
          const loaded: StoreSettings = {
            storeName:
              !rawName || rawName.toLowerCase() === 'ecohue'
                ? DEFAULT_STORE_SETTINGS.storeName
                : rawName,
            storeTagline: String(
              d.storeTagline || DEFAULT_STORE_SETTINGS.storeTagline
            ),
            logoUrl: String(d.logoUrl || DEFAULT_STORE_SETTINGS.logoUrl),
            whatsappNumber: String(
              d.whatsappNumber || DEFAULT_STORE_SETTINGS.whatsappNumber
            ),
            deliveryInsideDhaka: Number(
              d.deliveryInsideDhaka ?? DEFAULT_STORE_SETTINGS.deliveryInsideDhaka
            ),
            deliveryOutsideDhaka: Number(
              d.deliveryOutsideDhaka ??
                DEFAULT_STORE_SETTINGS.deliveryOutsideDhaka
            ),
            paymentNumber: String(
              d.paymentNumber || DEFAULT_STORE_SETTINGS.paymentNumber || ''
            ),
            bankName: String(d.bankName || ''),
            bankAccountName: String(d.bankAccountName || ''),
            bankAccountNumber: String(d.bankAccountNumber || ''),
            bankBranch: String(d.bankBranch || ''),
            forwardEmail: String(d.forwardEmail || ''),
            supplierWhatsapp: String(d.supplierWhatsapp || ''),
            amazonAffiliateTag: String(d.amazonAffiliateTag || ''),
            supportPhone: String(d.supportPhone || ''),
            supportEmail: String(d.supportEmail || ''),
            facebookPageUrl: String(d.facebookPageUrl || ''),
          };
          setSettings(loaded);
          syncHeadBranding({
            ...loaded,
            logoUrl: uploadedLogo || loaded.logoUrl,
          });
        } else {
          syncHeadBranding({
            ...DEFAULT_STORE_SETTINGS,
            logoUrl: uploadedLogo || DEFAULT_STORE_SETTINGS.logoUrl,
          });
        }
      } catch {
        syncHeadBranding(DEFAULT_STORE_SETTINGS);
      }
    };
    void fetchSettings();
  }, []);

  const PRODUCTS_PAGE_SIZE = 24;

  const mapProductDoc = (d: QueryDocumentSnapshot<DocumentData>): Product => {
    const data = d.data();
    return {
      id: d.id,
      name: String(data.name || ''),
      category: data.category === 'electronics' ? 'electronics' : 'clothing',
      saleMode: (data.saleMode === 'affiliate'
        ? 'affiliate'
        : 'dropship') as SaleMode,
      price: Number(data.price || 0),
      originalPrice:
        data.originalPrice !== undefined ? Number(data.originalPrice) : 0,
      description: String(data.description || ''),
      variants: Array.isArray(data.variants)
        ? data.variants.map((v) => String(v))
        : ['Standard'],
      imageUrl: String(data.imageUrl || ''),
      galleryUrls: Array.isArray(data.galleryUrls)
        ? data.galleryUrls
            .map((v) => String(v))
            .filter((v) => v.trim().length > 0)
            .slice(0, 4)
        : [],
      galleryImageIds: Array.isArray(data.galleryImageIds)
        ? data.galleryImageIds
            .map((v) => String(v))
            .filter((v) => v.trim().length > 0)
            .slice(0, 4)
        : [],
      iconKey: data.iconKey as IconKey | undefined,
      sourcePlatform: (data.sourcePlatform as SourcePlatform) || 'ecohue',
      sourceUrl: data.sourceUrl ? String(data.sourceUrl) : '',
      brandName: data.brandName ? String(data.brandName) : '',
      inStock: Boolean(data.inStock ?? true),
      stockQty:
        typeof data.stockQty === 'number' && Number.isFinite(data.stockQty)
          ? Math.round(data.stockQty)
          : undefined,
      ownerId: String(data.ownerId || ''),
    };
  };

  // Load uploaded base64 images strictly for the exact product IDs (cover + gallery)
  // that need them — avoids the old limit(50) mismatch bug even with 1000+ products.
  const fetchImagesForProducts = useCallback(async (items: Product[]) => {
    const idSet = new Set<string>();
    items.forEach((p) => {
      if (!p.imageUrl.trim()) idSet.add(p.id);
      (p.galleryImageIds || []).forEach((gid) => {
        if (gid.trim()) idSet.add(gid);
      });
    });
    const needIds = Array.from(idSet);
    if (needIds.length === 0) return {};

    const imgMap: Record<string, string> = {};
    const validIds = needIds.filter((id) => /^[a-zA-Z0-9_-]{1,128}$/.test(id));
    if (validIds.length === 0) return imgMap;

    const snaps = await Promise.all(
      validIds.map((id) => getDoc(doc(db, 'productImages', id)).catch(() => null))
    );
    snaps.forEach((docSnap) => {
      if (!docSnap || !docSnap.exists()) return;
      const val = docSnap.data().imageData;
      if (
        typeof val === 'string' &&
        /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(val)
      ) {
        imgMap[docSnap.id] = val;
      }
    });
    return imgMap;
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const q = query(
        collection(db, 'products'),
        orderBy('createdAt', 'desc'),
        limit(PRODUCTS_PAGE_SIZE)
      );
      const snap = await getDocs(q);
      const items = snap.docs.map(mapProductDoc);
      lastProductDocRef.current =
        snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      setHasMoreProducts(snap.docs.length === PRODUCTS_PAGE_SIZE);

      const imgMap = await fetchImagesForProducts(items);
      setCustomImages(imgMap);
      setCloudProducts(items);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'products');
    } finally {
      setLoadingProducts(false);
    }
  }, [fetchImagesForProducts]);

  const handleLoadMoreProducts = useCallback(async () => {
    if (!lastProductDocRef.current || loadingMoreProducts) return;
    setLoadingMoreProducts(true);
    try {
      const q = query(
        collection(db, 'products'),
        orderBy('createdAt', 'desc'),
        startAfter(lastProductDocRef.current),
        limit(PRODUCTS_PAGE_SIZE)
      );
      const snap = await getDocs(q);
      const moreItems = snap.docs.map(mapProductDoc);
      lastProductDocRef.current =
        snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : lastProductDocRef.current;
      setHasMoreProducts(snap.docs.length === PRODUCTS_PAGE_SIZE);

      const moreImages = await fetchImagesForProducts(moreItems);
      setCustomImages((prev) => ({ ...prev, ...moreImages }));
      setCloudProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...moreItems.filter((p) => !seen.has(p.id))];
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'products');
    } finally {
      setLoadingMoreProducts(false);
    }
  }, [fetchImagesForProducts, loadingMoreProducts]);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    if (!authReady || !isAdmin || !user) {
      setCancelAlerts([]);
      prevCancelledLiveRef.current = null;
      return;
    }
    const q = query(
      collection(db, 'orders'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const cancelledNow: CancelAlertItem[] = [];
        const currentCancelledIds = new Set<string>();

        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.status === 'cancelled') {
            currentCancelledIds.add(d.id);
            const createdAtMs =
              data.createdAt && typeof data.createdAt.toMillis === 'function'
                ? data.createdAt.toMillis()
                : Date.now();
            if (!seenCancelledRef.current.has(d.id)) {
              cancelledNow.push({
                id: d.id,
                customerName: String(data.customerName || 'ক্রেতা'),
                customerPhone: String(data.customerPhone || ''),
                total: Number(data.total || 0),
                createdAtMs,
              });
            }
          }
        });

        setCancelAlerts(cancelledNow);

        // Fire live chime + toast + OS notification only for newly cancelled orders after initial load
        if (prevCancelledLiveRef.current !== null) {
          const newlyCancelled = cancelledNow.filter(
            (item) => !prevCancelledLiveRef.current!.has(item.id)
          );
          if (newlyCancelled.length > 0) {
            const first = newlyCancelled[0];
            const ref = formatOrderRef(first.id);
            const msg = `অর্ডার বাতিল: ${first.customerName} (${ref})`;
            playCancelAlertChime();
            showToast(msg);

            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              const title = 'KalyxBD — অর্ডার বাতিল হয়েছে!';
              const body = `${first.customerName} (${first.customerPhone}) · অর্ডার ${ref}`;
              if ('serviceWorker' in navigator) {
                void navigator.serviceWorker.ready
                  .then((reg) =>
                    reg.showNotification(title, {
                      body,
                      icon: '/pwa-192x192.png',
                      badge: '/favicon.png',
                      tag: `cancel-${first.id}`,
                    })
                  )
                  .catch(() => {
                    try {
                      new Notification(title, { body, icon: '/pwa-192x192.png' });
                    } catch {
                      // Ignore
                    }
                  });
              } else {
                try {
                  new Notification(title, { body, icon: '/pwa-192x192.png' });
                } catch {
                  // Ignore
                }
              }
            }
          }
        }
        prevCancelledLiveRef.current = currentCancelledIds;
      },
      () => {
        // Ignore background alert listener error gracefully
      }
    );
    return () => unsub();
  }, [authReady, isAdmin, user, showToast]);

  const handleEnableBrowserNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      showToast('এই ব্রাউজারে নোটিফিকেশন সাপোর্ট করে না।');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        showToast('অর্ডার বাতিলের ব্রাউজার নোটিফিকেশন চালু হয়েছে!');
      } else if (perm === 'denied') {
        showToast('নোটিফিকেশন অনুমতি বন্ধ করা হয়েছে।');
      }
    } catch {
      showToast('নোটিফিকেশন চালু করা যায়নি।');
    }
  }, [showToast]);

  const handleMarkAllAlertsRead = useCallback(() => {
    setCancelAlerts((prev) => {
      prev.forEach((a) => seenCancelledRef.current.add(a.id));
      saveSeenCancelledIds(seenCancelledRef.current);
      return [];
    });
  }, []);

  const handleViewCancelledOrder = useCallback((orderId: string) => {
    seenCancelledRef.current.add(orderId);
    saveSeenCancelledIds(seenCancelledRef.current);
    setCancelAlerts((prev) => prev.filter((a) => a.id !== orderId));
    setEditingProduct(null);
    setOrderInitialFilter(formatOrderRef(orderId));
    setManagerTab('orders');
    setManagerOpen(true);
  }, []);

  const effectiveSettings = useMemo<StoreSettings>(
    () => ({
      ...settings,
      logoUrl: resolveLogoUrl(settings.logoUrl, customLogo),
    }),
    [settings, customLogo]
  );

  const displayedCatalog = useMemo(() => {
    const base = cloudProducts.length > 0 ? cloudProducts : STARTER_PRODUCTS;
    return base.map((p) => {
      const cover = customImages[p.id] || p.imageUrl;
      const gallery = [
        ...(p.galleryUrls || []),
        ...(p.galleryImageIds || [])
          .map((gid) => customImages[gid])
          .filter((val): val is string => Boolean(val)),
      ];
      return {
        ...p,
        imageUrl: cover,
        galleryImages: gallery,
      };
    });
  }, [cloudProducts, customImages]);

  const openQrModal = useCallback(
    (tab: QrStudioTab = 'shop', order: OrderRecord | null = null) => {
      setQrTab(tab);
      setQrOrder(order);
      setQrOpen(true);
    },
    []
  );

  // Handle QR deep-links: ?product=<id> or ?order=<ref>
  useEffect(() => {
    if (loadingProducts || deepLinkHandledRef.current) return;
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const productParam = params.get('product')?.trim();
    const orderParam = params.get('order')?.trim();
    if (!productParam && !orderParam) return;
    deepLinkHandledRef.current = true;

    if (productParam && /^[a-zA-Z0-9_-]{1,128}$/.test(productParam)) {
      const match = displayedCatalog.find((p) => p.id === productParam);
      if (match) {
        setScannedProduct(match);
        showToast(`স্ক্যানকৃত পণ্য খোলা হয়েছে: ${match.name}`);
      } else {
        showToast('এই QR কোডের পণ্যটি পাওয়া যায়নি।');
      }
    } else if (orderParam) {
      const cleanRef = orderParam.replace(/[^a-zA-Z0-9#-]/g, '').slice(0, 40);
      if (cleanRef) {
        setOrderInitialFilter(cleanRef);
        setEditingProduct(null);
        setManagerTab('orders');
        setManagerOpen(true);
      }
    }

    try {
      const cleanUrl = `${window.location.pathname}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl);
    } catch {
      // Ignore history errors
    }
  }, [loadingProducts, displayedCatalog, showToast]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayedCatalog.filter((p) => {
      const womens = isWomensClothing(p);
      const matchCat =
        activeCategory === 'all' ||
        (activeCategory === 'electronics' && p.category === 'electronics') ||
        (activeCategory === 'men' && p.category === 'clothing' && !womens) ||
        (activeCategory === 'women' && p.category === 'clothing' && womens);
      const platform = p.sourcePlatform || 'ecohue';
      const matchSource = activeSource === 'all' || platform === activeSource;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.brandName && p.brandName.toLowerCase().includes(q));
      return matchCat && matchSource && matchSearch;
    });
  }, [displayedCatalog, activeCategory, activeSource, searchQuery]);

  const menProducts = useMemo(
    () =>
      filteredProducts.filter(
        (p) => p.category === 'clothing' && !isWomensClothing(p)
      ),
    [filteredProducts]
  );

  const womenProducts = useMemo(
    () =>
      filteredProducts.filter(
        (p) => p.category === 'clothing' && isWomensClothing(p)
      ),
    [filteredProducts]
  );

  const electronicsProducts = useMemo(
    () => filteredProducts.filter((p) => p.category === 'electronics'),
    [filteredProducts]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );

  const openAuthModal = (mode: AuthModalMode = 'login') => {
    setAuthError('');
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleGoogleSignIn = async (): Promise<boolean> => {
    if (signingIn || signingInApple) return false;
    setSigningIn(true);
    setAuthError('');
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, googleProvider);
      const email = result.user.email || '';
      showToast(email ? `${email} দিয়ে লগ ইন হয়েছে!` : 'সফলভাবে লগ ইন হয়েছে!');
      return true;
    } catch (err) {
      const formatted = formatAuthErrorBn(err);
      if (!formatted.ignore) {
        console.error('Auth sign-in failed:', formatted.code);
        setAuthError(formatted.message);
        showToast(formatted.message);
      }
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const handleAppleSignIn = async (): Promise<boolean> => {
    if (signingIn || signingInApple) return false;
    setSigningInApple(true);
    setAuthError('');
    try {
      const result = await signInWithPopup(auth, appleProvider);
      const email = result.user.email || '';
      showToast(
        email ? `${email} (Apple) দিয়ে লগ ইন হয়েছে!` : 'Apple অ্যাকাউন্টে লগ ইন হয়েছে!'
      );
      return true;
    } catch (err) {
      const formatted = formatAuthErrorBn(err);
      if (!formatted.ignore) {
        console.error('Apple sign-in failed:', formatted.code);
        setAuthError(formatted.message);
        showToast(formatted.message);
      }
      return false;
    } finally {
      setSigningInApple(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser || verifyingEmail) return;
    setVerifyingEmail(true);
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('ভেরিফিকেশন ইমেইল আবার পাঠানো হয়েছে! ইনবক্স/Spam দেখুন।');
    } catch (err) {
      showToast(formatAuthErrorBn(err).message);
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!auth.currentUser || verifyingEmail) return;
    setVerifyingEmail(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const refreshed = auth.currentUser;
      setUser(refreshed);
      setAuthTick((n) => n + 1);
      if (refreshed?.emailVerified) {
        upsertUserAccount(refreshed);
        showToast('ইমেইল সফলভাবে ভেরিফাই হয়েছে! এখন অর্ডার করতে পারবেন।');
      } else {
        showToast('ইমেইল এখনো ভেরিফাই হয়নি। ইনবক্স/Spam-এর লিংকে ক্লিক করুন।');
      }
    } catch (err) {
      showToast(formatAuthErrorBn(err).message);
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAuthError('');
    setManagerOpen(false);
    showToast('লগ আউট হয়েছে।');
  };

  const handleAddToCart = (product: Product, variant: string) => {
    const key = `${product.id}-${variant}`;
    const maxQty =
      typeof product.stockQty === 'number' && Number.isFinite(product.stockQty)
        ? Math.max(0, Math.round(product.stockQty))
        : undefined;
    if (maxQty !== undefined && maxQty <= 0) {
      showToast('দুঃখিত, এই পণ্যটি বর্তমানে স্টক আউট।');
      return;
    }
    let hitLimit = false;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        if (maxQty !== undefined && existing.qty >= maxQty) {
          hitLimit = true;
          return prev;
        }
        return prev.map((i) =>
          i.key === key
            ? { ...i, qty: i.qty + 1, stockQty: maxQty }
            : i
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          variant,
          price: product.price,
          qty: 1,
          imageUrl: product.imageUrl,
          category: product.category,
          sourcePlatform: product.sourcePlatform || 'ecohue',
          stockQty: maxQty,
        },
      ];
    });
    if (hitLimit) {
      showToast(`এই পণ্যের সর্বোচ্চ ${maxQty} টি স্টকে আছে।`);
    } else {
      showToast(`${product.name} (${variant}) ব্যাগে যুক্ত হয়েছে!`);
    }
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => {
          if (i.key !== key) return i;
          const next = i.qty + delta;
          if (delta > 0 && typeof i.stockQty === 'number' && next > i.stockQty) {
            return i;
          }
          return { ...i, qty: next };
        })
        .filter((i) => i.qty > 0)
    );
  };

  const handleRemoveItem = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!isAdmin || product.isStarterPreview) return;
    try {
      await deleteDoc(doc(db, 'products', product.id));
      await deleteDoc(doc(db, 'productImages', product.id)).catch(() => {});
      if (product.galleryImageIds && product.galleryImageIds.length > 0) {
        await Promise.all(
          product.galleryImageIds.map((gid) =>
            deleteDoc(doc(db, 'productImages', gid)).catch(() => {})
          )
        );
      }
      showToast(`"${product.name}" মুছে ফেলা হয়েছে।`);
      void fetchProducts();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
    }
  };

  const openAdminPanel = () => {
    if (!isAdmin) return;
    setEditingProduct(null);
    setManagerTab('product');
    setManagerOpen(true);
  };

  const openOrdersPanel = () => {
    setEditingProduct(null);
    setManagerTab('orders');
    setManagerOpen(true);
  };

  const openEditProduct = (product: Product) => {
    if (!isAdmin) return;
    setEditingProduct(product);
    setManagerTab('product');
    setManagerOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        storeName={effectiveSettings.storeName}
        logoUrl={effectiveSettings.logoUrl}
        cartCount={cartCount}
        activeCategory={activeCategory}
        products={displayedCatalog}
        isAdmin={isAdmin}
        isSignedIn={Boolean(user)}
        cancelAlerts={cancelAlerts}
        notificationPermission={notifPermission}
        onEnableBrowserNotifications={() => void handleEnableBrowserNotifications()}
        onViewCancelledOrder={handleViewCancelledOrder}
        onMarkAllAlertsRead={handleMarkAllAlertsRead}
        onSelectCategory={setActiveCategory}
        onSelectProduct={(p) => setScannedProduct(p)}
        onFocusSearch={() => {
          document
            .getElementById('catalog-search-input')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          window.setTimeout(() => {
            document.getElementById('catalog-search-input')?.focus();
          }, 350);
        }}
        onOpenCart={() => setCartOpen(true)}
        onOpenAdmin={() => {
          setOrderInitialFilter('');
          openAdminPanel();
        }}
        onOpenOrders={() => {
          setOrderInitialFilter('');
          openOrdersPanel();
        }}
        onOpenStudio={() => setStudioOpen(true)}
        onOpenQr={() => openQrModal('shop')}
        onSignIn={() => openAuthModal('login')}
      />

      {isAdmin && cancelAlerts.length > 0 && (
        <div
          role="alert"
          className="relative z-30 bg-red-600 text-white px-4 pt-18 pb-2.5 text-xs sm:text-sm"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {cancelAlerts.length}টি অর্ডার বাতিল হয়েছে — {cancelAlerts[0].customerName} (
                {formatOrderRef(cancelAlerts[0].id)})
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleViewCancelledOrder(cancelAlerts[0].id)}
                className="px-3 py-1 rounded-md bg-white text-red-700 text-xs font-bold hover:bg-red-50 transition-colors cursor-pointer"
              >
                অর্ডার দেখুন
              </button>
              <button
                type="button"
                onClick={handleMarkAllAlertsRead}
                className="px-2.5 py-1 rounded-md bg-red-700/80 text-white text-xs font-semibold hover:bg-red-800 transition-colors cursor-pointer"
              >
                ঠিক আছে
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1">
        <HeroSection
          storeName={effectiveSettings.storeName}
          storeTagline={effectiveSettings.storeTagline}
          logoUrl={effectiveSettings.logoUrl}
          deliveryInsideDhaka={effectiveSettings.deliveryInsideDhaka}
          deliveryOutsideDhaka={effectiveSettings.deliveryOutsideDhaka}
          featuredProduct={
            displayedCatalog.find((p) => p.category === 'electronics') ||
            displayedCatalog[0] ||
            null
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectProduct={(p) => setScannedProduct(p)}
          onOpenQr={() => openQrModal('shop')}
          isAdmin={isAdmin}
          onOpenAdmin={openAdminPanel}
        />

        {/* Products Catalog Section */}
        <section
          id="products-section"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16"
        >
          <div className="flex flex-col gap-5 mb-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                  আমাদের প্রোডাক্টসমূহ
                </h2>
                <p className="text-sm text-slate-600 mt-1 tabular-nums">
                  {filteredProducts.length}টি পণ্য প্রদর্শিত হচ্ছে
                  {cloudProducts.length === 0 && !loadingProducts
                    ? ' · প্রিভিউ ক্যাটালগ'
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <PWAInstallButton />
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setStudioOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-emerald-600 hover:text-emerald-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>SVG স্টুডিও</span>
                    </button>
                    <button
                      type="button"
                      onClick={openAdminPanel}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>পণ্য যোগ করুন</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (user) {
                      openOrdersPanel();
                    } else {
                      openAuthModal('login');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>
                    {user
                      ? user.displayName?.split(' ')[0] || 'আমার অ্যাকাউন্ট'
                      : 'সাইন আপ / লগ ইন'}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                {/* Category tabs */}
                <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  {(
                    [
                      { key: 'all', label: 'সবগুলো' },
                      { key: 'men', label: 'ছেলেদের' },
                      { key: 'women', label: 'মেয়েদের' },
                      { key: 'electronics', label: 'ইলেকট্রনিক্স' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveCategory(tab.key)}
                      className={`px-3.5 py-1.5 text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        activeCategory === tab.key
                          ? tab.key === 'women'
                            ? 'bg-rose-800 text-white shadow-sm'
                            : 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Partner marketplace filter */}
                <select
                  aria-label="মার্কেটপ্লেস অনুযায়ী ফিল্টার"
                  value={activeSource}
                  onChange={(e) => setActiveSource(e.target.value as SourceFilter)}
                  className="px-3 py-2 text-sm font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                >
                  <option value="all">সব সোর্স</option>
                  <option value="ecohue">KalyxBD নিজস্ব</option>
                  <option value="amazon">Amazon</option>
                  <option value="daraz">Daraz</option>
                  <option value="alibaba">Alibaba</option>
                  <option value="other">অন্যান্য ব্র্যান্ড</option>
                </select>
              </div>

              {/* Search box */}
              <div className="relative w-full lg:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="catalog-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="পোশাক, ইলেকট্রনিক্স বা ব্র্যান্ড খুঁজুন..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0066ff]/25 focus:border-[#0066ff]"
                />
              </div>
            </div>
          </div>

          {/* Product Grid */}
          {loadingProducts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-slate-200/70" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-20 bg-slate-200 rounded" />
                    <div className="h-5 w-3/4 bg-slate-200 rounded" />
                    <div className="h-4 w-full bg-slate-100 rounded" />
                    <div className="h-9 w-full bg-slate-100 rounded-lg mt-4" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl py-16 px-6 text-center">
              <p className="text-base font-semibold text-slate-800 mb-1">
                দুঃখিত, কোনো প্রোডাক্ট পাওয়া যায়নি।
              </p>
              <p className="text-sm text-slate-500 mb-5">
                ফিল্টার পরিবর্তন করে আবার দেখুন।
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                  setActiveSource('all');
                }}
                className="px-4 py-2 text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
              >
                সব পণ্য দেখুন
              </button>
            </div>
          ) : (
            <div className="space-y-10">
              {/* 1. Dedicated Men's Clothing Section — Interactive Hanging Wire Rack */}
              {(activeCategory === 'all' || activeCategory === 'men') &&
                menProducts.length > 0 &&
                (clothingViewMode === 'rack' ? (
                  <ClothingRackShowcase
                    products={menProducts}
                    selectedVariants={selectedVariants}
                    onSelectVariant={(id, variant) =>
                      setSelectedVariants((prev) => ({ ...prev, [id]: variant }))
                    }
                    onAddToCart={handleAddToCart}
                    isAdmin={isAdmin}
                    onEdit={openEditProduct}
                    onDelete={handleDeleteProduct}
                    onSwitchToGrid={() => setClothingViewMode('grid')}
                  />
                ) : (
                  <div id="mens-section" className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-lg font-bold text-slate-900">
                        ছেলেদের পোশাক ({menProducts.length}টি)
                      </h3>
                      <button
                        type="button"
                        onClick={() => setClothingViewMode('rack')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Shirt className="w-3.5 h-3.5" />
                        <span>হ্যাঙ্গিং র‍্যাক ভিউ</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                      {menProducts.map((product) => {
                        const activeVar =
                          selectedVariants[product.id] ||
                          product.variants[0] ||
                          'Standard';
                        return (
                          <ProductCard
                            key={product.id}
                            product={product}
                            selectedVariant={activeVar}
                            onSelectVariant={(id, variant) =>
                              setSelectedVariants((prev) => ({
                                ...prev,
                                [id]: variant,
                              }))
                            }
                            onAddToCart={handleAddToCart}
                            isAdmin={isAdmin}
                            onEdit={openEditProduct}
                            onDelete={handleDeleteProduct}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}

              {/* 2. Dedicated Women's Clothing Section — Full-length Model Lookbook & Silk Rail */}
              {(activeCategory === 'all' || activeCategory === 'women') &&
                womenProducts.length > 0 && (
                  <WomensBoutiqueSection
                    products={womenProducts}
                    selectedVariants={selectedVariants}
                    onSelectVariant={(id, variant) =>
                      setSelectedVariants((prev) => ({ ...prev, [id]: variant }))
                    }
                    onAddToCart={handleAddToCart}
                    isAdmin={isAdmin}
                    onEdit={openEditProduct}
                    onDelete={handleDeleteProduct}
                  />
                )}

              {/* 3. Standard Card Grid — Electronics & Gadgets */}
              {(activeCategory === 'all' || activeCategory === 'electronics') &&
                electronicsProducts.length > 0 && (
                  <div className="space-y-4">
                    {activeCategory === 'all' &&
                      (menProducts.length > 0 || womenProducts.length > 0) && (
                        <div className="flex items-baseline justify-between gap-3 pt-2 border-t border-slate-200/80">
                          <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                            ইলেকট্রনিক্স ও গ্যাজেট
                          </h3>
                          <span className="text-xs font-medium text-slate-500 tabular-nums">
                            {electronicsProducts.length}টি পণ্য
                          </span>
                        </div>
                      )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                      {electronicsProducts.map((product) => {
                        const activeVar =
                          selectedVariants[product.id] ||
                          product.variants[0] ||
                          'Standard';
                        return (
                          <ProductCard
                            key={product.id}
                            product={product}
                            selectedVariant={activeVar}
                            onSelectVariant={(id, variant) =>
                              setSelectedVariants((prev) => ({
                                ...prev,
                                [id]: variant,
                              }))
                            }
                            onAddToCart={handleAddToCart}
                            isAdmin={isAdmin}
                            onEdit={openEditProduct}
                            onDelete={handleDeleteProduct}
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
            </div>
          )}

          {hasMoreProducts && !loadingProducts && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                onClick={() => void handleLoadMoreProducts()}
                disabled={loadingMoreProducts}
                className="px-6 py-2.5 text-sm font-semibold text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                {loadingMoreProducts ? 'লোড হচ্ছে...' : 'আরো পণ্য দেখুন'}
              </button>
            </div>
          )}
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-auto pb-24 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
          <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
            <div className="flex items-center gap-3.5 text-center sm:text-left">
              <img
                src="/pwa-192x192.png"
                alt={`${settings.storeName} app icon`}
                className="w-11 h-11 rounded-xl object-cover shrink-0 shadow-sm"
              />
              <div>
                <p
                  className="text-base font-bold text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {settings.storeName === 'KalyxBD' ? (
                    <>
                      Kalyx<span className="text-emerald-400">BD</span>
                    </>
                  ) : (
                    settings.storeName
                  )}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {settings.storeTagline}
                </p>
              </div>
            </div>

            {/* Customer Care Section */}
            <div className="text-center md:text-left space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                কাস্টমার কেয়ার
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                {(() => {
                  const cleanWa = (effectiveSettings.whatsappNumber || '').replace(
                    /[^0-9]/g,
                    ''
                  );
                  const displayPhone =
                    (effectiveSettings.supportPhone || '').trim() ||
                    (cleanWa && cleanWa !== '8801700000000'
                      ? `+${cleanWa}`
                      : '');
                  const cleanTel = displayPhone.replace(/[^+\d]/g, '');
                  const cleanEmail = (effectiveSettings.supportEmail || '').trim();
                  return (
                    <>
                      {displayPhone && cleanTel && (
                        <a
                          href={`tel:${cleanTel}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="tabular-nums">{displayPhone}</span>
                        </a>
                      )}
                      {cleanWa && (
                        <a
                          href={`https://wa.me/${cleanWa}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                      {cleanEmail && isValidEmail(cleanEmail) && (
                        <a
                          href={`mailto:${encodeURIComponent(cleanEmail)}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{cleanEmail}</span>
                        </a>
                      )}
                      {effectiveSettings.facebookPageUrl &&
                        isValidFacebookUrl(effectiveSettings.facebookPageUrl) && (
                          <a
                            href={effectiveSettings.facebookPageUrl.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1877f2] hover:bg-[#166fe5] text-xs font-semibold text-white transition-colors"
                          >
                            <svg
                              className="w-3.5 h-3.5 fill-current shrink-0"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.12 8.44 9.88v-6.99H7.9v-2.89h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.87h2.78l-.44 2.89h-2.34v6.99C18.34 21.12 22 16.99 22 12z" />
                            </svg>
                            <span>Facebook পেজ</span>
                          </a>
                        )}
                    </>
                  );
                })()}
              </div>
              {(!effectiveSettings.supportEmail ||
                !effectiveSettings.supportPhone ||
                !effectiveSettings.facebookPageUrl) &&
                isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setManagerTab('settings');
                      setManagerOpen(true);
                    }}
                    className="text-[11px] text-emerald-300 hover:underline cursor-pointer"
                  >
                    + অ্যাডমিন সেটিংস থেকে ফোন, ইমেইল ও Facebook পেজ যোগ করুন
                  </button>
                )}
            </div>
          </div>

          <div className="pt-5 border-t border-slate-800 flex flex-wrap items-center justify-center sm:justify-between gap-4 text-xs text-slate-400">
            <div className="flex flex-wrap items-center justify-center gap-5">
              <button
                type="button"
                onClick={user ? openOrdersPanel : () => openAuthModal('login')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {user ? 'আমার অর্ডার' : 'সাইন আপ / লগ ইন'}
              </button>
              <button
                type="button"
                onClick={() => openQrModal('shop')}
                className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-white transition-colors cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>দোকানের QR ও স্ক্যানার</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={openAdminPanel}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  অ্যাডমিন প্যানেল
                </button>
              )}
              <span>ক্যাশ অন ডেলিভারি ও অনলাইন পেমেন্ট</span>
            </div>
            <span>© ২০২৬ KalyxBD</span>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => {
          setCartOpen(false);
          setAuthError('');
        }}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        settings={effectiveSettings}
        user={user}
        signingIn={signingIn}
        authError={authError}
        verifyingEmail={verifyingEmail}
        onRequestSignIn={() => openAuthModal('login')}
        onResendVerification={() => void handleResendVerification()}
        onCheckVerification={() => void handleCheckVerification()}
        onOpenOrders={() => {
          setCartOpen(false);
          openOrdersPanel();
        }}
      />

      <ProductManagerModal
        open={managerOpen}
        onClose={() => {
          setManagerOpen(false);
          setEditingProduct(null);
          setOrderInitialFilter('');
          setAuthError('');
        }}
        user={user}
        isAdmin={isAdmin}
        authLoading={!authReady}
        signingIn={signingIn}
        authError={authError}
        verifyingEmail={verifyingEmail}
        onSignIn={() => openAuthModal('login')}
        onSignOut={() => void handleSignOut()}
        onResendVerification={() => void handleResendVerification()}
        onCheckVerification={() => void handleCheckVerification()}
        editingProduct={editingProduct}
        allProducts={displayedCatalog}
        cloudProductCount={cloudProducts.length}
        settings={effectiveSettings}
        onProductsChanged={() => void fetchProducts()}
        onSettingsSaved={(next, uploadedLogoData) => {
          setSettings(next);
          if (uploadedLogoData !== undefined) {
            setCustomLogo(uploadedLogoData);
          }
          syncHeadBranding({
            ...next,
            logoUrl: uploadedLogoData ?? customLogo ?? next.logoUrl,
          });
        }}
        onToast={showToast}
        initialTab={managerTab}
        unreadCancelledCount={isAdmin ? cancelAlerts.length : 0}
        initialOrderFilter={orderInitialFilter}
        onOpenQrCenter={(tab) => openQrModal(tab || 'shop')}
        onPrintOrderReceipt={(order) => openQrModal('receipt', order)}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        storeName={effectiveSettings.storeName}
        logoUrl={effectiveSettings.logoUrl}
        signingInGoogle={signingIn}
        signingInApple={signingInApple}
        externalError={authError}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthError('');
        }}
        onGoogleSignIn={handleGoogleSignIn}
        onAppleSignIn={handleAppleSignIn}
        onEmailAuthSuccess={(msg) => showToast(msg)}
      />

      <SvgLayerStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        storeName={settings.storeName}
      />

      <QrStudioModal
        open={qrOpen}
        initialTab={qrTab}
        initialOrder={qrOrder}
        onClose={() => {
          setQrOpen(false);
          setQrOrder(null);
        }}
        settings={effectiveSettings}
        products={displayedCatalog}
        isAdmin={isAdmin}
        onSelectScannedProduct={(product) => {
          setScannedProduct(product);
          showToast(`স্ক্যানকৃত পণ্য খোলা হয়েছে: ${product.name}`);
        }}
        onOpenOrderByRef={(ref) => {
          setOrderInitialFilter(ref);
          setEditingProduct(null);
          setManagerTab('orders');
          setManagerOpen(true);
        }}
        onToast={showToast}
      />

      <ProductDetailModal
        product={scannedProduct}
        open={Boolean(scannedProduct)}
        selectedVariant={
          scannedProduct
            ? selectedVariants[scannedProduct.id] ||
              scannedProduct.variants[0] ||
              'Standard'
            : 'Standard'
        }
        onSelectVariant={(id, variant) =>
          setSelectedVariants((prev) => ({ ...prev, [id]: variant }))
        }
        onAddToCart={handleAddToCart}
        onClose={() => setScannedProduct(null)}
        isAdmin={isAdmin}
        onEdit={(p) => {
          setScannedProduct(null);
          openEditProduct(p);
        }}
        onDelete={(p) => {
          setScannedProduct(null);
          void handleDeleteProduct(p);
        }}
      />

      <OfflineIndicator />

      {/* Mobile App Bottom Navigation Bar */}
      <nav
        aria-label="মোবাইল অ্যাপ নেভিগেশন"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-15"
      >
        <button
          type="button"
          onClick={() => {
            setActiveCategory('all');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeCategory === 'all' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>হোম</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveCategory('men');
            document
              .getElementById('products-section')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeCategory === 'men' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <Shirt className="w-4 h-4" />
          <span>ছেলেদের</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveCategory('women');
            document
              .getElementById('products-section')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeCategory === 'women' ? 'text-rose-800' : 'text-slate-500'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>মেয়েদের</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveCategory('electronics');
            document
              .getElementById('products-section')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeCategory === 'electronics'
              ? 'text-emerald-700'
              : 'text-slate-500'
          }`}
        >
          <Headphones className="w-4 h-4" />
          <span>টেক</span>
        </button>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-900 cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4 text-emerald-600" />
          <span className="tabular-nums">ব্যাগ ({cartCount})</span>
        </button>
      </nav>

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-2xl shadow-lg text-center"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
