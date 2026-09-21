import { sendPremiumWelcomeEmail } from '../src/utils/email';

async function main() {
  process.env.BREVO_API_KEY = 'invalid-key';
  process.env.MAILERSEND_API_KEY = 'invalid-key';
  
  console.log('--- Sending test email ---');
  try {
    await sendPremiumWelcomeEmail('test@example.com', 'Test User');
    console.log('--- SUCCESS: No exception was thrown! ---');
  } catch (err) {
    console.error('--- FAILURE: Exception was thrown! ---', err);
    process.exit(1);
  }
}

main();
