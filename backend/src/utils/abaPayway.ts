import crypto from 'crypto';

const API_KEY = process.env.ABA_PAYWAY_API_KEY || '';
const MERCHANT_ID = process.env.ABA_PAYWAY_MERCHANT_ID || '';
const API_URL = process.env.ABA_PAYWAY_API_URL || 'https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/generate-qr';

export interface GenerateQrPayload {
  tran_id: string;
  amount: number | string;
  items: string; // Base64 encoded string of items JSON
  first_name?: string;
  last_name?: string;
  email?: string;
  phone?: string;
  purchase_type?: string;
  payment_option?: string;
  currency?: string;
  callback_url?: string;
  return_deeplink?: string;
  custom_fields?: string;
  return_params?: string;
  payout?: string;
  lifetime?: number;
  qr_image_template?: string;
}

/**
 * Returns current UTC time as YYYYMMDDHHmmss
 */
export const getReqTime = (): string => {
  const now = new Date();
  
  const pad = (n: number) => n.toString().padStart(2, '0');
  
  return [
    now.getUTCFullYear(),
    pad(now.getUTCMonth() + 1),
    pad(now.getUTCDate()),
    pad(now.getUTCHours()),
    pad(now.getUTCMinutes()),
    pad(now.getUTCSeconds())
  ].join('');
};

/**
 * Generates the Hash for ABA PayWay API
 */
export const generateHash = (reqTime: string, payload: GenerateQrPayload): string => {
  // Order of fields for HMAC SHA512 signature is STRICTLY:
  // req_time + merchant_id + tran_id + amount + items + first_name + last_name + email + phone + purchase_type + payment_option + callback_url + return_deeplink + currency + custom_fields + return_params + payout + lifetime + qr_image_template
  
  const b4hash = [
    reqTime,
    MERCHANT_ID,
    payload.tran_id,
    payload.amount,
    payload.items || '',
    payload.first_name || '',
    payload.last_name || '',
    payload.email || '',
    payload.phone || '',
    payload.purchase_type || '',
    payload.payment_option || '',
    payload.callback_url || '',
    payload.return_deeplink || '',
    payload.currency || '',
    payload.custom_fields || '',
    payload.return_params || '',
    payload.payout || '',
    payload.lifetime || '',
    payload.qr_image_template || ''
  ].join('');

  return crypto
    .createHmac('sha512', API_KEY)
    .update(b4hash)
    .digest('base64');
};

/**
 * Calls the ABA Payway API to generate a QR code.
 */
export const createAbaQrRequest = async (payload: GenerateQrPayload) => {
  const reqTime = getReqTime();
  
  const requestBody = {
    req_time: reqTime,
    merchant_id: MERCHANT_ID,
    ...payload,
    hash: generateHash(reqTime, payload),
  };

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`ABA PayWay API Error (${response.status}): ${errorText}`);
  }

  const result = await response.json();
  
  // ABA responds with code: 0 on success
  if (result.status && result.status.code !== "0") {
    throw new Error(`ABA PayWay Error: ${result.status.message} (Code: ${result.status.code})`);
  }
  
  return result;
};

/**
 * Validates the hash from a webhook callback to ensure it's authentically from ABA.
 */
export const verifyWebhookHash = (callbackPayload: any): boolean => {
  // A generic fallback for typical ABA webhooks (verify using tran_id, amount, status)
  if (!callbackPayload.hash) return false;
  
  // The webhook hash depends on exactly what ABA sends, but typically:
  // hash = base64_encode(hash_hmac('sha512', req_time . merchant_id . tran_id . amount . items . ..., API_KEY))
  // Or for transactions: b4hash = tran_id . amount . status
  const b4hash = `${callbackPayload.tran_id || ''}${callbackPayload.amount || ''}${callbackPayload.status || ''}`;
  const computedHash = crypto
    .createHmac('sha512', API_KEY)
    .update(b4hash)
    .digest('base64');
    
  return computedHash === callbackPayload.hash;
};
