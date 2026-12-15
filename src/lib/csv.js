import { csvField } from './records.js';
const COLS = ['date', 'symbol', 'direction', 'pnl', 'size', 'entry', 'exit', 'entryTime', 'exitTime', 'session', 'assetClass', 'tradeType', 'playbook', 'grade', 'realizedRR', 'plannedRR', 'notes'];

export function toCSV(trades) {
  return [COLS.join(','), ...trades.filter((t) => !t.noTrade).map((t) => COLS.map((c) => csvField(t[c])).join(','))].join('\n');
}

/** Read quoted CSV fields, including commas, escaped quotes and multiline journal notes. */
export function csvRows(text, delimiter = ',') {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i+1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (c === delimiter || c === '\n' || c === '\r')) {
      row.push(cell);
      cell = '';
      if (c !== delimiter) {
        if (row.some(value => value.trim())) rows.push(row);
        row = [];
      }
    } else cell += c;
  }
  row.push(cell);
  if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

/** Accepts our own export plus common broker headers (Symbol, Side, P&L, Profit, Date...) */
export function fromCSV(text) {
  const lines = csvRows(text);
  if (lines.length < 2) return [];
  const head = lines[0].map((h) => h.trim().toLowerCase().replace(/[^a-z]/g, ''));
  const idx = (...names) => head.findIndex((h) => names.includes(h));
  const I = {
    date: idx('date', 'closedate', 'exittime', 'closetime', 'tradedate', 'boughttimestamp'), symbol: idx('symbol', 'instrument', 'contract', 'ticker'),
    dir: idx('direction', 'side', 'type'), pnl: idx('pnl', 'profit', 'netpnl', 'pl', 'realizedpnl', 'netprofit', 'netusd'),
    size: idx('size', 'qty', 'quantity', 'volume', 'lots'), entry: idx('entry', 'entryprice', 'openprice', 'buyprice'), exit: idx('exit', 'exitprice', 'closeprice', 'sellprice'),
    notes: idx('notes', 'comment'), session: idx('session'), grade: idx('grade'), playbook: idx('playbook', 'setup', 'strategy'), rr: idx('realizedrr', 'rr', 'r'),
  };
  if (I.date < 0 || I.pnl < 0) throw new Error('CSV needs at least a Date and a P&L/Profit column');
  const num = (s) => { const n = parseFloat(String(s ?? '').replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1')); return Number.isFinite(n) ? n : undefined; };
  const normDate = (s) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s); if (!isNaN(d)) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const m = String(s).match(/(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : null;
  };
  return lines.slice(1).map((c) => {
    const dir = I.dir >= 0 ? (c[I.dir] || '').toLowerCase() : 'long';
    const t = {
      date: normDate(c[I.date]), symbol: I.symbol >= 0 ? (c[I.symbol] || '').toUpperCase().slice(0, 20) : '',
      direction: /sell|short/.test(dir) ? 'short' : 'long', pnl: num(c[I.pnl]) ?? 0,
      size: I.size >= 0 ? num(c[I.size]) : undefined, entry: I.entry >= 0 ? num(c[I.entry]) : undefined, exit: I.exit >= 0 ? num(c[I.exit]) : undefined,
      notes: I.notes >= 0 ? c[I.notes] : undefined, session: I.session >= 0 ? c[I.session] : undefined,
      grade: I.grade >= 0 && ['A+', 'A', 'B', 'C', 'F'].includes(c[I.grade]) ? c[I.grade] : undefined,
      playbook: I.playbook >= 0 ? c[I.playbook] : undefined, realizedRR: I.rr >= 0 ? num(c[I.rr]) : undefined,
    };
    return t;
  }).filter((t) => t.date);
}

export function download(name, text, type = 'text/csv') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
