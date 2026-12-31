'use client';

import { useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';

type Dialog = { id: string; name: string };

export default function DialogPicker({ dialogs }: { dialogs: Dialog[] }) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const matches = dialogs.filter(d => d.name.toLowerCase().includes(search));

  return (
    <>
      {dialogs.length > 5 && (
        <label className="mb-5 flex items-center gap-3 rounded-lg border border-slate-400 bg-white px-4 focus-within:ring-2 focus-within:ring-[#0076e8]">
          <Search aria-hidden="true" size={22} />
          <input
            type="search"
            aria-label="Cari dialog"
            placeholder="Cari nama dialog"
            className="h-14 min-w-0 flex-1 bg-transparent text-lg text-slate-900 outline-none placeholder:text-slate-500"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </label>
      )}
      <ul className="divide-y divide-slate-200 border-y border-slate-200 bg-white">
        {matches.map(d => (
          <li key={d.id}>
            <a
              href={'/generator/lengkap?dialog=' + encodeURIComponent(d.id)}
              className="flex min-h-16 items-center justify-between gap-4 px-4 py-4 text-lg font-bold hover:bg-blue-50 focus-visible:outline-[#0076e8] active:bg-blue-100"
            >
              <span className="min-w-0 break-words">{d.name}</span>
              <ChevronRight className="shrink-0 text-[#0076e8]" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      {!matches.length && <p role="status" className="py-4 text-lg">Dialog tidak ditemukan. Coba nama lain.</p>}
    </>
  );
}
