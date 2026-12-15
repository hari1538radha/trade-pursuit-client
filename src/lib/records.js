// Keep numbers numeric. Escape untrusted spreadsheet text, including leading whitespace.
export function csvField(value) {
  let s = String(value ?? '');
  if (typeof value === 'string' && (/^\s*[=+\-@]/.test(s) || /^[\t\r]/.test(s))) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export function recordsCsv({ columns, rows }) {
  return [columns, ...rows].map((row) => row.map(csvField).join(',')).join('\r\n');
}

export function tradeRecords(trades, title, summary, currency = 'USD') {
  const rows = trades
    .filter((t) => !t.noTrade)
    .map((t) => [t.date, t.symbol, t.direction, t.session, t.playbook, t.grade, t.realizedRR, t.pnl]);
  return {
    title,
    columns: ['Date', 'Instrument', 'Side', 'Session', 'Setup', 'Grade', 'R', 'Net ' + currency],
    rows,
    summary: [
      summary.count + ' trades',
      summary.wins + ' wins',
      summary.losses + ' losses',
      'Net ' + currency + ' ' + summary.total.toFixed(2),
      'Average ' + currency + ' ' + summary.expectancy.toFixed(2),
    ],
  };
}
