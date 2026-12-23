import { useMemo } from "react";
import { Link, useParams } from "react-router";
import { PageHero } from "../components/common/PageHero";
import { ProductGrid } from "../components/products/ProductGrid";
import { Button } from "../components/ui/Button";
import { useStore } from "../context/StoreContext";

export function CollectionsPage() {
  const { collections } = useStore();
  const activeCollections = collections.filter((c) => c.visible !== false);

  return (
    <>
      <PageHero
        eyebrow="Curated Edits"
        title="Collections for Every Ritual"
        copy="Each edit is thoughtfully built around a mood, hosting moment, or gifting season so you can shop with confidence."
        image="https://images.unsplash.com/photo-1607344645866-009c7d92d265?w=1500&h=900&fit=crop&auto=format"
      />
      <section className="mx-auto grid max-w-7xl gap-6 px-6 py-14 md:grid-cols-2 md:px-10">
        {activeCollections.length === 0 ? (
          <div className="col-span-2 py-12 text-center text-foreground/60">
            No collections are currently visible. Check back soon!
          </div>
        ) : (
          activeCollections.map((collection) => (
            <article
              key={collection.id || collection.slug}
              className="overflow-hidden rounded-xl border border-border bg-card shadow-sm transition hover:shadow-md"
            >
              <img src={collection.image} alt={collection.name} loading="lazy" decoding="async" className="h-72 w-full object-cover" />
              <div className="p-6">
                <span
                  className="inline-block rounded-md px-2.5 py-1 text-xs font-bold text-white mb-2"
                  style={{ backgroundColor: collection.accent || "#C9184A" }}
                >
                  {collection.type}
                </span>
                <h2 className="font-display text-3xl font-bold text-foreground">{collection.name}</h2>
                <p className="mt-3 text-sm leading-7 text-foreground/70">{collection.description}</p>
                <Link to={`/collections/${collection.slug}`} className="mt-5 inline-flex">
                  <Button>Shop</Button>
                </Link>
              </div>
            </article>
          ))
        )}
      </section>
    </>
  );
}

export function CollectionDetail() {
  const { slug } = useParams();
  const { products, collections } = useStore();
  const collection = collections.find((item) => item.slug === slug);

  const collectionProducts = useMemo(() => {
    if (!collection) return [];
    const slugSet = new Set(collection.productSlugs);
    return products.filter((product) => slugSet.has(product.slug));
  }, [collection, products]);

  if (!collection) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h2 className="font-display text-3xl font-bold">Collection Not Found</h2>
        <Link to="/collections" className="mt-4 inline-block">
          <Button>Back to Collections</Button>
        </Link>
      </div>
    );
  }

  return (
    <>
      <PageHero eyebrow={collection.type} title={collection.name} copy={collection.description} image={collection.image} />
      <section className="mx-auto max-w-7xl px-6 py-14 md:px-10">
        <div className="mb-8">
          <h2 className="font-display text-2xl font-bold">Items in this edit ({collectionProducts.length})</h2>
        </div>
        <ProductGrid products={collectionProducts} />
      </section>
    </>
  );
}
