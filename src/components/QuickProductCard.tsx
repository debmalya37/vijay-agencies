"use client";

import React, { useState, useCallback, memo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Heart,
  Minus,
  Plus,
  ShoppingCart,
  Loader2,
  Check,
  Star,
} from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { toast } from "sonner";

interface Variant {
  label: string;
  price: number;
  stock: number;
}

interface Product {
  _id: string;
  title: string;
  description?: string;
  price: number;
  originalPrice?: number;
  image: string;
  discount?: string;
  size?: string;
  sizes?: string[];
  rating?: number;
  reviews?: number;
  minOrderQuantity?: number;
  category?: string;
  inStock?: boolean;
  variants?: Variant[];
}

const QuickProductCard = memo(({ product }: { product: Product }) => {
  const { addItem, items } = useCart();
  const minQty = Math.max(1, product.minOrderQuantity || 1);

  const [selectedSize] = useState<string>(
    product.size || product.sizes?.[0] || ""
  );
  const [quantity, setQuantity] = useState<number>(minQty);
  const [isAdding, setIsAdding] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);

  const isInCart = items.some(
    (item) =>
      item.productId === product._id &&
      (item.size ?? "") === (selectedSize ?? "")
  );

  const discountLabel =
    product.originalPrice && product.originalPrice > product.price
      ? `${Math.round(
          ((product.originalPrice - product.price) / product.originalPrice) * 100
        )}% OFF`
      : product.discount || "";

  const handleQuantityChange = useCallback(
    (delta: number, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setQuantity((prev) => Math.max(minQty, prev + delta));
    },
    [minQty]
  );

  const handleAddToCart = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (isAdding || isInCart) return;
      setIsAdding(true);

      await new Promise((resolve) => setTimeout(resolve, 350));

      addItem({
        productId: product._id,
        title: product.title,
        price: product.price,
        originalPrice: product.originalPrice,
        image: product.image,
        size: selectedSize || undefined,
        quantity,
        minOrderQuantity: minQty,
        inStock: product.inStock ?? true,
      });

      setIsAdding(false);
      toast.success(`Added ${quantity} × ${product.title} to cart`);
    },
    [addItem, isAdding, isInCart, minQty, product, quantity, selectedSize]
  );

  const toggleWishlist = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsWishlisted((prev) => {
      const next = !prev;
      toast(next ? "Saved to wishlist" : "Removed from wishlist");
      return next;
    });
  }, []);

  const savings =
    product.originalPrice && product.originalPrice > product.price
      ? product.originalPrice - product.price
      : 0;

  return (
    <article
      className="
        group relative w-full h-full flex flex-col
        bg-white rounded-2xl
        border border-gray-200/75
        shadow-[0_1px_3px_rgba(0,0,0,0.04)]
        hover:shadow-[0_14px_30px_-10px_rgba(15,23,42,0.14)]
        hover:border-rose-200/80
        transition-all duration-300 ease-out
        overflow-hidden
      "
    >
      {/* ===== IMAGE STAGE ===== */}
      <div className="relative aspect-square w-full bg-gradient-to-b from-gray-50 to-gray-100/70 overflow-hidden">
        {/* Discount Pill */}
        {discountLabel && (
          <span className="
            absolute top-2.5 left-2.5 z-20
            px-2 py-0.5 sm:px-2.5 sm:py-1
            rounded-md bg-[#CB202D] text-white
            text-[10px] sm:text-[11px] font-bold tracking-wide uppercase
            shadow-sm
          ">
            {discountLabel}
          </span>
        )}

        {/* Wishlist Button (44px touch target on mobile) */}
        <button
          type="button"
          onClick={toggleWishlist}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={isWishlisted}
          className={`
            absolute top-2 right-2 z-20
            w-9 h-9 sm:w-10 sm:h-10 rounded-full
            flex items-center justify-center
            backdrop-blur-md border shadow-sm
            transition-all duration-200 active:scale-90
            ${
              isWishlisted
                ? "bg-rose-50 border-rose-200 text-[#CB202D]"
                : "bg-white/90 border-gray-200/80 text-gray-500 hover:text-[#CB202D] hover:bg-white"
            }
          `}
        >
          <Heart
            className={`w-4 h-4 transition-transform ${
              isWishlisted ? "fill-current scale-110" : ""
            }`}
          />
        </button>

        <Link
          href={`/Products/${product._id}`}
          className="relative block w-full h-full p-4 sm:p-6"
        >
          <Image
            src={product.image || "/placeholder.png"}
            alt={product.title}
            fill
            sizes="(max-width: 640px) 65vw, (max-width: 1024px) 33vw, 25vw"
            className="
              object-contain p-3 sm:p-4
              transition-transform duration-500 ease-out
              group-hover:scale-105 mix-blend-multiply
            "
          />
        </Link>

        {/* Bottom quick-meta strip (size + rating) */}
        {(selectedSize || (product.rating && product.rating > 0)) && (
          <div className="
            absolute bottom-2 inset-x-2 z-10
            flex items-center justify-between gap-2 pointer-events-none
          ">
            {selectedSize ? (
              <span className="
                px-2 py-0.5 rounded-md
                bg-white/90 backdrop-blur-sm border border-gray-200/70
                text-[10px] sm:text-[11px] font-semibold text-gray-700
                truncate max-w-[70%]
              ">
                {selectedSize}
              </span>
            ) : (
              <span />
            )}

            {product.rating && product.rating > 0 ? (
              <span className="
                inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md
                bg-white/90 backdrop-blur-sm border border-gray-200/70
                text-[10px] sm:text-[11px] font-bold text-gray-800
              ">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                {product.rating.toFixed(1)}
              </span>
            ) : null}
          </div>
        )}
      </div>

      {/* ===== BODY ===== */}
      <div className="flex flex-col flex-1 p-3.5 sm:p-4">
        {product.category && (
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#CB202D]/85 mb-1">
            {product.category}
          </span>
        )}

        <Link href={`/Products/${product._id}`} className="block">
          <h3
            title={product.title}
            className="
              text-sm sm:text-[15px] font-bold text-gray-900
              leading-snug line-clamp-2 min-h-[2.5rem]
              group-hover:text-[#CB202D] transition-colors
            "
          >
            {product.title}
          </h3>
        </Link>

        <p className="mt-1 text-xs text-gray-500 line-clamp-2 leading-relaxed">
          {product.description ||
            "Commercial-grade supply built for daily reliability."}
        </p>

        {/* ===== PRICE + CONTROLS ===== */}
        <div className="mt-auto pt-3 border-t border-gray-100 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="text-base sm:text-lg font-extrabold text-gray-900 tabular-nums">
                ₹{product.price.toLocaleString()}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-gray-400 line-through tabular-nums">
                  ₹{product.originalPrice.toLocaleString()}
                </span>
              )}
            </div>
            {savings > 0 && (
              <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                Save ₹{savings.toLocaleString()}
              </span>
            )}
          </div>

          {/* Stepper + CTA: stays crisp in sliders and 2-col grids */}
          <div className="flex items-center gap-2">
            <div
              className="
                inline-flex items-center h-10 sm:h-11
                rounded-xl border border-gray-200 bg-gray-50/70
                shrink-0 overflow-hidden
              "
            >
              <button
                type="button"
                onClick={(e) => handleQuantityChange(-1, e)}
                disabled={quantity <= minQty || isInCart}
                aria-label="Decrease quantity"
                className="
                  w-8 sm:w-9 h-full flex items-center justify-center
                  text-gray-600 hover:bg-gray-100 hover:text-gray-900
                  active:bg-gray-200 disabled:opacity-35 transition-colors
                "
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <span className="w-7 text-center text-xs sm:text-sm font-bold text-gray-900 tabular-nums select-none">
                {quantity}
              </span>

              <button
                type="button"
                onClick={(e) => handleQuantityChange(1, e)}
                disabled={isInCart}
                aria-label="Increase quantity"
                className="
                  w-8 sm:w-9 h-full flex items-center justify-center
                  text-gray-600 hover:bg-gray-100 hover:text-gray-900
                  active:bg-gray-200 disabled:opacity-35 transition-colors
                "
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={isAdding || isInCart}
              className={`
                flex-1 h-10 sm:h-11 px-3
                inline-flex items-center justify-center gap-1.5
                rounded-xl text-xs font-bold tracking-wide uppercase
                transition-all duration-200 active:scale-[0.97]
                ${
                  isInCart
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                    : "bg-[#CB202D] hover:bg-[#b01924] text-white shadow-sm hover:shadow-md disabled:opacity-60"
                }
              `}
            >
              {isAdding ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="hidden sm:inline">Adding</span>
                </>
              ) : isInCart ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-4 h-4 shrink-0" />
                  <span className="truncate">Add</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
});

QuickProductCard.displayName = "QuickProductCard";

export default QuickProductCard;