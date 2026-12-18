import { User, LogOut, CheckCircle2 } from "lucide-react";
import { useStore } from "../../context/StoreContext";
import { Link } from "react-router";
import { useEffect, useRef, useState } from "react";

export function AuthButtons() {
  const { currentUser, logoutCustomer, openAuthModal } = useStore();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen]);

  if (currentUser) {
    return (
      <div className="relative" ref={containerRef}>
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className="flex items-center gap-2 rounded-full border border-border bg-[#FFF8F5] px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-[#C9184A]/40 hover:bg-[#FFF0EC]"
        >
          <div className="grid h-5 w-5 place-items-center rounded-full bg-[#C9184A] text-[10px] text-white">
            {currentUser.firstName.charAt(0).toUpperCase()}
          </div>
          <span className="max-w-[100px] truncate">{currentUser.firstName}</span>
        </button>

        {dropdownOpen && (
          <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-border bg-white p-2 shadow-lg z-50">
            <div className="border-b border-border/60 px-3 py-2 text-xs">
              <p className="font-bold text-foreground">{currentUser.firstName} {currentUser.lastName}</p>
              <p className="text-foreground/50 truncate">{currentUser.email}</p>
            </div>
            <Link
              to="/profile"
              onClick={() => setDropdownOpen(false)}
              className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium hover:bg-[#FFF0EC] text-foreground"
            >
              <User size={14} /> My Profile & Orders
            </Link>
            <button
              type="button"
              onClick={() => {
                logoutCustomer();
                setDropdownOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 text-xs font-medium">
      <button
        type="button"
        onClick={() => openAuthModal("login")}
        className="rounded-full px-3 py-1.5 text-foreground/80 hover:text-[#C9184A] transition hover:bg-[#FFF0EC]"
      >
        Sign In
      </button>
      <button
        type="button"
        onClick={() => openAuthModal("register")}
        className="rounded-full border border-[#C9184A]/30 bg-[#FFF0EC] px-3.5 py-1.5 font-semibold text-[#C9184A] transition hover:bg-[#C9184A] hover:text-white"
      >
        Create Account
      </button>
    </div>
  );
}
