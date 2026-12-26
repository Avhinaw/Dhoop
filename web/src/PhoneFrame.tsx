
import { useEffect, useState, type ReactNode } from 'react';
import type { DeviceType } from './editor/uiStore';

interface PhoneFrameProps {
  children: ReactNode;
  width?: number;
  height?: number;
  deviceType?: DeviceType;
}

export function PhoneFrame({
  children,
  width = 375,
  height = 812,
  deviceType = 'mobile',
}: PhoneFrameProps) {
  const isTablet = deviceType === 'tablet';
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const intervalId = window.setInterval(() => setCurrentTime(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const statusTime = currentTime.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <div className="relative isolate mx-auto select-none">
      {/* Left & Right machined titanium hardware buttons */}
      {!isTablet && (
        <>
          {/* Action button */}
          <div
            aria-hidden
            className="absolute -left-[3.5px] top-[120px] z-20 h-[25px] w-[4px] rounded-l-[3px] border-y border-l border-white/25 bg-gradient-to-b from-[#a8aeb8] via-[#4a4f59] to-[#23262c] shadow-[-2px_2px_4px_rgba(0,0,0,0.6),inset_1px_0_1px_rgba(255,255,255,0.45)]"
          />
          {/* Volume up */}
          <div
            aria-hidden
            className="absolute -left-[3.5px] top-[168px] z-20 h-[46px] w-[4px] rounded-l-[3px] border-y border-l border-white/25 bg-gradient-to-b from-[#a8aeb8] via-[#4a4f59] to-[#23262c] shadow-[-2px_2px_4px_rgba(0,0,0,0.6),inset_1px_0_1px_rgba(255,255,255,0.45)]"
          />
          {/* Volume down */}
          <div
            aria-hidden
            className="absolute -left-[3.5px] top-[226px] z-20 h-[46px] w-[4px] rounded-l-[3px] border-y border-l border-white/25 bg-gradient-to-b from-[#a8aeb8] via-[#4a4f59] to-[#23262c] shadow-[-2px_2px_4px_rgba(0,0,0,0.6),inset_1px_0_1px_rgba(255,255,255,0.45)]"
          />
          {/* Side power button */}
          <div
            aria-hidden
            className="absolute -right-[3.5px] top-[175px] z-20 h-[70px] w-[4px] rounded-r-[3px] border-y border-r border-white/25 bg-gradient-to-b from-[#a8aeb8] via-[#4a4f59] to-[#23262c] shadow-[2px_2px_4px_rgba(0,0,0,0.6),inset_-1px_0_1px_rgba(255,255,255,0.45)]"
          />
        </>
      )}

      {/* Solid brushed titanium outer chassis with multi-layered 3D shadow */}
      <div
        className={`relative p-[4px] ${
          isTablet ? 'rounded-[32px]' : 'rounded-[55px]'
        }`}
        style={{
          background:
            'linear-gradient(135deg, #c2c7d0 0%, #565b66 18%, #1e2026 45%, #3a3e47 72%, #9aa0ab 90%, #4b5059 100%)',
          boxShadow: [
            '0 2px 4px rgba(0,0,0,0.45)',
            '0 14px 28px rgba(0,0,0,0.5)',
            '0 38px 75px -12px rgba(0,0,0,0.65)',
            'inset 0 1.5px 1px rgba(255,255,255,0.55)',
            'inset 0 -1.5px 2px rgba(0,0,0,0.75)',
          ].join(', '),
        }}
      >
        {/* Subtle antenna band breaks on titanium frame */}
        {!isTablet && (
          <>
            <div aria-hidden className="pointer-events-none absolute left-0 top-[76px] h-[3px] w-[4px] bg-black/55" />
            <div aria-hidden className="pointer-events-none absolute right-0 top-[76px] h-[3px] w-[4px] bg-black/55" />
            <div aria-hidden className="pointer-events-none absolute left-0 bottom-[76px] h-[3px] w-[4px] bg-black/55" />
            <div aria-hidden className="pointer-events-none absolute right-0 bottom-[76px] h-[3px] w-[4px] bg-black/55" />
          </>
        )}

        {/* Deep obsidian ceramic-shield glass bezel */}
        <div
          className={`relative bg-[#050608] ${
            isTablet ? 'rounded-[28px] p-[7px]' : 'rounded-[51px] p-[8px]'
          }`}
          style={{
            boxShadow:
              'inset 0 0 0 1px rgba(255,255,255,0.12), inset 0 2px 6px rgba(0,0,0,0.95)',
          }}
        >
          {/* Top ear-speaker micro-slit */}
          {!isTablet && (
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-[3.5px] z-30 h-[2.5px] w-[44px] -translate-x-1/2 rounded-full bg-[#14171f] shadow-[inset_0_1px_1px_rgba(0,0,0,0.9)]"
            />
          )}

          {/* Screen */}
          <div
            data-testid="screen-viewport"
            data-mobile-preview
            className={`relative flex flex-col overflow-hidden ${
              isTablet ? 'rounded-[21px]' : 'rounded-[43px]'
            } bg-white`}
            style={{
              width,
              height,
              boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.35)',
            }}
          >
            {/* iOS status bar */}
            {!isTablet && (
              <div
                data-testid="phone-status-bar"
                className="pointer-events-none relative z-40 flex h-[48px] shrink-0 items-start justify-between px-[46px] pt-[14px] text-black"
              >
                <span className="text-[13px] font-semibold tracking-tight">
                  {statusTime}
                </span>

                {/* Dynamic Island with sapphire camera lens */}
                <div
                  className="absolute left-1/2 top-[9px] flex h-[28px] w-[96px] -translate-x-1/2 items-center justify-end rounded-full bg-[#040507] px-[8px]"
                  style={{
                    boxShadow:
                      'inset 0 1px 2px rgba(0,0,0,0.95), 0 0 0 0.5px rgba(255,255,255,0.1)',
                  }}
                >
                  <span
                    className="h-[11px] w-[11px] rounded-full bg-[#0c1220]"
                    style={{
                      boxShadow:
                        'inset 0 0 3px rgba(59,130,246,0.55), 0 0 0 1px rgba(255,255,255,0.08)',
                    }}
                  />
                </div>

                {/* Signal, WiFi, Battery */}
                <div className="flex items-center gap-[5px] pt-[1px]">
                  <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" shapeRendering="geometricPrecision">
                    <rect x="1" y="8" width="2" height="4" rx="0.75" />
                    <rect x="5" y="6" width="2" height="6" rx="0.75" />
                    <rect x="9" y="3" width="2" height="9" rx="0.75" />
                    <rect x="13" y="1" width="2" height="11" rx="0.75" />
                  </svg>

                  <svg width="16" height="12" viewBox="0 0 32 24" fill="none" shapeRendering="geometricPrecision">
                    <path d="M3 8.5C10.4 2 21.6 2 29 8.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M7.5 13.5C12.3 9.2 19.7 9.2 24.5 13.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M12 18.2C14.3 16.2 17.7 16.2 20 18.2" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                    <circle cx="16" cy="21.5" r="2" fill="currentColor" />
                  </svg>

                  <svg width="24" height="12" viewBox="0 0 24 12" fill="none" shapeRendering="geometricPrecision">
                    <rect x="1" y="1.5" width="19" height="9" rx="2.5" stroke="currentColor" strokeWidth="1.2" />
                    <rect x="3" y="3.5" width="15" height="5" rx="1.2" fill="currentColor" />
                    <path d="M21.5 4.2V7.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </div>
              </div>
            )}

            {/* App content starts below the status bar and camera cutout. */}
            <div data-testid="phone-app-root" className="relative flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
              {children}
            </div>

            {/* Home indicator */}
            {!isTablet && (
              <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-40 flex h-7.5 items-end justify-center pb-2">
                <div className="h-1 w-27 rounded-full bg-black/85" />
              </div>
            )}

            {/* Screen border */}
            <div
              className={`pointer-events-none absolute inset-0 z-50 ${
                isTablet ? 'rounded-[21px]' : 'rounded-[43px]'
              } ring-1 ring-black/[0.08]`}
            />
          </div>

          {/* Full-face glossy Ceramic Shield glass reflection (kept below status bar so icons stay sharp) */}
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-0 z-30 ${
              isTablet ? 'rounded-[28px]' : 'rounded-[51px]'
            }`}
            style={{
              background:
                'linear-gradient(118deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 20%, rgba(255,255,255,0) 42%, rgba(255,255,255,0.02) 78%, rgba(255,255,255,0.08) 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
