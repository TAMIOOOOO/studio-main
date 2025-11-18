import ProtectedRoute from '@/components/protected-route';
import DashboardHeader from '@/components/dashboard/header';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <div className="flex min-h-screen flex-col bg-background">
        <DashboardHeader />
        <main className="flex-1">{children}</main>
      </div>
    </ProtectedRoute>
  );
}
