'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { checkIsUserAdmin } from '@/lib/auth/admin';
import { Home, ArrowLeft, Users, Settings, LogOut, Radio, ShieldCheck } from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const verifyAdmin = async () => {
      try {
        const [{ data: authData }, { data: bData }] = await Promise.all([
          supabase.auth.getUser(),
          supabase.from('branding_settings').select('*').single(),
        ]);
        const user = authData?.user || null;
        const bObj = bData as any;
        const customAdmins = bObj?.admin_emails || bObj?.thumbnail_settings?.admin_emails || [];
        if (isMounted) {
          setIsAdmin(checkIsUserAdmin(user, customAdmins));
        }
      } catch (err) {
        console.warn('Navbar admin check note:', err);
      }
    };
    verifyAdmin();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const inEditor = pathname === '/generator/lengkap';
  const navItems = [
    { name: 'Beranda', href: '/generator', icon: inEditor ? ArrowLeft : Home },
    { name: 'Pembicara', href: '/speakers', icon: Users },
    ...(isAdmin
      ? [{ name: 'User Management', shortName: 'Users', href: '/users', icon: ShieldCheck }]
      : []),
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  return (
    <nav
      aria-label="Navigasi utama"
      className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-xs"
    >
      <div className="max-w-7xl mx-auto px-1.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1 sm:gap-2">
        {/* Logo Section */}
        <Link
          href="/generator"
          aria-label="Beranda RRI"
          className="hidden lg:flex items-center gap-3 shrink-0"
        >
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center shadow-md shadow-orange-500/20">
            <Radio className="text-white" size={18} />
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-bold text-slate-900 leading-tight">Thumbnail Generator</p>
            <p className="text-[10px] text-slate-400 font-medium tracking-wide uppercase">
              RRI PRO 1 Banda Aceh
            </p>
          </div>
        </Link>

        {/* Navigation Tabs (Unified for Mobile & Desktop) */}
        <div className="flex min-w-0 overflow-x-auto items-center gap-0 min-[355px]:gap-0.5 sm:gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/60">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const backHome = inEditor && item.href === '/generator';
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                aria-label={backHome ? 'Kembali ke Beranda' : item.name}
                className={`flex shrink-0 min-h-11 items-center gap-1 sm:gap-1.5 px-1 min-[355px]:px-1.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-xs md:text-sm font-semibold ${
                  backHome
                    ? 'bg-orange-100 text-orange-900'
                    : isActive
                      ? 'bg-white text-orange-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon
                  size={16}
                  aria-hidden="true"
                  className={backHome ? 'shrink-0' : 'hidden sm:block shrink-0'}
                />
                {item.shortName ? (
                  <>
                    <span className="hidden md:inline">{item.name}</span>
                    <span className="md:hidden">{item.shortName}</span>
                  </>
                ) : (
                  <span>{item.name}</span>
                )}
              </Link>
            );
          })}
        </div>

        {/* User Action */}
        <div className="flex items-center shrink-0">
          <Button
            onClick={handleLogout}
            aria-label="Keluar"
            size="icon"
            className="min-w-11 min-h-11 md:w-auto md:px-3 text-white hover:bg-slate-700 rounded-lg group"
            title="Keluar"
          >
            <LogOut size={17} className="md:mr-2 group-hover:translate-x-0.5 transition-transform" />
            <span className="hidden md:inline">Keluar</span>
          </Button>
        </div>
      </div>
    </nav>
  );
}
