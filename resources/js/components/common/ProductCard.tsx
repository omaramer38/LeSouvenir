import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, ShoppingBag, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { motion } from "motion/react";
import { useStore } from "../../context/StoreContext";
import type { Product } from "../../types";
import { formatCurrency } from "../../utils/format";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, wishlist } = useStore();
  const wished = wishlist.includes(product.id);
  const isUnavailable = !product.inStock;
  const hasVariants = Boolean(product.availableScents?.some((scent) => scent.available !== false));
  const images = product.images?.length ? product.images : [product.image];
  const multi = images.length > 1;

  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);

  const scrollToIndex = (target: number) => {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.min(Math.max(target, 0), images.length - 1);
    track.scrollTo({ left: next * track.clientWidth, behavior: "smooth" });
  };

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const next = Math.round(track.scrollLeft / track.clientWidth);
    setActiveIndex(Math.min(Math.max(next, 0), images.length - 1));
  };

  const handleCardAdd = () => {
    if (hasVariants) {
      // Direct user to choose scent on product details page
      navigate(`/products/${product.slug}`);
    } else {
      addToCart(product);
    }
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      whileTap={{ scale: 0.98 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ delay: Math.min(index * 0.05, 0.25) }}
      className="group w-full overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all duration-300 hover:shadow-md hover:border-[#C9184A]/30"
    >
      <div
        className="relative aspect-[4/5] overflow-hidden bg-[#FFF0EC]"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => {
          setHovered(false);
          scrollToIndex(0);
        }}
      >
        {/* Scrollable / swipeable image track */}
        <div
          ref={trackRef}
          onScroll={handleScroll}
          className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto"
        >
          {images.map((src, imageIndex) => (
            <Link
              key={`${product.id}-${imageIndex}`}
              to={`/products/${product.slug}`}
              aria-label={`View ${product.name} — image ${imageIndex + 1} of ${images.length}`}
              className="relative h-full w-full shrink-0 snap-center"
            >
              <img
                src={src}
                alt={`${product.name} — image ${imageIndex + 1}`}
                loading="lazy"
                draggable={false}
                className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
              />
            </Link>
          ))}
        </div>

        {/* Status & actions overlays */}
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex flex-wrap gap-1.5">
          {isUnavailable && <Badge tone="neutral">Out of Stock</Badge>}
        </div>
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          className="absolute right-3 top-3 z-20 grid h-10 w-10 place-items-center rounded-xl bg-white/90 text-[#C9184A] shadow-sm transition hover:bg-white active:scale-90"
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
        >
          <Heart size={18} className={wished ? "fill-[#C9184A]" : ""} />
        </button>

        {hasVariants && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-20">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#C9184A] shadow-sm backdrop-blur-sm">
              <Sparkles size={12} /> {product.availableScents?.length} Scents Available
            </span>
          </div>
        )}

        {/* Navigation arrows (hidden at the ends so they never become a no-op) */}
        {multi && activeIndex > 0 && (
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex - 1)}
            className={`hidden md:grid absolute left-2 top-1/2 z-20 h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1A0A0E] shadow-md transition-all duration-300 hover:bg-white active:scale-90 opacity-0 ${
              hovered ? "opacity-100" : ""
            }`}
            aria-label="Previous image"
          >
            <ChevronLeft size={18} />
          </button>
        )}
        {multi && activeIndex < images.length - 1 && (
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex + 1)}
            className={`hidden md:grid absolute right-2 top-1/2 z-20 h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1A0A0E] shadow-md transition-all duration-300 hover:bg-white active:scale-90 opacity-0 ${
              hovered ? "opacity-100" : ""
            }`}
            aria-label="Next image"
          >
            <ChevronRight size={18} />
          </button>
        )}

        {/* Navigation dots */}
        {multi && (
          <div className="pointer-events-none absolute bottom-2.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#1A0A0E]/25 px-2 py-1 backdrop-blur-sm">
            {images.map((_, dotIndex) => (
              <button
                key={dotIndex}
                type="button"
                onClick={() => scrollToIndex(dotIndex)}
                className={`pointer-events-auto h-1.5 rounded-full transition-all duration-300 ${
                  dotIndex === activeIndex ? "w-4 bg-white" : "w-1.5 bg-white/60 hover:bg-white/90"
                }`}
                aria-label={`Go to image ${dotIndex + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3 p-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#2F6F73]">{product.category}</p>
          <Link
            to={`/products/${product.slug}`}
            className="mt-1 block font-display text-xl font-bold text-foreground transition hover:text-[#C9184A]"
          >
            {product.name}
          </Link>
          <p className="text-sm text-foreground/60">{product.subtitle}</p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-baseline gap-2">
            <span className="font-bold text-lg text-foreground">{formatCurrency(product.price)}</span>
            {product.originalPrice && product.originalPrice > product.price && (
              <span className="text-xs text-foreground/40 line-through">{formatCurrency(product.originalPrice)}</span>
            )}
          </div>
          <Button
            className="h-10 px-3 min-h-[40px] shadow-sm active:scale-95"
            disabled={isUnavailable}
            onClick={handleCardAdd}
            aria-label={hasVariants ? `Select scent for ${product.name}` : `Add ${product.name} to cart`}
          >
            <ShoppingBag size={16} />
            <span className="text-xs font-bold">{hasVariants ? "Select Scent" : isUnavailable ? "Sold Out" : "Add"}</span>
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
