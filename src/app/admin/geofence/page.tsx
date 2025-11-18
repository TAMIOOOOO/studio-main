import GeofenceEditor from "@/components/admin/geofence-editor";
import { Suspense } from "react";

export default function GeofencePage() {
  return (
    <div className="h-[calc(100vh-120px)] w-full">
      <Suspense fallback={<div>Loading Geofence Editor...</div>}>
        <GeofenceEditor />
      </Suspense>
    </div>
  );
}
