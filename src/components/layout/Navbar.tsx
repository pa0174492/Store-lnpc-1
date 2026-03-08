"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase/config';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Search, Menu, LogOut, LayoutDashboard, ShoppingCart, Upload, Package, ShieldCheck } from 'lucide-react';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';
import { useNotifications } from '@/hooks/use-notifications';

export default function Navbar() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const router = useRouter();
  
  // Get notifications for current user
  const { notifications, unreadCount, loading, error } = useNotifications(currentUser?.uid || '');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data();
            setRole(userData.role);
            // Use Google photoURL first, then fallback to stored avatar, then initials
            setAvatarUrl(user.photoURL || userData.avatar || null);
          } else {
            // User document doesn't exist, use Google photoURL
            setRole('user');
            setAvatarUrl(user.photoURL || null);
          }
        } catch (error) {
          console.error('Error fetching user data:', error);
          // Fallback to Google photoURL on error
          setRole('user');
          setAvatarUrl(user.photoURL || null);
        }
      } else {
        setRole(null);
        setAvatarUrl(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await signOut(auth);
    router.push('/');
  };

  return (
    <nav className={`fixed top-0 w-full z-50 transition-all duration-200 bg-white border-b shadow-sm`}>
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <div className="flex items-center space-x-8">
          <Link href="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg leading-none">L</span>
            </div>
            <span className="text-lg font-bold tracking-tight text-foreground hidden sm:inline-block">LNPC</span>
          </Link>

          <div className="hidden md:flex items-center space-x-1 relative max-w-sm w-64 lg:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search projects..."
              className="bg-slate-50 border-none rounded-full py-2 pl-10 pr-4 text-sm w-full focus:ring-1 focus:ring-primary outline-none"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2 md:space-x-4">
          <Link href="/marketplace" className="hidden lg:block text-sm font-medium hover:text-primary transition-colors">Marketplace</Link>
          <Link href="/faq" className="hidden lg:block text-sm font-medium hover:text-primary transition-colors">FAQ</Link>
          <Link href="/contact" className="hidden lg:block text-sm font-medium hover:text-primary transition-colors">Contact</Link>

          {currentUser && (
            <Button size="sm" asChild className="hidden sm:flex rounded-full">
              <Link href="/dashboard/seller/upload">
                <Upload className="w-4 h-4 mr-2" /> Sell Project
              </Link>
            </Button>
          )}

          {currentUser ? (
            <>
              <NotificationDropdown 
                notifications={notifications} 
                unreadCount={unreadCount}
                loading={loading}
                error={error}
                onNotificationRead={(notificationId) => {
                  // Handle notification read status update
                  console.log('Notification marked as read:', notificationId);
                }}
              />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                    <Avatar className="h-10 w-10 border-2 border-primary/20">
                      <AvatarImage src={avatarUrl || ''} />
                      <AvatarFallback>{(currentUser.displayName || currentUser.email || 'U')[0].toUpperCase()}</AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-2xl p-2 shadow-xl border-none">
                  <div className="flex flex-col space-y-1 p-3">
                    <p className="font-bold text-sm truncate">{currentUser.displayName || currentUser.email}</p>
                    <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest truncate">{currentUser.email}</p>
                    <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Premium Member</p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="rounded-xl cursor-pointer">
                    <Link href="/dashboard">
                      <LayoutDashboard className="w-4 h-4 mr-2" /> Dashboard
                    </Link>
                  </DropdownMenuItem>
                  {role === 'admin' && (
                    <DropdownMenuItem asChild className="rounded-xl cursor-pointer bg-blue-50 text-blue-700 font-bold hover:bg-blue-100 hover:text-blue-800">
                      <Link href="/dashboard/admin">
                        <ShieldCheck className="w-4 h-4 mr-2" /> Admin Portal
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem asChild className="rounded-xl cursor-pointer">
                    <Link href="/dashboard/buyer/purchases">
                      <ShoppingCart className="w-4 h-4 mr-2" /> My Purchases
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="rounded-xl cursor-pointer">
                    <Link href="/dashboard/seller/my-projects">
                      <Package className="w-4 h-4 mr-2" /> My Listings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} className="text-red-600 rounded-xl cursor-pointer">
                    <LogOut className="w-4 h-4 mr-2" /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <div className="flex items-center space-x-2">
              <Button variant="ghost" size="sm" asChild className="rounded-full px-5">
                <Link href="/login">Sign In</Link>
              </Button>
              <Button size="sm" asChild className="rounded-full px-5 shadow-lg shadow-primary/20">
                <Link href="/register">Join Free</Link>
              </Button>
            </div>
          )}

          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="w-6 h-6" />
          </Button>
        </div>
      </div>
    </nav>
  );
}
