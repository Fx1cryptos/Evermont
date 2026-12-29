import { Notification, NotificationPreference } from '@/types'
import { supabase } from '@/lib/supabase'
const DEFAULT_PREFERENCES: NotificationPreference = {
  id: 'pref-default',
  userId: '',
  emailTransactions: true,
  emailSecurity: true,
  emailPromotional: false,
  pushTransactions: true,
  pushSecurity: true,
  smsTransactions: false,
  updatedAt: new Date().toISOString(),
}

interface AlertFeed {
  available: boolean
  getNotifications(owner:string, limit?:number, offset?:number): Promise<Notification[]>
  getUnreadCount(owner:string): Promise<number>
  markAsRead(id:string, owner:string): Promise<void>
  markAllAsRead(owner:string): Promise<void>
  deleteNotification(id:string, owner:string): Promise<void>
}

async function unavailable(): Promise<never> {
  throw Error('Notifications are unavailable.')
}

// Preference storage is independent of the unavailable notification feed.
const feed: AlertFeed = {
  available: false,
  getNotifications: unavailable,
  getUnreadCount: unavailable,
  markAsRead: unavailable,
  markAllAsRead: unavailable,
  deleteNotification: unavailable,
}

export const notificationService = {
  ...feed,
  async getPreferences(userId: string): Promise<NotificationPreference> {
    try {
      const { data, error } = await supabase
        .from('notification_preferences')
        .select('*')
        .eq('user_id', userId)
        .single()

      if (error || data?.user_id !== userId) {
        return { ...DEFAULT_PREFERENCES, userId }
      }

      return data
        ? {
            id: data.id,
            userId: data.user_id,
            emailTransactions: data.email_transactions,
            emailSecurity: data.email_security,
            emailPromotional: data.email_promotional,
            pushTransactions: data.push_transactions,
            pushSecurity: data.push_security,
            smsTransactions: data.sms_transactions,
            updatedAt: data.updated_at,
          }
        : { ...DEFAULT_PREFERENCES, userId }
    } catch {
      return { ...DEFAULT_PREFERENCES, userId }
    }
  },

  async updatePreferences(
    userId: string,
    updates: Partial<NotificationPreference>
  ): Promise<NotificationPreference> {
    try {
      const { data, error } = await supabase
        .from('notification_preferences')
        .update({
          email_transactions: updates.emailTransactions,
          email_security: updates.emailSecurity,
          email_promotional: updates.emailPromotional,
          push_transactions: updates.pushTransactions,
          push_security: updates.pushSecurity,
          sms_transactions: updates.smsTransactions,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .select()
        .single()

      if (error || !data?.id || data.user_id !== userId) throw new Error()
      return {
        id: data.id,
        userId: data.user_id,
        emailTransactions: data.email_transactions,
        emailSecurity: data.email_security,
        emailPromotional: data.email_promotional,
        pushTransactions: data.push_transactions,
        pushSecurity: data.push_security,
        smsTransactions: data.sms_transactions,
        updatedAt: data.updated_at,
      }
    } catch {
      throw new Error('Failed to update notification preferences')
    }
  },
}
