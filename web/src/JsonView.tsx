/** Read-only pretty-printed JSON. */
export function JsonView({ value }: { value: unknown }) {
  return (
    <pre className="max-h-[calc(100vh-14rem)] overflow-auto rounded-xl bg-stone-900 p-3 font-mono text-xs leading-relaxed text-stone-100">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}
