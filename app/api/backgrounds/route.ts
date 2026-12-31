import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { checkIsUserAdmin } from '@/lib/auth/admin';
import { extractUserPermissions, filterDialogsForUser } from '@/lib/auth/permissions';

export const dynamic = 'force-dynamic';

export async function GET() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return new NextResponse(null, { status: 401 });

  // Use the same program permissions as the original generator, before sending URLs.
  const [dialogs, branding, presenters] = await Promise.all([
    db.from('dialogs').select('id,name').order('name'),
    db.from('branding_settings').select('*').maybeSingle(),
    db
      .from('presenters')
      .select('id,name,dialog_id,background_url')
      .not('background_url', 'is', null)
      .order('name'),
  ]);
  if (dialogs.error || branding.error || presenters.error)
    return new NextResponse(null, { status: 503 });
  const settings = branding.data as {
    admin_emails?: string[];
    thumbnail_settings?: { admin_emails?: string[] };
  } | null;
  const admin = checkIsUserAdmin(
    user,
    settings?.admin_emails ?? settings?.thumbnail_settings?.admin_emails ?? [],
  );
  const allowed = filterDialogsForUser(dialogs.data, user, admin, extractUserPermissions(settings));
  const photos = presenters.data as {
    id: string;
    name: string;
    dialog_id: string;
    background_url: string;
  }[];
  const programs = allowed
    .map(({ id, name }) => ({
      id,
      name,
      templates: photos
        .filter((p) => p.dialog_id === id && p.background_url)
        .map((p) => ({ id: p.id, name: p.name, url: p.background_url })),
    }))
    .filter((p) => p.templates.length);
  return NextResponse.json(programs, { headers: { 'Cache-Control': 'private, no-store' } });
}
