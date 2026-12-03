import { useState } from 'react';

type Status = 'idle' | 'copied' | 'failed';

export function CopyCodeButton({ getCode }: { getCode: () => string }) {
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

  const label = { idle: 'Copy code', copied: 'Copied!', failed: 'Copy failed' }[status];

  return (
    <button
      type="button"
      onClick={copy}
      className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-700"
    >
      {label}
    </button>
  );
}
