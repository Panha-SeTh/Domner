import { TOKEN } from './src/utils/telegram';
import fs from 'fs';

const test3 = async () => {
  const photoBuffer = fs.readFileSync('../frontend/public/images/manual-qr-1m.jpg');
  const filename = 'receipt.jpg';
  const text = 'test caption';

  const form = new FormData();
  form.append('chat_id', '-1004457102528');
  form.append('caption', text);
  form.append('parse_mode', 'MarkdownV2');
  
  const blob = new Blob([photoBuffer], { type: 'image/jpeg' });
  form.append('photo', blob, filename);

  const res = await fetch(\https://api.telegram.org/bot\/sendPhoto\, {
    method: 'POST',
    body: form,
  });

  const textResp = await res.text();
  console.log('Response:', res.status, textResp);
};
test3();
