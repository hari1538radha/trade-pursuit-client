// The API caps a single page at 5,000 records. Keep plans in the same snapshot as results.
export async function loadHistory(list, active = () => true) {
  const first = await list({ includeContracts: 1 });
  if (first.trades.length >= first.total) return first.trades;
  const rows = new Map(first.trades.map((t) => [t.id, t]));
  let offset = first.trades.length;
  while (offset && offset < first.total && active()) {
    const { trades } = await list({ includeContracts: 1, skip: offset });
    if (!trades.length) break;
    for (const t of trades) rows.set(t.id, t);
    offset += trades.length;
  }
  return [...rows.values()];
}
