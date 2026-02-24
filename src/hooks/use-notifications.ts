import { useEffect, useState } from 'react';
import { onSnapshot, Query } from 'firebase/firestore';
import { Notification } from '@/types/notification';
import { getUserNotificationsQuery, getUnreadNotificationsQuery } from '@/lib/notifications';

export function useNotifications(userId: string, limit: number = 20) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    // Subscribe to all notifications
    const notificationsQuery = getUserNotificationsQuery(userId, limit);
    const unsubscribeNotifications = onSnapshot(notificationsQuery, (snapshot) => {
      try {
        const notificationData = snapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt,
            updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : data.updatedAt
          } as Notification;
        });
        // Sort by createdAt on the client side
        notificationData.sort((a, b) => {
          const dateA = a.createdAt instanceof Date ? a.createdAt.getTime() : 0;
          const dateB = b.createdAt instanceof Date ? b.createdAt.getTime() : 0;
          return dateB - dateA; // Most recent first
        });
        setNotifications(notificationData);
        setError(null);
      } catch (err) {
        console.error('Error processing notifications:', err);
        setError('Failed to process notifications');
      }
      setLoading(false);
    }, (error) => {
      console.error('Error fetching notifications:', error);
      setError('Failed to fetch notifications');
      setLoading(false);
    });

    // Subscribe to unread count
    const unreadQuery = getUnreadNotificationsQuery(userId);
    const unsubscribeUnread = onSnapshot(unreadQuery, (snapshot) => {
      const unreadNotifications = snapshot.docs.filter(doc => {
        const data = doc.data();
        return data.read === false;
      });
      setUnreadCount(unreadNotifications.length);
    }, (error) => {
      console.error('Error fetching unread count:', error);
    });

    return () => {
      unsubscribeNotifications();
      unsubscribeUnread();
    };
  }, [userId, limit]);

  return { notifications, unreadCount, loading, error };
}