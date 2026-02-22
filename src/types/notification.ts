export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  data?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export type NotificationType = 
  | 'project_approved'
  | 'project_rejected'
  | 'project_purchased'
  | 'payout_initiated'
  | 'payout_completed'
  | 'new_project'
  | 'admin_review'
  | 'system';

export interface NotificationData {
  projectId?: string;
  projectTitle?: string;
  amount?: number;
  payoutAmount?: number;
  buyerName?: string;
  sellerName?: string;
  rejectionReason?: string;
}

export interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  data?: NotificationData;
}