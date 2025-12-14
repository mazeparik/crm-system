// src/pages/FirmyAutocomplete.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';

export default function FirmyAutocomplete({ value, onSelect, placeholder = "Wpisz nazwę firmy..." }) {
  const [q, setQ] = useState(value || '');
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const controllerRef = useRef(null);

  const debouncedQ = useMemo(() => q.trim(), [q]);

  useEffect(() => {
    if (!debouncedQ || debouncedQ.length < 2) { setList([]); setOpen(false); return; }
    if (controllerRef.current) controllerRef.current.abort();
    controllerRef.current = new AbortController();
    setLoading(true);
    axios.get('/api/firmy/search', { params: { q: debouncedQ, limit: 10 }, signal: controllerRef.current.signal })
      .then(res => { setList(res.data || []); setOpen(true); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [debouncedQ]);

  const pick = (item) => { setQ(item.nazwa); setOpen(false); onSelect?.(item); };

  return (
    <div style={{ position: 'relative', minWidth: 260 }}>
      <input
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder={placeholder}
        onFocus={() => { if (list.length) setOpen(true); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        style={{ width: '100%', padding: '10px 12px', border: '1px solid #ddd', borderRadius: 8 }}
      />
      {loading && <div style={{ position:'absolute', right:10, top:'50%', transform:'translateY(-50%)', fontSize:12, color:'#9ca3af' }}>Szukam…</div>}
      {open && list.length > 0 && (
        <ul style={{
          position:'absolute', top:'110%', left:0, right:0, background:'#fff', border:'1px solid #e5e7eb',
          borderRadius:10, maxHeight:280, overflow:'auto', zIndex:20, boxShadow:'0 10px 24px rgba(0,0,0,.08)', margin:0, padding:0, listStyle:'none'
        }}>
          {list.map((it, i) => (
            <li key={i} onMouseDown={() => pick(it)} style={{ padding:'8px 10px', cursor:'pointer' }}>
              <div style={{ fontWeight:600 }}>{it.nazwa}</div>
              <div style={{ fontSize:12, color:'#6b7280' }}>
                {it.nip ? `NIP: ${it.nip}` : it.krs ? `KRS: ${it.krs}` : it.regon ? `REGON: ${it.regon}` : null}
                {it.adres ? ` • ${it.adres}` : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
