import type { User } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatBDT,
  LIMITS,
  paymentMethodLabelBn,
  platformLabel,
  type CartItem,
  type DeliveryArea,
  type PaymentMethod,
  type StoreSettings,
} from '../lib/types';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (key: string, delta: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  settings: StoreSettings;
  user: User | null;
  signingIn?: boolean;
  authError?: string;
  verifyingEmail?: boolean;
  onRequestSignIn: () => void;
  onResendVerification?: () => void;
  onCheckVerification?: () => void;
}

interface CompletedOrder {
  orderRef: string;
  whatsappUrl: string;
  total: number;
  customerName: string;
  paymentMethod: PaymentMethod;
  paymentTrxId: string;
  fulfillmentPartner: string;
}

export function CartDrawer({
  open,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  settings,
  user,
  signingIn = false,
  authError = '',
  verifyingEmail = false,
  onRequestSignIn,
  onResendVerification,
  onCheckVerification,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryArea, setDeliveryArea] = useState<DeliveryArea>('inside_dhaka');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bKash');
  const [paymentSender, setPaymentSender] = useState('');
  const [paymentTrxId, setPaymentTrxId] = useState('');
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState<CompletedOrder | null>(null);

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
  }, [user, customerName]);

  if (!open) return null;

  const subtotal = cart.reduce(
    (sum, item) => sum + Math.round(item.price) * item.qty,
    0
  );
  const deliveryCharge =
    deliveryArea === 'inside_dhaka'
      ? Math.round(settings.deliveryInsideDhaka)
      : Math.round(settings.deliveryOutsideDhaka);
  const total = subtotal + deliveryCharge;
  const itemCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const partnerNames = Array.from(
    new Set(cart.map((item) => platformLabel(item.sourcePlatform)))
  );
  const fulfillmentPartner = (partnerNames.join(', ') || 'Ecohue').slice(
    0,
    LIMITS.FULFILLMENT_PARTNER_MAX
  );

  const handleClose = () => {
    setFormError('');
    setReceipt(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!user || !user.emailVerified) {
      setFormError('অর্ডার করতে অনুগ্রহ করে আগে সাইন আপ / লগ ইন করুন।');
      return;
    }

    const cleanName = customerName.trim().slice(0, LIMITS.CUSTOMER_NAME_MAX);
    const cleanPhone = customerPhone.trim().slice(0, LIMITS.CUSTOMER_PHONE_MAX);
    const cleanAddress = deliveryAddress.trim().slice(0, LIMITS.ADDRESS_MAX);
    const isCOD = paymentMethod === 'COD';
    const cleanSender = isCOD
      ? ''
      : paymentSender.trim().slice(0, LIMITS.PAYMENT_SENDER_MAX);
    const cleanTrxId = isCOD
      ? ''
      : paymentTrxId.trim().slice(0, LIMITS.PAYMENT_TRX_MAX);

    if (!cleanName) {
      setFormError('অনুগ্রহ করে আপনার নাম লিখুন।');
      return;
    }
    if (cleanPhone.length < LIMITS.CUSTOMER_PHONE_MIN) {
      setFormError('সঠিক মোবাইল নম্বর লিখুন।');
      return;
    }
    if (cleanAddress.length < LIMITS.ADDRESS_MIN) {
      setFormError('সম্পূর্ণ ডেলিভারি ঠিকানা লিখুন।');
      return;
    }
    if (!isCOD && cleanTrxId.length < LIMITS.PAYMENT_TRX_MIN) {
      setFormError('অনুগ্রহ করে সঠিক পেমেন্ট Transaction ID (TrxID) লিখুন।');
      return;
    }

    const itemLines = cart
      .map(
        (item, idx) =>
          `${idx + 1}. ${item.name} [${platformLabel(item.sourcePlatform)}] (${item.variant}) × ${item.qty} = ${formatBDT(
            Math.round(item.price) * item.qty
          )}`
      )
      .join('\n')
      .slice(0, LIMITS.ITEMS_SUMMARY_MAX);

    const areaText =
      deliveryArea === 'inside_dhaka'
        ? `ঢাকার ভেতরে (ডেলিভারি চার্জ ${formatBDT(deliveryCharge)})`
        : `ঢাকার বাইরে (ডেলিভারি চার্জ ${formatBDT(deliveryCharge)})`;

    setSubmitting(true);
    try {
      const docRef = await addDoc(collection(db, 'orders'), {
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryArea,
        deliveryCharge,
        deliveryAddress: cleanAddress,
        paymentMethod,
        paymentTrxId: cleanTrxId,
        paymentSender: cleanSender,
        itemsSummary: itemLines,
        itemCount,
        subtotal,
        total,
        status: 'pending',
        fulfillmentPartner,
        userId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const orderRef = `EC-${docRef.id.slice(0, 6).toUpperCase()}`;

      const whatsappMessage =
        `${isCOD ? 'নতুন ক্যাশ অন ডেলিভারি অর্ডার' : 'নতুন পেইড অর্ডার'} — ${settings.storeName} (${orderRef})\n\n` +
        `মূল কোম্পানি (ডেলিভারি): ${fulfillmentPartner}\n` +
        `ক্রেতার নাম: ${cleanName}\n` +
        `ইমেইল: ${user.email || ''}\n` +
        `মোবাইল: ${cleanPhone}\n` +
        `ঠিকানা: ${cleanAddress}\n` +
        `এলাকা: ${areaText}\n` +
        `পেমেন্ট: ${paymentMethodLabelBn(paymentMethod)}\n` +
        (cleanTrxId ? `TrxID: ${cleanTrxId}\n` : '') +
        (cleanSender ? `প্রেরক: ${cleanSender}\n` : '') +
        `\nঅর্ডারকৃত পণ্য:\n${itemLines}\n\n` +
        `সাবটোটাল: ${formatBDT(subtotal)}\n` +
        `ডেলিভারি চার্জ: ${formatBDT(deliveryCharge)}\n` +
        `${isCOD ? 'প্রদেয় মোট' : 'সর্বমোট পেইড'}: ${formatBDT(total)}`;

      const cleanWa =
        settings.whatsappNumber.replace(/[^0-9]/g, '') || '8801700000000';
      const whatsappUrl = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
        whatsappMessage
      )}`;

      setReceipt({
        orderRef,
        whatsappUrl,
        total,
        customerName: cleanName,
        paymentMethod,
        paymentTrxId: cleanTrxId,
        fulfillmentPartner,
      });
      onClearCart();
      setCustomerPhone('');
      setDeliveryAddress('');
      setPaymentSender('');
      setPaymentTrxId('');
    } catch (err) {
      setFormError('অর্ডার সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।');
      handleFirestoreError(err, OperationType.CREATE, 'orders');
    } finally {
      setSubmitting(false);
    }
  };

  const payNumber = settings.paymentNumber || settings.whatsappNumber || '01700000000';

  const handleCopyPayNumber = async () => {
    try {
      await navigator.clipboard.writeText(payNumber);
      setCopiedNumber(true);
      window.setTimeout(() => setCopiedNumber(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={handleClose}
      />

      <aside
        className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10"
        role="dialog"
        aria-modal="true"
        aria-label="আপনার শপিং ব্যাগ"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src={settings.logoUrl}
              alt={settings.storeName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded object-contain border border-slate-200 p-0.5"
            />
            <h2 className="text-lg font-bold text-slate-900">আপনার শপিং ব্যাগ</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="ব্যাগ বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {receipt ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
              <h3 className="text-xl font-bold text-slate-900 mb-1">
                অর্ডার সফলভাবে নিশ্চিত হয়েছে!
              </h3>
              <p className="text-sm text-slate-600 mb-5">
                ধন্যবাদ,{' '}
                <span className="font-semibold text-slate-900">
                  {receipt.customerName}
                </span>
                । অর্ডার নম্বর{' '}
                <span className="font-mono font-semibold">
                  {receipt.orderRef}
                </span>{' '}
                আপনার অ্যাকাউন্টে সংরক্ষিত হয়েছে।
              </p>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-left space-y-2 mb-6">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-600">ডেলিভারি করবে:</span>
                  <span className="font-semibold text-emerald-700 text-right">
                    {receipt.fulfillmentPartner}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">পেমেন্ট পদ্ধতি:</span>
                  <span className="font-semibold text-slate-900">
                    {paymentMethodLabelBn(receipt.paymentMethod)}
                  </span>
                </div>
                {receipt.paymentTrxId && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">TrxID:</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {receipt.paymentTrxId}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="text-slate-600">সর্বমোট বিল:</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatBDT(receipt.total)}
                  </span>
                </div>
              </div>

              <a
                href={receipt.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors mb-3"
              >
                <span>
                  {receipt.paymentMethod === 'COD'
                    ? 'WhatsApp-এ অর্ডার নিশ্চিত করুন'
                    : 'WhatsApp-এ পেমেন্ট নিশ্চিত করুন'}
                </span>
                <ExternalLink className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={handleClose}
                className="w-full px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                শপিং চালিয়ে যান
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 mb-3" />
              <p className="text-base font-semibold text-slate-700 mb-1">
                আপনার ব্যাগটি এখনো খালি
              </p>
              <p className="text-sm">
                পছন্দের পোশাক বা ইলেকট্রনিক্স ব্যাগে যোগ করুন।
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-200/80">
                {cart.map((item) => (
                  <div key={item.key} className="py-3.5 flex items-center gap-3">
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
                      <ProductVisual
                        imageUrl={item.imageUrl}
                        alt={item.name}
                        category={item.category}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-slate-900 truncate">
                        {item.name}
                      </h4>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {item.variant} · {formatBDT(item.price)} × {item.qty}
                      </p>
                      <p className="text-[11px] font-medium text-emerald-700 mt-0.5">
                        ডেলিভারি করবে: {platformLabel(item.sourcePlatform)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, -1)}
                        className="w-7 h-7 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                        aria-label="পরিমাণ কমান"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.key, 1)}
                        className="w-7 h-7 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                        aria-label="পরিমাণ বাড়ান"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.key)}
                        className="w-7 h-7 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center ml-0.5 cursor-pointer"
                        aria-label="আইটেম সরান"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 text-sm space-y-1.5 mt-5">
                <div className="flex justify-between gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/70 rounded-lg px-2.5 py-2 mb-1">
                  <span>
                    অর্ডার হবে <span className="font-bold">{settings.storeName}</span>-তে · সরাসরি ডেলিভারি করবে:{' '}
                    <span className="font-bold">{fulfillmentPartner}</span>
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>প্রোডাক্টের দাম ({itemCount}টি):</span>
                  <span className="tabular-nums font-medium">
                    {formatBDT(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>ডেলিভারি চার্জ:</span>
                  <span className="tabular-nums font-medium">
                    {formatBDT(deliveryCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-emerald-700 pt-2 border-t border-slate-200">
                  <span>সর্বমোট বিল:</span>
                  <span className="tabular-nums">{formatBDT(total)}</span>
                </div>
              </div>

              {/* Require Sign Up / Log In to purchase */}
              {!user ? (
                <div className="mt-5 p-5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-center space-y-3">
                  <Lock className="w-7 h-7 text-emerald-700 mx-auto" />
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      অর্ডার করতে সাইন আপ / লগ ইন করুন
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      নিরাপদ অর্ডার ও ট্র্যাকিংয়ের জন্য Google অথবা Ecohue-তে নতুন ইমেইল অ্যাকাউন্ট খুলে লগ ইন করুন।
                    </p>
                  </div>
                  {authError && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-left leading-relaxed"
                    >
                      {authError}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={onRequestSignIn}
                    disabled={signingIn}
                    className="w-full py-3 bg-slate-900 hover:bg-emerald-600 disabled:bg-slate-400 text-white text-sm font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    {signingIn
                      ? 'লগ ইন হচ্ছে...'
                      : 'Google বা নতুন অ্যাকাউন্ট দিয়ে লগ ইন করুন'}
                  </button>
                </div>
              ) : !user.emailVerified ? (
                <div className="mt-5 p-5 rounded-xl border border-amber-200 bg-amber-50/80 text-center space-y-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      ইমেইল ভেরিফাই করুন
                    </h3>
                    <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                      অর্ডার কনফার্ম করার আগে <strong>{user.email}</strong>-এ পাঠানো ভেরিফিকেশন লিংকে ক্লিক করুন (Spam ফোল্ডারও দেখুন)।
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={onCheckVerification}
                      disabled={verifyingEmail}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      {verifyingEmail ? 'যাচাই হচ্ছে...' : 'ভেরিফাই করেছি — চেক করুন'}
                    </button>
                    <button
                      type="button"
                      onClick={onResendVerification}
                      disabled={verifyingEmail}
                      className="w-full py-2 bg-white hover:bg-slate-50 border border-amber-300 text-amber-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                    >
                      ভেরিফিকেশন ইমেইল আবার পাঠান
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="mt-5 pt-5 border-t border-slate-200 space-y-3.5"
                >
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      অর্ডার ও ডেলিভারির তথ্য
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      লগ ইন: {user.email}
                    </p>
                  </div>

                  {formError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {formError}
                    </p>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      আপনার নাম *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.CUSTOMER_NAME_MAX}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="যেমন: রাফি আহমেদ"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      মোবাইল নম্বর *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={LIMITS.CUSTOMER_PHONE_MAX}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      ডেলিভারি এলাকা *
                    </label>
                    <select
                      value={deliveryArea}
                      onChange={(e) =>
                        setDeliveryArea(e.target.value as DeliveryArea)
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    >
                      <option value="inside_dhaka">
                        ঢাকার ভেতরে (ডেলিভারি চার্জ{' '}
                        {formatBDT(settings.deliveryInsideDhaka)})
                      </option>
                      <option value="outside_dhaka">
                        ঢাকার বাইরে (ডেলিভারি চার্জ{' '}
                        {formatBDT(settings.deliveryOutsideDhaka)})
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      সম্পূর্ণ ঠিকানা *
                    </label>
                    <textarea
                      required
                      rows={2}
                      maxLength={LIMITS.ADDRESS_MAX}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="বাসা নং, রোড, এলাকা, জেলা"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                    />
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <CreditCard className="w-4 h-4 text-emerald-600" />
                      <span>পেমেন্ট পদ্ধতি বেছে নিন</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {(
                        ['COD', 'bKash', 'Nagad', 'Rocket', 'Card'] as PaymentMethod[]
                      ).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`px-3 py-2 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${
                            method === 'COD' ? 'col-span-2' : ''
                          } ${
                            paymentMethod === method
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-600'
                          }`}
                        >
                          {paymentMethodLabelBn(method)}
                        </button>
                      ))}
                    </div>

                    {paymentMethod === 'COD' ? (
                      <div className="bg-white border border-emerald-200 rounded-lg p-3 text-xs text-slate-700 leading-relaxed">
                        পণ্য হাতে পেয়ে ডেলিভারি ম্যানকে মোট{' '}
                        <strong className="text-emerald-700 tabular-nums">
                          {formatBDT(total)}
                        </strong>{' '}
                        নগদ পরিশোধ করবেন। অর্ডার কনফার্ম হলে সরাসরি মূল কোম্পানিতে পাঠানো হবে।
                      </div>
                    ) : (
                      <>
                        <div className="bg-white border border-emerald-200 rounded-lg p-2.5 text-xs text-slate-700 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span>
                              পেমেন্ট নম্বর:{' '}
                              <strong className="font-mono text-slate-900">
                                {payNumber}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyPayNumber()}
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded cursor-pointer hover:bg-emerald-100"
                            >
                              {copiedNumber ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>কপি হয়েছে</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>কপি</span>
                                </>
                              )}
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            মোট <strong className="text-emerald-700">{formatBDT(total)}</strong>{' '}
                            পাঠিয়ে নিচে Transaction ID (TrxID) লিখুন। যাচাই শেষে অর্ডার সরাসরি মূল কোম্পানিতে পাঠানো হবে।
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Transaction ID (TrxID) *
                          </label>
                          <input
                            type="text"
                            required
                            minLength={LIMITS.PAYMENT_TRX_MIN}
                            maxLength={LIMITS.PAYMENT_TRX_MAX}
                            value={paymentTrxId}
                            onChange={(e) => setPaymentTrxId(e.target.value)}
                            placeholder="যেমন: BL93K28X7Q"
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            {paymentMethod === 'Card'
                              ? 'কার্ডের শেষ ৪ ডিজিট'
                              : 'যে নম্বর থেকে টাকা পাঠিয়েছেন'}
                          </label>
                          <input
                            type="text"
                            maxLength={LIMITS.PAYMENT_SENDER_MAX}
                            value={paymentSender}
                            onChange={(e) => setPaymentSender(e.target.value)}
                            placeholder={
                              paymentMethod === 'Card' ? 'যেমন: 4242' : '01XXXXXXXXX'
                            }
                            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'অর্ডার পাঠানো হচ্ছে...'
                      : paymentMethod === 'COD'
                      ? `অর্ডার কনফার্ম করুন (${formatBDT(total)})`
                      : `পেমেন্ট করে অর্ডার সম্পন্ন করুন (${formatBDT(total)})`}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
