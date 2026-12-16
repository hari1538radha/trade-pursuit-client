import { jsPDF } from 'jspdf';
import { today } from './dates.js';

const clean = (v) =>
  String(v ?? '')
    .replace(/₹/g, 'INR ')
    .replace(/[−–—]/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

export function recordsPdf({ title, columns, rows, summary = [] }) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4', compress: true });
  const { width, height } = doc.internal.pageSize;
  const W = width - 72;
  const weights = columns.map((c) =>
    /firm|program|setup|instrument|account|name/i.test(c) ? 1.5 : /grade|^R$|^Side$/.test(c) ? 0.68 : 1,
  );
  const unit = W / weights.reduce((s, n) => s + n, 0);
  const widths = weights.map((w) => unit * w);
  function text(x, y, s, size = 10, color = '#152642', bold = false) {
    doc
      .setFont('helvetica', bold ? 'bold' : 'normal')
      .setFontSize(size)
      .setTextColor(color)
      .text(clean(s), x, y);
  }
  let y;
  function startPage() {
    text(36, 34, 'TRADE PURSUIT     /     ' + today(), 9, '#245bea', true);
    text(36, 66, title, 22, '#142541', true);
    text(36, 87, summary.join('    /    '), 10, '#4c5d74');
    doc.setFillColor('#172a47').rect(36, 103, W, 24, 'F');
    let x = 36;
    columns.forEach((v, i) => {
      text(x + 6, 119, v, 9, '#ffffff', true);
      x += widths[i];
    });
    y = 127;
  }
  startPage();
  rows.forEach((row, i) => {
    doc.setFont('helvetica', 'normal').setFontSize(9);
    const cells = row.map((v, j) =>
      doc.splitTextToSize(
        clean(
          typeof v === 'number' && !/^(Days|Trades|Wins|Losses|Flat|Purchases|Payouts|Qty|Trades ahead)$/.test(columns[j])
            ? v.toFixed(2)
            : v,
        ),
        widths[j] - 14,
      ),
    );
    const h = 12 + Math.max(1, ...cells.map((a) => a.length)) * 11;
    if (y + h > height - 40) {
      doc.addPage();
      startPage();
    }
    if (i % 2 === 0) doc.setFillColor('#f3f6fb').rect(36, y, W, h, 'F');
    let x = 36;
    cells.forEach((lines, j) => {
      lines.forEach((v, k) => text(x + 6, y + 15 + 11 * k, v, 9));
      x += widths[j];
    });
    y += h;
  });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor('#dbe3ef').line(36, height - 32, width - 36, height - 32);
    text(
      36,
      height - 17,
      rows.length + ' records   /   Filtered view   /   See CSV for original text and precision',
      8,
      '#56667d',
    );
    text(width - 86, height - 17, i + ' / ' + pages, 8, '#56667d');
  }
  return doc;
}
