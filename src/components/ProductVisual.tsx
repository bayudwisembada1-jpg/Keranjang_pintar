import React, { useState } from 'react';
import { Coffee, Cookie, Package, ShoppingBag, Sparkles } from 'lucide-react';
import type { Product } from '../types/pos';

interface ProductVisualProps {
  product: Product;
  categoryName?: string;
  className?: string;
  compact?: boolean;
}

const CATEGORY_STYLE_MAP: Record<string, { bg: string; iconColor: string; Icon: React.FC<{ className?: string }> }> = {
  cat_minuman: {
    bg: 'from-blue-50 to-sky-100 dark:from-blue-950/60 dark:to-sky-900/40',
    iconColor: 'text-blue-600 dark:text-blue-300',
    Icon: Coffee,
  },
  cat_makanan: {
    bg: 'from-amber-50 to-orange-100 dark:from-amber-950/50 dark:to-orange-900/40',
    iconColor: 'text-amber-600 dark:text-amber-300',
    Icon: Cookie,
  },
  cat_sembako: {
    bg: 'from-emerald-50 to-teal-100 dark:from-emerald-950/50 dark:to-teal-900/40',
    iconColor: 'text-emerald-600 dark:text-emerald-300',
    Icon: ShoppingBag,
  },
  cat_harian: {
    bg: 'from-cyan-50 to-slate-100 dark:from-cyan-950/50 dark:to-slate-800/60',
    iconColor: 'text-cyan-700 dark:text-cyan-300',
    Icon: Sparkles,
  },
};

export const ProductVisual: React.FC<ProductVisualProps> = ({
  product,
  categoryName,
  className = '',
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (product.imageUrl && !imgFailed) {
    return (
      <img
        src={product.imageUrl}
        alt={product.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`object-cover bg-slate-100 dark:bg-slate-800 ${className}`}
      />
    );
  }

  const style = CATEGORY_STYLE_MAP[product.categoryId] ?? {
    bg: 'from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700',
    iconColor: 'text-slate-600 dark:text-slate-300',
    Icon: Package,
  };
  const Icon = style.Icon;

  return (
    <div
      className={`bg-gradient-to-br ${style.bg} flex flex-col items-center justify-center gap-1 select-none ${className}`}
      aria-label={product.name}
    >
      <Icon className={`${compact ? 'w-5 h-5' : 'w-8 h-8'} ${style.iconColor}`} />
      {!compact && (
        <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 tracking-wide">
          {categoryName ? categoryName.slice(0, 12) : product.sku}
        </span>
      )}
    </div>
  );
};
