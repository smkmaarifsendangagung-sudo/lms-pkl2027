import React, { useState } from 'react';

/**
 * Menggunakan BASE_URL dari Vite agar aset logo resmi di /public/assets/aistudio/
 * selalu dimuat secara dinamis dan konsisten di AI Studio, GitHub, Vercel, maupun Cloud Run.
 */
export const SCHOOL_LOGO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/Gemini_Generated_Image_1xqkef1xqkef1xqk_4f3bfb13.jpeg`;

export type SchoolLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type SchoolLogoVariant = 'interactive' | 'print';

const SIZE_CLASSES: Record<SchoolLogoSize, string> = {
  xs: 'w-8 h-8 rounded-lg',
  sm: 'w-10 h-10 rounded-xl',
  md: 'w-12 h-12 sm:w-14 sm:h-14 rounded-xl',
  lg: 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl',
  xl: 'w-20 h-20 rounded-xl',
};

const FALLBACK_TEXT_CLASSES: Record<SchoolLogoSize, string> = {
  xs: 'text-[10px]',
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
  xl: 'text-lg',
};

interface SchoolLogoProps {
  size?: SchoolLogoSize;
  variant?: SchoolLogoVariant;
  alt?: string;
  className?: string;
  decorative?: boolean;
}

export function SchoolLogo({
  size = 'md',
  variant = 'interactive',
  alt = "Logo Resmi SMK Ma'rif 1 Sendang Agung",
  className = '',
  decorative = false,
}: SchoolLogoProps) {
  const [hasError, setHasError] = useState(false);

  const sizeClass = SIZE_CLASSES[size];
  const isInteractive = variant === 'interactive';

  const frameClass = isInteractive
    ? 'group relative overflow-hidden bg-[#0B3B28] ring-1 ring-[#C59B38]/80 shadow-[0_4px_14px_-4px_rgba(44,29,20,0.35)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:scale-[1.04] hover:ring-[#E5C675] hover:shadow-[0_10px_24px_-6px_rgba(197,155,56,0.48)] shrink-0'
    : 'relative overflow-hidden bg-[#0B3B28] border-2 border-[#C59B38] print-color-exact shrink-0';

  if (hasError) {
    return (
      <div
        aria-hidden={decorative || undefined}
        className={`${sizeClass} ${frameClass} flex items-center justify-center font-bold tracking-tight text-[#E5C675] ${FALLBACK_TEXT_CLASSES[size]} ${className}`}
      >
        SMK
      </div>
    );
  }

  return (
    <div className={`${sizeClass} ${frameClass} ${className}`}>
      <img
        src={SCHOOL_LOGO_SRC}
        alt={decorative ? '' : alt}
        loading="eager"
        decoding="sync"
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover select-none ${
          isInteractive ? 'transition-transform duration-500 ease-out group-hover:scale-105' : ''
        }`}
      />
      {isInteractive ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/15 bg-gradient-to-tr from-transparent via-white/10 to-[#E5C675]/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        />
      ) : null}
    </div>
  );
}
