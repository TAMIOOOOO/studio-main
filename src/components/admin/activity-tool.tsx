'use client';
import { useState, useEffect } from 'react';
import { collection, getDocs, query, where, Timestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { generateUserActivitySummary } from '@/ai/flows/generate-user-activity-summary';
import { recommendSummaryDataPoints } from '@/ai/flows/recommend-summary-data-points';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Bot } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Textarea } from '../ui/textarea';
import type { UserProfile } from '@/lib/types';
import { Label } from '../ui/label';

export default function ActivityTool() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [month, setMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const [summary, setSummary] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const { toast } = useToast();

  useEffect(() => {
    const fetchUsers = async () => {
      const q = query(collection(db, 'users'));
      const querySnapshot = await getDocs(q);
      const usersData: UserProfile[] = [];
      querySnapshot.forEach((doc) => {
        usersData.push({ uid: doc.id, ...doc.data() } as UserProfile);
      });
      setUsers(usersData);
    };
    fetchUsers();
  }, []);

  const handleGenerateSummary = async () => {
    if (!selectedUserId) {
      toast({ variant: 'destructive', title: 'Please select a user.' });
      return;
    }
    setIsLoadingSummary(true);
    setSummary('');
    setRecommendations('');

    try {
      const [year, monthNum] = month.split('-').map(Number);
      const startDate = new Date(year, monthNum - 1, 1);
      const endDate = new Date(year, monthNum, 0, 23, 59, 59);

      const historyQuery = query(
        collection(db, 'locationHistory', selectedUserId, 'entries'),
        where('lastUpdate', '>=', Timestamp.fromDate(startDate)),
        where('lastUpdate', '<=', Timestamp.fromDate(endDate))
      );
      
      const geofenceQuery = query(collection(db, 'geofences'));

      const [historySnapshot, geofenceSnapshot] = await Promise.all([
        getDocs(historyQuery),
        getDocs(geofenceQuery)
      ]);

      const locationHistory = historySnapshot.docs.map(doc => doc.data());
      const geofenceData = geofenceSnapshot.docs.map(doc => ({id: doc.id, ...doc.data()}));
      
      if (locationHistory.length === 0) {
        toast({ title: 'No Data', description: `No location history found for ${month}.` });
        setIsLoadingSummary(false);
        return;
      }
      
      const result = await generateUserActivitySummary({
        userId: selectedUserId,
        month: month,
        locationHistory: JSON.stringify(locationHistory),
        geofenceData: JSON.stringify(geofenceData),
      });

      setSummary(result.summary);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Summary Generation Failed', description: error.message });
    } finally {
      setIsLoadingSummary(false);
    }
  };
  
  const handleGetRecommendations = async () => {
    setIsLoadingRecs(true);
    setRecommendations('');
    try {
        // Dummy data for recommendation engine - in a real app, this would be computed
        const result = await recommendSummaryDataPoints({
            timeSpentInsideGeofences: "30 hours",
            timeSpentOutsideGeofences: "100 hours",
            frequentlyVisitedLocations: "Office, Home",
            movementPatterns: "Commutes between home and office on weekdays."
        });
        setRecommendations(result.recommendedDataPoints);
    } catch (error: any) {
        toast({ variant: 'destructive', title: 'Recommendation Failed', description: error.message });
    } finally {
        setIsLoadingRecs(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div className="space-y-2">
            <Label htmlFor="user-select">User</Label>
            <Select onValueChange={setSelectedUserId} value={selectedUserId}>
              <SelectTrigger id="user-select">
                <SelectValue placeholder="Select a user" />
              </SelectTrigger>
              <SelectContent>
                {users.map((user) => (
                  <SelectItem key={user.uid} value={user.uid}>
                    {user.name} ({user.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
        </div>
        <div className="space-y-2">
            <Label htmlFor="month-select">Month</Label>
            <input type="month" id="month-select" value={month} onChange={e => setMonth(e.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background" />
        </div>
        <Button onClick={handleGenerateSummary} disabled={isLoadingSummary || !selectedUserId}>
          {isLoadingSummary && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Generate Summary
        </Button>
      </div>

      {summary && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Bot /> AI Generated Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea readOnly value={summary} className="min-h-[150px] bg-muted" />
            <Button onClick={handleGetRecommendations} disabled={isLoadingRecs} variant="outline">
                {isLoadingRecs && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Get Data Point Recommendations
            </Button>
            {recommendations && (
                <div className="pt-4">
                    <h4 className="font-semibold mb-2">Recommended Data Points:</h4>
                    <p className="text-sm p-4 bg-muted rounded-md">{recommendations}</p>
                </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
