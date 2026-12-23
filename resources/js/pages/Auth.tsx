import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowRight } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { Field } from "../components/ui/Field";
import { Button } from "../components/ui/Button";

export function Auth({ mode }: { mode: "login" | "register" }) {
  const { loginCustomer, registerCustomer } = useStore();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "register") {
        if (!firstName.trim() || !lastName.trim()) {
          setError("Please enter your first and last name.");
          return;
        }
        const ok = await registerCustomer({ email, firstName, lastName, password });
        if (!ok) {
          setError("Unable to create your account. Check your details and try again.");
          return;
        }
      } else {
        const ok = await loginCustomer(email, password);
        if (!ok) {
          setError("Invalid email or password. Please try again.");
          return;
        }
      }
      navigate("/profile");
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto max-w-md px-6 py-20">
      <form onSubmit={submit} className="grid gap-5 rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div>
          <h1 className="font-display text-4xl font-bold text-foreground">
            {mode === "login" ? "Welcome Back" : "Create Account"}
          </h1>
          <p className="mt-1 text-sm text-foreground/60">
            {mode === "login" ? "Sign in to view your orders and saved scents." : "Join Le Souvenir for faster checkout and order tracking."}
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600">
            {error}
          </div>
        )}

        {mode === "register" && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="First Name *" placeholder="Maya" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            <Field label="Last Name *" placeholder="Hassan" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          </div>
        )}

        <Field label="Email *" type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Password *" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />

        <Button type="submit" disabled={submitting} className="w-full justify-center">
          <span>{submitting ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}</span>
          <ArrowRight size={16} />
        </Button>

        <p className="text-center text-xs text-foreground/60">
          {mode === "login" ? (
            <>
              Don&apos;t have an account?{" "}
              <Link to="/register" className="font-bold text-[#C9184A] hover:underline">Create one</Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link to="/login" className="font-bold text-[#C9184A] hover:underline">Sign in</Link>
            </>
          )}
        </p>
      </form>
    </section>
  );
}
