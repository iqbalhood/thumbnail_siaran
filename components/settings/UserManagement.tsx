'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Search, UserPlus, X } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { supabase } from '@/lib/supabase/client';
import { SUPER_ADMIN_EMAILS, checkIsUserAdmin } from '@/lib/auth/admin';
import { type UserDialogPermission, extractUserPermissions } from '@/lib/auth/permissions';
import { accessChanged, accessPatch, getAdminEmails, type AccessSettings } from '@/lib/auth/accessSettings';

type Props = {
  dialogs: { id: string; name: string }[];
  currentEmail: string;
  initialAdmins: string[];
  initialPermissions: UserDialogPermission[];
};

const normalize = (email: string) => email.trim().toLowerCase();
const emptyRule: UserDialogPermission = { email: '', allowAll: false, allowedDialogIds: [] };

export function UserManagement({ dialogs, currentEmail, initialAdmins, initialPermissions }: Props) {
  const [admins, setAdmins] = useState(initialAdmins);
  const [permissions, setPermissions] = useState(initialPermissions);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const modal = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState('');
  const [draft, setDraft] = useState(emptyRule);
  const [makeAdmin, setMakeAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const me = normalize(currentEmail);
  const rules = new Map(permissions.map((p) => [normalize(p.email), p]));
  const accounts = new Set(
    [...SUPER_ADMIN_EMAILS, ...admins, me, ...rules.keys()].map(normalize).filter(Boolean),
  );
  const isAdmin = (email: string) => email === me || checkIsUserAdmin({ email }, admins);
  const matches = [...accounts].sort().filter((email) => {
    const rule = rules.get(email);
    return [email, rule?.name, rule?.note].some((value) =>
      value?.toLowerCase().includes(query.trim().toLowerCase()),
    );
  });

  function open(email = '') {
    setEditing(email);
    const rule = rules.get(email);
    setDraft({
      ...emptyRule,
      allowAll: Boolean(email),
      ...rule,
      email,
      allowedDialogIds: rule?.allowedDialogIds ?? [],
    });
    setMakeAdmin(Boolean(email) && isAdmin(email));
    setNotice('');
    setError('');
    modal.current?.showModal();
    modal.current?.querySelector('[data-fields]')?.scrollTo(0, 0);
  }

  async function persist(nextAdmins: string[], nextPermissions: UserDialogPermission[]) {
    setSaving(true);
    setError('');
    try {
      // Preserve unrelated presenter and template changes made while the table was open.
      const [{ data: auth }, { data, error: readError }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from('branding_settings').select('*').single(),
      ]);
      const latest = data as AccessSettings | null;
      if (readError || !latest) throw new Error('Gagal memuat pengaturan terbaru. Coba lagi.');
      if (
        !auth.user ||
        normalize(auth.user.email || '') !== me ||
        !checkIsUserAdmin(auth.user, getAdminEmails(latest))
      ) {
        throw new Error('Akses admin berubah. Muat ulang halaman.');
      }
      if (accessChanged(latest, admins, permissions)) {
        throw new Error('Daftar akses sudah berubah. Muat ulang halaman sebelum mengedit.');
      }
      const patch = accessPatch(latest, nextAdmins, nextPermissions);
      const { data: updated, error: writeError } = await (supabase.from('branding_settings') as any)
        .update(patch)
        .eq('id', latest.id)
        .select('*')
        .single();
      if (writeError || !updated) throw new Error('Gagal menyimpan akses. Periksa koneksi lalu coba lagi.');
      const updatedAdmins = getAdminEmails(updated);
      setAdmins(updatedAdmins);
      setPermissions(extractUserPermissions(updated));
      modal.current?.close();
      setNotice('Perubahan akses disimpan.');
      if (!checkIsUserAdmin(auth.user, updatedAdmins)) window.location.assign('/generator');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Perubahan belum tersimpan. Coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  const email = normalize(draft.email);
  const fixedAdmin =
    checkIsUserAdmin({ email }) || (email === me && !admins.some((a) => normalize(a) === me));
  const fullAccess = fixedAdmin || makeAdmin;
  const validIds = dialogs.filter((d) => draft.allowedDialogIds.includes(d.id)).map((d) => d.id);
  const original = rules.get(editing);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!editing && accounts.has(email))
      return setError('Email sudah ada di tabel. Gunakan Edit pada baris tersebut.');
    if (!fullAccess && !draft.allowAll && !validIds.length)
      return setError('Pilih setidaknya satu dialog.');
    const previouslyAdmin = admins.some((a) => normalize(a) === email);
    let nextAdmins = admins;
    if (!fixedAdmin && previouslyAdmin !== makeAdmin) {
      if (
        !confirm(
          makeAdmin
            ? 'Berikan hak admin dan akses semua dialog kepada ' + email + '?'
            : 'Cabut hak admin dari ' + email + '?',
        )
      )
        return;
      nextAdmins = makeAdmin ? [...admins, email] : admins.filter((a) => normalize(a) !== email);
    }
    const remaining = permissions.filter((p) => normalize(p.email) !== email);
    // Keep a user's previous dialog selection when promoting them to admin.
    const allowAll = fullAccess ? (original?.allowAll ?? true) : draft.allowAll;
    const entry: UserDialogPermission = {
      email,
      name: draft.name?.trim() || undefined,
      note: draft.note?.trim() || undefined,
      allowAll,
      allowedDialogIds: allowAll ? [] : fullAccess ? (original?.allowedDialogIds ?? []) : validIds,
      updatedAt: new Date().toISOString(),
    };
    if (!fullAccess || original || entry.name || entry.note) remaining.push(entry);
    await persist(nextAdmins, remaining);
  }

  function removeRule() {
    if (
      !confirm(
        'Hapus aturan dan catatan untuk ' +
          editing +
          '? Akun tetap ada dan mendapat akses ke semua dialog. Peran admin tetap berlaku.',
      )
    )
      return;
    void persist(
      admins,
      permissions.filter((p) => normalize(p.email) !== editing),
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative flex min-w-0 max-w-md flex-1 basis-52 items-center text-slate-400 focus-within:text-orange-500">
          <Search size={19} className="absolute left-3" aria-hidden="true" />
          <Input
            type="search"
            aria-label="Cari pengguna"
            placeholder="Cari nama atau email"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-12 !rounded-xl bg-white pl-10 text-slate-900 focus-visible:!ring-orange-500"
          />
        </label>
        <Button onClick={() => open()} className="min-h-12 gap-2 !rounded-xl max-sm:grow">
          <UserPlus size={18} aria-hidden="true" />
          Tambah akses
        </Button>
      </div>
      {notice && (
        <p role="status" className="text-sm text-emerald-800">
          {notice}
        </p>
      )}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full table-fixed text-left text-sm text-slate-700">
          <caption className="sr-only">Pengguna dan administrator yang diatur di aplikasi</caption>
          <thead className="border-b border-slate-200 bg-slate-100 text-slate-700">
            <tr>
              <th scope="col" className="px-3 py-3 sm:w-[36%] sm:px-5">
                Pengguna<span className="min-[480px]:hidden"> dan akses</span>
              </th>
              <th scope="col" className="hidden w-36 px-3 py-3 sm:table-cell">
                Peran
              </th>
              <th scope="col" className="hidden w-[30%] py-3 min-[480px]:table-cell sm:w-auto sm:px-3">
                Akses dialog
              </th>
              <th scope="col" className="w-16 py-3 text-center sm:w-24">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {matches.map((address) => {
              const rule = rules.get(address);
              const role = SUPER_ADMIN_EMAILS.includes(address)
                ? 'Super Admin'
                : isAdmin(address)
                  ? 'Admin'
                  : 'Pengguna';
              const access =
                isAdmin(address) || rule?.allowAll
                  ? 'Semua'
                  : dialogs
                      .filter((d) => rule?.allowedDialogIds?.includes(d.id))
                      .map((d) => d.name)
                      .join(', ') || 'Tidak ada';
              return (
                <tr key={address} className="hover:bg-slate-50">
                  <th scope="row" className="px-3 py-3 font-normal [overflow-wrap:anywhere] sm:px-5">
                    {rule?.name && <div className="font-semibold text-slate-900">{rule.name}</div>}
                    <span className={rule?.name ? 'text-slate-600' : 'font-medium text-slate-900'}>
                      {address.split('@')[0]}
                      <wbr />@{address.split('@')[1]}
                    </span>
                    {address === me && <span className="text-slate-500"> (Anda)</span>}
                    <div className="mt-1 font-medium text-slate-600 sm:hidden">
                      {role}
                      <span className="min-[480px]:hidden">
                        {' '}
                        · {access === 'Semua' ? 'Semua dialog' : access}
                      </span>
                    </div>
                  </th>
                  <td className="hidden px-3 py-3 sm:table-cell">{role}</td>
                  <td className="hidden py-3 [overflow-wrap:anywhere] min-[480px]:table-cell sm:px-3">
                    {access}
                  </td>
                  <td className="text-center">
                    <button
                      type="button"
                      onClick={() => open(address)}
                      aria-label={'Edit akses ' + address}
                      className="min-h-12 min-w-12 rounded-lg font-semibold text-orange-800 hover:bg-orange-50 focus-visible:outline-orange-500"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              );
            })}
            {!matches.length && (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center">
                  Pengguna tidak ditemukan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <dialog
        ref={modal}
        aria-labelledby="access-title"
        onCancel={(event) => {
          if (saving) event.preventDefault();
        }}
        className="m-auto w-[calc(100%-1.5rem)] max-w-lg overflow-hidden rounded-2xl text-slate-900 shadow-xl backdrop:bg-slate-900/50"
      >
        <form onSubmit={save} className="flex max-h-[90dvh] flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2 sm:px-6">
            <h2 id="access-title" className="text-lg font-bold">
              {editing ? 'Edit akses' : 'Tambah akses'}
            </h2>
            <button
              type="button"
              disabled={saving}
              aria-label="Tutup"
              onClick={() => modal.current?.close()}
              className="grid h-11 w-11 place-items-center"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div data-fields className="min-h-0 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
            <label className="block text-sm font-semibold">
              Email pengguna
              <Input
                required
                type="email"
                readOnly={!!editing}
                className="mt-1 min-h-12 font-normal read-only:bg-slate-50"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              />
            </label>
            {!editing && (
              <p className="text-sm text-slate-600">
                Gunakan email yang sudah terdaftar. Formulir ini hanya mengatur akses.
              </p>
            )}
            <label className="block text-sm font-semibold">
              Nama (opsional)
              <Input
                className="mt-1 min-h-12 font-normal"
                value={draft.name || ''}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            <label className="block text-sm font-semibold">
              Peran
              <select
                disabled={fixedAdmin}
                className="mt-1 block h-12 w-full rounded-lg border border-slate-300 bg-white px-3 font-normal"
                value={fullAccess ? 'admin' : 'user'}
                onChange={(e) => setMakeAdmin(e.target.value === 'admin')}
              >
                <option value="user">Pengguna</option>
                <option value="admin">
                  {SUPER_ADMIN_EMAILS.includes(email) ? 'Super Admin' : 'Admin'}
                </option>
              </select>
            </label>
            {fullAccess ? (
              <p className="text-sm text-slate-600">Admin dapat mengakses semua dialog.</p>
            ) : (
              <fieldset>
                <legend className="text-sm font-semibold">Akses dialog</legend>
                <label className="flex min-h-12 items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-orange-600"
                    checked={draft.allowAll}
                    onChange={(e) => setDraft({ ...draft, allowAll: e.target.checked })}
                  />
                  Semua dialog
                </label>
                {!draft.allowAll && (
                  <>
                    <div className="flex flex-wrap gap-4 text-sm font-semibold text-orange-800">
                      <button
                        type="button"
                        className="min-h-11"
                        onClick={() => setDraft({ ...draft, allowedDialogIds: dialogs.map((d) => d.id) })}
                      >
                        Pilih semua
                      </button>
                      <button
                        type="button"
                        className="min-h-11"
                        onClick={() => setDraft({ ...draft, allowedDialogIds: [] })}
                      >
                        Kosongkan
                      </button>
                    </div>
                    <div className="max-h-52 divide-y overflow-y-auto rounded-lg border px-3">
                      {!dialogs.length && <p className="py-3">Belum ada dialog.</p>}
                      {dialogs.map((d) => (
                        <label key={d.id} className="flex min-h-12 items-center gap-3 py-2 text-sm">
                          <input
                            type="checkbox"
                            className="h-5 w-5 shrink-0 accent-orange-600"
                            checked={draft.allowedDialogIds.includes(d.id)}
                            onChange={(event) =>
                              setDraft({
                                ...draft,
                                allowedDialogIds: event.target.checked
                                  ? [...draft.allowedDialogIds, d.id]
                                  : draft.allowedDialogIds.filter((id) => id !== d.id),
                              })
                            }
                          />
                          {d.name}
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </fieldset>
            )}
            <label className="block text-sm font-semibold">
              Catatan (opsional)
              <Input
                className="mt-1 min-h-12 font-normal"
                value={draft.note || ''}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </label>
            {original && (
              <button
                type="button"
                disabled={saving}
                onClick={removeRule}
                className="min-h-12 text-sm font-semibold text-red-700"
              >
                Hapus aturan
              </button>
            )}
          </div>
          {error && (
            <p className="px-4 py-2 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}
          <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t px-4 py-3 sm:px-6">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => modal.current?.close()}
              className="min-h-12"
            >
              Batal
            </Button>
            <Button type="submit" isLoading={saving} className="min-h-12">
              Simpan
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
