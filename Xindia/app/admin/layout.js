import '../admin.css';
import { headers } from 'next/headers';
import AdminShell from '@/components/admin/AdminShell';

export default function AdminLayout({ children }) {
  const mobile = headers().get('user-agent')?.includes('XindiaAdminMobile/1') === true;
  return <AdminShell mobile={mobile}>{children}</AdminShell>;
}

