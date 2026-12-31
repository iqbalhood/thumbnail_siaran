import Image from 'next/image';
import { Albert_Sans } from 'next/font/google';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { checkIsUserAdmin } from '@/lib/auth/admin';
import { extractUserPermissions, filterDialogsForUser } from '@/lib/auth/permissions';
import DialogPicker from './DialogPicker';

const albert = Albert_Sans({ subsets: ['latin'], display: 'swap' });
export const dynamic = 'force-dynamic';

export default async function GeneratorPage({ searchParams }: { searchParams: { dialog?: string } }) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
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
  const admin = checkIsUserAdmin(user, settings?.admin_emails ?? settings?.thumbnail_settings?.admin_emails ?? []);
  const allowed = failed ? [] : filterDialogsForUser(
    dialogs.data, user, admin, extractUserPermissions(settings)
  );
  // Keep existing links to specific dialogs working.
  const requested = allowed.find(d => d.id === searchParams.dialog || d.name === searchParams.dialog);
  if (requested) redirect('/generator/lengkap?dialog=' + encodeURIComponent(requested.id));

  return (
    <div className={albert.className + ' min-h-screen bg-slate-50 text-[#07276f]'}>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center gap-6 px-5 py-5">
          <Image src="/images/rri-brand.png" width={116} height={72} alt="RRI" priority unoptimized />
          <div className="text-xl font-extrabold leading-tight sm:text-2xl">
            Studio Siaran
            <div className="text-base font-medium text-slate-600">Banda Aceh</div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-7 sm:py-12">
        <h1 className="text-3xl font-extrabold">Pilih dialog</h1>
        <p className="mb-6 mt-2 text-lg text-slate-700">Pilih acara untuk mengedit thumbnail dan poster.</p>
        {failed ? (
          <div role="alert">
            <p>Daftar dialog gagal dimuat.</p>
            <a className="inline-block py-4 font-bold underline" href="/generator">Coba lagi</a>
          </div>
        ) : allowed.length ? (
          <DialogPicker dialogs={allowed} />
        ) : (
          <p className="text-lg">Belum ada dialog untuk akun Anda. Hubungi admin untuk meminta akses.</p>
        )}
      </main>
    </div>
  );
}
