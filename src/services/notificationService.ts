import { Notification, NotificationPreference, NotificationType } from '@/types'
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

export const notificationService = {
  async getNotifications(userId: string, limit = 20, offset = 0): Promise<Notification[]> {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1)

      if (error || !Array.isArray(data) || data.some(row =>
        !row?.id || row.user_id !== userId || typeof row.read !== 'boolean' ||
        typeof row.title !== 'string' || typeof row.message !== 'string' ||
        typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at)))) {
        throw new Error('Notification read failed')
      }

      return (
        data?.map((notif) => ({
          id: notif.id,
          userId: notif.user_id,
          type: notif.type as NotificationType,
          title: notif.title,
          message: notif.message,
          read: notif.read,
          actionUrl: notif.action_url,
          createdAt: notif.created_at,
          readAt: notif.read_at,
        })) || []
      )
    } catch {
      throw new Error('Notifications are currently unavailable.')
    }
  },

  async getUnreadCount(userId: string): Promise<number> {
    try {
      const { count, error } = await supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('read', false)

      if (error || count == null || !Number.isSafeInteger(count) || count < 0) throw new Error()
      return count
    } catch {
      throw new Error('Unread count is unavailable.')
    }
  },

  async markAsRead(notificationId: string, userId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true, read_at: new Date().toISOString() })
        .eq('read',false)
        .eq('id', notificationId)
        .eq('user_id', userId)

      if (error) {
        throw error
      }
    } catch {
      throw new Error('Failed to mark notification as read')
    }
  },

  async markAllAsRead(userId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true, read_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('read', false)

      if (error) {
        throw error
      }
    } catch {
      throw new Error('Failed to mark all notifications as read')
    }
  },

  async deleteNotification(notificationId: string, userId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notificationId)
        .eq('user_id', userId)

      if (error) {
        throw error
      }
    } catch {
      throw new Error('Failed to delete notification')
    }
  },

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
