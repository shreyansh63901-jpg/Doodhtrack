/**
 * Meta WhatsApp Business Cloud API server-side dispatcher.
 * Credentials MUST be stored in Firebase Functions Secrets:
 *   firebase functions:secrets:set WHATSAPP_ACCESS_TOKEN
 *   firebase functions:secrets:set WHATSAPP_PHONE_NUMBER_ID
 */

export interface WhatsAppSendResult {
  ok: boolean;
  providerMessageId?: string;
  error?: string;
  configured: boolean;
}

export async function sendWhatsAppTemplateMessage(params: {
  toE164Digits: string;
  templateName: string;
  bodyText: string;
  accessToken?: string;
  phoneNumberId?: string;
}): Promise<WhatsAppSendResult> {
  if (!params.accessToken || !params.phoneNumberId) {
    return {
      ok: false,
      configured: false,
      error: 'Meta WhatsApp Business Cloud API secrets (WHATSAPP_ACCESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID) are not configured.',
    };
  }

  const endpoint = `https://graph.facebook.com/v21.0/${params.phoneNumberId}/messages`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: params.toE164Digits.replace(/\D/g, ''),
      type: 'template',
      template: {
        name: params.templateName,
        language: { code: 'en' },
        components: [
          {
            type: 'body',
            parameters: [{ type: 'text', text: params.bodyText }],
          },
        ],
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    return {
      ok: false,
      configured: true,
      error: `WhatsApp API HTTP ${response.status}: ${errText}`,
    };
  }

  const json = (await response.json()) as { messages?: Array<{ id: string }> };
  return {
    ok: true,
    configured: true,
    providerMessageId: json.messages?.[0]?.id,
  };
}
