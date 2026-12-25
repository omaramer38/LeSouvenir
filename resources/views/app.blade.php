@php
  $seo = $seo ?? ['store' => [], 'products' => collect(), 'categories' => collect(), 'socialLinks' => []];
  $store = $seo['store'] ?? [];
  $contact = $store['contact'] ?? [];
  $homepage = $store['homepage'] ?? [];
  $products = $seo['products'] ?? collect();
  $categories = $seo['categories'] ?? collect();
  $socialLinks = $seo['socialLinks'] ?? [];

  $siteName = 'Le Souvenir';
  $description = $homepage['description'] ?? 'Le Souvenir — hand-poured luxury scented candles, wax melts, ceramic burners, tealights, and curated gift sets in Egypt. Scented moments, made to be remembered.';
  $canonicalUrl = $canonical ?? url()->current();
  $logoUrl = url('/logo.png');

  $orgSchema = [
      '@context' => 'https://schema.org',
      '@type' => 'Store',
      'name' => $siteName,
      'url' => url('/'),
      'logo' => $logoUrl,
      'image' => $logoUrl,
      'description' => $description,
      'priceRange' => 'EGP',
      'areaServed' => [
          '@type' => 'Country',
          'name' => 'Egypt',
      ],
  ];
  if (! empty($contact['phone'])) {
      $orgSchema['telephone'] = $contact['phone'];
  }
  if (! empty($socialLinks)) {
      $orgSchema['sameAs'] = $socialLinks;
  }

  $websiteSchema = [
      '@context' => 'https://schema.org',
      '@type' => 'WebSite',
      'name' => $siteName,
      'url' => url('/'),
      'potentialAction' => [
          '@type' => 'SearchAction',
          'target' => url('/shop').'?search={search_term_string}',
          'query-input' => 'required name=search_term_string',
      ],
  ];

  $itemListElements = [];
  foreach ($products as $index => $product) {
      $itemListElements[] = [
          '@type' => 'ListItem',
          'position' => $index + 1,
          'item' => [
              '@type' => 'Product',
              'name' => $product->name,
              'description' => $product->subtitle ?: ($product->description ?: $product->name),
              'url' => url('/products/'.$product->slug),
              'image' => $product->image ? url('/storage/'.$product->image) : $logoUrl,
              'brand' => [
                  '@type' => 'Brand',
                  'name' => $siteName,
              ],
              'offers' => [
                  '@type' => 'Offer',
                  'price' => (string) $product->price,
                  'priceCurrency' => 'EGP',
                  'availability' => ($product->stock_quantity === null || $product->stock_quantity > 0)
                      ? 'https://schema.org/InStock'
                      : 'https://schema.org/OutOfStock',
                  'url' => url('/products/'.$product->slug),
              ],
          ],
      ];
  }

  $itemListSchema = [
      '@context' => 'https://schema.org',
      '@type' => 'ItemList',
      'name' => 'Le Souvenir Featured Scented Candles & Home Fragrance',
      'itemListElement' => $itemListElements,
  ];
