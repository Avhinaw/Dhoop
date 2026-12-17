import type { ConditionalBehavior, LogicAction, Node, NodeAnimation, Screen } from '@dhoop/schema';
import type { FullAppTemplate, PaletteColors } from './commerceApp';

const IG_GRADIENT_START = '#f58529';
const IG_GRADIENT_END = '#dd2a7b';
const IG_PURPLE = '#8134af';

const PHOTOS = {
  mountain: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
  workspace: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80',
  coffee: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80',
  city: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=800&q=80',
  beach: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
  camera: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80',
  studio: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80',
  food: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
};

type IconName =
  | 'sparkles'
  | 'home'
  | 'search'
  | 'heart'
  | 'star'
  | 'cart'
  | 'user'
  | 'bell'
  | 'settings'
  | 'check'
  | 'plus'
  | 'arrow-right'
  | 'comment'
  | 'bookmark'
  | 'share'
  | 'camera'
  | 'play'
  | 'pause'
  | 'more-horizontal'
  | 'chevron-left'
  | 'close'
  | 'lock'
  | 'edit'
  | 'trash';

const anim = (
  preset: NodeAnimation['preset'],
  trigger: NodeAnimation['trigger'] = 'onLoad',
  duration = 320,
  delay = 0,
): NodeAnimation => ({
  preset,
  trigger,
  duration,
  delay,
  repeat: 0,
  easing: 'easeOut',
});

