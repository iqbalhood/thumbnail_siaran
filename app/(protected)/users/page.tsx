import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { checkIsUserAdmin } from '@/lib/auth/admin';
import { extractUserPermissions } from '@/lib/auth/permissions';
import { UserManagement } from '@/components/settings/UserManagement';
import { getAdminEmails } from '@/lib/auth/accessSettings';

export default async function UsersPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect('/login');

  const { data: branding, error } = await db.from('branding_settings').select('*').single();
  const admins = getAdminEmails(branding);
  if (!error && !checkIsUserAdmin(user, admins)) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-xl font-bold">Halaman ini khusus admin.</h1>
        <Link className="inline-block py-4 font-semibold text-orange-700 underline" href="/generator">
          Kembali ke Beranda
        </Link>
      </main>
    );
  }

  const dialogs = await db.from('dialogs').select('id,name').order('name');
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-3 py-5 sm:px-6 sm:py-10">
      <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
        <ShieldCheck size={24} className="text-orange-500" aria-hidden="true" />
        User Management
      </h1>
      {error || !branding || dialogs.error ? (
        <div role="alert">
          Data pengguna gagal dimuat.
          <a href="/users" className="inline-block p-4 font-semibold underline">
            Coba lagi
          </a>
        </div>
      ) : (
        <UserManagement
          dialogs={dialogs.data}
          currentEmail={user.email || ''}
          initialAdmins={admins}
          initialPermissions={extractUserPermissions(branding)}
        />
      )}
    </main>
  );
}
