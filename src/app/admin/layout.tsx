import ProtectedRoute from '@/components/protected-route';
import AdminLayoutClient from './admin-layout-client';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute adminOnly>
      <AdminLayoutClient>{children}</AdminLayoutClient>
    </ProtectedRoute>
  );
}
