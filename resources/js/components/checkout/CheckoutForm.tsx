import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { User, MapPin, CreditCard, ShoppingBag, CheckCircle2, ShieldCheck, ArrowRight, Tag, ImagePlus, X, Upload, MessageSquareText } from "lucide-react";
import { Link } from "react-router";
import { useStore } from "../../context/StoreContext";
import { apiValidateCoupon } from "../../api/endpoints";
import type { CustomerAddress, CustomerContact, PaymentMethod } from "../../types";
import { AddressForm } from "./AddressForm";
import { PaymentMethodSelector } from "./PaymentMethodSelector";
import { formatCurrency, paymentMethodLabel } from "../../utils/format";
import { Field, TextArea } from "../ui/Field";
import { Button } from "../ui/Button";

const SCREENSHOT_TYPES = ["image/jpeg", "image/png", "image/webp"];
const SCREENSHOT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export function CheckoutForm() {
  const { cart, cartTotal, clearCart, currentUser, settings, placeOrder, uploadProof } = useStore();

  const initialPayment = useMemo<PaymentMethod>(() => {
    if (settings.payment.instapay) return "instapay";
    if (settings.payment.vodafone) return "vodafone";
    return "instapay";
  }, [settings.payment]);

  const [contact, setContact] = useState<CustomerContact>({
    email: currentUser?.email || "",
    firstName: currentUser?.firstName || "",
    lastName: currentUser?.lastName || "",
    primaryPhone: currentUser?.phone || "",
    secondaryPhone: "",
  });

  const [address, setAddress] = useState<CustomerAddress>({
    governorate: "",
    city: "",
    district: "",
    streetAddress: "",
  });

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(initialPayment);

  // Sync contact & payment defaults once async /me and /store/settings resolve on direct page refresh
  useEffect(() => {
    if (!currentUser) return;
    setContact((prev) => ({
      email: prev.email || currentUser.email || "",
      firstName: prev.firstName || currentUser.firstName || "",
      lastName: prev.lastName || currentUser.lastName || "",
      primaryPhone: prev.primaryPhone || currentUser.phone || "",
      secondaryPhone: prev.secondaryPhone || "",
    }));
  }, [currentUser]);

  useEffect(() => {
    if (paymentMethod === "instapay" && !settings.payment.instapay && settings.payment.vodafone) {
      setPaymentMethod("vodafone");
    } else if (paymentMethod === "vodafone" && !settings.payment.vodafone && settings.payment.instapay) {
      setPaymentMethod("instapay");
    }
  }, [settings.payment, paymentMethod]);
  const [paymentScreenshot, setPaymentScreenshot] = useState("");
  // مسار الإثبات المخزن (من طبقة الرفع) — يُرسل للـCheckout بدل الـBase64
  const [proofPath, setProofPath] = useState("");
  const [uploadingProof, setUploadingProof] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const [placedOrderId, setPlacedOrderId] = useState("");
  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `ls-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  const screenshotRequired = paymentMethod === "instapay" || paymentMethod === "vodafone";

  // Discount code state
  const [discountInput, setDiscountInput] = useState("");
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [discountMessage, setDiscountMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; amount: number } | null>(null);

  // Reset applied discount if cart changes so amounts stay accurate
  useEffect(() => {
    if (appliedDiscount) {
      setAppliedDiscount(null);
      setDiscountMessage(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartTotal]);

  const shippingFee = useMemo(() => {
    if (!address.governorate) return 0;
    const match = settings.delivery.governorates.find((gov) => gov.name === address.governorate);
    if (match) return match.cost;
    return settings.delivery.defaultShippingCost;
  }, [address.governorate, settings.delivery]);

  const discountAmount = appliedDiscount?.amount ?? 0;
  const netSubtotal = Math.max(0, cartTotal - discountAmount);
  const freeShipping = Boolean(settings.delivery.freeShippingAbove && netSubtotal >= settings.delivery.freeShippingAbove);
  const shipping = cart.length > 0 && !freeShipping ? shippingFee : 0;
  const grandTotal = netSubtotal + shipping;

  const applyDiscount = async () => {
    const code = discountInput.trim();
    if (!code || cart.length === 0) return;

    setValidatingCoupon(true);
    setDiscountMessage(null);
    try {
      const res = await apiValidateCoupon(
        code,
        cart.map((item) => ({ product_id: item.product.id, quantity: item.quantity })),
      );
      const amount = Number(res.discount_amount) || 0;
      setAppliedDiscount({ code: res.code, amount });
      setDiscountMessage({ type: "ok", text: `Code ${res.code} applied — you saved ${formatCurrency(amount)}!` });
    } catch (err) {
      setAppliedDiscount(null);
      const message = err instanceof Error && err.message ? err.message : "This code isn't valid or has been deactivated.";
      setDiscountMessage({ type: "error", text: message });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const validate = () => {
    const newErrors: Record<string, string> = {};

    if (!contact.email.trim() || !contact.email.includes("@")) {
      newErrors.email = "Please enter a valid email address.";
    }
    if (!contact.firstName.trim()) {
      newErrors.firstName = "First name is required.";
    }
    if (!contact.lastName.trim()) {
      newErrors.lastName = "Last name is required.";
    }
    if (!contact.primaryPhone.trim() || contact.primaryPhone.length < 8) {
      newErrors.primaryPhone = "Please enter a valid primary phone number.";
    }

    if (!address.governorate) {
      newErrors.governorate = "Governorate selection is required.";
    }
    if (!address.city.trim()) {
      newErrors.city = "City is required.";
    }
    if (!address.district.trim()) {
      newErrors.district = "District or neighborhood is required.";
    }
    if (!address.streetAddress.trim()) {
      newErrors.streetAddress = "Street address is required.";
    }

    if (screenshotRequired && (!paymentScreenshot || !proofPath)) {
      newErrors.paymentScreenshot = uploadingProof
        ? "Please wait for your payment screenshot to finish uploading."
        : "Please upload a screenshot of your payment to confirm the order.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleScreenshot = async (file?: File) => {
    if (!file) return;
    if (!SCREENSHOT_TYPES.includes(file.type)) {
      setErrors((current) => ({
        ...current,
        paymentScreenshot: "Only JPG, JPEG, PNG, and WEBP images are accepted.",
      }));
      return;
    }
    if (file.size > SCREENSHOT_MAX_BYTES) {
      setErrors((current) => ({
        ...current,
        paymentScreenshot: "The image is too large — please upload a screenshot under 2 MB.",
      }));
      return;
    }
    // معاينة محلية فورية + رفع آمن إلى Storage خاص (لا Base64 في الـDB)
    const reader = new FileReader();
    reader.onload = () => setPaymentScreenshot(String(reader.result));
    reader.readAsDataURL(file);
    setProofPath("");
    setUploadingProof(true);
    setErrors((current) => {
      const next = { ...current };
      delete next.paymentScreenshot;
      return next;
    });
    try {
      const path = await uploadProof(file);
      setProofPath(path);
    } catch {
      setPaymentScreenshot("");
      setProofPath("");
      setErrors((current) => ({
        ...current,
        paymentScreenshot: "Upload failed — please try again.",
      }));
    } finally {
      setUploadingProof(false);
    }
  };

  const [placedOrderItems, setPlacedOrderItems] = useState<typeof cart>([]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitError("");
    if (!validate()) {
      window.scrollTo({ top: 150, behavior: "smooth" });
      return;
    }

    setSubmitting(true);
    try {
      const newId = await placeOrder({
        customer: `${contact.firstName} ${contact.lastName}`.trim(),
        email: contact.email,
        phone: contact.primaryPhone,
        secondaryPhone: contact.secondaryPhone,
        governorate: address.governorate,
        city: address.city,
        district: address.district,
        streetAddress: address.streetAddress,
        total: grandTotal,
        discount: appliedDiscount?.amount,
        discountCode: appliedDiscount?.code,
        notes: notes.trim() || undefined,
        items: cart.reduce((sum, item) => sum + item.quantity, 0),
        paymentMethod,
        proofPath: proofPath || undefined,
        idempotencyKey: idempotencyKeyRef.current,
        orderedItems: cart.map((item) => ({
          productId: item.product.id,
          productName: item.product.name,
          selectedScent: item.selectedScent,
          customerNote: item.note,
          quantity: item.quantity,
          unitPrice: item.product.price,
          image: item.product.image,
        })),
      });

      setPlacedOrderId(newId);
      setPlacedOrderItems([...cart]);
      setOrderSubmitted(true);
      clearCart();
    } catch (error) {
      const message = error instanceof Error && error.message ? error.message : "Unable to place your order. Please try again.";
      setSubmitError(message);
      window.scrollTo({ top: 150, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  };

  if (orderSubmitted) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#2F6F73]/10 text-[#2F6F73]">
          <CheckCircle2 size={48} />
        </div>
        <h1 className="mt-6 font-display text-4xl font-bold text-foreground">Thank You for Your Order!</h1>
        <p className="mt-3 text-lg text-foreground/70">
          Your order <span className="font-bold text-[#C9184A]">{placedOrderId}</span> has been successfully placed.
        </p>
        <p className="mt-2 text-sm text-foreground/60 max-w-md mx-auto">
          Your order has been received and we are reviewing your payment. Every piece will be hand-packed with care.
        </p>

        <div className="mt-8 rounded-2xl border border-border bg-[#FFF8F5] p-6 text-left max-w-lg mx-auto shadow-sm space-y-4">
          <h3 className="font-display font-bold text-lg border-b border-border pb-3 text-foreground">Order Details Summary</h3>
          <div className="grid gap-2 text-sm text-foreground/80">
            <p><span className="font-semibold">Recipient:</span> {contact.firstName} {contact.lastName}</p>
            <p><span className="font-semibold">Delivery Address:</span> {address.streetAddress}, {address.district}, {address.city}, {address.governorate}</p>
            <p><span className="font-semibold">Phone:</span> {contact.primaryPhone}</p>
            <p><span className="font-semibold">Payment Method:</span> {paymentMethodLabel(paymentMethod)}</p>
            {paymentScreenshot && (
              <p className="flex items-center gap-1.5 text-[#2E7D57]">
                <CheckCircle2 size={14} /> Payment screenshot received
              </p>
            )}
            {appliedDiscount && (
              <p><span className="font-semibold">Discount:</span> -{formatCurrency(appliedDiscount.amount)} ({appliedDiscount.code})</p>
            )}
          </div>

          <div className="border-t border-border pt-4">
            <h4 className="font-bold text-xs uppercase tracking-wider text-[#C9184A] mb-3">Items Ordered</h4>
            <div className="space-y-3">
              {placedOrderItems.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-sm bg-white p-3 rounded-xl border border-border">
                  <div>
                    <p className="font-bold text-foreground">{item.product.name}</p>
                    {item.selectedScent && (
                      <p className="text-xs font-semibold text-[#C9184A]">Scent: {item.selectedScent}</p>
                    )}
                    {item.note && (
                      <p className="mt-1 flex items-start gap-1 text-xs text-foreground/80">
                        <MessageSquareText size={12} className="mt-0.5 shrink-0 text-[#C9184A]" />
                        <span className="break-words">Note: {item.note}</span>
                      </p>
                    )}
                    <p className="text-xs text-foreground/60">Qty: {item.quantity}</p>
                  </div>
                  <span className="font-bold text-foreground">{formatCurrency(item.product.price * item.quantity)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#FFF0EC] text-[#C9184A]">
          <ShoppingBag size={28} />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold text-foreground">Your shopping bag is empty</h1>
        <p className="mt-2 text-sm text-foreground/60">
          Add your favorite candles, wax melts, or gift sets before checking out.
        </p>
        <Link to="/shop" className="mt-6 inline-flex">
          <Button size="lg">Browse Shop</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-12 md:px-8 md:pb-12">
      <div className="mb-8">
        <h1 className="font-display text-4xl font-bold text-foreground">Checkout</h1>
        <p className="mt-2 text-sm text-foreground/60">
          Complete your customer and delivery details to place your Le Souvenir ritual order.
        </p>
      </div>

      <form id="checkout-form" onSubmit={handleSubmit} className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="grid gap-8">
          {/* SECTION 1: Contact Information */}
          <section className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm">
            <div className="mb-6 flex items-center gap-3 border-b border-border pb-4">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#C9184A]/10 text-[#C9184A]">
                <User size={20} />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">1. Contact Information</h2>
                <p className="text-xs text-foreground/60">Where we will send your order updates and contact you for delivery.</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="First Name *"
                placeholder="Maya"
                value={contact.firstName}
                onChange={(e) => setContact({ ...contact, firstName: e.target.value })}
                error={errors.firstName}
                required
              />
              <Field
                label="Last Name *"
                placeholder="Hassan"
                value={contact.lastName}
                onChange={(e) => setContact({ ...contact, lastName: e.target.value })}
                error={errors.lastName}
                required
              />
              <div className="sm:col-span-2">
                <Field
                  label="Email Address *"
                  type="email"
                  placeholder="maya.hassan@example.com"
                  value={contact.email}
                  onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  error={errors.email}
                  required
                />
              </div>
              <Field
                label="Primary Phone Number *"
                type="tel"
                placeholder="01012345678"
                value={contact.primaryPhone}
                onChange={(e) => setContact({ ...contact, primaryPhone: e.target.value })}
                error={errors.primaryPhone}
                required
              />
              <Field
                label="Secondary Phone Number (Optional)"
                type="tel"
                placeholder="01287654321"
                value={contact.secondaryPhone}
                onChange={(e) => setContact({ ...contact, secondaryPhone: e.target.value })}
              />
            </div>
          </section>

          {/* SECTION 2: Delivery Address */}
          <section className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm">
            <div className="mb-6 flex items-center gap-3 border-b border-border pb-4">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#2F6F73]/10 text-[#2F6F73]">
                <MapPin size={20} />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">2. Delivery Address</h2>
                <p className="text-xs text-foreground/60">Provide your shipping location in Egypt.</p>
              </div>
            </div>

            <AddressForm address={address} onChange={setAddress} errors={errors} />

            <div className="mt-4">
              <TextArea
                label="Order Notes & Custom Requests (Optional)"
                placeholder="e.g. Preferred wax color, scent preference, gift card message, or delivery instructions..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </section>

          {/* SECTION 3: Payment Method */}
          <section className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-sm">
            <div className="mb-6 flex items-center gap-3 border-b border-border pb-4">
              <div className="grid h-9 w-9 place-items-center rounded-lg bg-[#C9184A]/10 text-[#C9184A]">
                <CreditCard size={20} />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">3. Payment Method</h2>
                <p className="text-xs text-foreground/60">Choose your preferred payment option.</p>
              </div>
            </div>

            <PaymentMethodSelector selected={paymentMethod} onSelect={setPaymentMethod} />

            {screenshotRequired && (
              <div className="mt-5 rounded-xl border border-dashed border-[#C9184A]/35 bg-[#FFF8F5] p-5">
                <div className="flex items-center gap-2">
                  <ImagePlus size={18} className="text-[#C9184A]" />
                  <h3 className="font-display text-base font-bold text-foreground">Payment screenshot</h3>
                </div>
                <p className="mt-1.5 text-sm leading-6 text-foreground/65">
                  Please upload a screenshot proving your {paymentMethodLabel(paymentMethod)} payment. We verify it
                  before preparing your order. JPG, JPEG, or PNG — up to 2 MB.
                </p>

                {paymentScreenshot ? (
                  <div className="mt-4 flex items-center gap-4 rounded-lg border border-border bg-white p-3">
                    <img
                      src={paymentScreenshot}
                      alt="Payment screenshot preview"
                      className="h-20 w-20 rounded-md border border-border object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-[#2E7D57]">
                        <CheckCircle2 size={15} /> Screenshot attached
                      </p>
                      <p className="mt-0.5 text-xs text-foreground/55">We'll confirm it once your order is reviewed.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentScreenshot("");
                        setProofPath("");
                        setErrors((current) => {
                          const next = { ...current };
                          delete next.paymentScreenshot;
                          return next;
                        });
                      }}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-border text-foreground/55 transition hover:border-red-200 hover:bg-red-50 hover:text-[#A43A3A] active:scale-90"
                      aria-label="Remove screenshot"
                    >
                      <X size={15} />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => screenshotInputRef.current?.click()}
                    className="mt-4 flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-white px-4 py-6 text-sm font-semibold text-foreground/65 transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC]/50 hover:text-[#C9184A] active:scale-[0.99] sm:flex-row"
                  >
                    <Upload size={18} />
                    <span>Tap to upload your payment screenshot</span>
                  </button>
                )}
                <input
                  ref={screenshotInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => handleScreenshot(event.target.files?.[0])}
                />
                {errors.paymentScreenshot && (
                  <p className="mt-2 text-xs font-semibold text-[#A43A3A]">{errors.paymentScreenshot}</p>
                )}
              </div>
            )}
          </section>
        </div>

        {/* SECTION 4: Order Summary Sidebar */}
        <div className="h-fit space-y-6">
          <section className="rounded-2xl border border-border bg-card p-6 shadow-sm lg:sticky lg:top-24">
            <div className="flex items-center gap-2 border-b border-border pb-4">
              <ShoppingBag size={20} className="text-[#C9184A]" />
              <h2 className="font-display text-xl font-bold text-foreground">4. Order Summary</h2>
            </div>

            {cart.length === 0 ? (
              <div className="py-8 text-center text-foreground/50 text-sm">
                Your shopping bag is empty.
              </div>
            ) : (
              <>
                <div className="max-h-72 overflow-y-auto divide-y divide-border/60 my-4 pr-1">
                  {cart.map((item, idx) => (
                    <div key={`${item.product.id}-${item.selectedScent || "none"}-${item.note || ""}-${idx}`} className="flex gap-3 py-3 text-sm">
                      <img
                        src={item.product.image}
                        alt={item.product.name}
                        className="h-14 w-12 rounded-lg object-cover flex-shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-foreground truncate">{item.product.name}</h4>
                        {item.selectedScent && (
                          <p className="text-xs font-semibold text-[#C9184A]">Scent: {item.selectedScent}</p>
                        )}
                        {item.note && (
                          <p className="mt-0.5 flex items-start gap-1 rounded bg-[#FFF8F5] px-1.5 py-0.5 text-[11px] text-foreground/80 border border-border/70">
                            <MessageSquareText size={11} className="mt-0.5 shrink-0 text-[#C9184A]" />
                            <span className="break-words">{item.note}</span>
                          </p>
                        )}
                        <p className="text-xs text-foreground/60">Qty: {item.quantity}</p>
                        <p className="text-xs font-semibold text-[#C9184A] mt-0.5">
                          {formatCurrency(item.product.price * item.quantity)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Discount code */}
                <div className="rounded-lg border border-border bg-[#FFF8F5] p-3">
                  <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground/60">
                    <Tag size={13} /> Discount code
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value.toUpperCase())}
                      placeholder="e.g. WELCOME10"
                      className="h-10 min-w-0 flex-1 rounded-md border border-border bg-white px-3 text-sm font-bold uppercase outline-none focus:border-[#C9184A] focus:ring-2 focus:ring-[#C9184A]/15"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-10"
                      onClick={applyDiscount}
                      disabled={validatingCoupon || !discountInput.trim()}
                    >
                      {validatingCoupon ? "..." : "Apply"}
                    </Button>
                  </div>
                  {discountMessage && (
                    <p className={`mt-2 text-xs font-semibold ${discountMessage.type === "ok" ? "text-[#2E7D57]" : "text-[#A43A3A]"}`}>
                      {discountMessage.text}
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-t border-border pt-4 text-sm text-foreground/75">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold">{formatCurrency(cartTotal)}</span>
                  </div>
                  {appliedDiscount && (
                    <div className="flex justify-between text-[#2E7D57]">
                      <span>Discount ({appliedDiscount.code})</span>
                      <span className="font-semibold">-{formatCurrency(appliedDiscount.amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Shipping ({address.governorate || "Select Governorate"})</span>
                    <span className="font-semibold">
                      {freeShipping ? "Free" : address.governorate ? formatCurrency(shippingFee) : "Calculated"}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-3 font-display text-lg font-bold text-foreground">
                    <span>Total</span>
                    <span className="text-[#C9184A]">{formatCurrency(grandTotal)}</span>
                  </div>
                </div>

                {submitError && (
                  <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-600 border border-red-200">
                    {submitError}
                  </div>
                )}
                {Object.keys(errors).length > 0 && !submitError && (
                  <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-600 border border-red-200">
                    Please fix the required fields above before placing your order.
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="mt-6 hidden w-full justify-center lg:flex"
                  disabled={cart.length === 0 || submitting || uploadingProof}
                >
                  <span>{submitting ? "Placing Order..." : uploadingProof ? "Uploading Proof..." : "Place Order"}</span>
                  <ArrowRight size={18} />
                </Button>

                <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-foreground/50">
                  <ShieldCheck size={14} className="text-[#2F6F73]" />
                  <span>256-Bit SSL Encrypted Checkout</span>
                </div>
              </>
            )}
          </section>
        </div>
      </form>

      {/* Mobile sticky checkout bar */}
      {cart.length > 0 && !orderSubmitted && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-border bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(26,10,14,0.08)] backdrop-blur-md lg:hidden">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-foreground/50">Total</p>
            <p className="font-display text-lg font-bold text-[#C9184A]">{formatCurrency(grandTotal)}</p>
          </div>
          <Button
            type="submit"
            form="checkout-form"
            size="lg"
            className="flex-1 justify-center"
            disabled={submitting || uploadingProof}
          >
            {submitting ? "Placing Order..." : uploadingProof ? "Uploading Proof..." : "Place Order"} <ArrowRight size={17} />
          </Button>
        </div>
      )}
    </div>
  );
}
