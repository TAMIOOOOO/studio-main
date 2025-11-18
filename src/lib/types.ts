import type { Timestamp } from 'firebase/firestore';

export type UserProfile = {
  uid: string;
  email: string;
  name?: string;
  role: 'user' | 'admin';
  createdAt: Timestamp;
  lastActive?: Timestamp;
  geofenceStatus?: 'inside' | 'outside';
  lastGeofenceEntry?: Timestamp;
  lastGeofenceExit?: Timestamp;
};

export type UserLocation = {
  coordinates: {
    lat: number;
    lng: number;
  };
  lastUpdate: Timestamp;
};

export type Geofence = {
  id: string;
  name: string;
  type: 'radial' | 'polygon';
  center?: { lat: number; lng: number };
  radius?: number;
  path?: { lat: number; lng: number }[];
  createdAt: Timestamp;
};
