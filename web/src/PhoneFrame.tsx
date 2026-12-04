import type { ReactNode } from 'react';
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
  return (
    <div className={`${isTablet ? 'rounded-[28px] p-3' : 'rounded-[44px] p-2.5'} bg-neutral-900 shadow-xl`}>
      <div
        data-testid="screen-viewport"
        className="flex flex-col overflow-hidden rounded-[34px] bg-white"
        style={{
          width,
          height,
          borderRadius: isTablet ? 18 : 34,
        }}
      >
        {children}
      </div>
    </div>
  );
}
