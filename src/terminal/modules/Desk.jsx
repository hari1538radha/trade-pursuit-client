import Macro from '../../pages/Macro.jsx';
import { Info } from '../ui.jsx';

/** The Gold & Nasdaq macro desk (formerly the Macro page), now inside the Terminal */
export default function Desk() {
  return (
    <>
      <div className="t-title"><h1>DESK · Gold & Nasdaq desk</h1><p>The XAUUSD and NQ playbook: months / weeks / today outlook, CPI, jobs and Fed reactions, drivers, regimes, positioning and news for the two markets you trade.</p><Info k="process" /></div>
      <div className="t-embed"><Macro /></div>
    </>
  );
}