@endphp
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{{ $siteName }} — Handcrafted Scented Candles &amp; Home Fragrance in Egypt</title>
    <meta name="description" content="{{ $description }}" />
    <meta name="robots" content="index, follow" />
    <link rel="icon" type="image/png" sizes="96x96" href="/favicon.png" />
    <link rel="icon" type="image/png" href="/logo.png" />
    <link rel="shortcut icon" href="/favicon.ico" />
    <link rel="apple-touch-icon" sizes="180x180" href="/logo.png" />
    <link rel="canonical" href="{{ $canonicalUrl }}" />
    <link rel="sitemap" type="application/xml" title="Sitemap" href="{{ url('/sitemap.xml') }}" />
    <link rel="alternate" type="text/markdown" title="LLMs Guide" href="{{ url('/llms.txt') }}" />

    <meta property="og:site_name" content="{{ $siteName }}" />
    <meta property="og:title" content="{{ $siteName }} — Scent the Moment" />
    <meta property="og:description" content="{{ $description }}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="{{ $canonicalUrl }}" />
    <meta property="og:image" content="{{ $logoUrl }}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="{{ $siteName }} — Scent the Moment" />
    <meta name="twitter:description" content="{{ $description }}" />

    <script type="application/ld+json">{!! json_encode($orgSchema, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
    <script type="application/ld+json">{!! json_encode($websiteSchema, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
    @if (! empty($itemListElements))
      <script type="application/ld+json">{!! json_encode($itemListSchema, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
    @endif

    <script>document.documentElement.classList.add('js');</script>
    <style>
      html, body { height: 100%; margin: 0; background-color: #FFF8F5; color: #1A0A0E; }
      #root { height: 100%; }
      html.js .ls-ssr-fallback { display: none; }
      html:not(.js) #ls-boot-loader { display: none; }
      #ls-boot-loader {
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #FFF8F5;
        font-family: Georgia, serif;
        color: #C9184A;
        font-size: 1.25rem;
        font-weight: 700;
        letter-spacing: 0.04em;
      }
      @keyframes ls-pulse { 0%, 100% { opacity: 0.45; } 50% { opacity: 1; } }
      #ls-boot-loader span { animation: ls-pulse 1.2s ease-in-out infinite; }
    </style>
    @if (file_exists(public_path('hot')))
      {{-- Dev: الصفحة تُقدَّم من Blade وليس من Vite، فيُحقَن React Fast-Refresh preamble يدويًا (يُغفل في الإنتاج). --}}
      @php $hot = trim((string) file_get_contents(public_path('hot'))); @endphp
      <script type="module">
        import RefreshRuntime from "{{ $hot }}/@react-refresh";
        RefreshRuntime.injectIntoGlobalHook(window);
        window.$RefreshReg$ = () => {};
        window.$RefreshSig$ = () => (type) => type;
        window.__vite_plugin_react_preamble_installed__ = true;
      </script>
    @endif
    @vite(['resources/js/main.tsx'])
  </head>
  <body>
    <div id="root">
      <div id="ls-boot-loader" aria-hidden="true"><span>Le Souvenir...</span></div>
      <div class="ls-ssr-fallback">
      <header>
        <nav aria-label="Main navigation">
          <a href="{{ url('/') }}">Le Souvenir</a>
          <a href="{{ url('/shop') }}">Shop</a>
          <a href="{{ url('/collections') }}">Collections</a>
          <a href="{{ url('/about') }}">About Us</a>
          <a href="{{ url('/contact') }}">Contact</a>
          <a href="{{ url('/faq') }}">FAQ</a>
        </nav>
      </header>
      <main>
        <h1>Le Souvenir — {{ $homepage['heading'] ?? 'Scent the Moment' }}</h1>
        <p>{{ $description }}</p>

        @if ($categories->isNotEmpty())
          <section aria-labelledby="categories-heading">
            <h2 id="categories-heading">Shop by Category</h2>
            <ul>
              @foreach ($categories as $category)
                <li><a href="{{ url('/categories/'.$category->slug) }}">{{ $category->name }}</a></li>
              @endforeach
            </ul>
          </section>
        @endif

        @if ($products->isNotEmpty())
          <section aria-labelledby="featured-heading">
            <h2 id="featured-heading">Featured Scented Candles &amp; Home Fragrance</h2>
            <ul>
              @foreach ($products as $product)
                <li>
                  <a href="{{ url('/products/'.$product->slug) }}">{{ $product->name }}</a>
                  — {{ $product->price }} EGP
                  @if ($product->subtitle)
                    ({{ $product->subtitle }})
                  @endif
                </li>
              @endforeach
            </ul>
          </section>
        @endif

        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading">Contact Le Souvenir</h2>
          @if (! empty($contact['phone']))
            <p>Phone: <a href="tel:{{ $contact['phone'] }}">{{ $contact['phone'] }}</a></p>
          @endif
          @if (! empty($contact['whatsapp']))
            <p>WhatsApp: {{ $contact['whatsapp'] }}</p>
          @endif
        </section>
      </main>
      <footer>
        <nav aria-label="Legal and support">
          <a href="{{ url('/about') }}">About</a>
          <a href="{{ url('/contact') }}">Contact</a>
          <a href="{{ url('/faq') }}">FAQ</a>
          <a href="{{ url('/shipping-policy') }}">Shipping Policy</a>
          <a href="{{ url('/refund-policy') }}">Refund Policy</a>
          <a href="{{ url('/privacy-policy') }}">Privacy Policy</a>
          <a href="{{ url('/terms') }}">Terms &amp; Conditions</a>
        </nav>
      </footer>
      </div>
    </div>
  </body>
</html>
