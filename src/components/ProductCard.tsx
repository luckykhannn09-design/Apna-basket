import React, { useState } from 'react';
import { Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { Language, Product } from '../types';

interface ProductCardProps {
  product: Product;
  qty: number;
  isWishlisted: boolean;
  language: Language;
  etaLabel?: string;
  isExpress?: boolean;
  onAdd: (product: Product) => void;
  onDecrement: (productId: string) => void;
  onToggleWishlist: (productId: string) => void;
  onOpenDetail: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  qty,
  isWishlisted,
  language,
  etaLabel,
  isExpress,
  onAdd,
  onDecrement,
  onToggleWishlist,
  onOpenDetail,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const discountPct =
    product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;
  const displayName = language === 'hi' && product.nameHi ? product.nameHi : product.name;
  const outOfStock = product.stock <= 0;

  return (
    <article className="group bg-white rounded-2xl overflow-hidden border border-[#EAE0D5] flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#3B0A18]/8">
      <div className="relative aspect-[4/3] bg-[#F4ECE2] overflow-hidden">
        {!imgFailed ? (
          <img
            src={product.imageUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            onClick={() => onOpenDetail(product)}
            className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <button
            onClick={() => onOpenDetail(product)}
            className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#3B0A18]/10 to-[#D9A441]/15 text-[#520F22] cursor-pointer"
          >
            <ShoppingBag className="w-8 h-8 mb-1 opacity-70" />
            <span className="text-xs font-medium px-3 text-center line-clamp-1">{product.category}</span>
          </button>
        )}

        <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/40 to-transparent pointer-events-none" />

        {discountPct > 0 && (
          <span className="absolute top-2.5 left-2.5 bg-[#0E7C47] text-white text-[11px] font-bold px-2 py-0.5 rounded-md tracking-wide tabular-nums">
            {discountPct}% OFF
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/95 backdrop-blur-sm flex items-center justify-center text-[#3B0A18] hover:scale-105 transition cursor-pointer shadow-sm"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#871C36] text-[#871C36]' : 'text-[#5C494E]'}`} />
        </button>

        {etaLabel && (
          <span className="absolute bottom-2 left-2.5 text-[11px] font-semibold text-white bg-[#24060E]/80 backdrop-blur-sm px-2 py-0.5 rounded-md">
            {isExpress ? '15 min' : etaLabel.split(' · ')[0]}
          </span>
        )}
      </div>

      <div className="p-3.5 flex flex-col flex-1 gap-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#7A656B]">
          <span className="truncate">{product.shopName}</span>
          {product.rating ? (
            <span className="inline-flex items-center gap-0.5 shrink-0 font-semibold text-[#3B0A18] tabular-nums">
              <Star className="w-3 h-3 fill-[#D9A441] text-[#D9A441]" />
              {product.rating.toFixed(1)}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="text-left font-semibold text-sm text-[#1F1215] leading-snug line-clamp-2 hover:text-[#6B1228] transition cursor-pointer min-h-[2.5rem]"
        >
          {displayName}
        </button>

        <div className="text-xs text-[#7A656B]">{product.unit}</div>

        <div className="mt-auto pt-2 flex items-center justify-between gap-2">
          <div className="flex flex-col leading-tight">
            <span className="text-base font-bold text-[#1F1215] tabular-nums">₹{product.price}</span>
            {product.mrp > product.price && (
              <span className="text-xs text-[#9A878C] line-through tabular-nums">₹{product.mrp}</span>
            )}
          </div>

          {outOfStock ? (
            <span className="text-xs font-semibold text-[#871C36]">Out of stock</span>
          ) : qty > 0 ? (
            <div className="inline-flex items-center bg-[#0E7C47] text-white rounded-xl h-9 overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => onDecrement(product.id)}
                aria-label="Decrease quantity"
                className="w-8 h-9 flex items-center justify-center hover:bg-[#095B33] transition cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-6 text-center text-sm font-bold tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => onAdd(product)}
                aria-label="Increase quantity"
                disabled={qty >= product.stock}
                className="w-8 h-9 flex items-center justify-center hover:bg-[#095B33] disabled:opacity-40 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAdd(product)}
              className="h-9 px-4 rounded-xl border border-[#0E7C47] text-[#0E7C47] bg-[#0E7C47]/5 hover:bg-[#0E7C47] hover:text-white text-xs font-bold tracking-wide transition cursor-pointer whitespace-nowrap shrink-0"
            >
              {language === 'hi' ? 'जोड़ें' : 'ADD'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
