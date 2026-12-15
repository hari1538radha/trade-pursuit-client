import { useState } from 'react';
import { FileText, FileSpreadsheet } from 'lucide-react';
import { download } from '../lib/csv.js';
import { recordsCsv } from '../lib/records.js';
import { today } from '../lib/dates.js';
import { useApp } from '../store/AppContext.jsx';

export default function ExportRows({ name, data, csv, hidden = false, disabled = false }) {
  const { notify } = useApp();
  const [busy, setBusy] = useState(false);
  async function run(kind) {
    if (busy || disabled || hidden) return;
    setBusy(true);
    const file = 'trade-pursuit-' + name + '-' + today();
    try {
      const view = data();
      if (!view.rows.length) return notify('No records match these filters.');
      if (kind === 'csv')
        download(file + '.csv', '\uFEFF' + (csv ? csv() : recordsCsv(view)), 'text/csv;charset=utf-8');
      else {
        const { recordsPdf } = await import('../lib/recordsPdf.js');
        recordsPdf(view).save(file + '.pdf');
      }
    } catch {
      notify('Could not create the export. Please retry.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="row tp-noprint tp-exports" aria-busy={busy}>
      {['pdf', 'csv'].map((kind) => (
        <button
          key={kind}
          className="btn sm"
          disabled={disabled || busy || hidden}
          title={
            hidden ? 'Show P&L to export these amounts' : 'Download ' + name + ' as ' + kind.toUpperCase()
          }
          onClick={() => run(kind)}
        >
          {kind === 'pdf' ? <FileText size={15} /> : <FileSpreadsheet size={15} />}
          {kind.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
