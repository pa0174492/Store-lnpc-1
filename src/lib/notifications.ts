import { db } from '@/lib/firebase/config';
import { collection, addDoc, serverTimestamp, query, where, orderBy, limit, updateDoc, doc } from 'firebase/firestore';
import { Notification, CreateNotificationInput } from '@/types/notification';

export async function createNotification(input: CreateNotificationInput): Promise<string> {
  try {
    const notificationData = {
      userId: input.userId,
      title: input.title,
      message: input.message,
      type: input.type,
      data: input.data || {},
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const docRef = await addDoc(collection(db, 'notifications'), notificationData);
    return docRef.id;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      read: true,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    throw error;
  }
}

export async function markAllNotificationsAsRead(userId: string): Promise<void> {
  try {
    // This would require a batch update in a real implementation
    // For now, we'll mark them one by one as they are fetched
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId),
      where('read', '==', false)
    );
    
    // This is a simplified version - in production you'd use batch updates
    console.warn('markAllNotificationsAsRead: Batch update not implemented');
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    throw error;
  }
}

export function getUserNotificationsQuery(userId: string, limitCount: number = 20) {
  // Use a simpler query that doesn't require a composite index
  // We'll filter and sort on the client side for now
  return query(
    collection(db, 'notifications'),
    where('userId', '==', userId),
    limit(limitCount)
  );
}

export function getUnreadNotificationsQuery(userId: string) {
  // Use a simpler query that doesn't require a composite index
  // We'll filter unread count on the client side
  return query(
    collection(db, 'notifications'),
    where('userId', '==', userId)
  );
}

// Notification message templates
export const NotificationTemplates = {
  projectApproved: (projectTitle: string) => ({
    title: 'Project Approved! 🎉',
    message: `Your project "${projectTitle}" has been approved and is now live on the marketplace.`,
    type: 'project_approved' as const
  }),
  
  projectRejected: (projectTitle: string, reason?: string) => ({
    title: 'Project Review Required',
    message: `Your project "${projectTitle}" needs changes. ${reason ? `Reason: ${reason}` : 'Please review and resubmit.'}`,
    type: 'project_rejected' as const
  }),
  
  projectPurchased: (projectTitle: string, buyerName: string, amount: number) => ({
    title: 'Project Sold! 💰',
    message: `Your project "${projectTitle}" was purchased by ${buyerName} for ₹${amount.toLocaleString()}.`,
    type: 'project_purchased' as const
  }),
  
  payoutInitiated: (amount: number) => ({
    title: 'Payout Initiated',
    message: `Your payout of ₹${amount.toLocaleString()} has been initiated and will be processed within 24 hours.`,
    type: 'payout_initiated' as const
  }),
  
  payoutCompleted: (amount: number) => ({
    title: 'Payout Completed! 💳',
    message: `Your payout of ₹${amount.toLocaleString()} has been successfully processed.`,
    type: 'payout_completed' as const
  }),
  
  newProject: (projectTitle: string, sellerName: string) => ({
    title: 'New Project Available',
    message: `${sellerName} just published "${projectTitle}" - check it out!`,
    type: 'new_project' as const
  }),
  
  adminReview: (projectTitle: string) => ({
    title: 'New Project for Review',
    message: `Project "${projectTitle}" is pending your review.`,
    type: 'admin_review' as const
  })
};