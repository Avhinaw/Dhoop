import { useMemo, useState } from 'react';
import { NodeRenderer } from '@dhoop/renderer';
import type { Node } from '@dhoop/schema';
import { useCloudStore } from './cloudStore';
import { useEditorStore } from './store';
import { buildCommerceTemplate, type PaletteColors } from './templates/commerceApp';
import { buildMiniCommerceTemplate } from './templates/miniCommerceApp';
import { buildSocialTemplate } from './templates/socialApp';

/** Each palette is [background, card, text, accent]. Values stay unique so recolouring can map them. */
const PALETTES: Record<string, string[]> = {
  Daylight: ['#f7f7fb', '#ffffff', '#16161d', '#6d4aff'],
  Midnight: ['#0f1020', '#1c1e36', '#f4f4ff', '#8b7bff'],
  Peach: ['#fff3ec', '#fffaf7', '#3b1f1a', '#ff5c7a'],
  Matcha: ['#eef5e9', '#fbfff8', '#17301f', '#2f8f5b'],
};

// Screen: [name, headline, cards, button label]
const APPS: Record<string, [string, string, string[], string][]> = {
  Fitness: [['Today', 'Move a little', ['6,240 steps', '32 active minutes'], 'See workouts'], ['Workouts', 'Pick a session', ['Morning stretch', 'Core, 15 min', 'Easy run'], 'My progress'], ['Progress', 'Your week', ['4 workouts done', '5 day streak'], 'Profile'], ['Profile', 'Hi, Sam', ['Daily goal', 'Reminders'], 'Back to today']],
  Food: [['Home', 'Hungry?', ['Paneer bowl', 'Veg ramen', 'Mango lassi'], 'View dish'], ['Dish', 'Paneer bowl', ['Rice, greens, paneer', '₹249'], 'Add to cart'], ['Cart', 'Your order', ['1 × Paneer bowl', 'Total ₹249'], 'Place order'], ['Tracking', 'On the way', ['Arriving in 20 min'], 'Back home']],
  Banking: [['Wallet', 'Balance ₹12,480', ['Groceries ₹820', 'Metro ₹60'], 'Send money'], ['Send', 'Who to?', ['Asha', 'Ravi', 'Meera'], 'Review'], ['Review', 'Check details', ['₹500 to Asha', 'No fee'], 'Confirm'], ['Done', 'Money sent', ['Receipt saved'], 'Back to wallet']],
  Social: [['Feed', 'Latest', ['Asha: golden hour', 'Ravi: new setup'], 'Explore'], ['Explore', 'Trending', ['Street food', 'Film photos', 'Study desks'], 'Messages'], ['Messages', 'Chats', ['Meera: you free?', 'Ravi: sent a photo'], 'Back to feed']],
};

function screensFor(app: string, [bg, card, ink, accent]: string[]) {
  const list = APPS[app]!;
  const id = (i: number) => `${app.toLowerCase()}-screen-${i}`;
  return list.map(([name, headline, cards, cta], i) => {
    let n = 0;
    const node = (type: string, props: object, style: object, children: object[] = []) => ({ id: `${id(i)}-n${n++}`, type, props, style, children });
    const text = (value: string, style: object) => node('Text', { text: value }, { color: ink, ...style });
    const root = node('View', {}, { flex: 1, padding: 20, gap: 12, backgroundColor: bg }, [
      text(headline, { fontSize: 28, fontWeight: 'bold' }),
      ...cards.map((c) => node('View', {}, { padding: 18, borderRadius: 18, backgroundColor: card }, [text(c, { fontSize: 16 })])),
      node('Button', { title: cta, color: accent, navigateTo: id((i + 1) % list.length) }, {}),
    ]);
    return { id: id(i), name, root };
  });
}

function recolor(node: Node, to: string[]): Node {
  const swap = (value: unknown) => {
    for (const p of Object.values(PALETTES)) {
      const role = p.indexOf(String(value));
      if (role >= 0) return to[role];
    }
    return value;
  };
  const style: Record<string, unknown> = { ...node.style };
  const props: Record<string, unknown> = { ...node.props };
  for (const key of ['backgroundColor', 'color']) if (key in style) style[key] = swap(style[key]);
  if ('color' in props) props.color = swap(props.color);
  return { ...node, style, props, children: node.children.map((c) => recolor(c, to)) } as Node;
}

