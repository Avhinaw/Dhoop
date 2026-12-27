import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import gsap from 'gsap';
import { NodeRenderer } from '@dhoop/renderer';
import type { Node } from '@dhoop/schema';
import { PhoneFrame } from '../PhoneFrame';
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

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixHex(hexA: string, hexB: string, weightA: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const weightB = 1 - weightA;
  return `rgb(${Math.round(r1 * weightA + r2 * weightB)}, ${Math.round(g1 * weightA + g2 * weightB)}, ${Math.round(b1 * weightA + b2 * weightB)})`;
}

interface ScreenCard {
  id: string;
  name: string;
  renderThumb: () => ReactNode;
  renderFull: () => ReactNode;
}

const COLUMN_STAGGER = [10, -100, -20, -120, 0];

/** Exported for automated theme screenshot capture. */
export function ThemeCaptureView() {
  const [target, setTarget] = useState<{ template: string; palette: string; index: number }>({
    template: 'ShopWave',
    palette: 'Daylight',
    index: 0,
  });

  useLayoutEffect(() => {
    const win = window as unknown as {
      __setCaptureTarget?: (template: string, palette: string, index: number) => void;
    };
    win.__setCaptureTarget = (template, palette, index) => {
      setTarget({ template, palette, index });
    };
    return () => {
      delete win.__setCaptureTarget;
    };
  }, []);

  const colors = PALETTES[target.palette]! as unknown as PaletteColors;
  const themeMode = target.palette === 'Midnight' ? 'dark' : 'light';
  const [bg, card, ink, accent] = colors;

  const fullTemplate = useMemo(() => {
    if (target.template === 'ShopWave') return buildCommerceTemplate(colors, themeMode);
    if (target.template === 'InstaVibe') return buildSocialTemplate(colors, themeMode);
    if (target.template === 'MarketLite') return buildMiniCommerceTemplate(colors, themeMode);
    return null;
  }, [target.template, colors, themeMode]);

  if (fullTemplate) {
    const scr = fullTemplate.screens[target.index];
    if (!scr) return null;
    return (
      <div
        id="capture-root"
        data-screen-id={scr.id}
        style={{ width: 375, height: 750, overflow: 'hidden', background: bg }}
      >
        <NodeRenderer node={scr.root} theme={fullTemplate.theme} root />
      </div>
    );
  }

  const appScreens = APPS[target.template];
  const entry = appScreens?.[target.index];
  if (!entry) return null;
  const [name, headline, cards, cta] = entry;
  return (
    <div
      id="capture-root"
      data-screen-id={`${target.template.toLowerCase()}-${name.toLowerCase()}`}
      className="flex flex-col gap-3.5 overflow-hidden p-5 text-[15px]"
      style={{ width: 375, height: 750, background: bg, color: ink }}
    >
      <b className="mt-2 text-2xl tracking-tight">{headline}</b>
      {cards.map((c) => (
        <div key={c} style={{ background: card, borderRadius: 16, padding: 16 }}>
          {c}
        </div>
      ))}
      <div
        className="mt-auto text-center font-semibold text-white"
        style={{ background: accent, borderRadius: 12, padding: 13 }}
      >
        {cta}
      </div>
    </div>
  );
}

