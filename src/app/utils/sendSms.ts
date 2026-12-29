import configs from '../configs';
import AppError from '../errors/AppError';

export interface ISendBulkSms {
  message: string;
  phoneNumbers?: string[];
  type?: 'OTP' | 'NORMAL';
}
const parseProviderResponse = (body: string) => {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return body;
  }
};
export const sendBulkSms = async (payload: ISendBulkSms) => {
  const { message, phoneNumbers } = payload;

  if (!phoneNumbers || !phoneNumbers.length) {
    console.log('[BulkSMS] No phone numbers provided');
    throw new AppError(400, 'No phone numbers provided');
  }

  if (!message) {
    console.log('[BulkSMS] No message provided');
    throw new AppError(400, 'No message provided');
  }

  const { apiKey, senderId, baseUrl } = configs.bulkSms;
  console.log('[BulkSMS] Config:', {
    hasApiKey: !!apiKey,
    hasSenderId: !!senderId,
    baseUrl,
  });

  if (!apiKey || !senderId) {
    console.log('[BulkSMS] Missing config');
    throw new AppError(500, 'Bulk SMS provider is not configured');
  }

  const url = new URL(baseUrl);
  url.search = new URLSearchParams({
    api_key: apiKey,
    type: 'text',
    number: phoneNumbers.join(','),
    senderid: senderId,
    message: payload.message,
  }).toString();

  console.log('[BulkSMS] Calling provider');

  let providerResponse: Response;
  try {
    providerResponse = await fetch(url, { method: 'GET' });
  } catch (e) {
    console.error('[BulkSMS] Fetch error:', e);
    throw new AppError(502, 'Unable to reach the Bulk SMS provider');
  }

  console.log('[BulkSMS] Provider response status:', providerResponse.status);

  const providerData = parseProviderResponse(await providerResponse.text());
  if (!providerResponse.ok) {
    console.error('[BulkSMS] Provider error:', providerData);
    throw new AppError(502, 'Bulk SMS provider rejected the request');
  }

  console.log('[BulkSMS] Success:', providerData);
  if (payload?.type == 'OTP') {
    return;
  }
  return {
    recipientCount: phoneNumbers.length,
    providerData,
  };
};