export function Templates({ onClose }: { onClose: () => void }) {
  const [theme, setTheme] = useState('Daylight');
  const [picked, setPicked] = useState('ShopWave');
  const [error, setError] = useState('');
  const colors = PALETTES[theme]! as unknown as PaletteColors;
  const themeMode = theme === 'Midnight' ? 'dark' : 'light';
  const fullTemplate = useMemo(() => {
    if (picked === 'ShopWave') return buildCommerceTemplate(colors, themeMode);
    if (picked === 'InstaVibe') return buildSocialTemplate(colors, themeMode);
    if (picked === 'MarketLite') return buildMiniCommerceTemplate(colors, themeMode);
    return null;
  }, [picked, colors, themeMode]);
  const [bg, card, ink, accent] = colors;

  const load = (change: object) => {
    const { project, replaceProject } = useEditorStore.getState();
    try {
      replaceProject({ ...project, ...change });
      // Detach from the cloud project so "Save cloud" cannot overwrite it with a template.
      if ('name' in change) useCloudStore.getState().setActiveProject(null);
      onClose();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Could not load this theme.');
    }
  };

  const pill = 'rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium';

  return (
    <div role="dialog" aria-modal="true" aria-label="Themes" tabIndex={-1} ref={(el) => { if (el && !el.contains(document.activeElement)) el.focus(); }}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onClose(); }}
      className="fixed inset-0 z-[105] flex flex-col gap-4 overflow-auto p-6 text-white">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="mr-3 text-lg">Themes</strong>
        {Object.entries(PALETTES).map(([name, p]) => (
          <button key={name} type="button" aria-pressed={theme === name} onClick={() => setTheme(name)} className={`${pill} flex items-center gap-2 ${theme === name ? 'ring-2 ring-white' : ''}`}>
            <span className="h-3 w-3 rounded-full" style={{ background: p[3] }} />{name}
          </button>
        ))}
        <span className="flex-1" />
        <button type="button" className={pill} onClick={onClose}>Close</button>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={picked === 'ShopWave'}
          onClick={() => setPicked('ShopWave')}
          className={`${pill} flex items-center gap-1.5 ${picked === 'ShopWave' ? 'ring-2 ring-white' : ''}`}
        >
          ShopWave
          <span className="rounded-full bg-orange-600 px-1.5 py-0.5 text-[10px] font-semibold">12 screens</span>
        </button>
        <button
          type="button"
          aria-pressed={picked === 'InstaVibe'}
          onClick={() => setPicked('InstaVibe')}
          className={`${pill} flex items-center gap-1.5 ${picked === 'InstaVibe' ? 'ring-2 ring-white' : ''}`}
        >
          InstaVibe
          <span className="rounded-full bg-pink-600 px-1.5 py-0.5 text-[10px] font-semibold">12 screens</span>
        </button>
        <button
          type="button"
          aria-pressed={picked === 'MarketLite'}
          onClick={() => setPicked('MarketLite')}
          className={`${pill} flex items-center gap-1.5 ${picked === 'MarketLite' ? 'ring-2 ring-white' : ''}`}
        >
          MarketLite
          <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold">5 screens</span>
        </button>
        {Object.keys(APPS).map((name) => (
          <button key={name} type="button" aria-pressed={picked === name} onClick={() => setPicked(name)} className={`${pill} ${picked === name ? 'ring-2 ring-white' : ''}`}>{name}</button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-4">
        {fullTemplate ? (
          fullTemplate.screens.map((scr) => (
            <figure key={scr.id} className="m-0">
              <div
                className="relative h-96 w-48 overflow-hidden"
                style={{ background: bg, borderRadius: 28, border: '5px solid #111' }}
              >
                <div
                  className="pointer-events-none origin-top-left"
                  style={{ width: 375, height: 760, transform: 'scale(0.49)' }}
                >
                  <NodeRenderer node={scr.root} theme={fullTemplate.theme} root />
                </div>
              </div>
              <figcaption className="mt-2 text-center text-xs">{scr.name}</figcaption>
            </figure>
          ))
        ) : (
          APPS[picked]!.map(([name, headline, cards, cta]) => (
            <figure key={name} className="m-0">
              <div className="flex h-96 w-48 flex-col gap-2 overflow-hidden p-3 text-xs" style={{ background: bg, color: ink, borderRadius: 28, border: '5px solid #111' }}>
                <b className="mt-3 text-base">{headline}</b>
                {cards.map((c) => <div key={c} style={{ background: card, borderRadius: 12, padding: 10 }}>{c}</div>)}
                <div className="text-center font-semibold text-white" style={{ background: accent, borderRadius: 8, padding: 8 }}>{cta}</div>
              </div>
              <figcaption className="mt-2 text-center text-xs">{name}</figcaption>
            </figure>
          ))
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          className={`${pill} bg-orange-600`}
          onClick={() => {
            if (fullTemplate) {
              load(fullTemplate);
            } else {
              load({
                name: `${picked} app`,
                screens: screensFor(picked, [...colors]),
                apiRequests: [],
                navigation: undefined,
              });
            }
          }}
        >
          Replace my app with {picked}
        </button>
        <button type="button" className={pill} onClick={() => load({ screens: useEditorStore.getState().project.screens.map((s) => ({ ...s, root: recolor(s.root, [...colors]) })) })}>
          Apply {theme} colours to my app
        </button>
      </div>
      <p className="text-center text-xs text-white/70">Both actions clear undo history. Replacing removes your current screens, so save first. Recolouring changes template colours only.</p>
      {error && <p role="alert" className="text-center text-xs text-red-300">{error}</p>}
    </div>
  );
}
