'use client';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
  SidebarFooter,
} from '@/components/ui/sidebar';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Map, Users, Fence, Bot, LogOut } from 'lucide-react';
import Logo from '@/components/logo';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/auth-provider';
import { auth } from '@/lib/firebase';
import GeofenceNotifier from './geofence-notifier';

export default function AdminLayoutClient({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const { user } = useAuth();

    const navItems = [
      { href: '/admin', label: 'Map View', icon: Map, exact: true },
      { href: '/admin/users', label: 'Users', icon: Users },
      { href: '/admin/geofence', label: 'Geofences', icon: Fence },
      { href: '/admin/activity', label: 'Activity Tool', icon: Bot },
    ];
    
    const handleLogout = async () => {
      await auth.signOut();
      router.push('/login');
    };

    return (
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader>
            <div className="flex items-center gap-2 p-2">
              <Logo className="w-8 h-8" />
              <span className="text-lg font-semibold">GeoTrack Pro</span>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.label}>
                  <Link href={item.href} passHref>
                    <SidebarMenuButton
                      isActive={item.exact ? pathname === item.href : pathname.startsWith(item.href)}
                      tooltip={item.label}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter>
            <Button variant="ghost" className="w-full justify-start gap-2" onClick={handleLogout}>
              <LogOut />
              <span>Log Out</span>
            </Button>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset>
            <header className="flex h-14 items-center gap-4 border-b bg-background px-4 lg:h-[60px] lg:px-6">
                <SidebarTrigger className="md:hidden" />
                <div className="w-full flex-1">
                    <h1 className="text-lg font-semibold md:text-2xl">
                        {navItems.find(item => item.exact ? pathname === item.href : pathname.startsWith(item.href))?.label || 'Admin'}
                    </h1>
                </div>
            </header>
            <main className="flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6">
                {children}
            </main>
        </SidebarInset>
        <GeofenceNotifier />
      </SidebarProvider>
    );
}
