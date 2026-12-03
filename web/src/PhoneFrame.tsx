import type { ReactNode } from 'react';

/** 375x812 viewport inside a phone-shaped bezel. */
export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-[44px] bg-neutral-900 p-2.5 shadow-xl">
      <div
        className="flex flex-col overflow-hidden rounded-[34px] bg-white"
        style={{ width: 375, height: 812 }}
      >
        {children}
      </div>
    </div>
  );
}
