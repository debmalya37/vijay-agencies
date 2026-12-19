"use client";
import React, { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Award } from "lucide-react";

interface Brand {
  _id: string;
  name: string;
  slug: string;
  logo?: string;
}

export default function BrandShowcase({
  brands,
  loading = false,
}: {
  brands: Brand[];
  loading?: boolean;
}) {
  const mobileRailRef = useRef<HTMLDivElement>(null);
  const brandCount = brands?.length ?? 0;

  useEffect(() => {
    if (loading || brandCount === 0) return;

    const el = mobileRailRef.current;
    if (!el) return;

    const prevSnap = el.style.scrollSnapType;
    el.style.scrollSnapType = "none";
    el.scrollLeft = 0;

    const raf = requestAnimationFrame(() => {
      el.scrollLeft = 0;
      el.style.scrollSnapType = prevSnap || "x mandatory";
    });

    return () => cancelAnimationFrame(raf);
  }, [brandCount, loading]);

  if (loading) {
    return (
      <section className="py-10 px-4 bg-gray-50">
        <div className="max-w-7xl mx-auto">
          <div className="h-8 w-48 bg-gray-200 rounded-lg mb-6 mx-auto animate-pulse" />
          <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="aspect-square bg-gray-200 rounded-2xl animate-pulse"
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 bg-gradient-to-b from-white to-gray-50/50 overflow-x-clip">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-w-0">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-end mb-8 sm:mb-10 gap-4">
          <div className="text-center md:text-left w-full md:w-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100 text-blue-600 rounded-full text-xs font-bold uppercase tracking-wider mb-3">
              <Award className="w-3.5 h-3.5" />
              Trusted Partners
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight font-serif">
              Shop by Brand
            </h2>
            <p className="text-gray-500 mt-2 text-sm sm:text-base max-w-md mx-auto md:mx-0">
              Premium cleaning solutions from the world&apos;s most trusted
              manufacturers.
            </p>
          </div>

          <Link
            href="/brands"
            className="hidden md:flex items-center gap-2 text-sm font-bold text-gray-900 hover:text-blue-600 transition-colors group"
          >
            View All Brands
            <span className="bg-gray-100 p-1.5 rounded-full group-hover:bg-blue-100 transition-colors">
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </div>

        {/* Empty State */}
        {!brands || brands.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-gray-300">
            <p className="text-gray-400 font-medium">
              No brands available at the moment.
            </p>
          </div>
        ) : (
          <>
            {/* MOBILE RAIL (< sm) */}
            <div
              ref={mobileRailRef}
              dir="ltr"
              style={{ overflowAnchor: "none" }}
              className="
                sm:hidden flex flex-row items-stretch gap-3 overflow-x-auto pb-4
                snap-x snap-mandatory scrollbar-hide
              "
            >
              {brands.map((brand) => (
                <Link
                  href={`/Products?brand=${brand.slug}`}
                  key={brand._id}
                  className="
                    group relative shrink-0 snap-start w-[156px]
                    flex flex-col items-center justify-center
                    bg-white rounded-2xl border border-gray-100
                    p-5 shadow-sm active:scale-[0.98] transition-transform
                  "
                >
                  <div className="relative w-full aspect-[3/2] flex items-center justify-center mb-3">
                    <Image
                      src={brand.logo || "/placeholder.png"}
                      alt={brand.name}
                      fill
                      sizes="156px"
                      className="object-contain"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = "/placeholder.png";
                      }}
                    />
                  </div>
                  <h3 className="text-xs font-bold text-gray-800 text-center line-clamp-1">
                    {brand.name}
                  </h3>
                </Link>
              ))}

              {/* Mobile "View All" Card (Last in rail) */}
              <Link
                href="/brands"
                className="
                  shrink-0 snap-start w-[140px]
                  flex flex-col items-center justify-center
                  bg-gray-50 rounded-2xl border border-dashed border-gray-300
                  p-5 text-gray-600 active:scale-[0.98] transition-transform
                "
              >
                <div className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center mb-2">
                  <ArrowRight className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold">View All</span>
              </Link>
            </div>

            {/* DESKTOP / TABLET GRID (>= sm) */}
            <div className="hidden sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
              {brands.map((brand) => (
                <Link
                  href={`/Products?brand=${brand.slug}`}
                  key={brand._id}
                  className="
                    group relative flex flex-col items-center justify-center
                    bg-white rounded-2xl border border-gray-100 hover:border-blue-200
                    p-6 sm:p-8 shadow-sm hover:shadow-xl hover:shadow-blue-500/5
                    transition-all duration-300 ease-out hover:-translate-y-1
                  "
                >
                  <div className="relative w-full aspect-[3/2] flex items-center justify-center mb-3">
                    <Image
                      src={brand.logo || "/placeholder.png"}
                      alt={brand.name}
                      fill
                      sizes="(max-width: 1024px) 25vw, 16vw"
                      className="object-contain filter grayscale opacity-70 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-300 transform group-hover:scale-110"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = "/placeholder.png";
                        target.style.filter = "none";
                      }}
                    />
                  </div>
                  <h3 className="text-xs sm:text-sm font-bold text-gray-400 group-hover:text-gray-900 transition-colors text-center">
                    {brand.name}
                  </h3>
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-blue-50/0 to-blue-50/0 group-hover:to-blue-50/50 pointer-events-none transition-all duration-300" />
                </Link>
              ))}
            </div>
          </>
        )}

        {/* Mobile View All Button (Bottom) */}
        <div className="mt-6 sm:hidden text-center">
          <Link
            href="/brands"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            Browse all brands &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}