import { useState, type FormEvent } from "react";
import { X, Mail, Lock, User as UserIcon, ArrowRight } from "lucide-react";
import { useStore } from "../../context/StoreContext";
import { Field } from "../ui/Field";
import { Button } from "../ui/Button";

export function AuthModal() {
  const { authModalOpen, authModalMode, closeAuthModal, openAuthModal, loginCustomer, registerCustomer } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");

    if (!email.trim()) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      let success = false;
      if (authModalMode === "register") {
        if (!firstName.trim() || !lastName.trim()) {
          setError("Please enter your first and last name.");
          return;
        }
        success = await registerCustomer({ email, firstName, lastName, password });
        if (!success) setError("Unable to create your account. Check your details and try again.");
      } else {
        success = await loginCustomer(email, password);
        if (!success) setError("Invalid email or password. Please try again.");
      }
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
        {/* Header */}
        <div className="bg-[#FFF0EC] p-6 text-center relative border-b border-border/50">
          <button
            type="button"
            onClick={closeAuthModal}
            className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-white/80 text-foreground/60 transition hover:bg-white hover:text-foreground"
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
          <h2 className="font-display text-2xl font-bold text-foreground">
            {authModalMode === "login" ? "Welcome Back to Le Souvenir" : "Create Your Account"}
          </h2>
          <p className="mt-1 text-xs text-foreground/65">
            {authModalMode === "login"
              ? "Sign in to view your orders and saved scents."
              : "Join Le Souvenir for an enriched fragrance journey."}
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 grid gap-4">
          {error && (
            <div className="rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-600 border border-red-200">
              {error}
            </div>
          )}

          {authModalMode === "register" && (
            <div className="grid grid-cols-2 gap-3">
              <Field
                label="First Name *"
                placeholder="Maya"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
              <Field
                label="Last Name *"
                placeholder="Hassan"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
              />
            </div>
          )}

          <Field
            label="Email Address *"
            type="email"
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Field
            label="Password *"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button type="submit" disabled={submitting} className="mt-2 w-full justify-center">
            <span>
              {submitting
                ? authModalMode === "login"
                  ? "Signing In..."
                  : "Creating Account..."
                : authModalMode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </span>
            {!submitting && <ArrowRight size={16} />}
          </Button>

          {/* Mode Switcher */}
          <div className="mt-3 text-center text-xs text-foreground/60">
            {authModalMode === "login" ? (
              <p>
                Don't have an account yet?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    openAuthModal("register");
                  }}
                  className="font-bold text-[#C9184A] hover:underline"
                >
                  Create one now
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    openAuthModal("login");
                  }}
                  className="font-bold text-[#C9184A] hover:underline"
                >
                  Sign in
                </button>
              </p>
            )}
          </div>

          <div className="text-center text-[11px] text-foreground/45 border-t pt-3">
            Guest checkout is always supported — no account needed to order.
          </div>
        </form>
      </div>
    </div>
  );
}
