'use client';

import { useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { Input } from '@/components/ui/Input';

type Dialog = { id: string; name: string };

export default function DialogPicker({ dialogs }: { dialogs: Dialog[] }) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const matches = dialogs.filter((d) => d.name.toLowerCase().includes(search));

  return (
    <section
      aria-label="Daftar dialog"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      {dialogs.length > 5 && (
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-3 sm:p-4">
          <label className="relative flex min-w-0 max-w-md flex-1 items-center text-slate-400 focus-within:text-orange-500">
            <Search aria-hidden="true" size={19} className="pointer-events-none absolute left-3" />
            <Input
              type="search"
              aria-label="Cari dialog"
              placeholder="Cari nama dialog"
              className="min-h-12 !rounded-xl bg-white pl-10 text-base text-slate-900 focus-visible:border-orange-500 focus-visible:!ring-orange-500"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <span className="shrink-0 text-sm font-medium text-slate-600" role="status">
            {matches.length} dialog
          </span>
        </div>
      )}
      <ul className="divide-y divide-slate-100">
        {matches.map((d) => (
          <li key={d.id}>
            <a
              href={'/generator/lengkap?dialog=' + encodeURIComponent(d.id)}
              className="flex min-h-16 items-center justify-between gap-3 px-4 py-4 font-semibold text-slate-900 hover:bg-orange-50 hover:text-orange-800 focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-orange-500 active:bg-orange-100 sm:px-6 sm:text-lg"
            >
              <span className="min-w-0 break-words">{d.name}</span>
              <ChevronRight className="shrink-0 text-orange-500" size={20} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      {!matches.length && (
        <p className="px-4 py-8 text-center text-slate-600">Dialog tidak ditemukan. Coba nama lain.</p>
      )}
    </section>
  );
}
