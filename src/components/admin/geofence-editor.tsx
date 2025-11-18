'use client';
import { APIProvider, Map as GoogleMap, useMap, useApiIsLoaded } from '@vis.gl/react-google-maps';
import { useEffect, useState, useCallback, useRef } from 'react';
import { collection, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Geofence } from '@/lib/types';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"

const formSchema = z.object({
  name: z.string().min(3, { message: "Name must be at least 3 characters." }),
});

const ExistingGeofences = ({ map }: { map: google.maps.Map | null }) => {
    const [geofences, setGeofences] = useState<Geofence[]>([]);
    const renderedFences = useRef<Map<string, { shape: google.maps.Circle | google.maps.Polygon, infoWindow: google.maps.InfoWindow }>>(new Map());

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

        // Remove old fences
        renderedFences.current.forEach(({ shape, infoWindow }, id) => {
            if (!currentIds.has(id)) {
                infoWindow.close();
                shape.setMap(null);
                renderedFences.current.delete(id);
            }
        });

        // Add or update fences
        geofences.forEach(fenceData => {
            if (renderedFences.current.has(fenceData.id)) return;

            const infoWindow = new google.maps.InfoWindow({
                content: `<div class="font-sans"><strong>${fenceData.name}</strong></div>`,
            });
            
            let shape: google.maps.Circle | google.maps.Polygon | null = null;

            if (fenceData.type === 'radial' && fenceData.center) {
                shape = new google.maps.Circle({
                    strokeColor: '#3F51B5',
                    strokeOpacity: 0.8,
                    strokeWeight: 2,
                    fillColor: '#3F51B5',
                    fillOpacity: 0.2,
                    map,
                    center: fenceData.center,
                    radius: fenceData.radius,
                });
            } else if (fenceData.type === 'polygon' && fenceData.path) {
                shape = new google.maps.Polygon({
                    paths: fenceData.path,
                    strokeColor: '#3F51B5',
                    strokeOpacity: 0.8,
                    strokeWeight: 2,
                    fillColor: '#3F51B5',
                    fillOpacity: 0.2,
                    map,
                });
            }

            if (shape) {
                const finalShape = shape;
                finalShape.addListener('click', (e: google.maps.MapMouseEvent) => {
                    infoWindow.setPosition(e.latLng);
                    infoWindow.open(map);
                });
                renderedFences.current.set(fenceData.id, { shape: finalShape, infoWindow });
            }
        });

    }, [geofences, map]);

    return null;
};


function GeofenceMap() {
    const map = useMap();
    const isApiLoaded = useApiIsLoaded();
    const [drawingManager, setDrawingManager] = useState<google.maps.drawing.DrawingManager | null>(null);
    const [drawnGeofence, setDrawnGeofence] = useState<google.maps.Circle | google.maps.Polygon | null>(null);
    const { toast } = useToast();
    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: {
          name: "",
        },
    });

    useEffect(() => {
        if (!isApiLoaded || !map) return;

        const manager = new google.maps.drawing.DrawingManager({
            drawingMode: null,
            drawingControl: true,
            drawingControlOptions: {
                position: google.maps.ControlPosition.TOP_CENTER,
                drawingModes: [
                    google.maps.drawing.OverlayType.CIRCLE,
                    google.maps.drawing.OverlayType.POLYGON,
                ],
            },
            circleOptions: {
                fillColor: '#FF9800',
                fillOpacity: 0.2,
                strokeWeight: 2,
                clickable: false,
                editable: true,
                zIndex: 1,
            },
            polygonOptions: {
                fillColor: '#FF9800',
                fillOpacity: 0.2,
                strokeWeight: 2,
                clickable: false,
                editable: true,
                zIndex: 1,
            },
        });

        manager.setMap(map);
        setDrawingManager(manager);

        google.maps.event.addListener(manager, 'overlaycomplete', (event: google.maps.drawing.OverlayCompleteEvent) => {
            if (drawnGeofence) {
                drawnGeofence.setMap(null);
            }
            event.overlay.setMap(map);
            setDrawnGeofence(event.overlay as any);
            manager.setDrawingMode(null);
        });

        return () => {
            manager.setMap(null);
        };
    }, [isApiLoaded, map, drawnGeofence]);

    const onSave = async (values: z.infer<typeof formSchema>) => {
        if (!drawnGeofence) {
            toast({ variant: 'destructive', title: 'No Geofence Drawn', description: 'Please draw a geofence on the map first.' });
            return;
        }

        let geofenceData: Omit<Geofence, 'id' | 'createdAt'>;

        if (drawnGeofence instanceof google.maps.Circle) {
            const center = drawnGeofence.getCenter();
            geofenceData = {
                name: values.name,
                type: 'radial',
                center: { lat: center!.lat(), lng: center!.lng() },
                radius: drawnGeofence.getRadius(),
            };
        } else if (drawnGeofence instanceof google.maps.Polygon) {
            const path = drawnGeofence.getPath().getArray().map(p => ({ lat: p.lat(), lng: p.lng() }));
            geofenceData = {
                name: values.name,
                type: 'polygon',
                path,
            };
        } else {
            return;
        }

        try {
            await addDoc(collection(db, 'geofences'), {
                ...geofenceData,
                createdAt: serverTimestamp(),
            });
            toast({ title: 'Geofence Saved', description: 'The new geofence has been saved successfully.' });
            drawnGeofence.setMap(null);
            setDrawnGeofence(null);
            form.reset();
        } catch (error) {
            console.error(error);
            toast({ variant: 'destructive', title: 'Save Failed', description: 'Could not save the geofence.' });
        }
    };
    
    return (
        <div className="relative h-full w-full">
            <GoogleMap
                defaultCenter={{ lat: 40.7128, lng: -74.0060 }}
                defaultZoom={10}
                mapId="geofence-editor-map"
                gestureHandling={'greedy'}
                disableDefaultUI={true}
                className='w-full h-full rounded-lg'
            >
                <ExistingGeofences map={map} />
            </GoogleMap>
            {drawnGeofence && (
                <Card className="absolute top-20 right-4 w-80">
                    <CardHeader>
                        <CardTitle>New Geofence</CardTitle>
                        <CardDescription>Save the drawn geofence.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Form {...form}>
                            <form onSubmit={form.handleSubmit(onSave)} className="space-y-4">
                                <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Geofence Name</FormLabel>
                                    <FormControl>
                                        <Input placeholder="e.g., Office Area" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                                <div className="flex justify-between">
                                    <Button type="submit">Save</Button>
                                    <Button variant="outline" onClick={() => { drawnGeofence.setMap(null); setDrawnGeofence(null); form.reset(); }}>Cancel</Button>
                                </div>
                            </form>
                        </Form>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}


export default function GeofenceEditor() {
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
        <APIProvider apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY} libraries={['drawing']}>
            <GeofenceMap />
        </APIProvider>
      );
}
