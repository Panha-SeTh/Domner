import { notifyManualPayment } from './src/utils/telegram';
import fs from 'fs';

const test = async () => {
  const buf = fs.readFileSync('../frontend/public/images/manual-qr-1m.jpg');
  try {
    const success = await notifyManualPayment(
      {
        tranId: 'MAN-123456',
        providerTranId: undefined,
        amount: 7.99,
        currency: 'USD',
        userId: 1,
        userName: 'John Doe',
        userEmail: 'john@example.com'
      },
      buf,
      'test.jpg'
    );
    console.log('Finished notifyManualPayment. Success?', success);
  } catch (e) {
    console.error('Caught error in test:', e);
  }
};
test();
