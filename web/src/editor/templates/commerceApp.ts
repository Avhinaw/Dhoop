import type { Node, Project, Screen } from '@dhoop/schema';

export type PaletteColors = readonly [bg: string, card: string, ink: string, accent: string];

export interface FullAppTemplate {
  name: string;
  theme: 'light' | 'dark';
  metadata: NonNullable<Project['metadata']>;
  designTokens: NonNullable<Project['designTokens']>;
  variables: NonNullable<Project['variables']>;
  navigation: NonNullable<Project['navigation']>;
  apiRequests: NonNullable<Project['apiRequests']>;
  screens: Screen[];
}

export function buildCommerceTemplate(
  colors: PaletteColors,
  themeMode: 'light' | 'dark' = 'light',
): FullAppTemplate {
  const [bg, card, ink, accent] = colors;
  const muted = themeMode === 'dark' ? '#a1a1aa' : '#64748b';
  const border = themeMode === 'dark' ? '#2e3148' : '#e2e8f0';

  const makeFactory = (screenId: string) => {
    let seq = 0;
    const node = (
      type: string,
      props: Record<string, unknown>,
      style: Record<string, unknown>,
      children: Node[] = [],
    ): Node => ({
      id: `${screenId}-n${seq++}`,
      type,
      props,
      style,
      children,
    });

    const text = (value: string, style: Record<string, unknown> = {}) =>
      node('Text', { text: value }, { color: ink, ...style });

    const subtext = (value: string, style: Record<string, unknown> = {}) =>
      node('Text', { text: value }, { color: muted, fontSize: 13, ...style });

    const surface = (children: Node[], style: Record<string, unknown> = {}) =>
      node(
        'View',
        {},
        {
          backgroundColor: card,
          borderRadius: 16,
          padding: 16,
          gap: 8,
          borderWidth: 1,
          borderColor: border,
          ...style,
        },
        children,
      );

    const btn = (title: string, navigateTo?: string, style: Record<string, unknown> = {}) =>
      node(
        'Button',
        { title, color: accent, ...(navigateTo ? { navigateTo } : {}) },
        style,
      );

    const secondaryBtn = (title: string, navigateTo?: string) =>
      node(
        'Button',
        { title, color: border, ...(navigateTo ? { navigateTo } : {}) },
        {},
      );

    const input = (placeholder: string) =>
      node(
        'TextInput',
        { placeholder },
        {
          backgroundColor: bg,
          color: ink,
          borderWidth: 1,
          borderColor: border,
          borderRadius: 12,
          padding: 12,
          fontSize: 14,
        },
      );

    const bottomNav = (active: 'home' | 'catalog' | 'cart' | 'profile') =>
      node(
        'View',
        {},
        {
          flexDirection: 'row',
          justifyContent: 'space-between',
          backgroundColor: card,
          borderWidth: 1,
          borderColor: border,
          padding: 10,
          borderRadius: 16,
          gap: 6,
        },
        [
          node('Button', { title: 'Home', color: active === 'home' ? accent : border, navigateTo: 'shop-home' }, { flex: 1 }),
          node('Button', { title: 'Catalog', color: active === 'catalog' ? accent : border, navigateTo: 'shop-catalog' }, { flex: 1 }),
          node('Button', { title: 'Cart', color: active === 'cart' ? accent : border, navigateTo: 'shop-cart' }, { flex: 1 }),
          node('Button', { title: 'Profile', color: active === 'profile' ? accent : border, navigateTo: 'shop-settings' }, { flex: 1 }),
        ],
      );

    const screen = (name: string, children: Node[]): Screen => ({
      id: screenId,
      name,
      root: node(
        'View',
        {},
        { flex: 1, backgroundColor: bg, padding: 20, gap: 14 },
        children,
      ),
    });

    return { node, text, subtext, surface, btn, secondaryBtn, input, bottomNav, screen };
  };

  // 1. Welcome / Onboarding
  const welcome = (() => {
    const s = makeFactory('shop-welcome');
    return s.screen('Welcome', [
      s.text('ShopWave', { fontSize: 32, fontWeight: 'bold' }),
      s.subtext('Curated everyday essentials, delivered fast to your door.'),
      s.surface([
        s.text('Fresh drops every week', { fontSize: 16, fontWeight: '600' }),
        s.subtext('Explore apparel, tech accessories, and home goods from independent makers.'),
      ]),
      s.surface([
        s.text('Express 2-day delivery', { fontSize: 16, fontWeight: '600' }),
        s.subtext('Live order tracking and hassle-free 30-day returns.'),
      ]),
      s.btn('Sign In to Continue', 'shop-login'),
      s.secondaryBtn('Browse as Guest', 'shop-home'),
    ]);
  })();

  // 2. Sign In
  const login = (() => {
    const s = makeFactory('shop-login');
    return s.screen('Sign In', [
      s.text('Welcome back', { fontSize: 26, fontWeight: 'bold' }),
      s.subtext('Sign in to access your saved cart and order history.'),
      s.surface([
        s.text('Email', { fontSize: 13, fontWeight: '600' }),
        s.input('you@example.com'),
        s.text('Password', { fontSize: 13, fontWeight: '600' }),
        s.input('••••••••'),
        s.btn('Sign In', 'shop-home'),
      ]),
      s.secondaryBtn('Create New Account', 'shop-signup'),
    ]);
  })();

  // 3. Create Account
  const signup = (() => {
    const s = makeFactory('shop-signup');
    return s.screen('Sign Up', [
      s.text('Create account', { fontSize: 26, fontWeight: 'bold' }),
      s.subtext('Join ShopWave for member-only pricing and early drops.'),
      s.surface([
        s.input('Full name'),
        s.input('Email address'),
        s.input('Create password'),
        s.node('Switch', { value: true, label: 'Send me order updates & offers' }, {}),
        s.btn('Create Account', 'shop-home'),
      ]),
      s.secondaryBtn('Already have an account? Sign In', 'shop-login'),
    ]);
  })();

  // 4. Home / Discover
  const home = (() => {
    const s = makeFactory('shop-home');
    return s.screen('Home', [
      s.text('Discover', { fontSize: 28, fontWeight: 'bold' }),
      s.input('Search sneakers, jackets, desk gear...'),
      s.surface([
        s.text('Autumn Collection · 20% Off', { fontSize: 18, fontWeight: 'bold' }),
        s.subtext('Limited-edition essentials crafted for daily comfort.'),
        s.btn('Explore Catalog', 'shop-catalog'),
      ]),
      s.surface([
        s.text('Aero Knit Runner', { fontSize: 16, fontWeight: '600' }),
        s.subtext('$128 · 4.9 ★ (214 reviews)'),
        s.btn('View Product', 'shop-product'),
      ]),
      s.bottomNav('home'),
    ]);
  })();

  // 5. Catalog
  const catalog = (() => {
    const s = makeFactory('shop-catalog');
    return s.screen('Catalog', [
      s.text('Catalog', { fontSize: 26, fontWeight: 'bold' }),
      s.btn('Search & Filters', 'shop-search'),
      s.surface([
        s.text('Browse by Category', { fontSize: 15, fontWeight: '600' }),
        s.node(
          'SectionList',
          {
            sections:
              'Footwear: Aero Knit Runner, Trail Boot, Canvas Low\nApparel: Merino Crewneck, Rain Shell, Utility Pant\nAccessories: Everyday Pack, Ceramic Mug',
          },
          {},
        ),
      ]),
      s.btn('Open Featured Item', 'shop-product'),
      s.bottomNav('catalog'),
    ]);
  })();

  // 6. Search & Filters
  const search = (() => {
    const s = makeFactory('shop-search');
    return s.screen('Search & Filters', [
      s.text('Search & Filters', { fontSize: 24, fontWeight: 'bold' }),
      s.input('Type a keyword or brand...'),
      s.surface([
        s.text('Filter Options', { fontSize: 15, fontWeight: '600' }),
        s.node('Switch', { value: true, label: 'In stock only' }, {}),
        s.node('Switch', { value: false, label: 'On sale' }, {}),
        s.node('Switch', { value: true, label: 'Free express shipping' }, {}),
      ]),
      s.surface([
        s.text('Recent Searches', { fontSize: 14, fontWeight: '600' }),
        s.node('FlatList', { items: 'Aero Knit Runner\nMerino Crewneck\nEveryday Pack' }, {}),
      ]),
      s.btn('Apply Filters', 'shop-catalog'),
    ]);
  })();

  // 7. Product Detail
  const product = (() => {
    const s = makeFactory('shop-product');
    return s.screen('Product Detail', [
      s.text('Aero Knit Runner', { fontSize: 26, fontWeight: 'bold' }),
      s.surface([
        s.node(
          'Image',
          {},
          { width: '100%', height: 150, borderRadius: 12, backgroundColor: border },
        ),
        s.text('$128.00 · In Stock', { fontSize: 18, fontWeight: 'bold' }),
        s.subtext('Breathable engineered knit upper with responsive dual-density cushioning.'),
      ]),
      s.surface([
        s.text('4.9 ★ · 214 Verified Reviews', { fontSize: 14, fontWeight: '600' }),
        s.secondaryBtn('Read Customer Reviews', 'shop-reviews'),
      ]),
      s.btn('Add to Cart', 'shop-cart'),
      s.secondaryBtn('Back to Home', 'shop-home'),
    ]);
  })();

  // 8. Reviews
  const reviews = (() => {
    const s = makeFactory('shop-reviews');
    return s.screen('Reviews', [
      s.text('Reviews (214)', { fontSize: 24, fontWeight: 'bold' }),
      s.surface([
        s.text('4.9 out of 5 ★', { fontSize: 20, fontWeight: 'bold' }),
        s.subtext('98% of buyers recommend this product.'),
      ]),
      s.surface([
        s.text('Maya R. · ★★★★★', { fontSize: 14, fontWeight: '600' }),
        s.subtext('"Super lightweight and comfortable right out of the box."'),
      ]),
      s.surface([
        s.text('Write a review', { fontSize: 14, fontWeight: '600' }),
        s.input('Share your experience...'),
        s.btn('Submit Review', 'shop-product'),
      ]),
      s.secondaryBtn('Back to Product', 'shop-product'),
    ]);
  })();

  // 9. Shopping Cart
  const cart = (() => {
    const s = makeFactory('shop-cart');
    return s.screen('Cart', [
      s.text('Your Cart', { fontSize: 26, fontWeight: 'bold' }),
      s.surface([
        s.text('Aero Knit Runner (Size 10)', { fontSize: 15, fontWeight: '600' }),
        s.subtext('Qty: 1 · $128.00'),
      ]),
      s.surface([
        s.input('Promo code (e.g. WAVE20)'),
        s.text('Subtotal: $128.00 · Shipping: Free', { fontSize: 14, fontWeight: '600' }),
        s.text('Total: $128.00', { fontSize: 18, fontWeight: 'bold' }),
      ]),
      s.btn('Proceed to Checkout', 'shop-checkout'),
      s.bottomNav('cart'),
    ]);
  })();

  // 10. Checkout
  const checkout = (() => {
    const s = makeFactory('shop-checkout');
    return s.screen('Checkout', [
      s.text('Checkout', { fontSize: 26, fontWeight: 'bold' }),
      s.surface([
        s.text('Shipping Address', { fontSize: 15, fontWeight: '600' }),
        s.input('Street address'),
        s.input('City & Postal Code'),
      ]),
      s.surface([
        s.text('Delivery & Payment', { fontSize: 15, fontWeight: '600' }),
        s.node('Switch', { value: true, label: 'Express 2-day delivery (Free)' }, {}),
        s.subtext('Paying with Visa •••• 4242'),
      ]),
      s.btn('Place Order · $128.00', 'shop-orders'),
      s.secondaryBtn('Back to Cart', 'shop-cart'),
    ]);
  })();

  // 11. Orders & Tracking
  const orders = (() => {
    const s = makeFactory('shop-orders');
    return s.screen('Orders', [
      s.text('Orders & Tracking', { fontSize: 26, fontWeight: 'bold' }),
      s.node(
        'Alert',
        {
          title: 'Order #SW-9042 Confirmed',
          message: 'Preparing for dispatch. Estimated arrival in 2 days.',
          severity: 'success',
        },
        {},
      ),
      s.surface([
        s.text('Live Shipment Status', { fontSize: 15, fontWeight: '600' }),
        s.node('ActivityIndicator', { animating: true, size: 'small', color: accent }, {}),
        s.subtext('Packed at fulfillment hub'),
      ]),
      s.surface([
        s.text('Past Orders', { fontSize: 15, fontWeight: '600' }),
        s.node('FlatList', { items: '#SW-8810 · Everyday Pack · Delivered\n#SW-8604 · Merino Crewneck · Delivered' }, {}),
      ]),
      s.btn('Continue Shopping', 'shop-home'),
    ]);
  })();

  // 12. Profile & Settings
  const settings = (() => {
    const s = makeFactory('shop-settings');
    return s.screen('Profile', [
      s.text('Profile & Settings', { fontSize: 26, fontWeight: 'bold' }),
      s.surface([
        s.text('Sam Rivera', { fontSize: 18, fontWeight: 'bold' }),
        s.subtext('sam.rivera@example.com · Gold Member'),
      ]),
      s.surface([
        s.text('Preferences', { fontSize: 15, fontWeight: '600' }),
        s.node('Switch', { value: true, label: 'Order & delivery notifications' }, {}),
        s.node('Switch', { value: themeMode === 'dark', label: 'Dark appearance' }, {}),
      ]),
      s.btn('View My Orders', 'shop-orders'),
      s.secondaryBtn('Sign Out', 'shop-login'),
      s.bottomNav('profile'),
    ]);
  })();

  const screens: Screen[] = [
    welcome,
    login,
    signup,
    home,
    catalog,
    search,
    product,
    reviews,
    cart,
    checkout,
    orders,
    settings,
  ];

  return {
    name: 'ShopWave App',
    theme: themeMode,
    metadata: {
      description: 'Full-featured 12-screen mobile commerce app template with onboarding, catalog, cart, checkout, and order tracking.',
      versionName: '1.0.0',
      versionCode: 1,
      packageName: 'com.dhoop.shopwave',
    },
    designTokens: {
      colors: {
        background: bg,
        surface: card,
        text: ink,
        accent,
        muted,
        border,
      },
      spacing: { xs: 4, sm: 8, md: 16, lg: 24 },
      radii: { sm: 8, md: 12, lg: 16 },
      typography: {
        heading: { fontSize: 26, fontWeight: 'bold' },
        body: { fontSize: 14, fontWeight: 'normal' },
      },
    },
    variables: [
      { id: 'cartCount', name: 'Cart Count', scope: 'app', valueType: 'number', initialValue: 1 },
      { id: 'promoCode', name: 'Promo Code', scope: 'temporary', valueType: 'string', initialValue: '' },
      { id: 'userEmail', name: 'User Email', scope: 'user', valueType: 'string', initialValue: 'sam.rivera@example.com' },
    ],
    navigation: {
      mode: 'stack',
      initialScreenId: 'shop-welcome',
      routes: screens.map((scr) => ({
        screenId: scr.id,
        path: `/${scr.id.replace('shop-', '')}`,
        protected: scr.id === 'shop-checkout' || scr.id === 'shop-orders',
      })),
      deepLinks: {
        'shop-product': 'shopwave://product/aero-knit-runner',
        'shop-cart': 'shopwave://cart',
      },
    },
    apiRequests: [
      {
        id: 'shop-catalog-api',
        name: 'Fetch Featured Products',
        method: 'GET',
        url: 'https://fakestoreapi.com/products?limit=5',
        headers: {},
        screenId: 'shop-home',
        trigger: 'manual',
      },
    ],
    screens,
  };
}
