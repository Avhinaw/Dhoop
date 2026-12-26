import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import gsap from 'gsap';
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

interface ScreenCard {
  id: string;
  name: string;
  renderContent: () => ReactNode;
}

const COLUMN_STAGGER = [24, -76, -18];

export function Templates({ onClose }: { onClose: () => void }) {
  const [theme, setTheme] = useState('Daylight');
  const [picked, setPicked] = useState('ShopWave');
  const [inspectedIdx, setInspectedIdx] = useState<number | null>(null);
  const [error, setError] = useState('');

  const boardRef = useRef<HTMLDivElement>(null);
  const trackRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tweenRefs = useRef<(gsap.core.Tween | null)[]>([]);
  const phoneRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const colors = PALETTES[theme]! as unknown as PaletteColors;
  const themeMode = theme === 'Midnight' ? 'dark' : 'light';
  const fullTemplate = useMemo(() => {
    if (picked === 'ShopWave') return buildCommerceTemplate(colors, themeMode);
    if (picked === 'InstaVibe') return buildSocialTemplate(colors, themeMode);
    if (picked === 'MarketLite') return buildMiniCommerceTemplate(colors, themeMode);
    return null;
  }, [picked, colors, themeMode]);
  const [bg, card, ink, accent] = colors;

  const screens: ScreenCard[] = useMemo(() => {
    if (fullTemplate) {
      return fullTemplate.screens.map((scr) => ({
        id: scr.id,
        name: scr.name,
        renderContent: () => (
          <div
            className="pointer-events-none origin-top-left"
            style={{ width: 375, height: 760, transform: 'scale(0.51)' }}
          >
            <NodeRenderer node={scr.root} theme={fullTemplate.theme} root />
          </div>
        ),
      }));
    }
    return APPS[picked]!.map(([name, headline, cards, cta]) => ({
      id: `${picked}-${name}`,
      name,
      renderContent: () => (
        <div
          className="flex h-full w-full flex-col gap-2 overflow-hidden p-3 text-xs"
          style={{ background: bg, color: ink }}
        >
          <b className="mt-2 text-base">{headline}</b>
          {cards.map((c) => (
            <div key={c} style={{ background: card, borderRadius: 12, padding: 10 }}>
              {c}
            </div>
          ))}
          <div
            className="mt-auto text-center font-semibold text-white"
            style={{ background: accent, borderRadius: 8, padding: 8 }}
          >
            {cta}
          </div>
        </div>
      ),
    }));
  }, [fullTemplate, picked, bg, card, ink, accent]);

  // Group screens into 3 staggered columns and pad + duplicate for seamless infinite scroll
  const colCount = 3;
  const columns = useMemo(() => {
    const rawCols: { item: ScreenCard; index: number }[][] = Array.from({ length: colCount }, () => []);
    screens.forEach((item, index) => {
      rawCols[index % colCount]!.push({ item, index });
    });
    // Ensure each half is >= 4 items (~1700px) so the -24deg rotated columns never expose a seam or bottom edge
    return rawCols.map((col, colIdx) => {
      const seed = col.length > 0 ? col : [{ item: screens[colIdx % screens.length]!, index: colIdx % screens.length }];
      const base: { item: ScreenCard; index: number }[] = [];
      while (base.length < 4) {
        base.push(...seed);
      }
      return [...base, ...base];
    });
  }, [screens]);

  // Calm, slow, uniform-direction infinite marquee with sub-pixel anti-jitter
  useLayoutEffect(() => {
    const tracks = trackRefs.current.slice(0, colCount).filter((el): el is HTMLDivElement => Boolean(el));
    if (tracks.length === 0) return;

    tweenRefs.current = [];
    const ctx = gsap.context(() => {
      tracks.forEach((track, colIdx) => {
        const duration = 48 + (colIdx % 2) * 8;
        const tween = gsap.fromTo(
          track,
          { yPercent: 0, rotation: 0.01 },
          {
            yPercent: -50,
            rotation: 0.01,
            duration,
            ease: 'none',
            repeat: -1,
            force3D: true,
          },
        );
        tweenRefs.current[colIdx] = tween;
      });
    }, boardRef);

    return () => {
      tweenRefs.current = [];
      ctx.revert();
    };
  }, [picked, theme, columns]);

  const handleColumnEnter = (colIdx: number) => {
    const tween = tweenRefs.current[colIdx];
    if (tween) {
      gsap.to(tween, { timeScale: 0, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
    }
  };

  const handleColumnLeave = (colIdx: number) => {
    const tween = tweenRefs.current[colIdx];
    if (tween) {
      gsap.to(tween, { timeScale: 1, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
    }
  };

  const handlePhoneEnter = (key: string) => {
    const el = phoneRefs.current[key];
    if (!el) return;
    gsap.to(el, {
      scale: 1.02,
      duration: 0.35,
      ease: 'power2.out',
      overwrite: 'auto',
      force3D: true,
    });
  };

  const handlePhoneLeave = (key: string) => {
    const el = phoneRefs.current[key];
    if (!el) return;
    gsap.to(el, {
      scale: 1,
      duration: 0.35,
      ease: 'power2.out',
      overwrite: 'auto',
      force3D: true,
    });
  };

  const selectTemplate = (name: string) => {
    setPicked(name);
    setInspectedIdx(null);
  };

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

  const pill = 'rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium transition';
  const inspectedScreen = inspectedIdx !== null ? screens[inspectedIdx] ?? null : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Themes"
      tabIndex={-1}
      ref={(el) => {
        if (el && !el.contains(document.activeElement)) el.focus();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          if (inspectedIdx !== null) {
            setInspectedIdx(null);
          } else {
            onClose();
          }
        }
      }}
      className="fixed inset-0 z-[105] flex flex-col overflow-hidden bg-[#e7e9ee] text-white"
    >
      {/* Floating Top Bar */}
      <div className="relative z-20 mx-4 mt-4 flex flex-col gap-2.5 rounded-2xl bg-[#121620]/90 px-4 py-3 shadow-xl ring-1 ring-white/10">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="mr-3 text-base tracking-tight">Themes</strong>
          {Object.entries(PALETTES).map(([name, p]) => (
            <button
              key={name}
              type="button"
              aria-pressed={theme === name}
              onClick={() => setTheme(name)}
              className={`${pill} flex items-center gap-2 ${theme === name ? 'bg-white/15 ring-2 ring-white' : 'hover:bg-white/10'}`}
            >
              <span className="h-3 w-3 rounded-full" style={{ background: p[3] }} />
              {name}
            </button>
          ))}
          <span className="flex-1" />
          <button type="button" className={`${pill} hover:bg-white/10`} onClick={onClose}>
            Close
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={picked === 'ShopWave'}
            onClick={() => selectTemplate('ShopWave')}
            className={`${pill} flex items-center gap-1.5 ${picked === 'ShopWave' ? 'bg-white/15 ring-2 ring-white' : 'hover:bg-white/10'}`}
          >
            ShopWave
            <span className="rounded-full bg-orange-600 px-1.5 py-0.5 text-[10px] font-semibold">12 screens</span>
          </button>
          <button
            type="button"
            aria-pressed={picked === 'InstaVibe'}
            onClick={() => selectTemplate('InstaVibe')}
            className={`${pill} flex items-center gap-1.5 ${picked === 'InstaVibe' ? 'bg-white/15 ring-2 ring-white' : 'hover:bg-white/10'}`}
          >
            InstaVibe
            <span className="rounded-full bg-pink-600 px-1.5 py-0.5 text-[10px] font-semibold">12 screens</span>
          </button>
          <button
            type="button"
            aria-pressed={picked === 'MarketLite'}
            onClick={() => selectTemplate('MarketLite')}
            className={`${pill} flex items-center gap-1.5 ${picked === 'MarketLite' ? 'bg-white/15 ring-2 ring-white' : 'hover:bg-white/10'}`}
          >
            MarketLite
            <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold">5 screens</span>
          </button>
          {Object.keys(APPS).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={picked === name}
              onClick={() => selectTemplate(name)}
              className={`${pill} ${picked === name ? 'bg-white/15 ring-2 ring-white' : 'hover:bg-white/10'}`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      {/* Diagonal Staggered Infinite Phone Showcase Stage */}
      <div
        ref={boardRef}
        className="relative flex flex-1 items-start justify-center overflow-hidden"
      >
        <div
          className="flex items-start justify-center gap-7"
          style={{
            marginTop: -280,
            transform: 'rotate(-24deg)',
            transformOrigin: 'center 320px',
          }}
        >
          {columns.map((col, colIdx) => (
            <div
              key={colIdx}
              onMouseEnter={() => handleColumnEnter(colIdx)}
              onMouseLeave={() => handleColumnLeave(colIdx)}
              className="overflow-visible"
              style={{
                marginTop: COLUMN_STAGGER[colIdx % COLUMN_STAGGER.length],
              }}
            >
              <div
                ref={(el) => {
                  trackRefs.current[colIdx] = el;
                }}
                className="flex flex-col"
                style={{ willChange: 'transform' }}
              >
                {col.map(({ item, index }, copyIdx) => {
                  const key = `${colIdx}-${copyIdx}-${item.id}`;
                  return (
                    <div
                      key={key}
                      ref={(el) => {
                        phoneRefs.current[key] = el;
                      }}
                      role="button"
                      tabIndex={copyIdx < col.length / 2 ? 0 : -1}
                      aria-label={`Screen ${index + 1}: ${item.name}`}
                      onClick={() => setInspectedIdx(index)}
                      onMouseEnter={() => handlePhoneEnter(key)}
                      onMouseLeave={() => handlePhoneLeave(key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setInspectedIdx(index);
                        }
                      }}
                      className="group relative mb-7 cursor-pointer focus:outline-none"
                      style={{
                        willChange: 'transform',
                        backfaceVisibility: 'hidden',
                        contain: 'layout style paint',
                      }}
                    >
                      {/* Realistic iPhone Device Frame */}
                      <div
                        className="relative h-[396px] w-[198px] overflow-hidden rounded-[34px] bg-[#14161b] p-[6px] shadow-[0_14px_28px_rgba(15,23,42,0.22)] ring-1 ring-white/25"
                        style={{ transform: 'translateZ(0)' }}
                      >
                        {/* Dynamic Island / Top Notch */}
                        <div
                          aria-hidden
                          className="pointer-events-none absolute top-[11px] left-1/2 z-10 h-[13px] w-[54px] -translate-x-1/2 rounded-full bg-[#0b0d11]"
                        />
                        {/* Screen Viewport */}
                        <div
                          className="relative h-full w-full overflow-hidden rounded-[28px]"
                          style={{ background: bg }}
                        >
                          {item.renderContent()}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Floating Bottom Action Bar */}
      <div className="relative z-20 mx-auto mb-4 flex w-fit max-w-[calc(100%-2rem)] flex-col items-center gap-1.5 rounded-2xl bg-[#121620]/90 px-5 py-3 shadow-xl ring-1 ring-white/10">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            className={`${pill} bg-orange-600 hover:bg-orange-500`}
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
          <button
            type="button"
            className={`${pill} hover:bg-white/10`}
            onClick={() =>
              load({
                screens: useEditorStore.getState().project.screens.map((s) => ({
                  ...s,
                  root: recolor(s.root, [...colors]),
                })),
              })
            }
          >
            Apply {theme} colours to my app
          </button>
        </div>
        <p className="text-center text-[11px] text-white/65">
          Both actions clear undo history. Replacing removes your current screens, so save first. Recolouring changes template colours only.
        </p>
        {error && (
          <p role="alert" className="text-center text-xs text-red-300">
            {error}
          </p>
        )}
      </div>

      {/* Upright Quick-Inspect Lightbox when a phone is clicked */}
      {inspectedScreen && (
        <div
          onClick={() => setInspectedIdx(null)}
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-3 rounded-3xl bg-[#121620] p-5 shadow-2xl ring-1 ring-white/15"
          >
            <div className="flex w-full items-center justify-between text-xs text-white/85">
              <span className="font-semibold">{inspectedScreen.name}</span>
              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] hover:bg-white/20"
              >
                Close preview
              </button>
            </div>
            <div
              className="relative h-96 w-48 overflow-hidden rounded-[28px] border-[5px] border-[#111] shadow-2xl"
              style={{ background: bg }}
            >
              {inspectedScreen.renderContent()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
