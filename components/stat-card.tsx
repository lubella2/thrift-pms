export function StatCard({
  label,
  value,
  sub,
  accent = "denim",
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: "denim" | "mustard" | "green" | "rust";
}) {
  const accentColor = {
    denim: "text-denim",
    mustard: "text-mustard-ink",
    green: "text-thread-green",
    rust: "text-thread-rust",
  }[accent];

  return (
    <div className="tag-card p-4">
      <div className="text-xs font-medium text-ink/50 uppercase tracking-wide">{label}</div>
      <div className={`font-display text-2xl font-semibold mt-1.5 ${accentColor}`}>{value}</div>
      {sub && <div className="text-xs text-ink/45 mt-1">{sub}</div>}
    </div>
  );
}
