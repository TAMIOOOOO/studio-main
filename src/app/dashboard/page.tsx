import LocationTracker from '@/components/dashboard/location-tracker';

export default function DashboardPage() {
  return (
    <div className="container mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Your Dashboard</h1>
        <p className="text-muted-foreground">
          Real-time location status and geofence information.
        </p>
      </div>
      <LocationTracker />
    </div>
  );
}
