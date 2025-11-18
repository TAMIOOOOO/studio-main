
'use client';

import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { UserProfile, UserLocation } from '@/lib/types';
import { formatDistanceToNow } from 'date-fns';
import { Skeleton } from '../ui/skeleton';
import { APIProvider, Map as GoogleMap, AdvancedMarker } from '@vis.gl/react-google-maps';

type UserData = {
  profile: UserProfile;
  location?: UserLocation;
};

export default function UsersTable() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const hasApiKey = !!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  const getInitials = (name?: string | null) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  }

  useEffect(() => {
    setLoading(true);
    const usersQuery = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    
    const usersUnsub = onSnapshot(usersQuery, (snapshot) => {
      const userProfiles = new Map<string, UserProfile>();
      snapshot.docs.forEach(doc => {
        userProfiles.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
      });

      const locationsQuery = query(collection(db, 'userLocations'));
      const locationsUnsub = onSnapshot(locationsQuery, (locationSnapshot) => {
        const userLocations = new Map<string, UserLocation>();
        locationSnapshot.forEach(doc => {
          userLocations.set(doc.id, doc.data() as UserLocation);
        });

        const combinedData: UserData[] = [];
        userProfiles.forEach((profile, uid) => {
          combinedData.push({
            profile,
            location: userLocations.get(uid),
          });
        });
        
        setUsers(combinedData);
        setLoading(false);
      });

      return () => locationsUnsub();
    });

    return () => usersUnsub();
  }, []);

  if (loading) {
    return (
      <div className="space-y-2">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center space-x-4 p-2">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-4 w-4/5" />
            </div>
            <Skeleton className="h-6 w-20 rounded-md" />
          </div>
        ))}
      </div>
    );
  }

  const renderLocationCell = (location?: UserLocation) => {
    if (!location?.coordinates) {
      return 'N/A';
    }

    if (hasApiKey) {
      return (
        <div className="w-48 h-24 rounded-md overflow-hidden">
          <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!}>
            <GoogleMap
              defaultCenter={location.coordinates}
              defaultZoom={12}
              mapId={`map-${location.lastUpdate.toMillis()}`}
              gestureHandling={'none'}
              disableDefaultUI={true}
              className='w-full h-full'
            >
              <AdvancedMarker position={location.coordinates} />
            </GoogleMap>
          </APIProvider>
        </div>
      );
    }
    
    return location.lastUpdate ? formatDistanceToNow(location.lastUpdate.toDate(), { addSuffix: true }) : 'N/A';
  };

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>User</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Last Active</TableHead>
          <TableHead>Last Location</TableHead>
          <TableHead>Last Entry</TableHead>
          <TableHead>Last Exit</TableHead>
          <TableHead>Joined</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {users.map(({ profile, location }) => (
          <TableRow key={profile.uid}>
            <TableCell>
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarFallback>{getInitials(profile.name)}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-medium">{profile.name || 'N/A'}</div>
                  <div className="text-sm text-muted-foreground">{profile.email}</div>
                </div>
              </div>
            </TableCell>
            <TableCell>
              <Badge variant={profile.role === 'admin' ? 'default' : 'secondary'}>{profile.role}</Badge>
            </TableCell>
            <TableCell>
              {profile.lastActive ? formatDistanceToNow(profile.lastActive.toDate(), { addSuffix: true }) : 'Never'}
            </TableCell>
            <TableCell>
              {renderLocationCell(location)}
            </TableCell>
             <TableCell>
              {profile.lastGeofenceEntry ? formatDistanceToNow(profile.lastGeofenceEntry.toDate(), { addSuffix: true }) : 'N/A'}
            </TableCell>
            <TableCell>
              {profile.lastGeofenceExit ? formatDistanceToNow(profile.lastGeofenceExit.toDate(), { addSuffix: true }) : 'N/A'}
            </TableCell>
            <TableCell>
              {profile.createdAt ? profile.createdAt.toDate().toLocaleDateString() : 'N/A'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
