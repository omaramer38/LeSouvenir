import { useState, type FormEvent } from "react";
import { CheckCircle2, Star } from "lucide-react";
import { motion } from "motion/react";
import { useStore } from "../../context/StoreContext";
import { Button } from "../ui/Button";
import { formatDate } from "../../utils/format";

export function ReviewsSection() {
  const { reviews, products, addReview, currentUser, openAuthModal } = useStore();
  const approved = reviews.filter((review) => review.status === "Approved").slice(0, 6);

  const [author, setAuthor] = useState(currentUser ? `${currentUser.firstName} ${currentUser.lastName}`.trim() : "");
  const [selectedProductId, setSelectedProductId] = useState<number | "">("");
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!currentUser) {
      openAuthModal("login");
      return;
    }
    const targetProductId = selectedProductId || products[0]?.id;
    const targetProduct = products.find((p) => p.id === targetProductId);
    if (!targetProduct) {
      setError("Please select a product to review.");
      return;
    }
    if (rating === 0) {
      setError("Please choose a star rating.");
      return;
    }
    if (body.trim().length < 5) {
      setError("Please write a short review (at least 5 characters).");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await addReview({
        author: author.trim() || `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        product: targetProduct.name,
        productId: targetProduct.id,
        rating,
        body: body.trim(),
      });
      setSuccess(true);
      setBody("");
      setRating(0);
      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Unable to submit your review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-[#FFF0EC] px-6 py-16 md:px-10">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        {/* Write a review */}
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#C9184A]">Reviews</p>
          <h2 className="mt-2 font-display text-4xl font-bold text-foreground">Share your experience</h2>
          <p className="mt-3 max-w-md leading-7 text-foreground/65">
            Loved a scent or a gift set? Tell us about it — your review will appear on the website after a quick
            approval check.
          </p>

          <form onSubmit={submit} className="mt-7 grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
            {products.length > 0 && (
              <label className="grid gap-1.5 text-sm font-semibold text-foreground">
                Product
                <select
                  value={selectedProductId || products[0]?.id || ""}
                  onChange={(e) => setSelectedProductId(Number(e.target.value))}
                  className="min-h-11 rounded-md border border-border bg-white px-3 text-sm font-normal outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              Your name
              <input
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                placeholder="e.g. Maya H."
                className="min-h-11 rounded-md border border-border bg-white px-3 text-sm font-normal outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
              />
            </label>

            <div className="grid gap-1.5">
              <span className="text-sm font-semibold text-foreground">Your rating</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star} star${star > 1 ? "s" : ""}`}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    onClick={() => setRating(star)}
                    className="p-0.5 transition active:scale-75"
                  >
                    <Star
                      size={26}
                      className={`transition ${
                        (hoverRating || rating) >= star ? "fill-[#C59B6D] text-[#C59B6D]" : "text-foreground/25"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <label className="grid gap-1.5 text-sm font-semibold text-foreground">
              Your review
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="How did Le Souvenir make your space feel?"
                rows={3}
                className="min-h-24 rounded-md border border-border bg-white px-3 py-3 text-sm font-normal outline-none transition focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
              />
            </label>

            {error && <p className="text-sm font-semibold text-[#A43A3A]">{error}</p>}

            <div className="flex flex-wrap items-center gap-4">
              <Button type="submit" disabled={submitting}>
                {!currentUser ? "Sign in to review" : submitting ? "Submitting..." : "Submit review"}
              </Button>
              {success && (
                <motion.p
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-1.5 text-sm font-semibold text-[#2E7D57]"
                >
                  <CheckCircle2 size={16} /> Thank you! Your review is pending approval.
                </motion.p>
              )}
            </div>
          </form>
        </div>

        {/* Existing reviews */}
        <div>
          <h3 className="font-display text-2xl font-bold text-foreground">What customers say</h3>
          {approved.length === 0 ? (
            <p className="mt-4 text-sm text-foreground/60">
              Be the first to share your Le Souvenir experience.
            </p>
          ) : (
            <div className="mt-5 grid max-h-[640px] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
              {approved.map((review, index) => (
                <motion.article
                  key={review.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-30px" }}
                  transition={{ delay: Math.min(index * 0.06, 0.3) }}
                  className="rounded-xl border border-border bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="mb-3 flex gap-1 text-[#C59B6D]">
                    {Array.from({ length: review.rating }).map((_, starIndex) => (
                      <Star key={starIndex} size={14} className="fill-current" />
                    ))}
                  </div>
                  <p className="leading-6 text-foreground/75">"{review.body}"</p>
                  <p className="mt-4 text-sm font-bold text-[#2F6F73]">{review.author}</p>
                  {review.product !== "Le Souvenir" && (
                    <p className="text-xs text-foreground/50">on {review.product}</p>
                  )}
                  <p className="mt-0.5 text-xs text-foreground/40">{formatDate(review.date)}</p>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
