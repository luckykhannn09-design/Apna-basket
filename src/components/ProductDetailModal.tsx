import React from 'react';
import { Clock, Heart, MapPin, Minus, Plus, ShieldCheck, Star, Store, X } from 'lucide-react';
import { Language, Product, Shop } from '../types';

interface ProductDetailModalProps {
  product: Product | null;
  shop?: Shop;
  qty: number;
  isWishlisted: boolean;
  language: Language;
  etaLabel: string;
  distanceKm: number;
  isExpress15: boolean;
  onClose: () => void;
  onAdd: (product: Product) => void;
  onDecrement: (productId: string) => void;
  onToggleWishlist: (productId: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  shop,
  qty,
  isWishlisted,
  language,
  etaLabel,
  distanceKm,
  isExpress15,
  onClose,
  onAdd,
  onDecrement,
  onToggleWishlist,
}) => {
  if (!product) return null;

  const displayName = language === 'hi' && product.nameHi ? product.nameHi : product.name;
  const discountPct =
    product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end md:items-center justify-center p-0 md:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#FAF6F0] rounded-t-3xl md:rounded-3xl overflow-hidden max-h-[90vh] flex flex-col shadow-2xl"
      >
        <div className="relative h-64 md:h-72 bg-[#E9DFD4] shrink-0">
          <img
            src={product.imageUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="absolute top-3.5 right-3.5 w-10 h-10 rounded-full bg-white/95 text-[#1F1215] flex items-center justify-center shadow-sm hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label="Wishlist"
            className="absolute top-3.5 left-3.5 w-10 h-10 rounded-full bg-white/95 flex items-center justify-center shadow-sm cursor-pointer"
          >
            <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-[#871C36] text-[#871C36]' : 'text-[#3B0A18]'}`} />
          </button>
        </div>

        <div className="p-5 md:p-6 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5A5E]">
            <span>{product.category}</span>
            <span aria-hidden="true">·</span>
            <span>{product.brand || 'Apna Select'}</span>
            <span aria-hidden="true">·</span>
            <span>{product.unit}</span>
            {product.rating ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#3B0A18] tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#D9A441] text-[#D9A441]" />
                  {product.rating.toFixed(1)}
                </span>
              </>
            ) : null}
          </div>

          <h2 className="font-display text-2xl font-bold text-[#1F1215] leading-tight">
            {displayName}
          </h2>

          <p className="text-sm text-[#4F3E42] leading-relaxed">
            {product.description || 'Freshly stocked by a verified local Purnia shopkeeper and packed on order.'}
          </p>

          <div className="flex items-center justify-between gap-4 py-3 border-y border-[#E6DCD0]">
            <div className="flex items-center gap-2 text-sm text-[#1F1215]">
              <Clock className={`w-4 h-4 ${isExpress15 ? 'text-[#0E7C47]' : 'text-[#6B1228]'}`} />
              <span className="font-semibold">{etaLabel}</span>
              <span className="text-xs text-[#7A656B] tabular-nums">({distanceKm.toFixed(1)} km)</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#0E7C47] font-semibold">
              <ShieldCheck className="w-4 h-4" />
              {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-[#EAE0D5] flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3B0A18]/8 text-[#3B0A18] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#1F1215] truncate">{product.shopName}</p>
              <p className="text-xs text-[#7A656B] inline-flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                {shop?.address || `${shop?.locality || 'Line Bazaar'}, Purnia, Bihar`}
              </p>
            </div>
          </div>
        </div>

        <div className="p-4 md:px-6 bg-white border-t border-[#E6DCD0] flex items-center justify-between gap-4 shrink-0 pb-safe">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-[#1F1215] tabular-nums">₹{product.price}</span>
              {product.mrp > product.price && (
                <span className="text-sm text-[#9A878C] line-through tabular-nums">₹{product.mrp}</span>
              )}
            </div>
            {discountPct > 0 && (
              <span className="text-xs font-semibold text-[#0E7C47] tabular-nums">
                You save ₹{product.mrp - product.price} ({discountPct}% off)
              </span>
            )}
          </div>

          {product.stock <= 0 ? (
            <button
              disabled
              className="h-12 px-6 rounded-xl bg-[#E6DCD0] text-[#7A656B] text-sm font-semibold"
            >
              Out of Stock
            </button>
          ) : qty > 0 ? (
            <div className="inline-flex items-center bg-[#0E7C47] text-white rounded-xl h-12 overflow-hidden shadow-md">
              <button
                type="button"
                onClick={() => onDecrement(product.id)}
                className="w-11 h-12 flex items-center justify-center hover:bg-[#095B33] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center text-base font-bold tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => onAdd(product)}
                disabled={qty >= product.stock}
                className="w-11 h-12 flex items-center justify-center hover:bg-[#095B33] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAdd(product)}
              className="h-12 px-7 rounded-xl bg-[#0E7C47] hover:bg-[#095B33] text-white text-sm font-bold shadow-md transition cursor-pointer"
            >
              {language === 'hi' ? 'बास्केट में जोड़ें' : 'Add to Basket'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
