import { notifyNewUser } from '../src/utils/telegram';

async function main() {
  console.log('--- Testing Telegram notifyNewUser ---');
  try {
    // We expect this to fail gracefully or succeed if keys are configured.
    // The main test is that it executes without throwing an unhandled error.
    const result = await notifyNewUser(9999, 'Test New User', 'testnewuser@example.com');
    console.log('--- Result:', result, '---');
  } catch (err) {
    console.error('--- FAILURE: Exception was thrown! ---', err);
    process.exit(1);
  }
}

main();
