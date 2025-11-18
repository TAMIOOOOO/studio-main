import MapView from '@/components/admin/map-view';
import { Suspense } from 'react';

export default function AdminDashboardPage() {
  return (
    <div className="h-[calc(100vh-120px)] w-full">
      <Suspense fallback={<div>Loading map...</div>}>
        <MapView />
      </Suspense>
    </div>
  );
}
