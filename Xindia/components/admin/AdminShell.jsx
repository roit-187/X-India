'use client';

import { usePathname } from 'next/navigation';
import AdminSidebar from './AdminSidebar';
import AdminRealtimeAlerts from './AdminRealtimeAlerts';
import BfcacheReload from '@/components/BfcacheReload';

export default function AdminShell({ children, mobile = false }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/admin/login' || (typeof pathname === 'string' && pathname.startsWith('/admin/login/'));

  if (isLoginPage) {
    return (
      <div className="admin-login-shell">
        <BfcacheReload />
        {children}
      </div>
    );
  }

  if (mobile || pathname === '/admin/mobile') {
    return <main className="admin-main" style={{ margin: 0, width: '100%', padding: 14 }}>{children}</main>;
  }

  return (
    <div className="admin-shell">
      <BfcacheReload />
      <AdminRealtimeAlerts />
      <AdminSidebar />
      <main className="admin-main">{children}</main>
    </div>
  );
}
