import { Banknote, Zap, Check } from "lucide-react";
import type { PaymentMethod } from "../../types";
import { useStore } from "../../context/StoreContext";

interface PaymentMethodSelectorProps {
  selected: PaymentMethod;
  onSelect: (method: PaymentMethod) => void;
}

export function PaymentMethodSelector({ selected, onSelect }: PaymentMethodSelectorProps) {
  const { settings } = useStore();

  const methods: {
    id: "instapay" | "vodafone";
    title: string;
    subtitle: string;
    icon: typeof Zap;
    badge?: string;
    accountInfo?: string;
  }[] = [
    {
      id: "instapay",
      title: "InstaPay",
      subtitle: "Fast instant transfer using your Egyptian bank account or InstaPay address",
      icon: Zap,
      badge: "Popular in Egypt",
      accountInfo: settings.payment.instapayHandle?.trim() || undefined,
    },
    {
      id: "vodafone",
      title: "Vodafone Cash",
      subtitle: "Pay instantly from your Vodafone Cash mobile wallet",
      icon: Banknote,
      badge: "Mobile wallet",
      accountInfo: settings.payment.vodafoneNumber?.trim() || undefined,
    },
  ];
  const visibleMethods = methods.filter((method) => settings.payment[method.id]);

  if (visibleMethods.length === 0) {
    return (
      <p className="rounded-lg bg-[#FFF0EC] p-4 text-sm font-semibold text-[#C9184A]">
        No payment methods are enabled right now. Please contact the store.
      </p>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {visibleMethods.map((method) => {
        const Icon = method.icon;
        const isSelected = selected === method.id;

        return (
          <div
            key={method.id}
            onClick={() => onSelect(method.id)}
            className={`relative flex cursor-pointer flex-col justify-between rounded-xl border p-4 transition-all duration-200 active:scale-[0.99] ${
              isSelected
                ? "border-[#C9184A] bg-[#FFF0EC]/60 ring-2 ring-[#C9184A]/20 shadow-md"
                : "border-border bg-card hover:border-[#C9184A]/40 hover:bg-[#FFF8F5]"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`grid h-10 w-10 place-items-center rounded-lg ${
                    isSelected ? "bg-[#C9184A] text-white" : "bg-[#FFF0EC] text-[#C9184A]"
                  }`}
                >
                  <Icon size={20} />
                </div>
                <div>
                  <h4 className="font-display font-bold text-foreground text-sm">{method.title}</h4>
                  {method.badge && (
                    <span className="inline-block mt-0.5 rounded-full bg-[#C9184A]/10 px-2 py-0.5 text-[10px] font-bold text-[#C9184A]">
                      {method.badge}
                    </span>
                  )}
                </div>
              </div>
              <div
                className={`grid h-5 w-5 place-items-center rounded-full border ${
                  isSelected ? "border-[#C9184A] bg-[#C9184A] text-white" : "border-border bg-white"
                }`}
              >
                {isSelected && <Check size={12} strokeWidth={3} />}
              </div>
            </div>

            <p className="mt-3 text-xs text-foreground/65 leading-5">{method.subtitle}</p>

            {isSelected && (
              <div className="mt-3 border-t border-[#C9184A]/20 pt-2 text-[11px] font-semibold text-[#2F6F73] space-y-1">
                {method.accountInfo && (
                  <p className="text-xs font-bold text-foreground">
                    Transfer to: <span className="select-all text-[#C9184A]">{method.accountInfo}</span>
                  </p>
                )}
                <p>📲 Transfer the total amount and upload a screenshot of your payment below.</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
