import { Suspense, lazy, useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router";
import { AdminLayout } from "../components/layout/AdminLayout";
import { StorefrontLayout } from "../components/layout/StorefrontLayout";
import { AdminLogin } from "../pages/AdminLogin";
import { AdminAnalytics } from "../pages/admin/AdminAnalytics";
import { AdminCategories } from "../pages/admin/AdminCategories";
import { AdminCollections } from "../pages/admin/AdminCollections";
import { AdminCustomers } from "../pages/admin/AdminCustomers";
import { AdminDashboard } from "../pages/admin/AdminDashboard";
import { AdminDiscounts } from "../pages/admin/AdminDiscounts";
import { AdminFaqs } from "../pages/admin/AdminFaqs";
import { AdminNotes } from "../pages/admin/AdminNotes";
import { AdminOrders } from "../pages/admin/AdminOrders";
import { AdminProducts } from "../pages/admin/AdminProducts";
import { AdminReviews } from "../pages/admin/AdminReviews";
import { AdminScents } from "../pages/admin/AdminScents";
import { AdminSettings } from "../pages/admin/AdminSettings";

const Home = lazy(() => import("../pages/Home").then((module) => ({ default: module.Home })));
const Shop = lazy(() => import("../pages/Shop").then((module) => ({ default: module.Shop })));
const CollectionsPage = lazy(() => import("../pages/CollectionsPage").then((module) => ({ default: module.CollectionsPage })));
const CollectionDetail = lazy(() => import("../pages/CollectionsPage").then((module) => ({ default: module.CollectionDetail })));
const ProductDetails = lazy(() => import("../pages/ProductDetails").then((module) => ({ default: module.ProductDetails })));
const Cart = lazy(() => import("../pages/Cart").then((module) => ({ default: module.Cart })));
const Wishlist = lazy(() => import("../pages/Wishlist").then((module) => ({ default: module.Wishlist })));
const Checkout = lazy(() => import("../pages/Checkout").then((module) => ({ default: module.Checkout })));
const Contact = lazy(() => import("../pages/Contact").then((module) => ({ default: module.Contact })));
const About = lazy(() => import("../pages/About").then((module) => ({ default: module.About })));
const FAQ = lazy(() => import("../pages/FAQ").then((module) => ({ default: module.FAQ })));
const Auth = lazy(() => import("../pages/Auth").then((module) => ({ default: module.Auth })));
const Profile = lazy(() => import("../pages/Profile").then((module) => ({ default: module.Profile })));
const NotFound = lazy(() => import("../pages/NotFound").then((module) => ({ default: module.NotFound })));
const PolicyPage = lazy(() => import("../pages/Policies").then((module) => ({ default: module.PolicyPage })));

/** Old `/categories/:slug` links now land on the Shop page with that filter pre-selected. */
function CategorySlugRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/shop?category=${encodeURIComponent(slug ?? "")}`} replace />;
}

/** Deep links to a category now land on the Shop page with that filter pre-selected. */
const categoryRedirects = [
  { from: "wax-melts", label: "Wax Melts" },
  { from: "candles", label: "Candles" },
  { from: "wax-burners", label: "Wax Burners" },
  { from: "gift-sets", label: "Gift Sets" },
  { from: "tealights", label: "Tealights" },
];

function LoadingScreen() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="rounded-md bg-[#FFF0EC] px-4 py-3 text-sm font-bold text-[#C9184A]">Loading Le Souvenir...</div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <ScrollToTop />
      <Routes>
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="collections" element={<AdminCollections />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="scents" element={<AdminScents />} />
          <Route path="notes" element={<AdminNotes />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="faq" element={<AdminFaqs />} />
          <Route path="discounts" element={<AdminDiscounts />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>

        <Route element={<StorefrontLayout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="categories" element={<Navigate to="/shop" replace />} />
          <Route path="categories/:slug" element={<CategorySlugRedirect />} />
          <Route path="collections" element={<CollectionsPage />} />
          <Route path="collections/:slug" element={<CollectionDetail />} />
          <Route path="seasonal" element={<Navigate to="/collections" replace />} />
          <Route path="festival-drops" element={<Navigate to="/collections" replace />} />
          <Route path="products/:slug" element={<ProductDetails />} />
          <Route path="cart" element={<Cart />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="contact" element={<Contact />} />
          <Route path="about" element={<About />} />
          <Route path="faq" element={<FAQ />} />
          <Route path="login" element={<Auth mode="login" />} />
          <Route path="register" element={<Auth mode="register" />} />
          <Route path="profile" element={<Profile />} />
          <Route path="privacy-policy" element={<PolicyPage policy="privacy" />} />
          <Route path="refund-policy" element={<PolicyPage policy="refund" />} />
          <Route path="shipping-policy" element={<PolicyPage policy="shipping" />} />
          <Route path="terms" element={<PolicyPage policy="terms" />} />
          {categoryRedirects.map(({ from, label }) => (
            <Route key={from} path={from} element={<Navigate to={`/shop?category=${encodeURIComponent(label)}`} replace />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
