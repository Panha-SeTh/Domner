import { notifyNewUser } from '../src/utils/telegram';

async function main() {
  console.log('--- Testing Telegram notifyNewUser ---');
  try {
    // Test free user notification
    console.log('Testing free user notification...');
    const freeResult = await notifyNewUser(9999, new Date(), null);
    console.log('--- Free User Result:', freeResult, '---');

    // Test premium user notification
    console.log('Testing premium user notification...');
    const premiumResult = await notifyNewUser(9999, new Date(), new Date(Date.now() + 30 * 24 * 60 * 60 * 1000));
    console.log('--- Premium User Result:', premiumResult, '---');
  } catch (err) {
    console.error('--- FAILURE: Exception was thrown! ---', err);
    process.exit(1);
  }
}

main();
