import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Heart, Minus, Plus, ShoppingBag, Star } from "lucide-react";
import { Link, useParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import { useStore } from "../context/StoreContext";
import { formatCurrency } from "../utils/format";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ProductGrid } from "../components/products/ProductGrid";
import { ExpandableScentList } from "../components/products/ExpandableScentList";
import { ReviewForm } from "../components/products/ReviewForm";

export function ProductDetails() {
  const { slug } = useParams();
  const { products, addToCart, toggleWishlist, wishlist } = useStore();
  const product = products.find((item) => item.slug === slug);

  const [selectedScent, setSelectedScent] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);

  useEffect(() => {
    setActiveImage(0);
    setSelectedScent(null);
    setQuantity(1);
  }, [slug]);

  if (!product) {
    return (
      <section className="mx-auto max-w-3xl px-6 py-24 text-center">
        <h1 className="font-display text-4xl font-bold">Product not found</h1>
        <Link to="/shop" className="mt-6 inline-flex">
          <Button>Back to shop</Button>
        </Link>
      </section>
    );
  }

  const hasScents = product.availableScents && product.availableScents.length > 0;
  const maxStock = product.stockQuantity !== null && product.stockQuantity !== undefined ? product.stockQuantity : Infinity;
  const images = product.images?.length ? product.images : [product.image];
  const related = products
    .filter((item) => item.category === product.category && item.id !== product.id)
    .slice(0, 3);

  const handleSelectScent = (scentName: string) => {
    setSelectedScent(scentName);
    if (validationError) setValidationError(null);
  };

  const handleAddToCart = () => {
    if (hasScents && !selectedScent) {
      setValidationError("Please choose your favorite scent first ✨");
      return;
    }

    addToCart(product, selectedScent || undefined, quantity);
    const toastMsg = selectedScent
      ? `Added "${product.name} — ${selectedScent}" to your cart ✨`
      : `Added "${product.name}" to your cart ✨`;

    setSuccessToast(toastMsg);
    setTimeout(() => {
      setSuccessToast(null);
    }, 4000);
  };

  return (
    <>
      {/* Floating Success Toast */}
      <AnimatePresence>
        {successToast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-20 left-1/2 z-50 -translate-x-1/2 flex max-w-[90vw] items-center gap-3 rounded-full bg-[#1A0A0E] px-5 py-3 text-sm font-semibold text-white shadow-2xl border border-[#C9184A]/30"
          >
            <CheckCircle2 size={18} className="text-[#FF758F]" />
            <span>{successToast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <section className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-2 md:px-10">
        {/* Product Image Gallery */}
        <div className="space-y-4">
          <div className="group relative overflow-hidden rounded-2xl bg-[#FFF0EC] aspect-[4/5] shadow-sm">
            <img
              src={images[activeImage]}
              alt={`${product.name} — image ${activeImage + 1}`}
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
            />
            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              {product.badge && <Badge tone={product.badge === "Sale" ? "gold" : "rose"}>{product.badge}</Badge>}
              {!product.inStock && <Badge tone="neutral">Out of Stock</Badge>}
            </div>
          </div>

          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
              {images.map((src, imageIndex) => (
                <button
                  key={imageIndex}
                  type="button"
                  onClick={() => setActiveImage(imageIndex)}
                  className={`relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition active:scale-95 ${
                    imageIndex === activeImage
                      ? "border-[#C9184A] shadow-sm"
                      : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                  aria-label={`View image ${imageIndex + 1} of ${images.length}`}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details Info */}
        <div className="self-center space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#2F6F73]">{product.category}</p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-foreground">{product.name}</h1>
            <p className="mt-2 text-lg text-foreground/60 font-normal">{product.subtitle}</p>
            <div className="mt-3 flex items-center gap-2 text-sm text-foreground/65">
              <Star className="fill-[#C59B6D] text-[#C59B6D]" size={18} />
              <span className="font-bold text-foreground">{product.rating.toFixed(1)}</span>
              <span>({product.reviews} reviews)</span>
            </div>
            <p className="mt-4 font-display text-3xl font-bold text-[#C9184A]">{formatCurrency(product.price)}</p>
          </div>

          <p className="leading-8 text-foreground/75">{product.description}</p>

          {/* Fragrance Notes */}
          {product.notes && product.notes.top.length > 0 && (
            <div className="grid gap-2.5 rounded-xl border border-border bg-card p-5 text-sm">
              <p><strong className="text-foreground">Top Notes:</strong> {product.notes.top.join(", ")}</p>
              <p><strong className="text-foreground">Heart Notes:</strong> {product.notes.heart.join(", ")}</p>
              <p><strong className="text-foreground">Base Notes:</strong> {product.notes.base.join(", ")}</p>
            </div>
          )}

          {/* Scent Variant Selector (If Wax Melt / Variant Product) */}
          {hasScents && (
            <div className="space-y-3">
              <ExpandableScentList
                scents={product.availableScents!}
                selectedScent={selectedScent}
                onSelectScent={handleSelectScent}
                hasError={Boolean(validationError)}
              />

              {/* Friendly Validation Message */}
              <AnimatePresence>
                {validationError && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="flex items-center gap-2.5 rounded-xl border border-[#C9184A]/30 bg-[#FFF0EC] p-3 text-sm font-semibold text-[#C9184A]"
                    role="alert"
                  >
                    <AlertCircle size={18} className="shrink-0 text-[#C9184A]" />
                    <span>{validationError}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Quantity Selector & Add to Cart Controls */}
          <div className="pt-2 space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              {/* Quantity Controls */}
              <div className="flex items-center rounded-xl border border-border bg-card p-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="grid h-10 w-10 place-items-center rounded-lg text-foreground/70 transition hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-95"
                  aria-label="Decrease quantity"
                >
                  <Minus size={16} />
                </button>
                <span className="w-10 text-center text-sm font-bold text-foreground">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  disabled={quantity >= maxStock}
                  className="grid h-10 w-10 place-items-center rounded-lg text-foreground/70 transition hover:bg-[#FFF0EC] hover:text-[#C9184A] active:scale-95 disabled:opacity-40"
                  aria-label="Increase quantity"
                >
                  <Plus size={16} />
                </button>
              </div>

              {/* Add to Cart Button */}
              <motion.div whileTap={{ scale: 0.97 }} className="flex-1 min-w-[200px]">
                <Button
                  size="lg"
                  className="w-full justify-center shadow-md hover:shadow-lg"
                  onClick={handleAddToCart}
                  disabled={!product.inStock}
                >
                  <ShoppingBag size={18} />
                  <span>
                    {hasScents && selectedScent
                      ? `Add to Cart — ${selectedScent}`
                      : "Add to Cart"}
                  </span>
                </Button>
              </motion.div>

              {/* Wishlist Button */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => toggleWishlist(product.id)}
                className="grid h-12 w-12 place-items-center rounded-xl border border-border bg-card text-foreground transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC]"
                aria-label={wishlist.includes(product.id) ? "Remove from wishlist" : "Add to wishlist"}
              >
                <Heart size={20} className={wishlist.includes(product.id) ? "fill-[#C9184A] text-[#C9184A]" : ""} />
              </motion.button>
            </div>
          </div>

          {/* Care & Specifications */}
          <div className="mt-8 border-t border-border pt-6 grid gap-3 text-sm leading-7 text-foreground/70">
            <p><strong className="text-foreground">Burn Time:</strong> {product.burnTime ?? "Reusable accessory"}</p>
            <p><strong className="text-foreground">Ingredients:</strong> {product.ingredients}</p>
            <p><strong className="text-foreground">How to Use:</strong> {product.howToUse}</p>
            <p><strong className="text-foreground">Safety:</strong> {product.safety}</p>
          </div>
        </div>
      </section>

      {/* Related Products Section */}
      <section className="mx-auto max-w-7xl px-6 py-14 md:px-10 border-t border-border/60">
        <h2 className="mb-6 font-display text-3xl font-bold text-foreground">Complete the Ritual</h2>
        <ProductGrid products={related} />
      </section>

      {/* Write a Review Section */}
      <section className="mx-auto max-w-7xl px-6 py-14 md:px-10 border-t border-border/60">
        <ReviewForm product={product} />
      </section>
    </>
  );
}
