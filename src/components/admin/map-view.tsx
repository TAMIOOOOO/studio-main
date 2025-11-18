'use client';

import { APIProvider, Map as GoogleMap, AdvancedMarker, useMap } from '@vis.gl/react-google-maps';
import { useEffect, useState, useRef } from 'react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { UserLocation, UserProfile, Geofence } from '@/lib/types';
import { MapPin } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';

type UserData = {
  profile: UserProfile;
  location: UserLocation;
};

const GeofenceOverlays = () => {
    const map = useMap();
    const [geofences, setGeofences] = useState<Geofence[]>([]);
    const renderedFences = useRef<Map<string, google.maps.Circle | google.maps.Polygon>>(new Map());

    useEffect(() => {
        const unsub = onSnapshot(collection(db, 'geofences'), (snapshot) => {
            const fences: Geofence[] = [];
            snapshot.forEach(doc => {
                fences.push({ id: doc.id, ...doc.data() } as Geofence);
            });
            setGeofences(fences);
        });
        return () => unsub();
    }, []);

    useEffect(() => {
        if (!map) return;

        const currentIds = new Set(geofences.map(f => f.id));

        // Clean up old fences
        renderedFences.current.forEach((fence, id) => {
            if (!currentIds.has(id)) {
                fence.setMap(null);
                renderedFences.current.delete(id);
            }
        });

        // Add or update fences
        geofences.forEach(fenceData => {
            if (renderedFences.current.has(fenceData.id)) return; // Already rendered

            if (fenceData.type === 'radial' && fenceData.center) {
                const circle = new google.maps.Circle({
                    strokeColor: '#FF9800',
                    strokeOpacity: 0.8,
                    strokeWeight: 2,
                    fillColor: '#FF9800',
                    fillOpacity: 0.2,
                    map,
                    center: fenceData.center,
                    radius: fenceData.radius,
                });
                renderedFences.current.set(fenceData.id, circle);
            } else if (fenceData.type === 'polygon' && fenceData.path) {
                const polygon = new google.maps.Polygon({
                    paths: fenceData.path,
                    strokeColor: '#FF9800',
                    strokeOpacity: 0.8,
                    strokeWeight: 2,
                    fillColor: '#FF9800',
                    fillOpacity: 0.2,
                    map,
                });
                renderedFences.current.set(fenceData.id, polygon);
            }
        });

    }, [geofences, map]);

    return null;
};

function MapContent() {
  const [users, setUsers] = useState<UserData[]>([]);
  const defaultCenter = { lat: 40.7128, lng: -74.0060 }; // Default to NYC

  useEffect(() => {
    const usersQuery = query(collection(db, 'users'));
    const usersUnsub = onSnapshot(usersQuery, (snapshot) => {
      const userProfiles = new Map<string, UserProfile>();
      snapshot.docs.forEach(doc => {
        userProfiles.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
      });

      const locationsQuery = query(collection(db, 'userLocations'));
      const locationsUnsub = onSnapshot(locationsQuery, (locationSnapshot) => {
        const usersData: UserData[] = [];
        locationSnapshot.forEach(doc => {
          const profile = userProfiles.get(doc.id);
          if (profile) {
            usersData.push({
              profile,
              location: doc.data() as UserLocation,
            });
          }
        });
        setUsers(usersData);
      });
      return () => locationsUnsub();
    });

    return () => usersUnsub();
  }, []);

  return (
    <GoogleMap
        defaultCenter={defaultCenter}
        defaultZoom={10}
        mapId="geotrack-pro-map"
        gestureHandling={'greedy'}
        disableDefaultUI={true}
        className='w-full h-full rounded-lg'
    >
        <GeofenceOverlays />
        {users.map(user => {
          const isInside = user.profile.geofenceStatus === 'inside';
          const pinColor = isInside ? 'text-green-600' : 'text-primary';

          return (
          <AdvancedMarker key={user.profile.uid} position={user.location.coordinates}>
              <div className="relative group">
                <MapPin className={`h-8 w-8 ${pinColor} drop-shadow-md`} />
                <div className="absolute bottom-full mb-2 w-max bg-white p-2 rounded-md shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <p className='font-bold'>{user.profile.name || 'Unknown User'}</p>
                    <p className='text-sm text-muted-foreground'>Last seen: {user.location.lastUpdate ? formatDistanceToNow(user.location.lastUpdate.toDate(), { addSuffix: true }) : 'N/A'}</p>
                    <p className={`text-sm font-semibold ${isInside ? 'text-green-600' : 'text-gray-500'}`}>Status: {user.profile.geofenceStatus || 'unknown'}</p>
                </div>
              </div>
          </AdvancedMarker>
          )
        })}
    </GoogleMap>
  );
}


export default function MapView() {
  if (!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-muted rounded-lg">
        <Card>
            <CardHeader>
                <CardTitle>API Key Required</CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-muted-foreground">
                    Please add your Google Maps API Key to the <code className="bg-muted p-1 rounded-sm">.env.local</code> file to enable live map features.
                </p>
            </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY} libraries={['geometry']}>
        <MapContent />
    </APIProvider>
  );
}
