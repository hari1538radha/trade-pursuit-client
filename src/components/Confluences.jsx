import { useState } from 'react';
import { ChipGroup } from './ui.jsx';
import { concepts } from '../quant/catalog.js';
import { useApp } from '../store/AppContext.jsx';

export default function Confluences({ value = [], onChange, options = [], onAdd }) {
  const [group, choose] = useState(Object.keys(concepts)[0]);
  const { notify } = useApp();
  const change = (tags) => {
    if (tags.length > 30) return notify('Select up to 30 confluences per trade.');
    if (tags.some((t) => t.length > 60)) return notify('Use up to 60 characters per tag.');
    onChange(tags);
  };
  return (
    <div className="q-concepts">
      <div className="q-tabs">
        {Object.keys(concepts).map((k) => (
          <button
            type="button"
            key={k}
            className={'btn sm ' + (group === k ? 'primary' : 'ghost')}
            aria-pressed={group === k}
            onClick={() => choose(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <p className="muted small">
        Mark what you observed at entry. Selected tags stay visible across groups.
      </p>
      <ChipGroup
        options={[...concepts[group], ...options]}
        value={value}
        onChange={change}
        onAdd={
          onAdd
            ? (v) => {
                if (v.length <= 60 && value.length < 30) onAdd(v);
              }
            : undefined
        }
        addLabel="Add confluence…"
      />
    </div>
  );
}
