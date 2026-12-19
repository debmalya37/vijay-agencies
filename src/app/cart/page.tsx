"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShoppingCart,
  Minus,
  Plus,
  Trash2,
  ArrowRight,
  Tag,
  Home,
  CreditCard,
  Sparkles,
  Truck,
  ShieldCheck,
  Layers,
  Repeat,
  Flame,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";

type RecAngle = "bundle" | "pair" | "bulk" | "trending";

const FREE_DELIVERY_THRESHOLD = 50000;
const DELIVERY_FEE = 150;

const PROMO_CODES: Record<string, { rate: number; label: string }> = {
  SAVE20: { rate: 0.2, label: "20% off applied" },
  WELCOME10: { rate: 0.1, label: "10% off applied" },
};

const MARKETING_ANGLES: {
  id: RecAngle;
  label: string;
  eyebrow: string;
  subcopy: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "bundle",
    label: "Complete Kit",
    eyebrow: "Bundle & Save",
    subcopy: "Finish the SOP so housekeeping doesn't run short mid-shift.",
    badge: "Most Added",
    icon: Layers,
  },
  {
    id: "pair",
    label: "Pairs Well",
    eyebrow: "Surface Match",
    subcopy: "Complementary dispensers, pads, and dilution gear for your cart.",
    badge: "Pro Pairing",
    icon: Sparkles,
  },
  {
    id: "bulk",
    label: "Bulk Refills",
    eyebrow: "Lower Cost / L",
    subcopy: "Swap small packs for commercial refills and unlock free dispatch.",
    badge: "Margin Boost",
    icon: Repeat,
  },
  {
    id: "trending",
    label: "Hotel Favorites",
    eyebrow: "High Reorder",
    subcopy: "Fast-moving SKUs reordered weekly by Jaipur properties.",
    badge: "Trending",
    icon: Flame,
  },
];

