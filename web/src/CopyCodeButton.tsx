import { useState } from 'react';

type Status = 'idle' | 'copied' | 'failed';

export function CopyCodeButton({ getCode, compact }: { getCode: () => string; compact?: boolean }) {
  const [status, setStatus] = useState<Status>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getCode());
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
    setTimeout(() => setStatus('idle'), 2000);
  };

  const label = { idle: 'Copy Code', copied: 'Copied!', failed: 'Copy Failed' }[status];

  return (
    <button
      type="button"
      onClick={copy}
      className={
        compact
          ? 'rounded-md border border-stone-300 bg-white px-2 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100'
          : 'rounded-lg bg-orange-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-orange-700'
      }
    >
      {label}
    </button>
  );
}
