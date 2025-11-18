import ActivityTool from "@/components/admin/activity-tool";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Suspense } from "react";

export default function ActivityPage() {
    return (
        <Card>
            <CardHeader>
                <CardTitle>User Activity Summary Tool</CardTitle>
                <CardDescription>
                    Use generative AI to analyze user activity and create summaries.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Suspense fallback={<div>Loading Activity Tool...</div>}>
                    <ActivityTool />
                </Suspense>
            </CardContent>
        </Card>
    );
}
