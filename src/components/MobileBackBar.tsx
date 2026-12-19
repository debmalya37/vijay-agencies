"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

interface MobileBackBarProps {
  title?: string;
  fallbackUrl?: string;
}

export default function MobileBackBar({
  title,
  fallbackUrl = "/Products",
}: MobileBackBarProps) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackUrl);
    }
  };

  return (
    <div className="md:hidden sticky top-0 z-40 flex items-center gap-3 px-3 py-2.5 bg-white/90 backdrop-blur-md border-b border-gray-100">
      <button
        type="button"
        onClick={handleBack}
        aria-label="Go back"
        className="w-9 h-9 rounded-full bg-gray-100/80 border border-gray-200/70 flex items-center justify-center text-gray-900 active:scale-90 transition-transform duration-150 flex-shrink-0"
      >
        <ArrowLeft className="w-5 h-5 stroke-[2.25]" />
      </button>

      {title && (
        <span className="text-sm font-semibold text-gray-900 truncate">
          {title}
        </span>
      )}
    </div>
  );
}