export function Templates({ onClose }: { onClose: () => void }) {
  const [theme, setTheme] = useState('Daylight');
  const [picked, setPicked] = useState('ShopWave');
  const [inspectedIdx, setInspectedIdx] = useState<number | null>(null);
  const [error, setError] = useState('');

  const boardRef = useRef<HTMLDivElement>(null);
  const bgRingsRef = useRef<HTMLDivElement>(null);
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);

  const deferredTheme = useDeferredValue(theme);
  const deferredPicked = useDeferredValue(picked);

  const colors = PALETTES[theme]! as unknown as PaletteColors;
  const themeMode = theme === 'Midnight' ? 'dark' : 'light';
  const deferredColors = PALETTES[deferredTheme]! as unknown as PaletteColors;
  const deferredThemeMode = deferredTheme === 'Midnight' ? 'dark' : 'light';
  const fullTemplate = useMemo(() => {
    if (deferredPicked === 'ShopWave') return buildCommerceTemplate(deferredColors, deferredThemeMode);
    if (deferredPicked === 'InstaVibe') return buildSocialTemplate(deferredColors, deferredThemeMode);
    if (deferredPicked === 'MarketLite') return buildMiniCommerceTemplate(deferredColors, deferredThemeMode);
    return null;
  }, [deferredPicked, deferredColors, deferredThemeMode]);
  const [bg, , , accent] = colors;
  const [dBg, dCard, dInk, dAccent] = deferredColors;

  const screens: ScreenCard[] = useMemo(() => {
    if (fullTemplate) {
      return fullTemplate.screens.map((scr) => ({
        id: scr.id,
        name: scr.name,
        renderThumb: () => (
          <img
            src={`/theme-previews/${deferredPicked}/${deferredTheme}/${scr.id}.webp`}
            alt={scr.name}
            width={198}
            height={396}
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover object-top"
          />
        ),
        renderFull: () => <NodeRenderer node={scr.root} theme={fullTemplate.theme} root />,
      }));
    }
    return APPS[deferredPicked]!.map(([name, headline, cards, cta]) => {
      const screenId = `${deferredPicked.toLowerCase()}-${name.toLowerCase()}`;
      const content = (
        <div
          className="flex h-full w-full flex-col gap-3.5 overflow-hidden p-5 text-[15px]"
          style={{ background: dBg, color: dInk }}
        >
          <b className="mt-2 text-2xl tracking-tight">{headline}</b>
          {cards.map((c) => (
            <div key={c} style={{ background: dCard, borderRadius: 16, padding: 16 }}>
              {c}
            </div>
          ))}
          <div
            className="mt-auto text-center font-semibold text-white"
            style={{ background: dAccent, borderRadius: 12, padding: 13 }}
          >
            {cta}
          </div>
        </div>
      );
      return {
        id: `${deferredPicked}-${name}`,
        name,
        renderThumb: () => (
          <img
            src={`/theme-previews/${deferredPicked}/${deferredTheme}/${screenId}.webp`}
            alt={name}
            width={198}
            height={396}
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover object-top"
          />
        ),
        renderFull: () => content,
      };
    });
  }, [fullTemplate, deferredPicked, deferredTheme, dBg, dCard, dInk, dAccent]);

  // Group screens into 5 full-bleed staggered columns flowing in alternating directions
  const colCount = 5;
  const columns = useMemo(() => {
    const rawCols: { item: ScreenCard; index: number }[][] = Array.from({ length: colCount }, () => []);
    screens.forEach((item, index) => {
      rawCols[index % colCount]!.push({ item, index });
    });
    return rawCols.map((col, colIdx) => {
      const seed = col.length > 0 ? col : [{ item: screens[colIdx % screens.length]!, index: colIdx % screens.length }];
      const base: { item: ScreenCard; index: number }[] = [];
      while (base.length < 4) {
        base.push(...seed);
      }
      return [...base, ...base];
    });
  }, [screens]);

  // GSAP full top-to-bottom cascade for the concentric paper-cut background layers on open
  useLayoutEffect(() => {
    const rings = ringRefs.current.filter((el): el is HTMLDivElement => Boolean(el));
    if (rings.length === 0) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        rings,
        { y: -900 },
        {
          y: 0,
          duration: 1.1,
          stagger: 0.1,
          ease: 'power3.out',
          force3D: true,
          clearProps: 'transform',
        },
      );
    }, bgRingsRef);

    return () => ctx.revert();
  }, []);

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

  const pill = 'rounded-full px-2.5 py-1 text-[11px] font-medium transition-all';
  const glassDock = {
    background: 'linear-gradient(145deg, rgba(255, 255, 255, 0.16), rgba(16, 20, 30, 0.72) 48%, rgba(255, 255, 255, 0.08))',
    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.36), inset 0 0 0 1px rgba(255, 255, 255, 0.16), 0 14px 34px rgba(0, 0, 0, 0.28)',
  } as const;
  const inspectedScreen = inspectedIdx !== null ? screens[inspectedIdx] ?? null : null;
  const bgBase = useMemo(
    () => (themeMode === 'dark' ? mixHex(accent, '#090c14', 0.24) : mixHex(accent, '#101522', 0.44)),
    [accent, themeMode],
  );
  const ringColors = useMemo(
    () =>
      [0, 1, 2, 3, 4].map((idx) =>
        themeMode === 'dark'
          ? hexToRgba(accent, 0.08 + idx * 0.03)
          : hexToRgba(accent, 0.12 + idx * 0.04),
      ),
    [accent, themeMode],
  );
  const concentricRings = [
    { size: 2100, top: -920 },
    { size: 1650, top: -720 },
    { size: 1240, top: -540 },
    { size: 860, top: -370 },
    { size: 500, top: -210 },
  ];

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
      className="fixed inset-0 z-[105] flex flex-col overflow-hidden text-white"
      style={{
        backgroundColor: bgBase,
        transition: 'background-color 420ms ease-out',
      }}
    >
      {/* Concentric Liquid Glass Layered Rings Background (tinted smoothly by active theme) */}
      <div ref={bgRingsRef} aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        {concentricRings.map((ring, idx) => (
          <div
            key={ring.size}
            ref={(el) => {
              ringRefs.current[idx] = el;
            }}
            className="absolute left-1/2 rounded-full"
            style={{
              width: ring.size,
              height: ring.size,
              marginLeft: -ring.size / 2,
              top: ring.top,
              backgroundColor: ringColors[idx],
              backgroundImage:
                'linear-gradient(150deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.03) 40%, rgba(255,255,255,0.08) 100%)',
              transition: 'background-color 420ms ease-out',
              boxShadow:
                'inset 0 1.5px 1px rgba(255, 255, 255, 0.38), inset 0 -1px 2px rgba(255, 255, 255, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.14), 0 14px 30px rgba(0, 0, 0, 0.25)',
            }}
          />
        ))}
      </div>

      {/* Compact Floating Glass Top Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center px-4">
        <div
          className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full px-3 py-1.5"
          style={glassDock}
        >
          <strong className="mr-1.5 pl-1 text-xs font-semibold tracking-tight text-white/95">Themes</strong>

          {Object.entries(PALETTES).map(([name, p]) => (
            <button
              key={name}
              type="button"
              aria-pressed={theme === name}
              onClick={() => setTheme(name)}
              className={`${pill} flex items-center gap-1.5 ${theme === name
                  ? 'bg-white/22 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.38)]'
                  : 'text-white/75 hover:bg-white/12 hover:text-white'
                }`}
            >
              <span className="h-2.5 w-2.5 rounded-full ring-1 ring-white/40" style={{ background: p[3] }} />
              {name}
            </button>
          ))}

          <span aria-hidden className="mx-1 h-4 w-px bg-white/20" />

          <button
            type="button"
            aria-pressed={picked === 'ShopWave'}
            onClick={() => selectTemplate('ShopWave')}
            className={`${pill} flex items-center gap-1 ${picked === 'ShopWave'
                ? 'bg-white/22 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.38)]'
                : 'text-white/75 hover:bg-white/12 hover:text-white'
              }`}
          >
            ShopWave
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold text-white/90">12 screens</span>
          </button>
          <button
            type="button"
            aria-pressed={picked === 'InstaVibe'}
            onClick={() => selectTemplate('InstaVibe')}
            className={`${pill} flex items-center gap-1 ${picked === 'InstaVibe'
                ? 'bg-white/22 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.38)]'
                : 'text-white/75 hover:bg-white/12 hover:text-white'
              }`}
          >
            InstaVibe
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold text-white/90">12 screens</span>
          </button>
          <button
            type="button"
            aria-pressed={picked === 'MarketLite'}
            onClick={() => selectTemplate('MarketLite')}
            className={`${pill} flex items-center gap-1 ${picked === 'MarketLite'
                ? 'bg-white/22 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.38)]'
                : 'text-white/75 hover:bg-white/12 hover:text-white'
              }`}
          >
            MarketLite
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[9px] font-semibold text-white/90">5 screens</span>
          </button>
          {Object.keys(APPS).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={picked === name}
              onClick={() => selectTemplate(name)}
              className={`${pill} ${picked === name
                  ? 'bg-white/22 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.38)]'
                  : 'text-white/75 hover:bg-white/12 hover:text-white'
                }`}
            >
              {name}
            </button>
          ))}

          <span aria-hidden className="mx-1 h-4 w-px bg-white/20" />

          <button
            type="button"
            className={`${pill} text-white/80 hover:bg-white/15 hover:text-white`}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>

      {/* Full-Screen Diagonal Staggered Multi-Directional Phone Showcase */}
      <div
        ref={boardRef}
        className="relative z-10 flex flex-1 items-start justify-center overflow-hidden"
      >
        <div
          className="flex items-start justify-center gap-7"
          style={{
            marginTop: -340,
            transform: 'rotate(-24deg)',
            transformOrigin: 'center 380px',
          }}
        >
          {columns.map((col, colIdx) => {
            const animName = colIdx % 2 === 0 ? 'theme-marquee-up' : 'theme-marquee-down';
            const duration = 36 + (colIdx % 3) * 6;
            return (
              <div
                key={colIdx}
                className="overflow-visible"
                style={{
                  marginTop: COLUMN_STAGGER[colIdx % COLUMN_STAGGER.length],
                }}
              >
                <div
                  className="theme-marquee-track flex flex-col"
                  style={{
                    willChange: 'transform',
                    animation: `${animName} ${duration}s linear infinite`,
                    animationPlayState: inspectedScreen ? 'paused' : undefined,
                  }}
                >
                  {col.map(({ item, index }, copyIdx) => {
                    const key = `${colIdx}-${copyIdx}-${item.id}`;
                    return (
                      <div
                        key={key}
                        role="button"
                        tabIndex={copyIdx < col.length / 2 ? 0 : -1}
                        aria-label={`Screen ${index + 1}: ${item.name}`}
                        onClick={() => setInspectedIdx(index)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setInspectedIdx(index);
                          }
                        }}
                        className="group relative mb-7 cursor-pointer focus:outline-none"
                      >
                        {/* Realistic Titanium iPhone Device Frame */}
                        <div className="relative h-[396px] w-[198px]">
                          {/* Physical Machined Side Buttons */}
                          <div
                            aria-hidden
                            className="absolute -left-[2.5px] top-[64px] z-20 h-[14px] w-[3px] rounded-l-[2px] border-y border-l border-white/25 bg-gradient-to-b from-[#b4bac4] via-[#4a4f59] to-[#23262c]"
                          />
                          <div
                            aria-hidden
                            className="absolute -left-[2.5px] top-[90px] z-20 h-[26px] w-[3px] rounded-l-[2px] border-y border-l border-white/25 bg-gradient-to-b from-[#b4bac4] via-[#4a4f59] to-[#23262c]"
                          />
                          <div
                            aria-hidden
                            className="absolute -left-[2.5px] top-[124px] z-20 h-[26px] w-[3px] rounded-l-[2px] border-y border-l border-white/25 bg-gradient-to-b from-[#b4bac4] via-[#4a4f59] to-[#23262c]"
                          />
                          <div
                            aria-hidden
                            className="absolute -right-[2.5px] top-[96px] z-20 h-[38px] w-[3px] rounded-r-[2px] border-y border-r border-white/25 bg-gradient-to-b from-[#b4bac4] via-[#4a4f59] to-[#23262c]"
                          />

                          {/* Solid Brushed Titanium Outer Chassis */}
                          <div
                            className="relative h-full w-full rounded-[36px] p-[3px]"
                            style={{
                              background:
                                'linear-gradient(135deg, #c6cbd4 0%, #5c626e 18%, #1d1f25 46%, #3c404a 72%, #a2a8b4 90%, #4b5059 100%)',
                              boxShadow:
                                '3px 5px 0px #1b1d22, 6px 12px 20px rgba(0,0,0,0.42), inset 0 1px 1px rgba(255,255,255,0.45)',
                            }}
                          >
                            {/* Obsidian Ceramic-Shield Inner Bezel */}
                            <div className="relative h-full w-full rounded-[33px] bg-[#050608] p-[5px] ring-1 ring-white/15">
                              {/* Top Ear-Speaker Micro-Slit */}
                              <div
                                aria-hidden
                                className="pointer-events-none absolute top-[2px] left-1/2 z-30 h-[2px] w-[26px] -translate-x-1/2 rounded-full bg-[#161922]"
                              />

                              {/* Screen Viewport */}
                              <div
                                className="relative h-full w-full overflow-hidden rounded-[28px]"
                                style={{ background: bg }}
                              >
                                {/* Dynamic Island with Sapphire Camera Lens */}
                                <div
                                  aria-hidden
                                  className="pointer-events-none absolute top-[6px] left-1/2 z-20 flex h-[13px] w-[52px] -translate-x-1/2 items-center justify-end rounded-full bg-[#040507] px-[5px] ring-1 ring-white/10"
                                >
                                  <span className="h-[6px] w-[6px] rounded-full bg-[#0d1424] ring-1 ring-blue-400/30" />
                                </div>

                                {item.renderThumb()}

                                {/* Home Indicator */}
                                <div
                                  aria-hidden
                                  className="pointer-events-none absolute inset-x-0 bottom-[5px] z-20 flex justify-center"
                                >
                                  <div
                                    className={`h-[3px] w-[60px] rounded-full ${themeMode === 'dark' ? 'bg-white/40' : 'bg-black/35'
                                      }`}
                                  />
                                </div>
                              </div>

                              {/* Full-face Glossy Glass Reflection */}
                              <div
                                aria-hidden
                                className="pointer-events-none absolute inset-0 z-30 rounded-[33px]"
                                style={{
                                  background:
                                    'linear-gradient(118deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.06) 24%, rgba(255,255,255,0) 48%, rgba(255,255,255,0.1) 100%)',
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Compact Floating Glass Bottom Action Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-1.5 px-4">
        <div
          className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full p-1.5"
          style={glassDock}
        >
          <button
            type="button"
            className={`${pill} font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] hover:brightness-110`}
            style={{ backgroundColor: accent }}
            onClick={() => {
              const targetColors = PALETTES[theme]! as unknown as PaletteColors;
              const targetMode = theme === 'Midnight' ? 'dark' : 'light';
              if (picked === 'ShopWave') {
                load(buildCommerceTemplate(targetColors, targetMode));
              } else if (picked === 'InstaVibe') {
                load(buildSocialTemplate(targetColors, targetMode));
              } else if (picked === 'MarketLite') {
                load(buildMiniCommerceTemplate(targetColors, targetMode));
              } else {
                load({
                  name: `${picked} app`,
                  screens: screensFor(picked, [...targetColors]),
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
            className={`${pill} bg-white/10 text-white/90 hover:bg-white/20`}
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
        {error && (
          <p role="alert" className="pointer-events-auto rounded-full bg-red-950/80 px-3 py-1 text-center text-xs text-red-200">
            {error}
          </p>
        )}
      </div>

      {/* Upright Quick-Inspect Lightbox when a phone is clicked */}
      {inspectedScreen && (
        <div
          onClick={() => setInspectedIdx(null)}
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-3 rounded-3xl px-7 py-5"
            style={glassDock}
          >
            <div className="flex w-full items-center justify-between text-xs text-white/90">
              <span className="font-semibold">{inspectedScreen.name}</span>
              <button
                type="button"
                onClick={() => setInspectedIdx(null)}
                className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] hover:bg-white/25"
              >
                Close preview
              </button>
            </div>
            <div className="py-2">
              <PhoneFrame width={375} height={640}>
                {inspectedScreen.renderFull()}
              </PhoneFrame>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
