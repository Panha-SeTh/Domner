import dotenv from 'dotenv';
dotenv.config();

import { createAbaQrRequest } from './src/utils/abaPayway';

async function testAbaPayway() {
  console.log('Testing ABA PayWay Integration...');
  console.log('Using API URL:', process.env.ABA_PAYWAY_API_URL);
  console.log('Using Merchant ID:', process.env.ABA_PAYWAY_MERCHANT_ID);
  
  if (!process.env.ABA_PAYWAY_API_KEY || !process.env.ABA_PAYWAY_MERCHANT_ID) {
    console.error('Error: ABA Payway credentials are not set in .env!');
    process.exit(1);
  }

  const itemsJsonStr = JSON.stringify([
    { name: 'Premium Subscription Test', quantity: 1, price: 0.01 }
  ]);
  const itemsBase64 = Buffer.from(itemsJsonStr).toString('base64');

  const tran_id = `TEST${Date.now()}`;

  const payload = {
    tran_id,
    amount: 0.01, // 0.01 USD
    items: itemsBase64,
    payment_option: 'abapay_khqr',
    currency: 'USD',
    purchase_type: 'purchase',
    lifetime: 30, // 30 minutes
    qr_image_template: 'template3_color'
  };

  try {
    const result = await createAbaQrRequest(payload);
    console.log('\n--- SUCCESS ---');
    console.log('Transaction ID:', tran_id);
    console.log('Response Status:', result.status);
    console.log('QR String:', result.qrString);
    console.log('ABA Pay Deeplink:', result.abapay_deeplink);
    
    // Check if qrImage exists and is long enough
    if (result.qrImage) {
      console.log('QR Image Base64 length:', result.qrImage.length);
    }
    
  } catch (err: any) {
    console.error('\n--- FAILED ---');
    console.error(err.message);
  }
}

testAbaPayway();
