import type { Node, Screen } from '@dhoop/schema';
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
      node('Text', { text: value }, { color: muted, fontSize: 12, ...style });

    const surface = (children: Node[], style: Record<string, unknown> = {}) =>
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

    const btn = (title: string, navigateTo?: string, style: Record<string, unknown> = {}) =>
      node(
        'Button',
        { title, color: accent, ...(navigateTo ? { navigateTo } : {}) },
        style,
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
      name: 'sparkles' | 'home' | 'search' | 'heart' | 'star' | 'cart' | 'user' | 'bell' | 'settings' | 'check' | 'plus' | 'arrow-right',
      size = 24,
      color = ink,
    ) => node('Icon', { name, size, color }, {});

    const storyItem = (handle: string, initials: string, avatarBg: string, ringColor: string) =>
      node(
        'Pressable',
        { title: handle, navigateTo: 'ig-story' },
        {
          backgroundColor: 'transparent',
          padding: 0,
          alignItems: 'center',
          marginRight: 14,
        },
        [
          node(
            'Avatar',
            { initials, size: 64, backgroundColor: avatarBg },
            { borderWidth: 2, borderColor: ringColor },
          ),
          text(handle, { fontSize: 12, marginTop: 4, color: handle === 'Your Story' ? muted : ink }),
        ],
      );

    const feedPost = (
      handle: string,
      initials: string,
      avatarBg: string,
      imageUrl: string,
      imageLabel: string,
      likes: string,
      caption: string,
      timeAgo: string,
      liked = false,
    ) =>
      node('View', {}, { marginBottom: 12 }, [
        row(
          [
            row([
              node('Avatar', { initials, size: 32, backgroundColor: avatarBg }, {}),
              text(handle, { fontSize: 14, fontWeight: '600' }),
            ]),
            icon('settings', 18, muted),
          ],
          { justifyContent: 'space-between', padding: 12 },
        ),
        node(
          'Image',
          { source: imageUrl, accessibilityLabel: imageLabel },
          { width: '100%', height: 340, maxWidth: '100%' },
        ),
        row(
          [
            row(
              [
                icon('heart', 26, liked ? '#ef4444' : ink),
                icon('search', 26, ink),
                icon('arrow-right', 26, ink),
              ],
              { gap: 16 },
            ),
            icon('star', 26, ink),
          ],
          { justifyContent: 'space-between', padding: 12 },
        ),
        node('View', {}, { gap: 4, paddingHorizontal: 12 }, [
          text(likes, { fontSize: 14, fontWeight: 'bold' }),
          text(caption, { fontSize: 14, lineHeight: 18 }),
          row([
            subtext(timeAgo, { flex: 1 }),
            secondaryBtn('Comments', 'ig-comments'),
          ]),
        ]),
      ]);

    const bottomNav = (active: 'feed' | 'explore' | 'create' | 'reels' | 'profile') =>
      node(
        'View',
        {},
        {
          flexDirection: 'row',
          justifyContent: 'space-between',
          backgroundColor: card,
          borderTopWidth: 1,
          borderColor: border,
          padding: 10,
          gap: 6,
        },
        [
          node('Button', { title: 'Home', color: active === 'feed' ? accent : border, navigateTo: 'ig-feed' }, { flex: 1 }),
          node('Button', { title: 'Explore', color: active === 'explore' ? accent : border, navigateTo: 'ig-explore' }, { flex: 1 }),
          node('Button', { title: 'Post', color: active === 'create' ? accent : border, navigateTo: 'ig-create' }, { flex: 1 }),
          node('Button', { title: 'Reels', color: active === 'reels' ? accent : border, navigateTo: 'ig-reels' }, { flex: 1 }),
          node('Button', { title: 'Profile', color: active === 'profile' ? accent : border, navigateTo: 'ig-profile' }, { flex: 1 }),
        ],
      );

    const scrollableScreen = (name: string, scrollChildren: Node[], footer?: Node): Screen => ({
      id: screenId,
      name,
      root: node(
        'View',
        {},
        { flex: 1, flexDirection: 'column', backgroundColor: bg },
        [
          node(
            'ScrollView',
            { showsIndicators: false },
            { flex: 1, backgroundColor: bg },
            scrollChildren,
          ),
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

  // 1. Scrollable Instagram Home Feed
  const feed = (() => {
    const s = makeFactory('ig-feed');
    return s.scrollableScreen(
      'Feed',
      [
        s.row(
          [
            s.text('Instagram', { fontSize: 24, fontWeight: 'bold', flex: 1 }),
            s.secondaryBtn('Activity', 'ig-activity'),
            s.btn('DMs', 'ig-messages'),
          ],
          { justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
        ),
        s.node(
          'ScrollView',
          { horizontal: true, showsIndicators: false },
          { paddingVertical: 10, paddingLeft: 16, borderBottomWidth: 1, borderColor: border },
          [
            s.storyItem('Your Story', 'Y', '#94a3b8', accent),
            s.storyItem('janesmith', 'JS', '#6d4aff', '#ec4899'),
            s.storyItem('traveler_9', 'TV', '#10b981', '#ec4899'),
            s.storyItem('nature_vibes', 'NV', '#f59e0b', '#dd2a7b'),
            s.storyItem('tech_guru', 'TG', '#3b82f6', '#8134af'),
            s.storyItem('meera.art', 'MA', '#ec4899', '#f58529'),
          ],
        ),
        s.feedPost(
          'nature_vibes',
          'NV',
          '#6d4aff',
          PHOTOS.mountain,
          'Mountain View',
          '1,240 likes',
          'nature_vibes Waking up to this view! 🏔️ #nature #adventure',
          '2 hours ago',
          false,
        ),
        s.divider(),
        s.feedPost(
          'tech_guru',
          'TG',
          '#16161d',
          PHOTOS.workspace,
          'Workspace',
          '856 likes',
          'tech_guru New setup is finally ready. 💻✨ #workspace #setup',
          '5 hours ago',
          true,
        ),
        s.divider(),
        s.feedPost(
          'coffee.daily',
          'CD',
          '#d97706',
          PHOTOS.coffee,
          'Morning Espresso',
          '2,104 likes',
          'coffee.daily Slow mornings and fresh pour-over ☕ #coffee #minimal',
          '8 hours ago',
          false,
        ),
      ],
      s.bottomNav('feed'),
    );
  })();

  // 2. Story Viewer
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
        s.secondaryBtn('Close', 'ig-feed'),
      ]),
      s.node(
        'Image',
        { source: PHOTOS.beach, accessibilityLabel: 'Beach Sunset Story' },
        { flex: 1, width: '100%', borderRadius: 18 },
      ),
      s.row([
        s.node('View', {}, { flex: 1 }, [s.input('Send message to janesmith...')]),
        s.btn('Send', 'ig-messages'),
      ]),
    ]);
  })();

  // 3. Scrollable Explore & Search
  const explore = (() => {
    const s = makeFactory('ig-explore');
    return s.scrollableScreen(
      'Explore',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.text('Explore', { fontSize: 24, fontWeight: 'bold' }),
          s.input('Search creators, reels, or #tags...'),
          s.row([
            s.node('Badge', { text: 'For You', variant: 'primary' }, {}),
            s.node('Badge', { text: 'Photography', variant: 'neutral' }, {}),
            s.node('Badge', { text: 'Reels', variant: 'danger' }, {}),
            s.node('Badge', { text: 'Travel', variant: 'success' }, {}),
          ]),
          s.row([
            s.node('Image', { source: PHOTOS.mountain, accessibilityLabel: 'Alpine Peak' }, { flex: 1, height: 170, borderRadius: 12 }),
            s.node('Image', { source: PHOTOS.city, accessibilityLabel: 'City Skyline' }, { flex: 1, height: 170, borderRadius: 12 }),
          ]),
          s.row([
            s.node('Image', { source: PHOTOS.workspace, accessibilityLabel: 'Desk Setup' }, { flex: 1, height: 170, borderRadius: 12 }),
            s.node('Image', { source: PHOTOS.coffee, accessibilityLabel: 'Cafe Latte' }, { flex: 1, height: 170, borderRadius: 12 }),
          ]),
          s.row([
            s.node('Image', { source: PHOTOS.camera, accessibilityLabel: 'Vintage Camera' }, { flex: 1, height: 170, borderRadius: 12 }),
            s.node('Image', { source: PHOTOS.food, accessibilityLabel: 'Brunch Plate' }, { flex: 1, height: 170, borderRadius: 12 }),
          ]),
          s.btn('Watch Trending Reels', 'ig-reels'),
        ]),
      ],
      s.bottomNav('explore'),
    );
  })();

  // 4. Reels
  const reels = (() => {
    const s = makeFactory('ig-reels');
    return s.fixedScreen('Reels', [
      s.row([
        s.text('Reels', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
        s.secondaryBtn('Create Reel', 'ig-create'),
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
            s.text('0:28', { color: '#e0e7ff', fontSize: 12, fontWeight: '600' }),
          ], { justifyContent: 'space-between' }),
          s.node('Image', { source: PHOTOS.studio, accessibilityLabel: 'Art Studio Reel' }, { width: '100%', height: 220, borderRadius: 14 }),
          s.node('View', {}, { gap: 8 }, [
            s.row([
              s.node('Avatar', { initials: 'MA', size: 36, backgroundColor: IG_GRADIENT_END }, {}),
              s.text('@meera.art', { color: '#ffffff', fontSize: 15, fontWeight: 'bold' }),
              s.node('Badge', { text: 'Follow', variant: 'primary' }, {}),
            ]),
            s.text('Studio timelapse: painting neon gradients on canvas', { color: '#f8fafc', fontSize: 14 }),
            s.text('Audio: Midnight Lo-Fi · Original Sound', { color: '#cbd5e1', fontSize: 12 }),
            s.row([
              s.icon('heart', 20, '#fb7185'),
              s.text('24.8K', { color: '#ffffff', fontSize: 13, fontWeight: '600', flex: 1 }),
              s.btn('612 Comments', 'ig-comments'),
            ]),
          ]),
        ],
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
            s.text('Comments', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
            s.secondaryBtn('Back', 'ig-feed'),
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
          ]),
        ]),
      ],
      s.row(
        [
          s.node('View', {}, { flex: 1 }, [s.input('Add a comment as @sam.creates...')]),
          s.btn('Post', 'ig-feed'),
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
            s.text('sam.creates', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
            s.secondaryBtn('Feed', 'ig-feed'),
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
            s.node('Avatar', { initials: 'JS', size: 36, backgroundColor: IG_GRADIENT_END }, {}),
            s.node('View', {}, { flex: 1, gap: 1 }, [
              s.text('janesmith', { fontSize: 15, fontWeight: 'bold' }),
              s.subtext('Active now'),
            ]),
            s.secondaryBtn('Inbox', 'ig-messages'),
          ]),
          s.surface(
            [
              s.text('Hey Sam! Just shared that sunset reel with you.', { fontSize: 13 }),
              s.subtext('10:14 AM'),
            ],
            { alignSelf: 'flex-start', maxWidth: '82%' },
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
          ),
          s.surface(
            [
              s.text('Let us shoot another roll this weekend!', { fontSize: 13 }),
              s.subtext('10:17 AM'),
            ],
            { alignSelf: 'flex-start', maxWidth: '82%' },
          ),
        ]),
      ],
      s.row(
        [
          s.node('View', {}, { flex: 1 }, [s.input('Message janesmith...')]),
          s.btn('Send', 'ig-messages'),
        ],
        { padding: 12, borderTopWidth: 1, borderColor: border, backgroundColor: card },
      ),
    );
  })();

  // 8. Scrollable Create Post
  const create = (() => {
    const s = makeFactory('ig-create');
    return s.scrollableScreen(
      'Create Post',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.secondaryBtn('Cancel', 'ig-feed'),
            s.text('New Post', { fontSize: 18, fontWeight: 'bold', flex: 1, textAlign: 'center' }),
            s.btn('Share', 'ig-feed'),
          ]),
          s.node('Image', { source: PHOTOS.camera, accessibilityLabel: 'Selected Photo' }, { width: '100%', height: 240, borderRadius: 14 }),
          s.row([
            s.node('Badge', { text: 'Original', variant: 'primary' }, {}),
            s.node('Badge', { text: 'Clarendon', variant: 'neutral' }, {}),
            s.node('Badge', { text: 'Juno', variant: 'neutral' }, {}),
            s.node('Badge', { text: 'Lark', variant: 'neutral' }, {}),
          ]),
          s.input('Write a caption and #hashtags...', true),
          s.surface([
            s.node('Switch', { value: true, label: 'Also share to Stories' }, {}),
            s.node('Switch', { value: false, label: 'Turn off commenting' }, {}),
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
            s.text('Notifications', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
            s.secondaryBtn('Feed', 'ig-feed'),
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

  // 10. Scrollable User Profile
  const profile = (() => {
    const s = makeFactory('ig-profile');
    return s.scrollableScreen(
      'Profile',
      [
        s.node('View', {}, { padding: 16, gap: 12 }, [
          s.row([
            s.text('sam.creates', { fontSize: 20, fontWeight: 'bold', flex: 1 }),
            s.secondaryBtn('Saved', 'ig-saved'),
            s.secondaryBtn('Settings', 'ig-settings'),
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
          s.row([
            s.node('Image', { source: PHOTOS.mountain, accessibilityLabel: 'Post 1' }, { flex: 1, height: 110, borderRadius: 8 }),
            s.node('Image', { source: PHOTOS.workspace, accessibilityLabel: 'Post 2' }, { flex: 1, height: 110, borderRadius: 8 }),
            s.node('Image', { source: PHOTOS.coffee, accessibilityLabel: 'Post 3' }, { flex: 1, height: 110, borderRadius: 8 }),
          ]),
          s.row([
            s.node('Image', { source: PHOTOS.city, accessibilityLabel: 'Post 4' }, { flex: 1, height: 110, borderRadius: 8 }),
            s.node('Image', { source: PHOTOS.beach, accessibilityLabel: 'Post 5' }, { flex: 1, height: 110, borderRadius: 8 }),
            s.node('Image', { source: PHOTOS.camera, accessibilityLabel: 'Post 6' }, { flex: 1, height: 110, borderRadius: 8 }),
          ]),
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
            s.text('Saved Collections', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
            s.secondaryBtn('Profile', 'ig-profile'),
          ]),
          s.row([
            s.surface(
              [
                s.node('Image', { source: PHOTOS.mountain, accessibilityLabel: 'All Posts' }, { width: '100%', height: 96, borderRadius: 10 }),
                s.text('All Posts', { fontSize: 14, fontWeight: 'bold' }),
                s.subtext('24 saved'),
              ],
              { flex: 1 },
            ),
            s.surface(
              [
                s.node('Image', { source: PHOTOS.workspace, accessibilityLabel: 'UI Inspiration' }, { width: '100%', height: 96, borderRadius: 10 }),
                s.text('UI Inspiration', { fontSize: 14, fontWeight: 'bold' }),
                s.subtext('9 saved'),
              ],
              { flex: 1 },
            ),
          ]),
          s.row([
            s.surface(
              [
                s.node('Image', { source: PHOTOS.beach, accessibilityLabel: 'Travel Spots' }, { width: '100%', height: 96, borderRadius: 10 }),
                s.text('Travel Spots', { fontSize: 14, fontWeight: 'bold' }),
                s.subtext('11 saved'),
              ],
              { flex: 1 },
            ),
            s.surface(
              [
                s.node('Image', { source: PHOTOS.camera, accessibilityLabel: 'Camera Gear' }, { width: '100%', height: 96, borderRadius: 10 }),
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
            s.text('Settings & Privacy', { fontSize: 22, fontWeight: 'bold', flex: 1 }),
            s.secondaryBtn('Profile', 'ig-profile'),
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
      description: 'Instagram-inspired 12-screen social media app template with scrollable feed, stories, explore, reels, DMs, comments, activity, and profile.',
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
