import { useRef, useState } from 'react';
import { Download, Printer, FileSpreadsheet, X } from 'lucide-react';
import { download } from '../lib/csv.js';
import { csvField } from '../lib/records.js';
import { today } from '../lib/dates.js';

// Only the rendered table cells are exported. No hidden columns, form values or underlying API objects.
export default function PageDownload({ name, selector = '.main-card', className = '', afterOpen }) {
  const dialog = useRef(null);
  const [tables, setTables] = useState([]);
  const open = () => {
    const visible = (node) => node.getClientRects().length && getComputedStyle(node).visibility === 'visible';
    const views = Array.from(document.querySelectorAll(selector + ' table'))
      .filter(visible)
      .map((table) => {
        const rows = Array.from(table.rows)
          .filter(visible)
          .map((row) =>
            Array.from(row.cells)
              .filter(visible)
              .map((c) => c.innerText.trim()),
          );
        const label =
          table.caption?.innerText ||
          table.closest('.card, .t-panel, section')?.querySelector('h2,h3,.t-pt')?.innerText ||
          rows[0]?.filter(Boolean).slice(0, 3).join(' / ');
        return { label, rows };
      })
      .filter((t) => t.rows.length > 1);
    setTables(views);
    afterOpen?.();
    dialog.current.showModal();
  };
  return (
    <>
      <button className={className} title="Download page" aria-label="Download page" onClick={open}>
        <Download size={17} />
      </button>
      <dialog
        className="tp-command tp-save"
        ref={dialog}
        aria-label="Download options"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
        onClose={() => setTables([])}
      >
        <div className="row">
          <b className="grow">{name} downloads</b>
          <button aria-label="Close" onClick={() => dialog.current.close()}>
            <X size={17} />
          </button>
        </div>
        <div className="tp-results">
          <button
            onClick={() => {
              dialog.current.close();
              window.print();
            }}
          >
            <Printer size={17} />
            Print or save this view as PDF
          </button>
          {tables.length > 0 && <p className="muted small">CSV exports include visible table text only.</p>}
          {tables.map(({ label, rows }, i) => (
            <button
              key={i}
              onClick={() => {
                download(
                  'trade-pursuit-' +
                    name.replace(/[^a-z0-9]+/gi, '-') +
                    '-' +
                    today() +
                    '-' +
                    (i + 1) +
                    '.csv',
                  '\uFEFF' + rows.map((row) => row.map(csvField).join(',')).join('\r\n'),
                );
                dialog.current.close();
              }}
            >
              <FileSpreadsheet size={16} />
              CSV · {label || 'Table ' + (i + 1)}
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
