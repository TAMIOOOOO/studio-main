'use client';

import { useEffect, useRef } from 'react';
import { collection, onSnapshot, query, where, type Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';
import type { UserProfile } from '@/lib/types';
import { formatDistanceToNow } from 'date-fns';

function usePrevious<T>(value: T) {
  const ref = useRef<T>();
  useEffect(() => {
    ref.current = value;
  });
  return ref.current;
}

export default function GeofenceNotifier() {
  const { toast } = useToast();
  const previousUsers = useRef<Map<string, UserProfile>>(new Map());

  useEffect(() => {
    const q = query(collection(db, 'users'), where('role', '==', 'user'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const currentUsers = new Map<string, UserProfile>();
      snapshot.forEach(doc => {
        currentUsers.set(doc.id, { uid: doc.id, ...doc.data() } as UserProfile);
      });

      if (previousUsers.current.size > 0) {
        currentUsers.forEach((currentUser, uid) => {
          const prevUser = previousUsers.current.get(uid);
          
          if (prevUser) {
            const userName = currentUser.name || currentUser.email;

            // Check for entry event
            const hasNewEntry = currentUser.lastGeofenceEntry && (!prevUser.lastGeofenceEntry || currentUser.lastGeofenceEntry.toMillis() > prevUser.lastGeofenceEntry.toMillis());
            if (hasNewEntry && currentUser.geofenceStatus === 'inside') {
                toast({
                    title: 'Geofence Entry',
                    description: `${userName} entered a geofenced area.`,
                });
            }
            
            // Check for exit event
            const hasNewExit = currentUser.lastGeofenceExit && (!prevUser.lastGeofenceExit || currentUser.lastGeofenceExit.toMillis() > prevUser.lastGeofenceExit.toMillis());
            if (hasNewExit && currentUser.geofenceStatus === 'outside') {
                toast({
                    title: 'Geofence Exit',
                    description: `${userName} exited a geofenced area.`,
                });
            }
          }
        });
      }
      
      previousUsers.current = new Map(currentUsers);
    });

    return () => unsubscribe();
  }, [toast]);

  return null; // This component does not render anything
}