export default function CartPage() {
  const router = useRouter();

  const {
    items: cartItems,
    initialized,
    updateQuantity,
    removeItem,
    clearCart,
    getSubtotal,
    getItemCount,
    addItem,
  } = useCart();

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [featuredProducts, setFeaturedProducts] = useState<any[]>([]);
  const [recAngle, setRecAngle] = useState<RecAngle>("bundle");
  const [mobileSlide, setMobileSlide] = useState(0);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const res = await fetch("/api/products/featured");
        const data = await res.json();
        setFeaturedProducts(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Error loading featured products", err);
      }
    };
    fetchFeatured();
  }, []);

  const loading = !initialized;

  const applyPromoCode = (codeOverride?: string) => {
    const normalized = (codeOverride ?? promoInput).trim().toUpperCase();
    if (!normalized) {
      setAppliedPromo(null);
      setPromoFeedback(null);
      return;
    }
    const match = PROMO_CODES[normalized];
    if (match) {
      setPromoInput(normalized);
      setAppliedPromo(normalized);
      setPromoFeedback({ type: "ok", text: match.label });
    } else {
      setAppliedPromo(null);
      setPromoFeedback({
        type: "err",
        text: "Invalid code. Try SAVE20 or WELCOME10.",
      });
    }
  };

  const getProductPrice = (product: any) => {
    const variant = product.variants?.[0];
    return Number(
      variant?.discounted_price ??
        variant?.base_price ??
        product.discounted_price ??
        product.base_price ??
        product.price ??
        0
    );
  };

  const handleAddRecommended = (product: any) => {
    const variant = product.variants?.[0];
    const price = getProductPrice(product);
    const minQty = product.minOrderQuantity ?? 1;

    addItem({
      productId: product._id,
      title: product.title,
      price,
      originalPrice: variant?.base_price ?? product.base_price ?? product.originalPrice,
      image: product.images?.[0] || product.image || "/placeholder.png",
      size: variant?.size ?? product.size,
      color: variant?.color ?? product.color,
      quantity: minQty,
      minOrderQuantity: minQty,
      inStock: variant?.inStock ?? true,
    });

    setJustAddedId(product._id);
    setTimeout(() => setJustAddedId((curr) => (curr === product._id ? null : curr)), 1400);
  };

  const isProductInCart = (product: any) => {
    const size = product.variants?.[0]?.size ?? product.size ?? "";
    return cartItems.some(
      (item) => item.productId === product._id && (item.size ?? "") === size
    );
  };

  const filteredRecommendations = useMemo(() => {
    if (!featuredProducts.length) return [];
    const list = [...featuredProducts];
    if (recAngle === "pair") return list.reverse();
    if (recAngle === "bulk") {
      return list.sort((a, b) => getProductPrice(b) - getProductPrice(a));
    }
    if (recAngle === "trending") {
      return list.sort(
        (a, b) => (b.reviews?.length ?? b.reviews ?? 0) - (a.reviews?.length ?? a.reviews ?? 0)
      );
    }
    return list;
  }, [featuredProducts, recAngle]);

  const activeAngleMeta =
    MARKETING_ANGLES.find((m) => m.id === recAngle) ?? MARKETING_ANGLES[0];

  const subtotal = Number(getSubtotal() || 0);
  const discountRate = appliedPromo ? PROMO_CODES[appliedPromo]?.rate ?? 0 : 0;
  const discountAmount = subtotal * discountRate;
  const deliveryFee =
    subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);
  const remainingForFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const freeDeliveryProgress = Math.min(
    100,
    Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100)
  );

  const handleDecrease = (id: string, currentQty: number) => {
    if (currentQty <= 1) {
      removeItem(id);
      return;
    }
    updateQuantity(id, currentQty - 1);
  };

  const handleIncrease = (id: string, currentQty: number) => {
    updateQuantity(id, currentQty + 1);
  };

  const handleProceedToCheckout = () => {
    if (cartItems.length === 0) return;
    router.push("/checkout");
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-gray-900 pb-28 md:pb-16">
      {/* Top Quick-Commerce Bar */}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-gray-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Go back"
              className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition active:scale-95 shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="truncate">
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight leading-none">
                Your Cart
              </h1>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {getItemCount()} {getItemCount() === 1 ? "item" : "items"} · Commercial Dispatch
              </p>
            </div>
          </div>

          <Link
            href="/Products"
            className="text-xs sm:text-sm font-semibold text-[#CB202D] hover:underline shrink-0"
          >
            + Add more
          </Link>
        </div>

        {/* Free Delivery Progress Strip */}
        {subtotal > 0 && (
          <div className="bg-rose-50/80 border-t border-rose-100/80">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center gap-3">
              <Truck className="w-4 h-4 text-[#CB202D] shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] sm:text-xs font-medium text-gray-800 truncate">
                  {remainingForFreeDelivery === 0 ? (
                    <span className="text-emerald-700 font-semibold">
                      Unlocked FREE commercial delivery!
                    </span>
                  ) : (
                    <>
                      Add{" "}
                      <span className="font-bold text-gray-900">
                        ₹{remainingForFreeDelivery.toLocaleString()}
                      </span>{" "}
                      more for free delivery
                    </>
                  )}
                </p>
                <div className="w-full h-1.5 bg-white rounded-full overflow-hidden mt-1 border border-rose-100">
                  <div
                    className="h-full bg-[#CB202D] transition-all duration-500"
                    style={{ width: `${freeDeliveryProgress}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2">
        <nav className="flex items-center gap-2 text-xs text-gray-500">
          <Home className="w-3.5 h-3.5" />
          <Link href="/" className="hover:text-gray-900">
            Home
          </Link>
          <span>/</span>
          <span className="text-gray-900 font-semibold">Cart</span>
        </nav>
      </div>

      {/* Main Cart + Summary Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-3">
            {loading ? (
              <div className="bg-white rounded-2xl border border-gray-200/80 p-10 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-gray-200 border-t-[#CB202D] mx-auto" />
                <p className="text-sm text-gray-500 mt-3">Syncing your cart...</p>
              </div>
            ) : cartItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-200/80 p-10 sm:p-14 text-center">
                <div className="w-16 h-16 rounded-2xl bg-rose-50 text-[#CB202D] flex items-center justify-center mx-auto mb-4">
                  <ShoppingCart className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-gray-900">Your cart is empty</h2>
                <p className="text-sm text-gray-500 mt-1.5 max-w-sm mx-auto">
                  Restock housekeeping chemicals, dispensers, or paper consumables in seconds.
                </p>
                <Link
                  href="/Products"
                  className="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#CB202D] hover:bg-[#b01924] text-white text-sm font-bold transition active:scale-[0.98]"
                >
                  Browse Catalog
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Cart Items ({cartItems.length})
                  </span>
                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="text-xs font-semibold text-gray-500 hover:text-red-600 transition"
                    >
                      Clear all
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          clearCart();
                          setConfirmClear(false);
                        }}
                        className="font-bold text-red-600 hover:underline"
                      >
                        Confirm clear
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="text-gray-500 hover:text-gray-800"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>

                {cartItems.map((item) => {
                  const lineTotal = item.price * item.quantity;
                  return (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-gray-200/80 p-3.5 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-gray-300"
                    >
                      <div className="flex gap-3.5 sm:gap-5">
                        <Link
                          href={`/Products/${item.productId}`}
                          className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl bg-gray-50 border border-gray-100 overflow-hidden shrink-0"
                        >
                          <Image
                            src={item.image || "/placeholder.png"}
                            alt={item.title}
                            fill
                            sizes="96px"
                            className="object-contain p-2"
                          />
                        </Link>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/Products/${item.productId}`}
                              className="text-sm sm:text-base font-bold text-gray-900 line-clamp-2 hover:text-[#CB202D] transition"
                            >
                              {item.title}
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label={`Remove ${item.title}`}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Variant Chips */}
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            {item.size && (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                                {item.size}
                              </span>
                            )}
                            {item.color && (
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                                {item.color}
                              </span>
                            )}
                            {(item.minOrderQuantity ?? 0) > 1 && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">
                                MOQ {item.minOrderQuantity}
                              </span>
                            )}
                          </div>

                          {/* Price + Quick Stepper */}
                          <div className="mt-3 flex items-center justify-between gap-3">
                            <div className="flex items-baseline gap-2">
                              <span className="text-base sm:text-lg font-extrabold text-gray-900 tabular-nums">
                                ₹{lineTotal.toLocaleString()}
                              </span>
                              {item.quantity > 1 && (
                                <span className="text-[11px] text-gray-400 tabular-nums">
                                  ₹{item.price.toLocaleString()} ea
                                </span>
                              )}
                            </div>

                            <div className="inline-flex items-center h-9 rounded-xl border border-gray-200 bg-gray-50 overflow-hidden shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDecrease(item.id, item.quantity)}
                                aria-label="Decrease quantity"
                                className="w-8 h-full flex items-center justify-center text-gray-700 hover:bg-gray-200/70 active:scale-95 transition"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-8 text-center text-xs sm:text-sm font-bold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleIncrease(item.id, item.quantity)}
                                aria-label="Increase quantity"
                                className="w-8 h-full flex items-center justify-center text-gray-700 hover:bg-gray-200/70 active:scale-95 transition"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {/* Order Summary */}
          <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.08)]">
              <h2 className="text-lg font-extrabold text-gray-900 mb-4">
                Bill Summary
              </h2>

              {/* Promo Pills */}
              <div className="mb-4">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="Promo code"
                      className="w-full h-10 pl-9 pr-3 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#CB202D]/20 focus:border-[#CB202D]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => applyPromoCode()}
                    className="px-4 h-10 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold uppercase tracking-wider transition active:scale-95"
                  >
                    Apply
                  </button>
                </div>

                <div className="flex items-center gap-2 mt-2">
                  {Object.keys(PROMO_CODES).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => applyPromoCode(code)}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition ${
                        appliedPromo === code
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-gray-50 border-gray-200 text-gray-600 hover:border-gray-300"
                      }`}
                    >
                      {code}
                    </button>
                  ))}
                </div>

                {promoFeedback && (
                  <p
                    className={`text-xs mt-1.5 font-medium ${
                      promoFeedback.type === "ok"
                        ? "text-emerald-600"
                        : "text-red-600"
                    }`}
                  >
                    {promoFeedback.text}
                  </p>
                )}
              </div>

              <div className="space-y-2.5 text-sm border-t border-gray-100 pt-4">
                <div className="flex justify-between text-gray-600">
                  <span>Items subtotal</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    ₹{subtotal.toLocaleString()}
                  </span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Promo ({appliedPromo})</span>
                    <span className="tabular-nums">
                      −₹{Math.round(discountAmount).toLocaleString()}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-gray-600">
                  <span>Commercial delivery</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    {deliveryFee === 0 ? (
                      <span className="text-emerald-700">FREE</span>
                    ) : (
                      `₹${deliveryFee}`
                    )}
                  </span>
                </div>

                <div className="flex justify-between text-base sm:text-lg font-extrabold text-gray-900 border-t border-dashed border-gray-200 pt-3">
                  <span>To Pay</span>
                  <span className="tabular-nums">
                    ₹{Math.round(total).toLocaleString()}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleProceedToCheckout}
                disabled={cartItems.length === 0}
                className="mt-5 w-full h-12 rounded-xl bg-[#CB202D] hover:bg-[#b01924] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition active:scale-[0.98]"
              >
                <CreditCard className="w-4 h-4" />
                Proceed to Checkout
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-gray-500">
                <div className="flex items-center gap-1.5 bg-gray-50 rounded-lg p-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>GST Invoice Ready</span>
                </div>
                <div className="flex items-center gap-1.5 bg-gray-50 rounded-lg p-2">
                  <Truck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Fast B2B Dispatch</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Recommendations with Multi-Angle Merchandising */}
      {filteredRecommendations.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="bg-white rounded-3xl border border-gray-200/80 p-4 sm:p-7 shadow-[0_2px_16px_-8px_rgba(15,23,42,0.08)]">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-[#CB202D] text-[11px] font-bold uppercase tracking-wider">
                  <activeAngleMeta.icon className="w-3.5 h-3.5" />
                  {activeAngleMeta.eyebrow}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-2">
                  Complete Your Restock
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                  {activeAngleMeta.subcopy}
                </p>
              </div>

              {/* Angle Switcher Pills */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
                {MARKETING_ANGLES.map((angle) => {
                  const Icon = angle.icon;
                  const active = recAngle === angle.id;
                  return (
                    <button
                      key={angle.id}
                      type="button"
                      onClick={() => {
                        setRecAngle(angle.id);
                        setMobileSlide(0);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition shrink-0 ${
                        active
                          ? "bg-gray-900 text-white shadow-sm"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200/70"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {angle.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile Carousel */}
            <div className="sm:hidden relative">
              <div className="overflow-hidden rounded-2xl">
                <div
                  className="flex transition-transform duration-300 ease-out"
                  style={{ transform: `translateX(-${mobileSlide * 100}%)` }}
                >
                  {filteredRecommendations.map((product) => {
                    const price = getProductPrice(product);
                    const basePrice = Number(
                      product.variants?.[0]?.base_price ?? product.base_price ?? 0
                    );
                    const inCart = isProductInCart(product);
                    const addedFlash = justAddedId === product._id;

                    return (
                      <div key={product._id} className="w-full shrink-0 px-0.5">
                        <div className="rounded-2xl border border-gray-200/80 bg-[#FAFAFA] overflow-hidden flex flex-col">
                          <Link
                            href={`/Products/${product._id}`}
                            className="relative aspect-[16/10] bg-white"
                          >
                            <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-gray-900 text-white text-[10px] font-bold uppercase">
                              {activeAngleMeta.badge}
                            </span>
                            <Image
                              src={product.images?.[0] || "/placeholder.png"}
                              alt={product.title}
                              fill
                              sizes="100vw"
                              className="object-contain p-4"
                            />
                          </Link>
                          <div className="p-4 flex-1 flex flex-col justify-between bg-white">
                            <div>
                              <Link
                                href={`/Products/${product._id}`}
                                className="text-sm font-bold text-gray-900 line-clamp-2"
                              >
                                {product.title}
                              </Link>
                              {product.description && (
                                <p className="text-xs text-gray-500 line-clamp-1 mt-1">
                                  {product.description}
                                </p>
                              )}
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-base font-extrabold tabular-nums">
                                  ₹{price.toLocaleString()}
                                </span>
                                {basePrice > price && (
                                  <span className="text-xs text-gray-400 line-through tabular-nums">
                                    ₹{basePrice.toLocaleString()}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAddRecommended(product)}
                                disabled={inCart}
                                className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95 ${
                                  inCart || addedFlash
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-[#CB202D] text-white hover:bg-[#b01924]"
                                }`}
                              >
                                {inCart || addedFlash ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    Added
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    Add
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {filteredRecommendations.length > 1 && (
                <div className="flex items-center justify-between mt-3">
                  <div className="flex gap-1.5">
                    {filteredRecommendations.slice(0, 6).map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setMobileSlide(i)}
                        aria-label={`Slide ${i + 1}`}
                        className={`h-1.5 rounded-full transition-all ${
                          mobileSlide === i ? "w-6 bg-[#CB202D]" : "w-1.5 bg-gray-300"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setMobileSlide((p) =>
                          p === 0 ? filteredRecommendations.length - 1 : p - 1
                        )
                      }
                      aria-label="Previous recommendation"
                      className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center bg-white"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMobileSlide((p) => (p + 1) % filteredRecommendations.length)
                      }
                      aria-label="Next recommendation"
                      className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center bg-white"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Desktop Grid */}
            <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredRecommendations.slice(0, 4).map((product) => {
                const price = getProductPrice(product);
                const basePrice = Number(
                  product.variants?.[0]?.base_price ?? product.base_price ?? 0
                );
                const inCart = isProductInCart(product);
                const addedFlash = justAddedId === product._id;

                return (
                  <div
                    key={product._id}
                    className="group rounded-2xl border border-gray-200/80 bg-white overflow-hidden flex flex-col hover:border-rose-200 hover:shadow-md transition"
                  >
                    <Link
                      href={`/Products/${product._id}`}
                      className="relative aspect-square bg-gray-50 overflow-hidden"
                    >
                      <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-gray-900/90 text-white text-[10px] font-bold uppercase tracking-wide">
                        {activeAngleMeta.badge}
                      </span>
                      <Image
                        src={product.images?.[0] || "/placeholder.png"}
                        alt={product.title}
                        fill
                        sizes="(max-width: 1024px) 50vw, 25vw"
                        className="object-contain p-5 group-hover:scale-105 transition-transform duration-300"
                      />
                    </Link>

                    <div className="p-4 flex-1 flex flex-col">
                      <Link
                        href={`/Products/${product._id}`}
                        className="text-sm font-bold text-gray-900 line-clamp-2 group-hover:text-[#CB202D] transition"
                      >
                        {product.title}
                      </Link>
                      {product.description && (
                        <p className="text-xs text-gray-500 line-clamp-2 mt-1">
                          {product.description}
                        </p>
                      )}

                      <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-base font-extrabold text-gray-900 tabular-nums">
                            ₹{price.toLocaleString()}
                          </span>
                          {basePrice > price && (
                            <span className="text-xs text-gray-400 line-through tabular-nums">
                              ₹{basePrice.toLocaleString()}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAddRecommended(product)}
                          disabled={inCart}
                          className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition active:scale-95 ${
                            inCart || addedFlash
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-[#CB202D] hover:bg-[#b01924] text-white"
                          }`}
                        >
                          {inCart || addedFlash ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Added
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              Add
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Sticky Mobile Checkout Bar */}
      {cartItems.length > 0 && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-gray-500 font-medium">Total to pay</p>
            <p className="text-base font-extrabold text-gray-900 tabular-nums">
              ₹{Math.round(total).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={handleProceedToCheckout}
            className="h-11 px-5 rounded-xl bg-[#CB202D] hover:bg-[#b01924] text-white text-sm font-bold inline-flex items-center gap-2 active:scale-95 transition"
          >
            Checkout
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}