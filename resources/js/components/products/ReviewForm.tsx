import { useState, type FormEvent } from "react";
import { CheckCircle2, Star } from "lucide-react";
import { motion } from "motion/react";
import { useStore } from "../../context/StoreContext";
import type { Product } from "../../types";
import { Button } from "../ui/Button";

export function ReviewForm({ product }: { product: Product }) {
  const { addReview, currentUser, openAuthModal } = useStore();
  const [author, setAuthor] = useState(currentUser ? `${currentUser.firstName} ${currentUser.lastName}`.trim() : "");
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
        product: product.name,
        productId: product.id,
        rating,
        body: body.trim(),
      });
      setSuccess(true);
      setBody("");
      setRating(0);
      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Unable to submit your review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <h2 className="font-display text-3xl font-bold text-foreground">Share your experience</h2>
      <p className="mt-2 text-sm text-foreground/60">
        Your review will appear on the website after a quick approval check.
      </p>

      <form onSubmit={submit} className="mt-6 grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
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
            <span className="text-sm font-semibold text-foreground">Rating</span>
            <div className="flex items-center gap-1 pt-2">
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
                    size={24}
                    className={`transition ${
                      (hoverRating || rating) >= star ? "fill-[#C59B6D] text-[#C59B6D]" : "text-foreground/25"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="grid gap-1.5 text-sm font-semibold text-foreground">
          Your review
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={`How did ${product.name} make your space feel?`}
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
  );
}
