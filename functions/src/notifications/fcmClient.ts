import * as admin from 'firebase-admin';

export interface FcmSendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

export async function sendFcmNotification(params: {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}): Promise<FcmSendResult> {
  if (!params.token) {
    return { ok: false, error: 'Customer has no registered browser push token.' };
  }
  try {
    const messageId = await admin.messaging().send({
      token: params.token,
      notification: {
        title: params.title,
        body: params.body,
      },
      data: params.data ?? {},
      webpush: {
        notification: {
          icon: '/icon.svg',
          badge: '/icon.svg',
        },
      },
    });
    return { ok: true, messageId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unknown FCM dispatch error',
    };
  }
}
