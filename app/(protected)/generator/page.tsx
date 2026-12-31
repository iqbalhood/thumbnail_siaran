import { MessagesSquare } from 'lucide-react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { checkIsUserAdmin } from '@/lib/auth/admin';
import { extractUserPermissions, filterDialogsForUser } from '@/lib/auth/permissions';
import DialogPicker from './DialogPicker';

export default async function GeneratorPage({ searchParams }: { searchParams: { dialog?: string } }) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login');

  const [dialogs, branding] = await Promise.all([
    db.from('dialogs').select('id,name').order('name'),
    db.from('branding_settings').select('*').maybeSingle(),
  ]);
  const failed = dialogs.error || branding.error;
  const settings = branding.data as {
    admin_emails?: string[];
    thumbnail_settings?: { admin_emails?: string[] };
  } | null;
  const admin = checkIsUserAdmin(
    user,
    settings?.admin_emails ?? settings?.thumbnail_settings?.admin_emails ?? [],
  );
  const allowed = failed
    ? []
    : filterDialogsForUser(dialogs.data, user, admin, extractUserPermissions(settings));
  // Keep existing links to specific dialogs working.
  const requested = allowed.find((d) => d.id === searchParams.dialog || d.name === searchParams.dialog);
  if (requested) redirect('/generator/lengkap?dialog=' + encodeURIComponent(requested.id));

  return (
    <main className="mx-auto max-w-5xl px-3 sm:px-6 py-5 sm:py-10 space-y-6 sm:space-y-8">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
          <MessagesSquare size={24} className="text-orange-500" aria-hidden="true" />
          Pilih Dialog
        </h1>
        <p className="text-sm text-slate-600">Pilih acara untuk mengedit thumbnail dan poster.</p>
      </header>
      {failed ? (
        <div role="alert" className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-700">
          <p>Daftar dialog gagal dimuat.</p>
          <a
            className="mt-3 inline-flex min-h-12 items-center rounded-xl bg-slate-900 px-5 font-semibold text-white hover:bg-slate-800"
            href="/generator"
          >
            Coba lagi
          </a>
        </div>
      ) : allowed.length ? (
        <DialogPicker dialogs={allowed} />
      ) : (
        <p className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-700">
          Belum ada dialog untuk akun Anda. Hubungi admin untuk meminta akses.
        </p>
      )}
    </main>
  );
}
