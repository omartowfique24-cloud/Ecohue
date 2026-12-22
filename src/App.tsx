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
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ClipboardList,
  Headphones,
  Home,
  Layers,
  Plus,
  Search,
  Shirt,
  ShoppingBag,
  User as UserIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProductCard } from './components/ProductCard';
import {
  ProductManagerModal,
  type ManagerTab,
} from './components/ProductManagerModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SvgLayerStudioModal } from './components/SvgLayerStudioModal';
import { DEFAULT_STORE_SETTINGS, STARTER_PRODUCTS } from './data/starterProducts';
import {
  ADMIN_EMAIL,
  auth,
  db,
  formatAuthErrorBn,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import type {
  CartItem,
  CategoryFilter,
  IconKey,
  Product,
  SaleMode,
  SourceFilter,
  SourcePlatform,
  StoreSettings,
} from './lib/types';

function syncHeadBranding(settings: StoreSettings) {
  document.title = `${settings.storeName} — পোশাক ও ইলেকট্রনিক্স অনলাইন শপ`;
  const iconLinks = document.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"]'
  );
  iconLinks.forEach((link) => {
    if (settings.logoUrl && settings.logoUrl !== '/assets/aistudio/image_df55d068.png') {
      link.href = settings.logoUrl;
    } else {
      link.href = '/favicon.png';
    }
  });
}

function StorefrontApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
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

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [activeSource, setActiveSource] = useState<SourceFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [managerOpen, setManagerOpen] = useState(false);
  const [managerTab, setManagerTab] = useState<ManagerTab>('orders');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);

  const [toastMsg, setToastMsg] = useState('');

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
        const cleanName = (currentUser.displayName || 'Ecohue ক্রেতা').slice(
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
          const loaded: StoreSettings = {
            storeName: String(d.storeName || DEFAULT_STORE_SETTINGS.storeName),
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
            forwardEmail: String(d.forwardEmail || ''),
            supplierWhatsapp: String(d.supplierWhatsapp || ''),
            amazonAffiliateTag: String(d.amazonAffiliateTag || ''),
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

  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const q = query(
        collection(db, 'products'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const imgQ = query(collection(db, 'productImages'), limit(50));
      const [snap, imgSnap] = await Promise.all([getDocs(q), getDocs(imgQ)]);

      const imgMap: Record<string, string> = {};
      imgSnap.docs.forEach((docSnap) => {
        const val = docSnap.data().imageData;
        if (typeof val === 'string' && val.startsWith('data:image/')) {
          imgMap[docSnap.id] = val;
        }
      });
      setCustomImages(imgMap);
      if (imgMap['store-logo']) {
        setCustomLogo(imgMap['store-logo']);
      } else {
        setCustomLogo('');
      }
      const items: Product[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          category: data.category === 'electronics' ? 'electronics' : 'clothing',
          saleMode: data.saleMode === 'affiliate' ? 'affiliate' : 'dropship' as SaleMode,
          price: Number(data.price || 0),
          description: String(data.description || ''),
          variants: Array.isArray(data.variants)
            ? data.variants.map((v) => String(v))
            : ['Standard'],
          imageUrl: String(data.imageUrl || ''),
          iconKey: data.iconKey as IconKey | undefined,
          sourcePlatform: (data.sourcePlatform as SourcePlatform) || 'ecohue',
          sourceUrl: data.sourceUrl ? String(data.sourceUrl) : '',
          brandName: data.brandName ? String(data.brandName) : '',
          inStock: Boolean(data.inStock ?? true),
          ownerId: String(data.ownerId || ''),
        };
      });
      setCloudProducts(items);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'products');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const effectiveSettings = useMemo<StoreSettings>(
    () => ({
      ...settings,
      logoUrl: customLogo || settings.logoUrl,
    }),
    [settings, customLogo]
  );

  const displayedCatalog = useMemo(() => {
    const base = cloudProducts.length > 0 ? cloudProducts : STARTER_PRODUCTS;
    return base.map((p) =>
      customImages[p.id] ? { ...p, imageUrl: customImages[p.id] } : p
    );
  }, [cloudProducts, customImages]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return displayedCatalog.filter((p) => {
      const matchCat = activeCategory === 'all' || p.category === activeCategory;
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
    if (signingIn) return false;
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
        console.error('Firebase Auth Sign-In Error:', formatted.code, err);
        setAuthError(formatted.message);
        showToast(formatted.message);
      }
      return false;
    } finally {
      setSigningIn(false);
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
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i));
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
        },
      ];
    });
    showToast(`${product.name} (${variant}) ব্যাগে যুক্ত হয়েছে!`);
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, qty: i.qty + delta } : i))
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
        isAdmin={isAdmin}
        isSignedIn={Boolean(user)}
        onSelectCategory={setActiveCategory}
        onOpenCart={() => setCartOpen(true)}
        onOpenAdmin={openAdminPanel}
        onOpenOrders={openOrdersPanel}
        onOpenStudio={() => setStudioOpen(true)}
        onSignIn={() => openAuthModal('login')}
      />

      <main className="flex-1">
        <HeroSection
          storeName={effectiveSettings.storeName}
          storeTagline={effectiveSettings.storeTagline}
          logoUrl={effectiveSettings.logoUrl}
          deliveryInsideDhaka={effectiveSettings.deliveryInsideDhaka}
          deliveryOutsideDhaka={effectiveSettings.deliveryOutsideDhaka}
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
                <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  {(
                    [
                      { key: 'all', label: 'সবগুলো' },
                      { key: 'clothing', label: 'পোশাক' },
                      { key: 'electronics', label: 'ইলেকট্রনিক্স' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveCategory(tab.key)}
                      className={`px-3.5 py-1.5 text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        activeCategory === tab.key
                          ? 'bg-white text-slate-900 shadow-sm'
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
                  <option value="ecohue">Ecohue নিজস্ব</option>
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
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="পোশাক, ইলেকট্রনিক্স বা ব্র্যান্ড খুঁজুন..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProducts.map((product) => {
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
                      setSelectedVariants((prev) => ({ ...prev, [id]: variant }))
                    }
                    onAddToCart={handleAddToCart}
                    isAdmin={isAdmin}
                    onEdit={openEditProduct}
                    onDelete={handleDeleteProduct}
                  />
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-auto pb-16 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <img
              src={settings.logoUrl}
              alt={`${settings.storeName} logo`}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-contain bg-white p-1 shrink-0"
            />
            <div>
              <p
                className="text-base font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {settings.storeName}
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                {settings.storeTagline}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-400">
            <button
              type="button"
              onClick={user ? openOrdersPanel : () => openAuthModal('login')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              {user ? 'আমার অর্ডার' : 'সাইন আপ / লগ ইন'}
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
            <span>© ২০২৬ ecohue.com</span>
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
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        storeName={effectiveSettings.storeName}
        logoUrl={effectiveSettings.logoUrl}
        signingInGoogle={signingIn}
        externalError={authError}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthError('');
        }}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailAuthSuccess={(msg) => showToast(msg)}
      />

      <SvgLayerStudioModal
        open={studioOpen}
        onClose={() => setStudioOpen(false)}
        storeName={settings.storeName}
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
            setActiveCategory('clothing');
            document
              .getElementById('products-section')
              ?.scrollIntoView({ behavior: 'smooth' });
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeCategory === 'clothing' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <Shirt className="w-4 h-4" />
          <span>পোশাক</span>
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
          onClick={user ? openOrdersPanel : () => openAuthModal('login')}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-500 cursor-pointer"
        >
          <ClipboardList className="w-4 h-4" />
          <span>{user ? 'অর্ডার' : 'লগ ইন'}</span>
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
