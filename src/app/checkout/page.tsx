"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Script from "next/script";
import {
  ArrowLeft,
  Plus,
  Edit3,
  Trash2,
  CreditCard,
  Truck,
  MapPin,
  LocateFixed,
  Sparkles,
  Check,
  Loader2,
  ShieldCheck,
  Lock,
  Tag,
  ChevronDown,
  ChevronUp,
  Zap,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";

interface Address {
  _id?: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  is_default: boolean;
  label?: string;
}

interface UserDetails {
  full_name: string;
  email: string;
  phone_number: string;
  company_name?: string;
  gst_number?: string;
  business_type?: string;
}

const PROMO_MAP: Record<string, { rate: number; label: string }> = {
  SAVE20: { rate: 0.2, label: "20% instant savings" },
  WELCOME10: { rate: 0.1, label: "10% welcome savings" },
};

const FREE_DELIVERY_THRESHOLD = 50000;
const DELIVERY_FEE = 150;

export default function CheckoutPage() {
  const router = useRouter();
  const { items: cartItems, getSubtotal, getItemCount, clearCart } = useCart();
  const { data: session, status } = useSession();

  const [userDetails, setUserDetails] = useState<UserDetails>({
    full_name: "",
    email: "",
    phone_number: "",
    company_name: "",
    gst_number: "",
    business_type: "",
  });
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string>("");
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);

  const [newAddress, setNewAddress] = useState<Address>({
    address_line1: "",
    address_line2: "",
    city: "",
    state: "",
    country: "India",
    pincode: "",
    is_default: true,
    label: "Current Location",
  });

  const [paymentMethod, setPaymentMethod] = useState<"online" | "cod">("online");
  const [promoCode, setPromoCode] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [discount, setDiscount] = useState(0);
  const [promoMessage, setPromoMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const subtotal = Number(getSubtotal() || 0);
  const discountAmount = subtotal * discount;
  const deliveryFee =
    subtotal === 0 || subtotal > FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);

  const orderSummary = {
    subtotal,
    discount: discountAmount,
    deliveryFee,
    total,
  };

  // Auth redirect
  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/auth/signin?callbackUrl=/checkout");
    }
  }, [status, router]);

  // Auto-fetch user profile & saved addresses once authenticated
  useEffect(() => {
    if (status !== "authenticated") return;

    const hydrate = async () => {
      try {
        const [profileRes, addrRes] = await Promise.all([
          fetch("/api/user/profile"),
          fetch("/api/user/addresses"),
        ]);

        if (profileRes.ok) {
          const userData = await profileRes.json();
          setUserDetails({
            full_name: userData.full_name || session?.user?.name || "",
            email: userData.email || session?.user?.email || "",
            phone_number: userData.phone_number || "",
            company_name: userData.company_name || "",
            gst_number: userData.gst_number || "",
            business_type: userData.business_type || "",
          });
          if (!userData.full_name || !userData.phone_number) {
            setEditingDetails(true);
          }
        } else if (session?.user) {
          setUserDetails((prev) => ({
            ...prev,
            full_name: prev.full_name || session.user?.name || "",
            email: prev.email || session.user?.email || "",
          }));
        }

        if (addrRes.ok) {
          const addressData = await addrRes.json();
          const list: Address[] = addressData.addresses || [];
          setAddresses(list);
          const defaultAddr = list.find((a) => a.is_default) || list[0];
          if (defaultAddr?._id) {
            setSelectedAddressId(defaultAddr._id);
          } else {
            setShowAddressForm(true);
          }
        }
      } catch (err) {
        console.error("Checkout hydrate error:", err);
      } finally {
        setProfileLoaded(true);
      }
    };

    hydrate();
  }, [status, session]);

  const applyPromoCode = useCallback(
    (codeOverride?: string) => {
      const code = (codeOverride ?? promoCode).trim().toUpperCase();
      setPromoCode(code);
      if (!code) {
        setDiscount(0);
        setAppliedPromo(null);
        setPromoMessage(null);
        return;
      }
      const match = PROMO_MAP[code];
      if (match) {
        setDiscount(match.rate);
        setAppliedPromo(code);
        setPromoMessage({ ok: true, text: `${code} · ${match.label}` });
      } else {
        setDiscount(0);
        setAppliedPromo(null);
        setPromoMessage({ ok: false, text: "Invalid code. Try SAVE20 or WELCOME10." });
      }
    },
    [promoCode]
  );

  // GPS Current Location -> Reverse Geocode -> Auto-fill & optionally save
  const handleUseCurrentLocation = async (saveToAccount = true) => {
    setBannerError(null);
    setLocationNote(null);

    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setBannerError("GPS is not supported on this browser.");
      return;
    }

    setLocating(true);
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 60000,
        })
      );

      const { latitude, longitude } = position.coords;

      // Prefer your own server proxy if present, else Nominatim
      let data: any = null;
      const proxyRes = await fetch(
        `/api/geo/reverse?lat=${latitude}&lon=${longitude}`
      ).catch(() => null);

      if (proxyRes?.ok) {
        data = await proxyRes.json();
      } else {
        const nomRes = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
          { headers: { Accept: "application/json" } }
        );
        if (nomRes.ok) {
          const nom = await nomRes.json();
          const addr = nom.address || {};
          data = {
            address_line1: [addr.house_number, addr.road, addr.neighbourhood, addr.suburb]
              .filter(Boolean)
              .join(", ") || nom.display_name?.split(",").slice(0, 2).join(", ") || "",
            city: addr.city || addr.town || addr.village || addr.county || "",
            state: addr.state || "",
            country: addr.country || "India",
            pincode: (addr.postcode || "").replace(/\s+/g, "").slice(0, 6),
          };
        }
      }

      if (!data?.city && !data?.address_line1) {
        throw new Error("Could not resolve street address from GPS.");
      }

      const detected: Address = {
        address_line1: data.address_line1 || "GPS Pin Location",
        address_line2: data.address_line2 || "",
        city: data.city || "",
        state: data.state || "",
        country: data.country || "India",
        pincode: data.pincode || "",
        is_default: addresses.length === 0,
        label: "Current Location",
      };

      setNewAddress(detected);
      setShowAddressForm(true);

      if (saveToAccount && detected.city && detected.state) {
        const saveRes = await fetch("/api/user/addresses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(detected),
        });
        if (saveRes.ok) {
          const savedData = await saveRes.json();
          const updatedList: Address[] = savedData.addresses || [];
          setAddresses(updatedList);
          const created = updatedList[updatedList.length - 1];
          if (created?._id) {
            setSelectedAddressId(created._id);
            setShowAddressForm(false);
          }
          setLocationNote("GPS address detected & saved for express checkout.");
          return;
        }
      }

      setLocationNote("GPS address filled. Confirm pincode & tap Save.");
    } catch (err: any) {
      setBannerError(
        err?.code === 1
          ? "Location permission denied. Enter address manually."
          : err?.message || "Unable to fetch GPS location."
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSaveAddress = async () => {
    const addressErrors: Record<string, string> = {};
    if (!newAddress.address_line1.trim())
      addressErrors.address_line1 = "Street address is required";
    if (!newAddress.city.trim()) addressErrors.city = "City is required";
    if (!newAddress.state.trim()) addressErrors.state = "State is required";
    if (!/^\d{6}$/.test(newAddress.pincode.trim()))
      addressErrors.pincode = "Enter a valid 6-digit pincode";

    if (Object.keys(addressErrors).length > 0) {
      setErrors(addressErrors);
      return;
    }

    setLoading(true);
    setBannerError(null);
    try {
      if (editingAddressId) {
        const res = await fetch(`/api/user/addresses/${editingAddressId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newAddress),
        });
        if (res.ok) {
          const updated = await res.json();
          const updatedId = updated._id || editingAddressId;
          setAddresses((prev) =>
            prev.map((a) => (a._id === editingAddressId ? { ...updated, _id: updatedId } : a))
          );
          setSelectedAddressId(updatedId);
        }
      } else {
        const res = await fetch("/api/user/addresses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newAddress),
        });
        if (res.ok) {
          const data = await res.json();
          const list: Address[] = data.addresses || [];
          setAddresses(list);
          const created = list[list.length - 1];
          if (created?._id) setSelectedAddressId(created._id);
        }
      }
      setShowAddressForm(false);
      setEditingAddressId("");
      setErrors({});
    } catch (err) {
      console.error("Save address failed:", err);
      setBannerError("Could not save address. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    try {
      const res = await fetch(`/api/user/addresses/${addressId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const remaining = addresses.filter((a) => a._id !== addressId);
        setAddresses(remaining);
        if (selectedAddressId === addressId) {
          setSelectedAddressId(remaining[0]?._id || "");
        }
      }
    } catch (err) {
      console.error("Delete address failed:", err);
    }
  };

  const validateBeforePay = () => {
    const nextErrors: Record<string, string> = {};
    if (!userDetails.full_name.trim()) nextErrors.full_name = "Name required";
    if (!userDetails.email.trim()) nextErrors.email = "Email required";
    if (!/^\d{10}$/.test(userDetails.phone_number.trim()))
      nextErrors.phone_number = "Valid 10-digit phone required";
    if (!selectedAddressId) nextErrors.address = "Select or add a delivery address";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setEditingDetails(true);
      setBannerError("Please complete the highlighted buyer or address details.");
      return false;
    }
    return true;
  };

  const handleExpressPay = async () => {
    setBannerError(null);
    if (!validateBeforePay()) return;

    setLoading(true);
    try {
      const orderData = {
        userDetails,
        addressId: selectedAddressId,
        items: cartItems.map((item) => ({
          productId: item.productId,
          variantId: (item as any).variantId ?? null,
          quantity: item.quantity,
          price: item.price,
        })),
        paymentMethod,
        orderSummary,
        promoCode: appliedPromo || undefined,
      };

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData),
      });

      const result = await response.json();
      if (!response.ok) {
        setBannerError(result.error || result.message || "Failed to place order.");
        return;
      }

      const razorpayOrderId =
        result.razorpayOrderId ?? result.orderId ?? result.dbOrderId;
      const razorpayAmount =
        result.amount ?? result.orderAmount ?? Math.round(total * 100);

      if (paymentMethod === "online" && razorpayOrderId && (window as any).Razorpay) {
        const options = {
          key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
          amount: razorpayAmount,
          currency: "INR",
          name: "Vijay Agencies",
          description: "Express Checkout Order",
          order_id: razorpayOrderId,
          handler: async (razResponse: any) => {
            const verifyResponse = await fetch("/api/orders/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: razResponse.razorpay_order_id,
                razorpay_payment_id: razResponse.razorpay_payment_id,
                razorpay_signature: razResponse.razorpay_signature,
                orderId: result.orderId ?? result.dbOrderId ?? razorpayOrderId,
              }),
            });

            if (verifyResponse.ok) {
              clearCart();
              router.push(
                `/orders/${result.orderId ?? result.dbOrderId ?? razorpayOrderId}?success=true`
              );
            } else {
              setBannerError("Payment verification failed. Contact support.");
            }
          },
          prefill: {
            name: userDetails.full_name,
            email: userDetails.email,
            contact: userDetails.phone_number,
          },
          theme: { color: "#CB202D" },
        };

        const razorpay = new (window as any).Razorpay(options);
        razorpay.open();
      } else {
        clearCart();
        router.push(
          `/orders/${result.orderId ?? result.dbOrderId ?? ""}?success=true`
        );
      }
    } catch (error) {
      console.error("Order placement failed:", error);
      setBannerError("Unable to complete checkout. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center px-4">
        <div className="bg-white rounded-3xl border border-gray-200/80 p-8 text-center max-w-sm w-full shadow-sm">
          <h2 className="text-xl font-extrabold text-gray-900 mb-2">
            Your cart is empty
          </h2>
          <p className="text-sm text-gray-500 mb-6">
            Add items to launch express checkout.
          </p>
          <button
            type="button"
            onClick={() => router.push("/Products")}
            className="w-full py-3 rounded-xl bg-[#CB202D] hover:bg-[#b01924] text-white text-sm font-bold transition"
          >
            Browse Products
          </button>
        </div>
      </div>
    );
  }

  const selectedAddress = addresses.find((a) => a._id === selectedAddressId);

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-gray-900 pb-28 lg:pb-14">
      {/* Top Express Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Go back"
              className="w-9 h-9 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
                  Express Checkout
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                  <Zap className="w-3 h-3" /> Auto-Filled
                </span>
              </div>
              <p className="text-[11px] text-gray-500">
                {getItemCount()} {getItemCount() === 1 ? "item" : "items"} · Ready to pay
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-gray-600">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            Encrypted
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
        {bannerError && (
          <div className="mb-5 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700">
            {bannerError}
          </div>
        )}
        {locationNote && (
          <div className="mb-5 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-800 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            {locationNote}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Auto-Hydrated Blocks */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4">
            {/* 1. Buyer Profile (Compact Summary + Expandable Edit) */}
            <section className="bg-white rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                      Buyer Details
                    </span>
                    {profileLoaded && userDetails.full_name && userDetails.phone_number && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        Synced
                      </span>
                    )}
                  </div>
                  {!editingDetails ? (
                    <p className="text-sm sm:text-base font-bold text-gray-900 mt-1 truncate">
                      {userDetails.full_name || "Add buyer name"}{" "}
                      <span className="font-medium text-gray-500">
                        · {userDetails.phone_number || "Add phone"} ·{" "}
                        {userDetails.email}
                      </span>
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => setEditingDetails((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#CB202D] px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 transition shrink-0"
                >
                  {editingDetails ? (
                    <>
                      Done <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      Edit <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>

              {editingDetails && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 pt-4 border-t border-gray-100">
                  <div>
                    <label className="text-[11px] font-bold text-gray-500 uppercase">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={userDetails.full_name}
                      onChange={(e) =>
                        setUserDetails({ ...userDetails, full_name: e.target.value })
                      }
                      className="mt-1 w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                    />
                    {errors.full_name && (
                      <p className="text-xs text-red-600 mt-1">{errors.full_name}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-500 uppercase">
                      Phone (10 digits) *
                    </label>
                    <input
                      type="tel"
                      value={userDetails.phone_number}
                      onChange={(e) =>
                        setUserDetails({ ...userDetails, phone_number: e.target.value })
                      }
                      className="mt-1 w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                    />
                    {errors.phone_number && (
                      <p className="text-xs text-red-600 mt-1">{errors.phone_number}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-500 uppercase">
                      Email *
                    </label>
                    <input
                      type="email"
                      value={userDetails.email}
                      onChange={(e) =>
                        setUserDetails({ ...userDetails, email: e.target.value })
                      }
                      className="mt-1 w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-gray-500 uppercase">
                      GST / Company (Optional)
                    </label>
                    <input
                      type="text"
                      value={userDetails.gst_number || ""}
                      placeholder="GSTIN for tax invoice"
                      onChange={(e) =>
                        setUserDetails({ ...userDetails, gst_number: e.target.value })
                      }
                      className="mt-1 w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                    />
                  </div>
                </div>
              )}
            </section>

            {/* 2. Delivery Address + GPS Current Location */}
            <section className="bg-white rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#CB202D]" />
                  <h2 className="text-sm sm:text-base font-extrabold text-gray-900">
                    Delivery Address
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUseCurrentLocation(true)}
                    disabled={locating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-bold transition active:scale-95 disabled:opacity-60"
                  >
                    {locating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LocateFixed className="w-3.5 h-3.5" />
                    )}
                    Use Current Location
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingAddressId("");
                      setShowAddressForm((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>

              {errors.address && (
                <p className="text-xs font-semibold text-red-600 mb-3">
                  {errors.address}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {addresses.map((addr) => {
                  const active = addr._id === selectedAddressId;
                  return (
                    <div
                      key={addr._id}
                      onClick={() => addr._id && setSelectedAddressId(addr._id)}
                      className={`p-3.5 rounded-xl border cursor-pointer transition ${
                        active
                          ? "border-[#CB202D] bg-rose-50/40 ring-1 ring-[#CB202D]/20"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold text-gray-900">
                            {addr.label || "Saved"}
                          </span>
                          {addr.is_default && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setNewAddress(addr);
                              setEditingAddressId(addr._id || "");
                              setShowAddressForm(true);
                            }}
                            aria-label="Edit address"
                            className="p-1 text-gray-400 hover:text-gray-800"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {addr._id && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteAddress(addr._id!);
                              }}
                              aria-label="Delete address"
                              className="p-1 text-gray-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-gray-700 mt-1.5 line-clamp-2">
                        {addr.address_line1}
                        {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                      </p>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {addr.city}, {addr.state} · {addr.pincode}
                      </p>
                    </div>
                  );
                })}
              </div>

              {showAddressForm && (
                <div className="mt-4 pt-4 border-t border-gray-100 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <input
                        type="text"
                        placeholder="Street / Building / Landmark *"
                        value={newAddress.address_line1}
                        onChange={(e) =>
                          setNewAddress({ ...newAddress, address_line1: e.target.value })
                        }
                        className="w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                      />
                      {errors.address_line1 && (
                        <p className="text-xs text-red-600 mt-1">{errors.address_line1}</p>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="City *"
                      value={newAddress.city}
                      onChange={(e) =>
                        setNewAddress({ ...newAddress, city: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="State *"
                      value={newAddress.state}
                      onChange={(e) =>
                        setNewAddress({ ...newAddress, state: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="6-digit Pincode *"
                      value={newAddress.pincode}
                      onChange={(e) =>
                        setNewAddress({ ...newAddress, pincode: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Label (Home / Hotel / Store)"
                      value={newAddress.label || ""}
                      onChange={(e) =>
                        setNewAddress({ ...newAddress, label: e.target.value })
                      }
                      className="w-full h-10 px-3 rounded-xl border border-gray-200 text-sm"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(false)}
                      className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAddress}
                      disabled={loading}
                      className="px-4 py-2 rounded-xl bg-[#CB202D] text-white text-xs font-bold"
                    >
                      {editingAddressId ? "Update Address" : "Save Address"}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* 3. Instant Payment Method */}
            <section className="bg-white rounded-2xl border border-gray-200/80 p-4 sm:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
              <h2 className="text-sm sm:text-base font-extrabold text-gray-900 mb-3">
                Payment Method
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("online")}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition ${
                    paymentMethod === "online"
                      ? "border-[#CB202D] bg-rose-50/50 ring-1 ring-[#CB202D]/20"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-rose-100 text-[#CB202D] flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-gray-900">UPI / Card / Netbanking</p>
                    <p className="text-[11px] text-gray-500">Instant Razorpay checkout</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod("cod")}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition ${
                    paymentMethod === "cod"
                      ? "border-[#CB202D] bg-rose-50/50 ring-1 ring-[#CB202D]/20"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-gray-900">Cash on Delivery</p>
                    <p className="text-[11px] text-gray-500">Pay on arrival</p>
                  </div>
                </button>
              </div>
            </section>
          </div>

          {/* Right Column: Coupons + Bill + One-Tap Pay */}
          <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-[0_4px_20px_-10px_rgba(15,23,42,0.08)]">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-extrabold text-gray-900">Order Summary</h2>
                {selectedAddress && (
                  <span className="text-[11px] font-semibold text-gray-500 truncate max-w-[140px]">
                    → {selectedAddress.city}
                  </span>
                )}
              </div>

              <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1 mb-4">
                {cartItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-gray-50"
                  >
                    <img
                      src={item.image || "/placeholder.png"}
                      alt={item.title}
                      className="w-11 h-11 rounded-lg object-contain bg-white border border-gray-100 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-gray-900 line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-gray-500 tabular-nums">
                        Qty {item.quantity} · ₹{(item.price * item.quantity).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Smooth One-Tap Coupon */}
              <div className="mb-4 p-3 rounded-xl bg-rose-50/50 border border-rose-100">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#CB202D] mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  Instant Coupons
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={promoCode}
                      placeholder="Code"
                      onChange={(e) => setPromoCode(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && applyPromoCode()}
                      className="w-full h-9 pl-8 pr-2.5 rounded-lg border border-gray-200 bg-white text-xs font-semibold uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => applyPromoCode()}
                    className="px-3 h-9 rounded-lg bg-gray-900 text-white text-xs font-bold"
                  >
                    Apply
                  </button>
                </div>
                <div className="flex gap-1.5 mt-2">
                  {Object.entries(PROMO_MAP).map(([code, meta]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => applyPromoCode(code)}
                      className={`px-2 py-1 rounded-md text-[10px] font-bold border transition ${
                        appliedPromo === code
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white text-gray-700 border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      {code} ({Math.round(meta.rate * 100)}% off)
                    </button>
                  ))}
                </div>
                {promoMessage && (
                  <p
                    className={`text-[11px] font-semibold mt-1.5 ${
                      promoMessage.ok ? "text-emerald-700" : "text-red-600"
                    }`}
                  >
                    {promoMessage.text}
                  </p>
                )}
              </div>

              {/* Totals */}
              <div className="space-y-2 text-xs sm:text-sm border-t border-gray-100 pt-3">
                <div className="flex justify-between text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    ₹{subtotal.toLocaleString()}
                  </span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount</span>
                    <span className="tabular-nums">
                      −₹{Math.round(discountAmount).toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span>Delivery</span>
                  <span className="font-semibold text-gray-900 tabular-nums">
                    {deliveryFee === 0 ? (
                      <span className="text-emerald-700">FREE</span>
                    ) : (
                      `₹${deliveryFee}`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-gray-900 border-t border-dashed border-gray-200 pt-2.5">
                  <span>Total Payable</span>
                  <span className="tabular-nums">
                    ₹{Math.round(total).toLocaleString()}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleExpressPay}
                disabled={loading}
                className="hidden lg:flex mt-4 w-full h-12 rounded-xl bg-[#CB202D] hover:bg-[#b01924] text-white text-sm font-extrabold items-center justify-center gap-2 shadow-sm transition active:scale-[0.98] disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Processing...
                  </>
                ) : (
                  <>
                    {paymentMethod === "cod" ? "Place Order" : "Pay Now"} · ₹
                    {Math.round(total).toLocaleString()}
                  </>
                )}
              </button>

              <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-gray-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>GST invoice included · 100% protected</span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      {/* Sticky Mobile One-Tap Pay Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-200 px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase text-gray-400">
            {paymentMethod === "cod" ? "COD Total" : "Payable Now"}
          </p>
          <p className="text-base font-extrabold text-gray-900 tabular-nums">
            ₹{Math.round(total).toLocaleString()}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExpressPay}
          disabled={loading}
          className="h-11 px-6 rounded-xl bg-[#CB202D] hover:bg-[#b01924] text-white text-sm font-extrabold inline-flex items-center gap-2 active:scale-95 transition disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : paymentMethod === "cod" ? (
            "Place Order"
          ) : (
            "Pay Now"
          )}
        </button>
      </div>

      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="lazyOnload"
      />
    </div>
  );
}