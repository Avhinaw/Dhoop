
import { useEffect, useState, type ReactNode } from 'react';
import type { DeviceType } from './editor/uiStore';

interface PhoneFrameProps {
  children: ReactNode;
  width?: number;
  height?: number;
  deviceType?: DeviceType;
  theme?: 'light' | 'dark';
}

export function PhoneFrame({
  children,
  width = 375,
  height = 812,
  deviceType = 'mobile',
  theme = 'light',
}: PhoneFrameProps) {
  const isTablet = deviceType === 'tablet';
  const isDark = theme === 'dark';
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
    <div className="relative isolate mx-auto">
      {/* Left buttons */}
      {!isTablet && (
        <>
          <div className="absolute -left-[4px] top-[120px] z-20 h-[25px] w-[4px] rounded-l-sm bg-gradient-to-r from-[#222] to-[#888]" />
          <div className="absolute -left-[4px] top-[168px] z-20 h-[46px] w-[4px] rounded-l-sm bg-gradient-to-r from-[#222] to-[#888]" />
          <div className="absolute -left-[4px] top-[226px] z-20 h-[46px] w-[4px] rounded-l-sm bg-gradient-to-r from-[#222] to-[#888]" />
          <div className="absolute -right-[4px] top-[175px] z-20 h-[70px] w-[4px] rounded-r-sm bg-gradient-to-l from-[#222] to-[#888]" />
        </>
      )}

      {/* Metallic frame */}
      <div
        className={`relative border border-[#555] bg-gradient-to-br from-[#777] via-[#252525] to-[#555] shadow-[0_35px_80px_rgba(0,0,0,0.35)] ${
          isTablet
            ? 'rounded-[30px] p-[7px]'
            : 'rounded-[53px] p-[3px]'
        }`}
      >
        <div
          className={`relative border border-[#171717] bg-[#050505] ${
            isTablet ? 'rounded-[23px] p-[5px]' : 'rounded-[49px] p-[5px]'
          }`}
        >
          {/* Screen */}
          <div
            data-testid="screen-viewport"
            className={`relative flex flex-col overflow-hidden ${
              isTablet ? 'rounded-[18px]' : 'rounded-[43px]'
            } ${isDark ? 'bg-[#0b0e14]' : 'bg-white'}`}
            style={{ width, height }}
          >
            {/* iOS status bar */}
            {!isTablet && (
              <div
                data-testid="phone-status-bar"
                className={`pointer-events-none relative z-40 flex h-[48px] shrink-0 items-start justify-between px-[46px] pt-[14px] ${
                  isDark ? 'text-white' : 'text-black'
                }`}
              >
                <span className="text-[13px] font-semibold tracking-tight">
                  {statusTime}
                </span>

                {/* Dynamic Island */}
                <div className="absolute left-1/2 top-[9px] h-[28px] w-[92px] -translate-x-1/2 rounded-full border border-[#080808] bg-black shadow-inner" />

                {/* Signal, WiFi, Battery */}
                <div className="flex items-center gap-[5px] pt-[1px]">
                  <svg width="16" height="13" viewBox="0 0 16 13" fill="currentColor">
                    <rect x="1" y="8" width="2.5" height="4" rx=".7" />
                    <rect x="5" y="6" width="2.5" height="6" rx=".7" />
                    <rect x="9" y="3" width="2.5" height="9" rx=".7" />
                    <rect x="13" y="1" width="2" height="11" rx=".7" />
                  </svg>

                  <svg width="16" height="13" viewBox="0 0 16 13" fill="none">
                    <path d="M1 4.5C5.2 1 10.8 1 15 4.5M3.5 7C6.2 4.8 9.8 4.8 12.5 7M6.2 9.5C7.3 8.6 8.7 8.6 9.8 9.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    <circle cx="8" cy="11.5" r="1" fill="currentColor" />
                  </svg>

                  <svg width="22" height="12" viewBox="0 0 22 12">
                    <rect x=".5" y="1" width="18" height="10" rx="3" stroke="currentColor" />
                    <rect x="2.5" y="3" width="14" height="6" rx="1.5" fill="currentColor" />
                    <path d="M20 4V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
              </div>
            )}

            {/* App content starts below the status bar and camera cutout. */}
            <div data-testid="phone-app-root" className="relative flex min-h-0 flex-1 flex-col">
              {children}
            </div>

            {/* Home indicator */}
            {!isTablet && (
              <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-40 flex h-[30px] items-end justify-center pb-[8px]">
                <div
                  className={`h-[4px] w-[108px] rounded-full ${
                    isDark ? 'bg-white' : 'bg-black'
                  }`}
                />
              </div>
            )}

            {/* Screen border */}
            <div
              className={`pointer-events-none absolute inset-0 z-50 ${
                isTablet ? 'rounded-[18px]' : 'rounded-[43px]'
              } ring-1 ${
                isDark ? 'ring-white/[0.06]' : 'ring-black/[0.06]'
              }`}
            />
          </div>
        </div>

        <div className="pointer-events-none absolute inset-[1px] rounded-[inherit] border border-white/[0.12]" />
      </div>
    </div>
  );
}