export function buildSocialTemplate(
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
      extra: Partial<Pick<Node, 'animation' | 'actions' | 'conditionalBehaviors' | 'visibilityCondition'>> = {},
    ): Node => ({
      id: `${screenId}-n${seq++}`,
      type,
      props,
      style,
      children,
      ...extra,
    });

    const text = (value: string, style: Record<string, unknown> = {}) =>
      node('Text', { text: value }, { color: ink, ...style });

    const subtext = (value: string, style: Record<string, unknown> = {}) =>
      node('Text', { text: value }, { color: muted, fontSize: 12, ...style });

    const surface = (
      children: Node[],
      style: Record<string, unknown> = {},
      extra: Partial<Pick<Node, 'animation' | 'actions' | 'conditionalBehaviors' | 'visibilityCondition'>> = {},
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
          ...style,
        },
        children,
        extra,
      );

    const row = (children: Node[], style: Record<string, unknown> = {}) =>
      node(
        'View',
        {},
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          ...style,
        },
        children,
      );

    const btn = (
      title: string,
      navigateTo?: string,
      style: Record<string, unknown> = {},
      actions?: LogicAction[],
      conditionalBehaviors?: ConditionalBehavior[],
    ) =>
      node(
        'Button',
        { title, color: accent, ...(navigateTo ? { navigateTo } : {}) },
        style,
        [],
        {
          ...(actions ? { actions } : {}),
          ...(conditionalBehaviors ? { conditionalBehaviors } : {}),
        },
      );

    const secondaryBtn = (title: string, navigateTo?: string, style: Record<string, unknown> = {}) =>
      node(
        'Button',
        { title, color: border, ...(navigateTo ? { navigateTo } : {}) },
        style,
      );

    const input = (placeholder: string, multiline = false) =>
      node(
        'TextInput',
        { placeholder, ...(multiline ? { multiline: true } : {}) },
        {
          backgroundColor: card,
          color: ink,
          borderWidth: 1,
          borderColor: border,
          borderRadius: 12,
          padding: 10,
          fontSize: 13,
          ...(multiline ? { height: 84 } : {}),
        },
      );

    const divider = () => node('Divider', { color: border, thickness: 1 }, { marginVertical: 4 });

    const icon = (
      name: IconName,
      size = 24,
      color = ink,
      navigateTo?: string,
      extra: Partial<Pick<Node, 'animation' | 'actions' | 'conditionalBehaviors'>> = {},
    ) =>
      node(
        'Icon',
        { name, size, color, ...(navigateTo ? { navigateTo } : {}) },
        {},
        [],
        extra,
      );

    const storyItem = (
      handle: string,
      initials: string,
      avatarBg: string,
      photoUrl: string,
      isOwn = false,
    ) =>
      node(
        'Pressable',
        { title: handle, navigateTo: isOwn ? 'ig-create' : 'ig-story' },
        {
          backgroundColor: 'transparent',
          padding: 0,
          alignItems: 'center',
          marginRight: 14,
          width: 68,
        },
        [
          isOwn
            ? node('View', {}, { position: 'relative', width: 62, height: 62, alignItems: 'center', justifyContent: 'center' }, [
                node('Avatar', { initials, size: 58, backgroundColor: avatarBg, source: photoUrl }, {}),
                node(
                  'View',
                  {},
                  {
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    width: 20,
                    height: 20,
                    borderRadius: 10,
                    backgroundColor: '#0095f6',
                    borderWidth: 2,
                    borderColor: bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  [icon('plus', 12, '#ffffff')],
                ),
              ])
            : node(
                'LinearGradient',
                { startColor: IG_GRADIENT_START, endColor: IG_GRADIENT_END, direction: 'diagonal' },
                { padding: 2.5, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
                [
                  node(
                    'View',
                    {},
                    { backgroundColor: bg, padding: 2, borderRadius: 999 },
                    [node('Avatar', { initials, size: 54, backgroundColor: avatarBg, source: photoUrl }, {})],
                  ),
                ],
              ),
          text(handle, { fontSize: 11, marginTop: 4, color: isOwn ? muted : ink, textAlign: 'center' }),
        ],
        { animation: anim('scale', 'onPress', 200) },
      );

    const feedPost = (
      postKey: string,
      handle: string,
      initials: string,
      avatarBg: string,
      avatarPhoto: string,
      imageUrl: string,
      imageLabel: string,
      likesPrefix: string,
      caption: string,
      timeAgo: string,
      overlayBadge?: string,
    ) => {
      const likedVar = `${postKey}Liked`;
      const likesVar = `${postKey}Likes`;
      const savedVar = `${postKey}Saved`;
      return node(
        'View',
        {},
        { marginBottom: 8 },
        [
          row(
            [
              row([
                node('Avatar', { initials, size: 32, backgroundColor: avatarBg, source: avatarPhoto }, {}),
                text(handle, { fontSize: 14, fontWeight: '600' }),
              ]),
              icon('more-horizontal', 20, ink, undefined, {
                actions: [
                  {
                    id: `${screenId}-${postKey}-open-sheet`,
                    type: 'setVisibility',
                    trigger: 'onPress',
                    targetNodeId: 'ig-post-options',
                    visible: true,
                  },
                ],
              }),
            ],
            { justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10 },
          ),
          node('View', {}, { position: 'relative', width: '100%' }, [
            node(
              'Image',
              { source: imageUrl, accessibilityLabel: imageLabel, resizeMode: 'cover' },
              { width: '100%', aspectRatio: 1, maxWidth: '100%', overflow: 'hidden' },
            ),
            ...(overlayBadge
              ? [
                  node(
                    'View',
                    {},
                    {
                      position: 'absolute',
                      bottom: 12,
                      left: 12,
                      backgroundColor: 'rgba(0,0,0,0.7)',
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                    },
                    [
                      icon('heart', 12, '#ffffff'),
                      node('Text', { text: overlayBadge }, { color: '#ffffff', fontSize: 12, fontWeight: '600' }),
                    ],
                  ),
                ]
              : []),
          ]),
          row(
            [
              row(
                [
                  node(
                    'Icon',
                    { name: 'heart', size: 24, color: ink, activeColor: '#ef4444', activeVariableId: likedVar },
                    {},
                    [],
                    {
                      animation: anim('spring', 'onPress', 260),
                      actions: [
                        { id: `${postKey}-like-toggle`, type: 'toggleVariable', trigger: 'onPress', variableId: likedVar },
                      ],
                      conditionalBehaviors: [
                        {
                          id: `${postKey}-like-inc`,
                          condition: { variableId: likedVar, operator: 'notEquals', value: 'true' },
                          actions: [
                            { id: `${postKey}-like-up`, type: 'incrementVariable', trigger: 'onPress', variableId: likesVar, value: 1 },
                          ],
                        },
                        {
                          id: `${postKey}-like-dec`,
                          condition: { variableId: likedVar, operator: 'equals', value: 'true' },
                          actions: [
                            { id: `${postKey}-like-down`, type: 'decrementVariable', trigger: 'onPress', variableId: likesVar, value: 1 },
                          ],
                        },
                      ],
                    },
                  ),
                  icon('comment', 24, ink, 'ig-comments'),
                  icon('share', 24, ink, 'ig-messages'),
                ],
                { gap: 16 },
              ),
              node(
                'Icon',
                { name: 'bookmark', size: 24, color: ink, activeColor: accent, activeVariableId: savedVar },
                {},
                [],
                {
                  animation: anim('spring', 'onPress', 240),
                  actions: [
                    { id: `${postKey}-save-toggle`, type: 'toggleVariable', trigger: 'onPress', variableId: savedVar },
                  ],
                  conditionalBehaviors: [
                    {
                      id: `${postKey}-save-inc`,
                      condition: { variableId: savedVar, operator: 'notEquals', value: 'true' },
                      actions: [
                        { id: `${postKey}-save-up`, type: 'incrementVariable', trigger: 'onPress', variableId: 'savedCount', value: 1 },
                        { id: `${postKey}-save-msg`, type: 'showMessage', trigger: 'onPress', message: 'Saved to collection!' },
                      ],
                    },
                    {
                      id: `${postKey}-save-dec`,
                      condition: { variableId: savedVar, operator: 'equals', value: 'true' },
                      actions: [
                        { id: `${postKey}-save-down`, type: 'decrementVariable', trigger: 'onPress', variableId: 'savedCount', value: 1 },
                        { id: `${postKey}-unsave-msg`, type: 'showMessage', trigger: 'onPress', message: 'Removed from saved' },
                      ],
                    },
                  ],
                },
              ),
            ],
            { justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10 },
          ),
          node('View', {}, { gap: 4, paddingHorizontal: 12, paddingBottom: 8 }, [
            row(
              [
                node('Avatar', { initials: 'EL', size: 20, backgroundColor: '#ec4899', source: PHOTOS.beach }, {}),
                text(`${likesPrefix} {{var:${likesVar}}} others`, { fontSize: 13, fontWeight: '600' }),
              ],
              { gap: 6 },
            ),
            text(caption, { fontSize: 13, lineHeight: 18 }),
            subtext(timeAgo),
          ]),
        ],
        { animation: anim('fade', 'onLoad', 350) },
      );
    };

    const bottomNav = (active: 'feed' | 'explore' | 'create' | 'reels' | 'profile') =>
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
          icon('home', 24, active === 'feed' ? ink : muted, 'ig-feed'),
          icon('search', 24, active === 'explore' ? ink : muted, 'ig-explore'),
          node(
            'Pressable',
            { title: 'Create', navigateTo: 'ig-create' },
            {
              backgroundColor: 'transparent',
              borderWidth: 1.5,
              borderColor: active === 'create' ? ink : muted,
              borderRadius: 6,
              padding: 3,
              alignItems: 'center',
              justifyContent: 'center',
            },
            [icon('plus', 16, active === 'create' ? ink : muted)],
          ),
          icon('heart', 24, active === 'reels' ? ink : muted, 'ig-activity'),
          node(
            'Pressable',
            { title: 'Profile', navigateTo: 'ig-profile' },
            {
              backgroundColor: 'transparent',
              padding: 0,
              borderRadius: 999,
              borderWidth: active === 'profile' ? 2 : 0,
              borderColor: ink,
            },
            [node('Avatar', { initials: 'SR', size: 24, backgroundColor: accent, source: PHOTOS.camera }, {})],
          ),
        ],
      );

    const scrollableScreen = (name: string, scrollChildren: Node[], footer?: Node, extraOverlays: Node[] = []): Screen => ({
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
          ...extraOverlays,
          ...(footer ? [footer] : []),
        ],
      ),
    });

    const fixedScreen = (name: string, children: Node[]): Screen => ({
      id: screenId,
      name,
      root: node(
        'View',
        {},
        { flex: 1, flexDirection: 'column', backgroundColor: bg, padding: 16, gap: 12 },
        children,
      ),
    });

    return {
      node,
      text,
      subtext,
      surface,
      row,
      btn,
      secondaryBtn,
      input,
      divider,
      icon,
      storyItem,
      feedPost,
      bottomNav,
      scrollableScreen,
      fixedScreen,
    };
  };

  // 1. Scrollable Instagram Home Feed with Logic, Animations, BottomSheet & API Repeater
  const feed = (() => {
    const s = makeFactory('ig-feed');
    const postOptionsSheet: Node = {
      id: 'ig-post-options',
      type: 'BottomSheet',
      props: { title: 'Post Options', visible: false },
      style: {
        backgroundColor: card,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 16,
        gap: 10,
        borderWidth: 1,
        borderColor: border,
        shadowColor: '#0f172a',
        shadowOpacity: 0.12,
        shadowRadius: 12,
        elevation: 4,
      },
      children: [
        s.btn('Save to Collection', 'ig-saved', {}, [
          { id: 'opt-save', type: 'toggleVariable', trigger: 'onPress', variableId: 'post1Saved' },
          { id: 'opt-save-inc', type: 'incrementVariable', trigger: 'onPress', variableId: 'savedCount', value: 1 },
          { id: 'opt-toast', type: 'showMessage', trigger: 'onPress', message: 'Updated saved collection!' },
        ]),
        s.secondaryBtn('Share to Messages', 'ig-messages'),
        s.btn('Close', undefined, {}, [
          {
            id: 'opt-close',
            type: 'setVisibility',
            trigger: 'onPress',
            targetNodeId: 'ig-post-options',
            visible: false,
          },
        ]),
      ],
    };

    return s.scrollableScreen(
      'Feed',
      [
        s.row(
          [
            s.icon('camera', 24, ink, 'ig-create'),
            s.text('Instagram', { fontSize: 22, fontWeight: 'bold', fontStyle: 'italic', flex: 1, textAlign: 'center' }),
            s.icon('share', 24, ink, 'ig-messages'),
          ],
          {
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderColor: border,
          },
        ),
        s.node(
          'ScrollView',
          { horizontal: true, showsIndicators: false },
          { paddingVertical: 10, paddingLeft: 12, borderBottomWidth: 1, borderColor: border },
          [
            s.storyItem('Your Story', 'Y', '#94a3b8', PHOTOS.camera, true),
            s.storyItem('janesmith', 'JS', '#6d4aff', PHOTOS.beach),
            s.storyItem('traveler_9', 'TV', '#10b981', PHOTOS.mountain),
            s.storyItem('nature_vibes', 'NV', '#f59e0b', PHOTOS.city),
            s.storyItem('tech_guru', 'TG', '#3b82f6', PHOTOS.workspace),
            s.storyItem('meera.art', 'MA', '#ec4899', PHOTOS.studio),
          ],
          { animation: anim('slide', 'onLoad', 300) },
        ),
        s.feedPost(
          'post1',
          'nature_vibes',
          'NV',
          '#6d4aff',
          PHOTOS.mountain,
          PHOTOS.mountain,
          'Mountain View',
          'Liked by eloears and',
          'nature_vibes Waking up to this view! 🏔️ #nature #adventure',
          '2 hours ago',
          'Featured',
        ),
        s.divider(),
        s.feedPost(
          'post2',
          'tech_guru',
          'TG',
          '#16161d',
          PHOTOS.workspace,
          PHOTOS.workspace,
          'Workspace',
          'Liked by janesmith and',
          'tech_guru New setup is finally ready. 💻✨ #workspace #setup',
          '5 hours ago',
        ),
        s.divider(),
        s.feedPost(
          'post3',
          'coffee.daily',
          'CD',
          '#d97706',
          PHOTOS.coffee,
          PHOTOS.coffee,
          'Morning Espresso',
          'Liked by meera.art and',
          'coffee.daily Slow mornings and fresh pour-over ☕ #coffee #minimal',
          '8 hours ago',
        ),
        s.node(
          'View',
          {},
          { padding: 16, gap: 10 },
          [
            s.btn('Load Live Community Posts', undefined, {}, [
              { id: 'feed-fetch', type: 'apiRequest', trigger: 'onPress', requestId: 'ig-feed-api' },
            ]),
            s.node(
              'Repeater',
              { requestId: 'ig-feed-api', path: '$', emptyText: 'Tap above to load live posts' },
              { gap: 10 },
              [
                s.surface([
                  s.text('{{item.title}}', { fontSize: 14, fontWeight: 'bold' }),
                  s.subtext('{{item.body}}'),
                ]),
              ],
              {
                visibilityCondition: { requestId: 'ig-feed-api', path: '$', operator: 'isNotEmpty' },
              },
            ),
          ],
        ),
      ],
      s.bottomNav('feed'),
      [postOptionsSheet],
    );
  })();

  // 2. Story Viewer with Carousel & Spring Animation
  const story = (() => {
    const s = makeFactory('ig-story');
    return s.fixedScreen('Story', [
      s.row([
        s.node('ProgressBar', { progress: 100, color: accent, trackColor: border, height: 4 }, { flex: 1 }),
        s.node('ProgressBar', { progress: 65, color: accent, trackColor: border, height: 4 }, { flex: 1 }),
        s.node('ProgressBar', { progress: 0, color: accent, trackColor: border, height: 4 }, { flex: 1 }),
      ]),
      s.row([
        s.node('Avatar', { initials: 'JS', size: 36, backgroundColor: IG_GRADIENT_END }, {}),
        s.node('View', {}, { flex: 1, gap: 1 }, [
          s.text('janesmith', { fontSize: 14, fontWeight: 'bold' }),
          s.subtext('2h · Sunset Walk'),
        ]),
        s.icon('close', 24, ink, 'ig-feed'),
      ]),
      s.node(
        'Carousel',
        { showsIndicators: true, itemWidth: 300 },
        { flex: 1 },
        [
          s.node(
            'Image',
            { source: PHOTOS.beach, accessibilityLabel: 'Beach Sunset Story', resizeMode: 'cover' },
            { width: 300, height: 420, borderRadius: 18, overflow: 'hidden' },
          ),
          s.node(
            'Image',
            { source: PHOTOS.mountain, accessibilityLabel: 'Mountain Story', resizeMode: 'cover' },
            { width: 300, height: 420, borderRadius: 18, overflow: 'hidden' },
          ),
        ],
        { animation: anim('scale', 'onLoad', 320) },
      ),
      s.row([
        s.node('View', {}, { flex: 1 }, [s.input('Send message to janesmith...')]),
        s.icon('heart', 24, '#ef4444', undefined, { animation: anim('spring', 'onPress', 240) }),
        s.btn('Send', 'ig-messages'),
      ]),
    ]);
  })();

  // 3. Scrollable Explore & Search with Tabs & AspectRatio Grid
  const explore = (() => {
    const s = makeFactory('ig-explore');
    return s.scrollableScreen(
      'Explore',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.text('Explore', { fontSize: 24, fontWeight: 'bold' }),
          s.input('Search creators, reels, or #tags...'),
          s.node('Tabs', { tabs: 'For You, Photography, Reels, Travel', activeIndex: 0, accentColor: accent }, {}),
          s.row([
            s.node('Image', { source: PHOTOS.mountain, accessibilityLabel: 'Alpine Peak', resizeMode: 'cover', navigateTo: 'ig-reels' }, { flex: 1, aspectRatio: 1, borderRadius: 12, overflow: 'hidden' }),
            s.node('Image', { source: PHOTOS.city, accessibilityLabel: 'City Skyline', resizeMode: 'cover', navigateTo: 'ig-reels' }, { flex: 1, aspectRatio: 1, borderRadius: 12, overflow: 'hidden' }),
          ]),
          s.row([
            s.node('Image', { source: PHOTOS.workspace, accessibilityLabel: 'Desk Setup', resizeMode: 'cover', navigateTo: 'ig-comments' }, { flex: 1, aspectRatio: 1, borderRadius: 12, overflow: 'hidden' }),
            s.node('Image', { source: PHOTOS.coffee, accessibilityLabel: 'Cafe Latte', resizeMode: 'cover', navigateTo: 'ig-comments' }, { flex: 1, aspectRatio: 1, borderRadius: 12, overflow: 'hidden' }),
          ]),
          s.row([
            s.node('Image', { source: PHOTOS.camera, accessibilityLabel: 'Vintage Camera', resizeMode: 'cover', navigateTo: 'ig-feed' }, { flex: 1, aspectRatio: 1, borderRadius: 12, overflow: 'hidden' }),
            s.node('Image', { source: PHOTOS.food, accessibilityLabel: 'Brunch Plate', resizeMode: 'cover', navigateTo: 'ig-feed' }, { flex: 1, aspectRatio: 1, borderRadius: 12, overflow: 'hidden' }),
          ]),
          s.btn('Watch Trending Reels', 'ig-reels'),
        ]),
      ],
      s.bottomNav('explore'),
    );
  })();

  // 4. Reels with Play/Pause Icons & Animations
  const reels = (() => {
    const s = makeFactory('ig-reels');
    return s.fixedScreen('Reels', [
      s.row([
        s.text('Reels', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
        s.icon('camera', 22, ink, 'ig-create'),
      ]),
      s.node(
        'LinearGradient',
        { startColor: '#1e1b4b', endColor: IG_PURPLE, direction: 'vertical' },
        {
          flex: 1,
          borderRadius: 20,
          padding: 18,
          justifyContent: 'space-between',
        },
        [
          s.row([
            s.node('Badge', { text: 'TRENDING REEL', variant: 'danger' }, {}),
            s.row([
              s.icon('play', 18, '#ffffff'),
              s.text('0:28', { color: '#e0e7ff', fontSize: 12, fontWeight: '600' }),
            ], { gap: 4 }),
          ], { justifyContent: 'space-between' }),
          s.node('Image', { source: PHOTOS.studio, accessibilityLabel: 'Art Studio Reel', resizeMode: 'cover' }, { width: '100%', height: 220, borderRadius: 14, overflow: 'hidden' }),
          s.node('View', {}, { gap: 8 }, [
            s.row([
              s.node('Avatar', { initials: 'MA', size: 36, backgroundColor: IG_GRADIENT_END }, {}),
              s.text('@meera.art', { color: '#ffffff', fontSize: 15, fontWeight: 'bold' }),
              s.node('Badge', { text: 'Follow', variant: 'primary' }, {}),
            ]),
            s.text('Studio timelapse: painting neon gradients on canvas', { color: '#f8fafc', fontSize: 14 }),
            s.text('Audio: Midnight Lo-Fi · Original Sound', { color: '#cbd5e1', fontSize: 12 }),
            s.row([
              s.icon('heart', 22, '#fb7185', undefined, { animation: anim('spring', 'onPress', 260) }),
              s.text('24.8K', { color: '#ffffff', fontSize: 13, fontWeight: '600', flex: 1 }),
              s.icon('comment', 22, '#ffffff', 'ig-comments'),
              s.icon('share', 22, '#ffffff', 'ig-messages'),
              s.icon('bookmark', 22, '#ffffff', 'ig-saved'),
            ]),
          ]),
        ],
        { animation: anim('fade', 'onLoad', 350) },
      ),
      s.bottomNav('reels'),
    ]);
  })();

  // 5. Scrollable Comments
  const comments = (() => {
    const s = makeFactory('ig-comments');
    return s.scrollableScreen(
      'Comments',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.icon('chevron-left', 22, ink, 'ig-feed'),
            s.text('Comments ({{var:commentCount}})', { fontSize: 20, fontWeight: 'bold', flex: 1 }),
          ]),
          s.surface([
            s.row([
              s.node('Avatar', { initials: 'NV', size: 32, backgroundColor: '#6d4aff' }, {}),
              s.text('nature_vibes', { fontSize: 13, fontWeight: 'bold' }),
            ]),
            s.subtext('Waking up to this view! 🏔️ #nature #adventure'),
          ]),
          s.surface([
            s.row([
              s.node('Avatar', { initials: 'JS', size: 30, backgroundColor: '#ec4899' }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('janesmith', { fontSize: 13, fontWeight: 'bold' }),
                s.text('The morning mist over those peaks is unreal!', { fontSize: 13 }),
                s.subtext('1h · 14 likes · Reply'),
              ]),
            ]),
            s.divider(),
            s.row([
              s.node('Avatar', { initials: 'TG', size: 30, backgroundColor: '#16161d' }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('tech_guru', { fontSize: 13, fontWeight: 'bold' }),
                s.text('Which trailhead did you start from?', { fontSize: 13 }),
                s.subtext('42m · 6 likes · Reply'),
              ]),
            ]),
            s.divider(),
            s.row([
              s.node('Avatar', { initials: 'MA', size: 30, backgroundColor: accent }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('meera.art', { fontSize: 13, fontWeight: 'bold' }),
                s.text('Adding this spot to my autumn travel list!', { fontSize: 13 }),
                s.subtext('19m · 3 likes · Reply'),
              ]),
            ]),
            s.node(
              'View',
              {},
              { gap: 8 },
              [
                s.divider(),
                s.row([
                  s.node('Avatar', { initials: 'SR', size: 30, backgroundColor: accent, source: PHOTOS.camera }, {}),
                  s.node('View', {}, { flex: 1, gap: 2 }, [
                    s.text('sam.creates', { fontSize: 13, fontWeight: 'bold' }),
                    s.text('{{var:ig-comment-input}}', { fontSize: 13 }),
                    s.subtext('Just now · 1 like'),
                  ]),
                ]),
              ],
              { visibilityCondition: { variableId: 'hasNewComment', operator: 'equals', value: 'true' } },
            ),
          ], {}, { animation: anim('slide', 'onLoad', 280) }),
        ]),
      ],
      s.row(
        [
          s.node('View', {}, { flex: 1 }, [
            {
              id: 'ig-comment-input',
              type: 'TextInput',
              props: { placeholder: 'Add a comment as @sam.creates...' },
              style: {
                backgroundColor: card,
                color: ink,
                borderWidth: 1,
                borderColor: border,
                borderRadius: 12,
                padding: 10,
                fontSize: 13,
              },
              children: [],
            },
          ]),
          s.btn('Post', undefined, {}, [
            { id: 'post-comment-show', type: 'setVariable', trigger: 'onPress', variableId: 'hasNewComment', value: true },
            { id: 'post-comment-inc', type: 'incrementVariable', trigger: 'onPress', variableId: 'commentCount', value: 1 },
            { id: 'post-comment-msg', type: 'showMessage', trigger: 'onPress', message: 'Comment posted!' },
          ]),
        ],
        { padding: 12, borderTopWidth: 1, borderColor: border, backgroundColor: card },
      ),
    );
  })();

  // 6. Scrollable Direct Messages Inbox
  const messages = (() => {
    const s = makeFactory('ig-messages');
    return s.scrollableScreen(
      'Messages',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.icon('chevron-left', 22, ink, 'ig-feed'),
            s.text('sam.creates', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
            s.icon('edit', 20, ink, 'ig-chat'),
          ]),
          s.input('Search messages...'),
          s.surface([
            s.text('Inbox', { fontSize: 14, fontWeight: 'bold' }),
            s.row([
              s.node('Avatar', { initials: 'JS', size: 42, backgroundColor: IG_GRADIENT_END }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('janesmith', { fontSize: 14, fontWeight: '600' }),
                s.subtext('Sent a reel · 5m'),
              ]),
              s.btn('Open', 'ig-chat'),
            ]),
            s.divider(),
            s.row([
              s.node('Avatar', { initials: 'TG', size: 42, backgroundColor: IG_PURPLE }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('tech_guru', { fontSize: 14, fontWeight: '600' }),
                s.subtext('Photowalk at 5pm tomorrow? · 1h'),
              ]),
              s.secondaryBtn('Chat', 'ig-chat'),
            ]),
            s.divider(),
            s.row([
              s.node('Avatar', { initials: 'MA', size: 42, backgroundColor: accent }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('meera.art', { fontSize: 14, fontWeight: '600' }),
                s.subtext('Loved the new palette! · 3h'),
              ]),
              s.secondaryBtn('Chat', 'ig-chat'),
            ]),
            s.divider(),
            s.row([
              s.node('Avatar', { initials: 'NV', size: 42, backgroundColor: '#10b981' }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('nature_vibes', { fontSize: 14, fontWeight: '600' }),
                s.subtext('Shared the trail map · Yesterday'),
              ]),
              s.secondaryBtn('Chat', 'ig-chat'),
            ]),
          ]),
        ]),
      ],
      s.bottomNav('feed'),
    );
  })();

  // 7. Scrollable Chat Thread
  const chat = (() => {
    const s = makeFactory('ig-chat');
    return s.scrollableScreen(
      'Chat',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.icon('chevron-left', 22, ink, 'ig-messages'),
            s.node('Avatar', { initials: 'JS', size: 36, backgroundColor: IG_GRADIENT_END }, {}),
            s.node('View', {}, { flex: 1, gap: 1 }, [
              s.text('janesmith', { fontSize: 15, fontWeight: 'bold' }),
              s.subtext('Active now'),
            ]),
          ]),
          s.surface(
            [
              s.text('Hey Sam! Just shared that sunset reel with you.', { fontSize: 13 }),
              s.subtext('10:14 AM'),
            ],
            { alignSelf: 'flex-start', maxWidth: '82%' },
            { animation: anim('slide', 'onLoad', 240) },
          ),
          s.node(
            'View',
            {},
            {
              backgroundColor: accent,
              borderRadius: 16,
              padding: 12,
              gap: 4,
              alignSelf: 'flex-end',
              maxWidth: '82%',
            },
            [
              s.text('So good! The golden hour lighting was unreal.', { color: '#ffffff', fontSize: 13 }),
              s.text('10:16 AM · Seen', { color: '#e2e8f0', fontSize: 11 }),
            ],
            { animation: anim('slide', 'onLoad', 280, 60) },
          ),
          s.surface(
            [
              s.text('Let us shoot another roll this weekend!', { fontSize: 13 }),
              s.subtext('10:17 AM'),
            ],
            { alignSelf: 'flex-start', maxWidth: '82%' },
            { animation: anim('slide', 'onLoad', 320, 120) },
          ),
        ]),
      ],
      s.row(
        [
          s.node('View', {}, { flex: 1 }, [s.input('Message janesmith...')]),
          s.btn('Send', 'ig-messages', {}, [
            { id: 'dm-dec', type: 'decrementVariable', trigger: 'onPress', variableId: 'unreadDms', value: 1 },
          ]),
        ],
        { padding: 12, borderTopWidth: 1, borderColor: border, backgroundColor: card },
      ),
    );
  })();

  // 8. Scrollable Create Post with Select & Checkbox
  const create = (() => {
    const s = makeFactory('ig-create');
    return s.scrollableScreen(
      'Create Post',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.icon('close', 22, ink, 'ig-feed'),
            s.text('New Post', { fontSize: 18, fontWeight: 'bold', flex: 1, textAlign: 'center' }),
            s.btn('Share', 'ig-feed', {}, [
              { id: 'share-toast', type: 'showMessage', trigger: 'onPress', message: 'Post shared to your feed!' },
            ]),
          ]),
          s.node('Image', { source: PHOTOS.camera, accessibilityLabel: 'Selected Photo', resizeMode: 'cover' }, { width: '100%', height: 240, borderRadius: 14, overflow: 'hidden' }),
          s.row([
            s.node('Badge', { text: 'Original', variant: 'primary' }, {}),
            s.node('Badge', { text: 'Clarendon', variant: 'neutral' }, {}),
            s.node('Badge', { text: 'Juno', variant: 'neutral' }, {}),
            s.node('Badge', { text: 'Lark', variant: 'neutral' }, {}),
          ]),
          s.input('Write a caption and #hashtags...', true),
          s.surface([
            s.text('Audience', { fontSize: 13, fontWeight: '600' }),
            s.node('Select', { placeholder: 'Audience', options: 'Public, Friends Only, Close Friends', selected: 'Public' }, {}),
            s.node('Checkbox', { label: 'Also share to Stories', checked: true, color: accent }, {}),
            s.node('Checkbox', { label: 'Allow comments & remixes', checked: true, color: accent }, {}),
          ]),
        ]),
      ],
      s.bottomNav('create'),
    );
  })();

  // 9. Scrollable Activity / Notifications
  const activity = (() => {
    const s = makeFactory('ig-activity');
    return s.scrollableScreen(
      'Activity',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.icon('chevron-left', 22, ink, 'ig-feed'),
            s.text('Notifications', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
          ]),
          s.surface([
            s.text('Today', { fontSize: 14, fontWeight: 'bold' }),
            s.row([
              s.node('Avatar', { initials: 'JS', size: 36, backgroundColor: IG_GRADIENT_END }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('janesmith liked your photo', { fontSize: 13, fontWeight: '600' }),
                s.subtext('2 minutes ago'),
              ]),
              s.icon('heart', 18, '#ef4444'),
            ]),
            s.divider(),
            s.row([
              s.node('Avatar', { initials: 'TV', size: 36, backgroundColor: '#10b981' }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('traveler_9 started following you', { fontSize: 13, fontWeight: '600' }),
                s.subtext('18 minutes ago'),
              ]),
              s.btn('Follow', 'ig-profile'),
            ]),
            s.divider(),
            s.row([
              s.node('Avatar', { initials: 'MA', size: 36, backgroundColor: accent }, {}),
              s.node('View', {}, { flex: 1, gap: 2 }, [
                s.text('meera.art mentioned you in a comment', { fontSize: 13, fontWeight: '600' }),
                s.subtext('"@sam.creates check this!" · 1h'),
              ]),
              s.secondaryBtn('View', 'ig-comments'),
            ]),
          ]),
        ]),
      ],
      s.bottomNav('feed'),
    );
  })();

  // 10. Scrollable User Profile with Tabs & AspectRatio Photo Grid
  const profile = (() => {
    const s = makeFactory('ig-profile');
    return s.scrollableScreen(
      'Profile',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.icon('lock', 16, ink),
            s.text('sam.creates', { fontSize: 20, fontWeight: 'bold', flex: 1 }),
            s.icon('bookmark', 20, ink, 'ig-saved'),
            s.icon('settings', 20, ink, 'ig-settings'),
          ]),
          s.row([
            s.node('Avatar', { initials: 'SR', size: 72, backgroundColor: accent }, {}),
            s.node('View', {}, { flex: 1, alignItems: 'center' }, [
              s.text('48', { fontSize: 16, fontWeight: 'bold' }),
              s.subtext('Posts'),
            ]),
            s.node('View', {}, { flex: 1, alignItems: 'center' }, [
              s.text('12.4K', { fontSize: 16, fontWeight: 'bold' }),
              s.subtext('Followers'),
            ]),
            s.node('View', {}, { flex: 1, alignItems: 'center' }, [
              s.text('386', { fontSize: 16, fontWeight: 'bold' }),
              s.subtext('Following'),
            ]),
          ]),
          s.node('View', {}, { gap: 2 }, [
            s.text('Sam Rivera', { fontSize: 14, fontWeight: 'bold' }),
            s.subtext('Visual Designer · Film & Mobile UI'),
          ]),
          s.row([
            s.btn('Edit Profile', 'ig-settings', { flex: 1 }),
            s.secondaryBtn('Share Profile', 'ig-messages', { flex: 1 }),
          ]),
          {
            id: 'ig-profile-tabs',
            type: 'Tabs',
            props: { tabs: 'Posts, Reels, Tagged', activeIndex: 0, accentColor: accent },
            style: { width: '100%' },
            children: [],
          },
          s.node(
            'View',
            {},
            { gap: 10 },
            [
              s.row([
                s.node('Image', { source: PHOTOS.mountain, accessibilityLabel: 'Post 1', resizeMode: 'cover', navigateTo: 'ig-comments' }, { flex: 1, aspectRatio: 1, borderRadius: 8, overflow: 'hidden' }),
                s.node('Image', { source: PHOTOS.workspace, accessibilityLabel: 'Post 2', resizeMode: 'cover', navigateTo: 'ig-comments' }, { flex: 1, aspectRatio: 1, borderRadius: 8, overflow: 'hidden' }),
                s.node('Image', { source: PHOTOS.coffee, accessibilityLabel: 'Post 3', resizeMode: 'cover', navigateTo: 'ig-comments' }, { flex: 1, aspectRatio: 1, borderRadius: 8, overflow: 'hidden' }),
              ]),
              s.row([
                s.node('Image', { source: PHOTOS.city, accessibilityLabel: 'Post 4', resizeMode: 'cover', navigateTo: 'ig-reels' }, { flex: 1, aspectRatio: 1, borderRadius: 8, overflow: 'hidden' }),
                s.node('Image', { source: PHOTOS.beach, accessibilityLabel: 'Post 5', resizeMode: 'cover', navigateTo: 'ig-reels' }, { flex: 1, aspectRatio: 1, borderRadius: 8, overflow: 'hidden' }),
                s.node('Image', { source: PHOTOS.camera, accessibilityLabel: 'Post 6', resizeMode: 'cover', navigateTo: 'ig-reels' }, { flex: 1, aspectRatio: 1, borderRadius: 8, overflow: 'hidden' }),
              ]),
            ],
            { visibilityCondition: { inputNodeId: 'ig-profile-tabs', operator: 'notEquals', value: '1' } },
          ),
          s.surface(
            [
              s.text('Reels Showcase', { fontSize: 15, fontWeight: 'bold' }),
              s.subtext('Tap any reel to watch in full screen.'),
              s.btn('Open Reels', 'ig-reels'),
            ],
            {},
            { visibilityCondition: { inputNodeId: 'ig-profile-tabs', operator: 'equals', value: '1' } },
          ),
        ]),
      ],
      s.bottomNav('profile'),
    );
  })();

  // 11. Scrollable Saved Collections
  const saved = (() => {
    const s = makeFactory('ig-saved');
    return s.scrollableScreen(
      'Saved',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.icon('chevron-left', 22, ink, 'ig-profile'),
            s.text('Saved ({{var:savedCount}})', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
          ]),
          s.row([
            s.surface(
              [
                s.node('Image', { source: PHOTOS.mountain, accessibilityLabel: 'All Posts', resizeMode: 'cover' }, { width: '100%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden' }),
                s.text('All Posts', { fontSize: 14, fontWeight: 'bold' }),
                s.subtext('24 saved'),
              ],
              { flex: 1 },
            ),
            s.surface(
              [
                s.node('Image', { source: PHOTOS.workspace, accessibilityLabel: 'UI Inspiration', resizeMode: 'cover' }, { width: '100%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden' }),
                s.text('UI Inspiration', { fontSize: 14, fontWeight: 'bold' }),
                s.subtext('9 saved'),
              ],
              { flex: 1 },
            ),
          ]),
          s.row([
            s.surface(
              [
                s.node('Image', { source: PHOTOS.beach, accessibilityLabel: 'Travel Spots', resizeMode: 'cover' }, { width: '100%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden' }),
                s.text('Travel Spots', { fontSize: 14, fontWeight: 'bold' }),
                s.subtext('11 saved'),
              ],
              { flex: 1 },
            ),
            s.surface(
              [
                s.node('Image', { source: PHOTOS.camera, accessibilityLabel: 'Camera Gear', resizeMode: 'cover' }, { width: '100%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden' }),
                s.text('Camera Gear', { fontSize: 14, fontWeight: 'bold' }),
                s.subtext('4 saved'),
              ],
              { flex: 1 },
            ),
          ]),
          s.btn('Back to Feed', 'ig-feed'),
        ]),
      ],
    );
  })();

  // 12. Scrollable Settings & Privacy
  const settings = (() => {
    const s = makeFactory('ig-settings');
    return s.scrollableScreen(
      'Settings',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.icon('chevron-left', 22, ink, 'ig-profile'),
            s.text('Settings & Privacy', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
          ]),
          s.surface([
            s.text('Sam Rivera (@sam.creates)', { fontSize: 16, fontWeight: 'bold' }),
            s.subtext('Creator Account · sam.rivera@example.com'),
          ]),
          s.surface([
            s.text('Account Controls', { fontSize: 14, fontWeight: '600' }),
            s.node('Switch', { value: false, label: 'Private account' }, {}),
            s.node('Switch', { value: true, label: 'Push notifications for likes & DMs' }, {}),
            s.node('Switch', { value: true, label: 'Save original high-res photos' }, {}),
            s.node('Switch', { value: themeMode === 'dark', label: 'Dark appearance' }, {}),
          ]),
          s.btn('View Saved Collections', 'ig-saved'),
          s.secondaryBtn('Return to Feed', 'ig-feed'),
        ]),
      ],
    );
  })();

  const screens: Screen[] = [
    feed,
    story,
    explore,
    reels,
    comments,
    messages,
    chat,
    create,
    activity,
    profile,
    saved,
    settings,
  ];

  return {
    name: 'InstaVibe App',
    theme: themeMode,
    metadata: {
      description: 'Instagram-inspired 12-screen social media app template with scrollable feed, stories, carousel, tabs, bottom sheet, API repeater, animations, and variable-driven logic.',
      versionName: '1.0.0',
      versionCode: 1,
      packageName: 'com.dhoop.instavibe',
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
        heading: { fontSize: 24, fontWeight: 'bold' },
        body: { fontSize: 14, fontWeight: 'normal' },
      },
    },
    variables: [
      { id: 'currentHandle', name: 'Current Handle', scope: 'user', valueType: 'string', initialValue: '@sam.creates' },
      { id: 'unreadDms', name: 'Unread DMs', scope: 'app', valueType: 'number', initialValue: 3 },
      { id: 'post1Liked', name: 'Post 1 Liked', scope: 'app', valueType: 'boolean', initialValue: false },
      { id: 'post1Likes', name: 'Post 1 Likes', scope: 'app', valueType: 'number', initialValue: 1240 },
      { id: 'post1Saved', name: 'Post 1 Saved', scope: 'app', valueType: 'boolean', initialValue: false },
      { id: 'post2Liked', name: 'Post 2 Liked', scope: 'app', valueType: 'boolean', initialValue: true },
      { id: 'post2Likes', name: 'Post 2 Likes', scope: 'app', valueType: 'number', initialValue: 856 },
      { id: 'post2Saved', name: 'Post 2 Saved', scope: 'app', valueType: 'boolean', initialValue: false },
      { id: 'post3Liked', name: 'Post 3 Liked', scope: 'app', valueType: 'boolean', initialValue: false },
      { id: 'post3Likes', name: 'Post 3 Likes', scope: 'app', valueType: 'number', initialValue: 2104 },
      { id: 'post3Saved', name: 'Post 3 Saved', scope: 'app', valueType: 'boolean', initialValue: false },
      { id: 'savedCount', name: 'Saved Count', scope: 'app', valueType: 'number', initialValue: 24 },
      { id: 'hasNewComment', name: 'Has New Comment', scope: 'temporary', valueType: 'boolean', initialValue: false },
      { id: 'commentCount', name: 'Comment Count', scope: 'app', valueType: 'number', initialValue: 3 },
      { id: 'draftCaption', name: 'Draft Caption', scope: 'temporary', valueType: 'string', initialValue: '' },
    ],
    navigation: {
      mode: 'stack',
      initialScreenId: 'ig-feed',
      routes: screens.map((scr) => ({
        screenId: scr.id,
        path: `/${scr.id.replace('ig-', '')}`,
        protected: scr.id === 'ig-settings' || scr.id === 'ig-saved',
      })),
      deepLinks: {
        'ig-profile': 'instavibe://profile/sam.creates',
        'ig-reels': 'instavibe://reels/trending',
      },
    },
    apiRequests: [
      {
        id: 'ig-feed-api',
        name: 'Fetch Social Feed Posts',
        method: 'GET',
        url: 'https://jsonplaceholder.typicode.com/posts?_limit=5',
        headers: {},
        screenId: 'ig-feed',
        trigger: 'manual',
      },
    ],
    screens,
  };
}
