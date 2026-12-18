import type { LogicAction, Node, Screen } from '@dhoop/schema';
import type { FullAppTemplate, PaletteColors } from './commerceApp';

export function buildMiniCommerceTemplate(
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
      extra: Partial<Pick<Node, 'bindings' | 'visibilityCondition' | 'actions' | 'conditionalBehaviors'>> = {},
    ): Node => ({
      id: `${screenId}-n${seq++}`,
      type,
      props,
      style,
      children,
      ...extra,
    });

    const text = (value: string, style: Record<string, unknown> = {}, extra: Partial<Pick<Node, 'bindings'>> = {}) =>
      node('Text', { text: value }, { color: ink, ...style }, [], extra);

    const subtext = (value: string, style: Record<string, unknown> = {}, extra: Partial<Pick<Node, 'bindings'>> = {}) =>
      node('Text', { text: value }, { color: muted, fontSize: 12, ...style }, [], extra);

    const surface = (
      children: Node[],
      style: Record<string, unknown> = {},
      extra: Partial<Pick<Node, 'visibilityCondition'>> = {},
    ) =>
      node(
        'View',
        {},
        {
          backgroundColor: card,
          borderRadius: 14,
          padding: 14,
          gap: 8,
          borderWidth: 1,
          borderColor: border,
          shadowColor: '#0f172a',
          shadowOpacity: 0.06,
          shadowRadius: 8,
          elevation: 2,
          ...style,
        },
        children,
        extra,
      );

    const row = (children: Node[], style: Record<string, unknown> = {}) =>
      node('View', {}, { flexDirection: 'row', alignItems: 'center', gap: 10, ...style }, children);

    const btn = (
      title: string,
      navigateTo?: string,
      style: Record<string, unknown> = {},
      actions?: LogicAction[],
      extra: Partial<Pick<Node, 'visibilityCondition' | 'conditionalBehaviors'>> = {},
    ) =>
      node(
        'Button',
        { title, color: accent, ...(navigateTo ? { navigateTo } : {}) },
        style,
        [],
        { ...(actions ? { actions } : {}), ...extra },
      );

    const secondaryBtn = (title: string, navigateTo?: string, style: Record<string, unknown> = {}, actions?: LogicAction[]) =>
      node(
        'Button',
        { title, color: border, ...(navigateTo ? { navigateTo } : {}) },
        style,
        [],
        { ...(actions ? { actions } : {}) },
      );

    const bottomNav = (active: 'home' | 'product' | 'cart' | 'orders') =>
      node(
        'View',
        {},
        {
          flexDirection: 'row',
          justifyContent: 'space-around',
          alignItems: 'center',
          backgroundColor: card,
          borderTopWidth: 1,
          borderColor: border,
          paddingVertical: 10,
          paddingHorizontal: 8,
          zIndex: 20,
          width: '100%',
        },
        [
          node('Icon', { name: 'home', size: 22, color: active === 'home' ? accent : muted, navigateTo: 'ml-home' }, {}),
          node('Icon', { name: 'search', size: 22, color: active === 'product' ? accent : muted, navigateTo: 'ml-product' }, {}),
          node('Icon', { name: 'cart', size: 22, color: active === 'cart' ? accent : muted, navigateTo: 'ml-cart' }, {}),
          node('Icon', { name: 'user', size: 22, color: active === 'orders' ? accent : muted, navigateTo: 'ml-orders' }, {}),
        ],
      );

    const scrollableScreen = (name: string, scrollChildren: Node[], footer?: Node): Screen => ({
      id: screenId,
      name,
      root: node(
        'View',
        {},
        { flex: 1, height: '100%', flexDirection: 'column', backgroundColor: bg, overflow: 'hidden' },
        [
          node(
            'ScrollView',
            { showsIndicators: false },
            { flex: 1, minHeight: 0, overflow: 'scroll', backgroundColor: bg },
            scrollChildren,
          ),
          ...(footer ? [footer] : []),
        ],
      ),
    });

    return { node, text, subtext, surface, row, btn, secondaryBtn, bottomNav, scrollableScreen };
  };

  // 1. Store Home (Live FakeStore API Catalog)
  const home = (() => {
    const s = makeFactory('ml-home');
    return s.scrollableScreen(
      'Store',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.text('MarketLite', { fontSize: 24, fontWeight: 'bold', flex: 1 }),
            s.node('Badge', { text: 'Cart: {{var:cartCount}}', variant: 'primary' }, {}),
          ]),
          s.subtext('Live products loaded from FakeStore API on screen load.'),
          s.row([
            s.btn('Refresh Catalog', undefined, { flex: 1 }, [
              { id: 'ml-refresh-btn', type: 'apiRequest', trigger: 'onPress', requestId: 'ml-products-api' },
            ]),
            s.secondaryBtn('Featured Item', 'ml-product', { flex: 1 }),
          ]),
          s.node(
            'Repeater',
            { requestId: 'ml-products-api', path: '$', emptyText: 'Loading products from FakeStore API...' },
            { gap: 10 },
            [
              s.surface([
                s.row([
                  s.node(
                    'Image',
                    { source: '{{item.image}}', accessibilityLabel: '{{item.title}}', resizeMode: 'contain', navigateTo: 'ml-product' },
                    { width: 64, height: 64, borderRadius: 8, backgroundColor: '#ffffff' },
                  ),
                  s.node('View', {}, { flex: 1, gap: 4 }, [
                    s.text('{{item.title}}', { fontSize: 13, fontWeight: '600' }),
                    s.subtext('{{item.category}} · ${{item.price}}'),
                  ]),
                ]),
              ]),
            ],
          ),
        ]),
      ],
      s.bottomNav('home'),
    );
  })();

  // 2. Product Detail (API-bound + Like & Add to Cart logic)
  const product = (() => {
    const s = makeFactory('ml-product');
    return s.scrollableScreen(
      'Product',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.node('Icon', { name: 'chevron-left', size: 22, color: ink, navigateTo: 'ml-home' }, {}),
            s.text('Product Detail', { fontSize: 20, fontWeight: 'bold', flex: 1 }),
            s.node(
              'Icon',
              { name: 'heart', size: 22, color: ink, activeColor: '#ef4444', activeVariableId: 'isWishlisted' },
              {},
              [],
              {
                actions: [
                  { id: 'ml-wish-toggle', type: 'toggleVariable', trigger: 'onPress', variableId: 'isWishlisted' },
                ],
              },
            ),
          ]),
          s.surface([
            s.node(
              'Image',
              { source: 'https://fakestoreapi.com/img/81fPKd-2AYL._AC_SL1500_.jpg', accessibilityLabel: 'Product photo', resizeMode: 'contain' },
              { width: '100%', height: 220, borderRadius: 12, backgroundColor: '#ffffff' },
              [],
              { bindings: { source: { requestId: 'ml-product-api', path: '$.image' } } },
            ),
            s.text('Fjallraven Foldsack No. 1 Backpack', { fontSize: 17, fontWeight: 'bold' }, {
              bindings: { text: { requestId: 'ml-product-api', path: '$.title' } },
            }),
            s.text('$110', { fontSize: 18, fontWeight: 'bold', color: accent }, {
              bindings: { text: { requestId: 'ml-product-api', path: '$.price' } },
            }),
            s.subtext('Your perfect pack for everyday use and walks in the forest.', {}, {
              bindings: { text: { requestId: 'ml-product-api', path: '$.description' } },
            }),
          ]),
          s.btn('Add to Cart ($110)', undefined, {}, [
            { id: 'ml-add-count', type: 'incrementVariable', trigger: 'onPress', variableId: 'cartCount', value: 1 },
            { id: 'ml-add-total', type: 'incrementVariable', trigger: 'onPress', variableId: 'cartTotal', value: 110 },
            { id: 'ml-add-toast', type: 'showMessage', trigger: 'onPress', message: 'Added to cart!' },
          ]),
          s.secondaryBtn('Go to Cart ({{var:cartCount}})', 'ml-cart'),
        ]),
      ],
      s.bottomNav('product'),
    );
  })();

  // 3. Cart (Live Quantities, Totals & Conditional Checkout)
  const cart = (() => {
    const s = makeFactory('ml-cart');
    return s.scrollableScreen(
      'Cart',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.text('Your Cart', { fontSize: 22, fontWeight: 'bold' }),
          s.surface([
            s.text('Items in cart: {{var:cartCount}}', { fontSize: 15, fontWeight: '600' }),
            s.text('Total: ${{var:cartTotal}}', { fontSize: 18, fontWeight: 'bold', color: accent }),
            s.row([
              s.node(
                'Button',
                { title: '- 1', color: border },
                { flex: 1 },
                [],
                {
                  conditionalBehaviors: [
                    {
                      id: 'ml-cart-dec-guard',
                      condition: { variableId: 'cartCount', operator: 'greaterThan', value: '0' },
                      actions: [
                        { id: 'ml-cart-dec', type: 'decrementVariable', trigger: 'onPress', variableId: 'cartCount', value: 1 },
                        { id: 'ml-cart-dec-amt', type: 'decrementVariable', trigger: 'onPress', variableId: 'cartTotal', value: 110 },
                      ],
                    },
                  ],
                },
              ),
              s.btn('+ 1', undefined, { flex: 1 }, [
                { id: 'ml-cart-inc', type: 'incrementVariable', trigger: 'onPress', variableId: 'cartCount', value: 1 },
                { id: 'ml-cart-inc-amt', type: 'incrementVariable', trigger: 'onPress', variableId: 'cartTotal', value: 110 },
              ]),
            ]),
          ]),
          s.btn(
            'Proceed to Checkout',
            'ml-checkout',
            {},
            undefined,
            { visibilityCondition: { variableId: 'cartCount', operator: 'greaterThan', value: '0' } },
          ),
          s.surface(
            [
              s.text('Your cart is empty', { fontSize: 15, fontWeight: '600' }),
              s.subtext('Add an item from the store to unlock checkout.'),
              s.btn('Browse Products', 'ml-home'),
            ],
            {},
            { visibilityCondition: { variableId: 'cartCount', operator: 'equals', value: '0' } },
          ),
        ]),
      ],
      s.bottomNav('cart'),
    );
  })();

  // 4. Checkout (Validated Inputs + POST Order API)
  const checkout = (() => {
    const s = makeFactory('ml-checkout');
    return s.scrollableScreen(
      'Checkout',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.node('Icon', { name: 'chevron-left', size: 22, color: ink, navigateTo: 'ml-cart' }, {}),
            s.text('Checkout', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
          ]),
          s.surface([
            s.text('Shipping Details', { fontSize: 14, fontWeight: 'bold' }),
            s.node('TextInput', { placeholder: 'Full name', required: true, minLength: 2 }, { backgroundColor: bg, color: ink, borderWidth: 1, borderColor: border, borderRadius: 10, padding: 10 }),
            s.node('TextInput', { placeholder: 'Email address', required: true, pattern: '^[^@]+@[^@]+\\.[^@]+$' }, { backgroundColor: bg, color: ink, borderWidth: 1, borderColor: border, borderRadius: 10, padding: 10 }),
            s.node('Select', { placeholder: 'Payment Method', options: 'Card, UPI, Cash on Delivery', selected: 'Card' }, {}),
            s.node('Checkbox', { label: 'Save shipping details', checked: true, color: accent }, {}),
          ]),
          s.surface([
            s.text('Order Summary', { fontSize: 14, fontWeight: 'bold' }),
            s.subtext('{{var:cartCount}} items · Total ${{var:cartTotal}}'),
          ]),
          s.btn('Place Order', undefined, {}, [
            { id: 'ml-place-order', type: 'apiRequest', trigger: 'onPress', requestId: 'ml-order-api', screenId: 'ml-orders', message: 'Order failed, please try again.' },
            { id: 'ml-inc-orders', type: 'incrementVariable', trigger: 'onPress', variableId: 'orderCount', value: 1 },
            { id: 'ml-reset-cart', type: 'setVariable', trigger: 'onPress', variableId: 'cartCount', value: 0 },
            { id: 'ml-reset-total', type: 'setVariable', trigger: 'onPress', variableId: 'cartTotal', value: 0 },
          ]),
        ]),
      ],
      s.bottomNav('cart'),
    );
  })();

  // 5. Orders (API-backed Order History)
  const orders = (() => {
    const s = makeFactory('ml-orders');
    return s.scrollableScreen(
      'Orders',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.text('Orders ({{var:orderCount}})', { fontSize: 22, fontWeight: 'bold' }),
          s.subtext('Past orders fetched from FakeStore API.'),
          s.node(
            'Repeater',
            { requestId: 'ml-orders-api', path: '$', emptyText: 'Loading recent orders...' },
            { gap: 10 },
            [
              s.surface([
                s.text('Order #{{item.id}}', { fontSize: 14, fontWeight: 'bold' }),
                s.subtext('Date: {{item.date}}'),
              ]),
            ],
          ),
          s.btn('Continue Shopping', 'ml-home'),
        ]),
      ],
      s.bottomNav('orders'),
    );
  })();

  const screens: Screen[] = [home, product, cart, checkout, orders];

  return {
    name: 'MarketLite App',
    theme: themeMode,
    metadata: {
      description: '5-screen API-powered e-commerce template using FakeStore API with live product repeater, cart counters, validated checkout, and order history.',
      versionName: '1.0.0',
      versionCode: 1,
      packageName: 'com.dhoop.marketlite',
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
        heading: { fontSize: 22, fontWeight: 'bold' },
        body: { fontSize: 14, fontWeight: 'normal' },
      },
    },
    variables: [
      { id: 'cartCount', name: 'Cart Count', scope: 'app', valueType: 'number', initialValue: 1 },
      { id: 'cartTotal', name: 'Cart Total', scope: 'app', valueType: 'number', initialValue: 110 },
      { id: 'orderCount', name: 'Order Count', scope: 'user', valueType: 'number', initialValue: 1 },
      { id: 'isWishlisted', name: 'Wishlisted', scope: 'app', valueType: 'boolean', initialValue: false },
    ],
    navigation: {
      mode: 'stack',
      initialScreenId: 'ml-home',
      routes: screens.map((scr) => ({
        screenId: scr.id,
        path: `/${scr.id.replace('ml-', '')}`,
        protected: scr.id === 'ml-checkout' || scr.id === 'ml-orders',
      })),
      deepLinks: {
        'ml-product': 'marketlite://product/1',
        'ml-cart': 'marketlite://cart',
      },
    },
    apiRequests: [
      {
        id: 'ml-products-api',
        name: 'Fetch Store Products',
        method: 'GET',
        url: 'https://fakestoreapi.com/products?limit=6',
        headers: {},
        screenId: 'ml-home',
        trigger: 'screenLoad',
      },
      {
        id: 'ml-product-api',
        name: 'Fetch Product Detail',
        method: 'GET',
        url: 'https://fakestoreapi.com/products/1',
        headers: {},
        screenId: 'ml-product',
        trigger: 'screenLoad',
      },
      {
        id: 'ml-order-api',
        name: 'Submit Order',
        method: 'POST',
        url: 'https://fakestoreapi.com/carts',
        headers: { 'Content-Type': 'application/json' },
        body: '{"userId":1,"products":[{"productId":1,"quantity":1}]}',
        screenId: 'ml-checkout',
        trigger: 'manual',
      },
      {
        id: 'ml-orders-api',
        name: 'Fetch Order History',
        method: 'GET',
        url: 'https://fakestoreapi.com/carts/user/1',
        headers: {},
        screenId: 'ml-orders',
        trigger: 'screenLoad',
      },
    ],
    screens,
  };
}
