import { extractUserPermissions, type UserDialogPermission } from './permissions';

export type AccessSettings = {
  id: string;
  admin_emails?: string[];
  user_permissions?: UserDialogPermission[];
  thumbnail_settings?: {
    admin_emails?: string[];
    user_permissions?: UserDialogPermission[];
    [key: string]: unknown;
  };
};

export function getAdminEmails(settings: AccessSettings | null): string[] {
  return settings?.admin_emails ?? settings?.thumbnail_settings?.admin_emails ?? [];
}

// Older installations store access rules only inside thumbnail_settings.
export function accessPatch(
  settings: AccessSettings,
  admins: string[],
  permissions: UserDialogPermission[],
) {
  return {
    ...('admin_emails' in settings && { admin_emails: admins }),
    ...('user_permissions' in settings && { user_permissions: permissions }),
    thumbnail_settings: {
      ...settings.thumbnail_settings,
      admin_emails: admins,
      user_permissions: permissions,
    },
  };
}

export function accessChanged(
  settings: AccessSettings,
  admins: string[],
  permissions: UserDialogPermission[],
) {
  return (
    JSON.stringify(getAdminEmails(settings)) !== JSON.stringify(admins) ||
    JSON.stringify(extractUserPermissions(settings)) !== JSON.stringify(permissions)
  );
}
