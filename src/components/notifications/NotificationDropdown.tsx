import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Bell, Clock, CheckCircle2, Package, DollarSign, AlertCircle, Info } from 'lucide-react';
import { Notification } from '@/types/notification';
import { markNotificationAsRead } from '@/lib/notifications';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

interface NotificationDropdownProps {
  notifications: Notification[];
  unreadCount: number;
  onNotificationRead: (notificationId: string) => void;
  loading?: boolean;
  error?: string | null;
}

export function NotificationDropdown({ notifications, unreadCount, onNotificationRead, loading, error }: NotificationDropdownProps) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  const getNotificationIcon = (type: Notification['type']) => {
    switch (type) {
      case 'project_approved':
        return <CheckCircle2 className="w-4 h-4 text-green-500" />;
      case 'project_rejected':
        return <AlertCircle className="w-4 h-4 text-red-500" />;
      case 'project_purchased':
        return <DollarSign className="w-4 h-4 text-green-500" />;
      case 'payout_initiated':
      case 'payout_completed':
        return <DollarSign className="w-4 h-4 text-blue-500" />;
      case 'new_project':
        return <Package className="w-4 h-4 text-purple-500" />;
      case 'admin_review':
        return <Info className="w-4 h-4 text-orange-500" />;
      default:
        return <Bell className="w-4 h-4 text-slate-500" />;
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.read) {
      try {
        await markNotificationAsRead(notification.id);
        onNotificationRead(notification.id);
      } catch (error) {
        console.error('Error marking notification as read:', error);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to mark notification as read"
        });
      }
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 rounded-2xl p-0 shadow-xl border-none">
        <Card className="border-none shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Notifications</CardTitle>
              {unreadCount > 0 && (
                <Badge variant="secondary" className="text-xs">
                  {unreadCount} new
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {error ? (
              <div className="text-center py-8 px-4">
                <AlertCircle className="w-12 h-12 text-red-300 mx-auto mb-3" />
                <p className="text-red-600 text-sm">{error}</p>
              </div>
            ) : loading ? (
              <div className="text-center py-8 px-4">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-3"></div>
                <p className="text-slate-500 text-sm">Loading notifications...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="text-center py-8 px-4">
                <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="text-slate-500 text-sm">No notifications yet</p>
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="divide-y divide-slate-100">
                  {notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={`p-4 hover:bg-slate-50 cursor-pointer transition-colors ${
                        !notification.read ? 'bg-blue-50/50 border-l-2 border-blue-500' : ''
                      }`}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <div className="flex items-start space-x-3">
                        <div className="mt-1">
                          {getNotificationIcon(notification.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-slate-900 leading-tight">
                                {notification.title}
                              </p>
                              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                                {notification.message}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center mt-2 text-xs text-slate-500">
                            <Clock className="w-3 h-3 mr-1" />
                            {formatDistanceToNow(notification.createdAt, { addSuffix: true })}
                          </div>
                        </div>
                        {!notification.read && (
                          <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}