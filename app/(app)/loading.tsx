const Bar = ({ className }: { className: string }) => <div className={`rounded-sm bg-line ${className}`} />;
/** Same outline as a list page, so nothing jumps when the data arrives. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-6">
      <Bar className="h-7 w-44" />
      <div className="h-24 rounded-panel border bg-surface" />
      <div className="divide-y rounded-panel border bg-surface">{[52, 40, 60, 44, 56].map((w) => (
        <div key={w} className="flex items-center justify-between px-5 py-4"><div className="space-y-2"><div className="h-3 rounded-sm bg-line" style={{ width: w * 3 }} /><Bar className="h-2.5 w-20" /></div><Bar className="h-3 w-20" /></div>))}</div>
    </div>
  );
}
