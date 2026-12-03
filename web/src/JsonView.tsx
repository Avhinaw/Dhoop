/** Read-only pretty-printed JSON. */
export function JsonView({ value }: { value: unknown }) {
  return (
    <pre
      className="overflow-auto rounded-xl bg-neutral-900 p-4 font-mono text-xs leading-relaxed text-neutral-100"
      style={{ maxHeight: 832 }}
    >
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}
