import dotenv from 'dotenv';
import crypto from 'crypto';
import fetch from 'node-fetch'; // assuming node-fetch is available, or use native fetch in node 18+

dotenv.config();

const API_KEY = process.env.ABA_PAYWAY_API_KEY || '';
const WEBHOOK_URL = 'http://localhost:5000/payments/aba/webhook';

async function main() {
  // Pass transaction ID as argument, e.g. npx ts-node simulate-webhook.ts <tran_id>
  const tran_id = process.argv[2];
  
  if (!tran_id) {
    console.error("❌ Please provide a transaction ID.");
    console.error("Usage: npx ts-node simulate-webhook.ts <tran_id>");
    console.error("You can find the tran_id in your database's 'transactions' table.");
    process.exit(1);
  }

  // Normally amount comes from ABA, we'll hardcode 7.99 for testing or you can pass it
  const amount = process.argv[3] || '7.99';
  const status = 'SUCCESS';

  console.log(`Testing webhook for Transaction: ${tran_id}, Amount: ${amount}`);

  const b4hash = `${tran_id}${amount}${status}`;
  const hash = crypto
    .createHmac('sha512', API_KEY)
    .update(b4hash)
    .digest('base64');

  const payload = {
    tran_id,
    amount,
    status,
    hash
  };

  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const responseText = await res.text();
    if (res.ok) {
      console.log('✅ Webhook simulated successfully! Response:', responseText);
      console.log('Check your Telegram group and database to confirm it updated correctly.');
    } else {
      console.error(`❌ Webhook failed with status ${res.status}:`, responseText);
    }
  } catch (err) {
    console.error('❌ Error hitting webhook:', err);
  }
}

main();
