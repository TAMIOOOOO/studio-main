import UsersTable from '@/components/admin/users-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Suspense } from 'react';

export default function AdminUsersPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Users</CardTitle>
        <CardDescription>
          A list of all users in the system.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<div>Loading users...</div>}>
          <UsersTable />
        </Suspense>
      </CardContent>
    </Card>
  );
}
