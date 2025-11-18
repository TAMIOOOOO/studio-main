'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { doc, setDoc, serverTimestamp, getDoc, updateDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MapPin, AlertTriangle, CheckCircle, Loader2, Navigation, Compass } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { Geofence, UserProfile } from '@/lib/types';
import { APIProvider, Map as GoogleMap, AdvancedMarker, useMap } from '@vis.gl/react-google-maps';

type Status = 'idle' | 'requesting' | 'active' | 'denied' | 'error' | 'unsupported';

const loadGoogleMapsGeometry = async (): Promise<typeof google.maps.geometry | null> => {
    if (typeof window !== 'undefined' && typeof window.google !== 'undefined' && window.google.maps && window.google.maps.geometry) {
      return window.google.maps.geometry;
    }
  
    if (process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY) {
      const scriptId = 'google-maps-script';
      if (document.getElementById(scriptId)) {
        return new Promise((resolve) => {
          const check = () => {
            if (typeof window !== 'undefined' && typeof window.google !== 'undefined' && window.google.maps && window.google.maps.geometry) {
              resolve(window.google.maps.geometry);
            } else {
              setTimeout(check, 100);
            }
          };
          check();
        });
      }
  
      return new Promise((resolve) => {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=geometry`;
        script.async = true;
        script.defer = true;
        script.onload = () => {
           if (typeof window !== 'undefined' && typeof window.google !== 'undefined' && window.google.maps.geometry) {
             resolve(window.google.maps.geometry);
           } else {
             resolve(null);
           }
        };
        script.onerror = () => resolve(null);
        document.head.appendChild(script);
      });
    }
    return null;
  };

const haversineDistance = (point1: { lat: number; lng: number }, point2: { lat: number; lng: number }): number => {
    const R = 6371e3; // metres
    const φ1 = point1.lat * Math.PI/180;
    const φ2 = point2.lat * Math.PI/180;
    const Δφ = (point2.lat-point1.lat) * Math.PI/180;
    const Δλ = (point2.lng-point1.lng) * Math.PI/180;
    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
};

const isInsidePolygonFallback = (point: { lat: number, lng: number }, path: { lat: number, lng: number }[]): boolean => {
    let isInside = false;
    const x = point.lng;
    const y = point.lat;
    for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
        const xi = path[i].lng, yi = path[i].lat;
        const xj = path[j].lng, yj = path[j].lat;
        const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
        if (intersect) isInside = !isInside;
    }
    return isInside;
};

const isInsideCircle = (point: { lat: number; lng: number }, center: { lat: number; lng: number }, radius: number, geometry?: typeof google.maps.geometry | null) => {
  if (geometry) {
    const from = new google.maps.LatLng(point.lat, point.lng);
    const to = new google.maps.LatLng(center.lat, center.lng);
    return geometry.spherical.computeDistanceBetween(from, to) <= radius;
  }
  return haversineDistance(point, center) <= radius;
};

const isInsidePolygon = (point: { lat: number; lng: number }, path: { lat: number; lng: number }[], geometry?: typeof google.maps.geometry | null) => {
    if (geometry && window.google?.maps?.Polygon) {
        const googlePoint = new google.maps.LatLng(point.lat, point.lng);
        const googlePolygon = new google.maps.Polygon({ paths: path });
        return geometry.poly.containsLocation(googlePoint, googlePolygon);
    }
    return isInsidePolygonFallback(point, path);
};

const getPolygonCenter = (path: { lat: number; lng: number }[]) => {
    if (typeof window !== 'undefined' && window.google?.maps?.LatLngBounds) {
        const bounds = new window.google.maps.LatLngBounds();
        path.forEach(p => bounds.extend(new window.google.maps.LatLng(p.lat, p.lng)));
        const center = bounds.getCenter();
        return { lat: center.lat(), lng: center.lng() };
    }
    // Fallback calculation
    const center = path.reduce((acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }), { lat: 0, lng: 0 });
    center.lat /= path.length;
    center.lng /= path.length;
    return center;
}

export default function LocationTracker() {
  const { user } = useAuth();
  const [status, setStatus] = useState<Status>('idle');
  const [lastPosition, setLastPosition] = useState<GeolocationPosition | null>(null);
  const [error, setError] = useState<GeolocationPositionError | null>(null);
  const watchId = useRef<number | null>(null);
  const { toast } = useToast();
  const geofences = useRef<Geofence[]>([]);
  const isProcessing = useRef(false);
  const geometryLib = useRef<typeof google.maps.geometry | null>(null);
  const hasApiKey = !!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const [nearestGeofence, setNearestGeofence] = useState<{ fence: Geofence; distance: number } | null>(null);
  const [geofenceStatus, setGeofenceStatus] = useState<'inside' | 'outside' | 'unknown'>('unknown');
  
  useEffect(() => {
    const fetchGeofencesAndLib = async () => {
      geometryLib.current = await loadGoogleMapsGeometry();
      try {
        const querySnapshot = await getDocs(collection(db, 'geofences'));
        geofences.current = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Geofence));
      } catch (e) {
        console.error("Could not fetch geofences:", e);
      }
    };
    fetchGeofencesAndLib();
  }, []);

  const checkGeofenceStatus = useCallback(async (position: GeolocationPosition) => {
    if (!user || isProcessing.current) return;
    
    if (hasApiKey && !geometryLib.current) {
        geometryLib.current = await loadGoogleMapsGeometry();
    }
    
    isProcessing.current = true;

    try {
        const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
        };

        const userDocRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userDocRef);
        const userData = userDoc.data() as UserProfile | undefined;
        const previousStatus = userData?.geofenceStatus ?? 'outside';
        
        let isInsideAnyGeofence = false;
        let minDistance = Infinity;
        let closestFence: Geofence | null = null;
        
        for (const fence of geofences.current) {
            let distance = Infinity;
            let isInside = false;

            if (fence.type === 'radial' && fence.center && fence.radius) {
                isInside = isInsideCircle(coords, fence.center, fence.radius, geometryLib.current);
                const distanceToCenter = haversineDistance(coords, fence.center);
                distance = Math.max(0, distanceToCenter - fence.radius);

            } else if (fence.type === 'polygon' && fence.path && fence.path.length > 0) {
                isInside = isInsidePolygon(coords, fence.path, geometryLib.current);
                 // This is a simplification. True distance to polygon is complex.
                 // We calculate distance to the center as an approximation.
                 const center = getPolygonCenter(fence.path);
                 distance = haversineDistance(coords, center);
            }

            if (isInside) isInsideAnyGeofence = true;
            if (distance < minDistance) {
                minDistance = distance;
                closestFence = fence;
            }
        }

        if (closestFence) {
            setNearestGeofence({ fence: closestFence, distance: minDistance });
        }
        
        const currentStatus = isInsideAnyGeofence ? 'inside' : 'outside';
        setGeofenceStatus(currentStatus);

        if (currentStatus !== previousStatus) {
            const updateData: Partial<UserProfile> = { geofenceStatus: currentStatus };
            if (currentStatus === 'inside') updateData.lastGeofenceEntry = serverTimestamp() as any;
            else updateData.lastGeofenceExit = serverTimestamp() as any;
            await updateDoc(userDocRef, updateData);
        }
    } catch (e) {
        console.error("Error checking geofence status:", e);
    } finally {
        isProcessing.current = false;
    }
  }, [user, hasApiKey]);

  const handleSuccess = (position: GeolocationPosition) => {
    setLastPosition(position);
    setStatus('active');
    setError(null);

    if (user) {
      const locationRef = doc(db, 'userLocations', user.uid);
      const historyRef = doc(collection(db, 'locationHistory', user.uid, 'entries'));
      const locationData = {
        coordinates: { lat: position.coords.latitude, lng: position.coords.longitude },
        lastUpdate: serverTimestamp(),
      };
      setDoc(locationRef, locationData, { merge: true });
      setDoc(historyRef, locationData);
      checkGeofenceStatus(position);
    }
  };

  const handleError = (error: GeolocationPositionError) => {
    console.error('Geolocation error:', error);
    setError(error);
    if (error.code === error.PERMISSION_DENIED) {
      setStatus('denied');
      toast({ variant: 'destructive', title: 'Location Access Denied', description: 'Please enable location permissions.' });
    } else {
      setStatus('error');
      toast({ variant: 'destructive', title: 'Location Error', description: error.message });
    }
    stopTracking();
  };

  const startTracking = () => {
    if (!navigator.geolocation) {
      setStatus('unsupported');
      toast({ variant: 'destructive', title: 'Geolocation Not Supported' });
      return;
    }
    setStatus('requesting');
    watchId.current = navigator.geolocation.watchPosition(handleSuccess, handleError, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  };

  const stopTracking = () => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
      setStatus('idle');
      toast({ title: 'Tracking Stopped' });
    }
  };
  
  useEffect(() => {
    startTracking();
    return stopTracking;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleNavigate = () => {
    if (nearestGeofence?.fence && lastPosition) {
        const fence = nearestGeofence.fence;
        const destination = fence.type === 'radial' && fence.center ? fence.center : (fence.type === 'polygon' && fence.path ? getPolygonCenter(fence.path) : null);
        if (destination) {
            const origin = `${lastPosition.coords.latitude},${lastPosition.coords.longitude}`;
            const dest = `${destination.lat},${destination.lng}`;
            window.open(`https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}&travelmode=driving`, '_blank');
        }
    }
  }

  const formatDistance = (meters: number) => {
    if (meters < 1000) return `${meters.toFixed(0)} meters`;
    return `${(meters / 1000).toFixed(2)} km`;
  };

  const renderStatus = () => {
    switch (status) {
      case 'idle': return <div className="flex items-center text-muted-foreground"><MapPin className="mr-2 h-4 w-4" />Idle</div>;
      case 'requesting': return <div className="flex items-center text-blue-500"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Requesting...</div>;
      case 'active': return <div className="flex items-center text-green-600"><CheckCircle className="mr-2 h-4 w-4" />Active</div>;
      case 'denied': return <div className="flex items-center text-destructive"><AlertTriangle className="mr-2 h-4 w-4" />Permission denied</div>;
      case 'error': return <div className="flex items-center text-destructive"><AlertTriangle className="mr-2 h-4 w-4" />Error</div>;
      case 'unsupported': return <div className="flex items-center text-destructive"><AlertTriangle className="mr-2 h-4 w-4" />Unsupported</div>;
      default: return null;
    }
  };

  const GeofenceOverlays = () => {
    const map = useMap();
    const geofenceShapes = useRef<Map<string, google.maps.Circle | google.maps.Polygon>>(new Map());

    useEffect(() => {
        if (!map || !hasApiKey) return;
    
        // Clear old shapes
        geofenceShapes.current.forEach(shape => shape.setMap(null));
        geofenceShapes.current.clear();
    
        if(nearestGeofence?.fence) {
            const fenceData = nearestGeofence.fence;
            const isInside = geofenceStatus === 'inside';
            const color = isInside ? '#16a34a' : '#3F51B5'; // green-600 or primary
            
            if (fenceData.type === 'radial' && fenceData.center) {
                const circle = new google.maps.Circle({
                    strokeColor: color, strokeOpacity: 0.8, strokeWeight: 2,
                    fillColor: color, fillOpacity: 0.2, map,
                    center: fenceData.center, radius: fenceData.radius,
                });
                geofenceShapes.current.set(fenceData.id, circle);
            } else if (fenceData.type === 'polygon' && fenceData.path) {
                const polygon = new google.maps.Polygon({
                    paths: fenceData.path, strokeColor: color, strokeOpacity: 0.8,
                    strokeWeight: 2, fillColor: color, fillOpacity: 0.2, map,
                });
                geofenceShapes.current.set(fenceData.id, polygon);
            }
        }
    
    }, [map, hasApiKey, nearestGeofence, geofenceStatus]);
  
    return null;
  };


  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
            <Card className="h-[60vh] min-h-[400px]">
                {hasApiKey && lastPosition ? (
                    <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!}>
                        <GoogleMap
                            defaultCenter={{ lat: lastPosition.coords.latitude, lng: lastPosition.coords.longitude }}
                            center={{ lat: lastPosition.coords.latitude, lng: lastPosition.coords.longitude }}
                            defaultZoom={15}
                            mapId="user-dashboard-map"
                            gestureHandling={'greedy'}
                            disableDefaultUI={true}
                            className='w-full h-full rounded-lg'
                        >
                            <AdvancedMarker position={{ lat: lastPosition.coords.latitude, lng: lastPosition.coords.longitude }}>
                                <div className="relative">
                                    <MapPin className="h-8 w-8 text-red-500 drop-shadow-md" />
                                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-3 w-3 bg-white rounded-full"></div>
                                </div>
                            </AdvancedMarker>
                            <GeofenceOverlays />
                        </GoogleMap>
                    </APIProvider>
                ) : (
                    <div className="flex h-full w-full items-center justify-center bg-muted rounded-lg">
                        <div className="text-center text-muted-foreground">
                            <Compass size={48} className="mx-auto mb-4" />
                            <p>Live map is unavailable.</p>
                            {!hasApiKey && <p className="text-xs">Please provide a Google Maps API key.</p>}
                            {!lastPosition && <p className="text-xs">Waiting for location data...</p>}
                        </div>
                    </div>
                )}
            </Card>
        </div>
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Location Status</CardTitle>
                    <CardDescription>Real-time tracking information</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                        <h3 className="font-semibold text-sm">Tracking</h3>
                        {renderStatus()}
                    </div>
                    {lastPosition && (
                        <div className="text-sm space-y-1">
                            <p><strong>Lat:</strong> {lastPosition.coords.latitude.toFixed(6)}</p>
                            <p><strong>Lng:</strong> {lastPosition.coords.longitude.toFixed(6)}</p>
                            <p><strong>Updated:</strong> {new Date(lastPosition.timestamp).toLocaleTimeString()}</p>
                        </div>
                    )}
                    {error && ( <p className="text-destructive text-xs">Error: {error.message}</p> )}
                     <div className="flex space-x-2 pt-2">
                        {status !== 'active' && status !== 'requesting' ? (
                        <Button onClick={startTracking} className="w-full">Start Tracking</Button>
                        ) : (
                        <Button onClick={stopTracking} variant="destructive" className="w-full">Stop Tracking</Button>
                        )}
                    </div>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Geofence Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                    {nearestGeofence ? (
                        <>
                            <div className="flex items-center justify-between">
                                <span className="font-semibold">Status:</span>
                                <span className={`font-bold ${geofenceStatus === 'inside' ? 'text-green-600' : 'text-primary'}`}>
                                    {geofenceStatus.toUpperCase()}
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="font-semibold">Nearest Zone:</span>
                                <span>{nearestGeofence.fence.name}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="font-semibold">Distance:</span>
                                <span>{formatDistance(nearestGeofence.distance)}</span>
                            </div>
                            <Button onClick={handleNavigate} className="w-full" disabled={!hasApiKey}>
                                <Navigation className="mr-2 h-4 w-4" />
                                Navigate to Geofence
                            </Button>
                        </>
                    ) : (
                        <p className="text-muted-foreground">No geofences found or waiting for location...</p>
                    )}
                </CardContent>
            </Card>
        </div>
    </div>
  );
}
