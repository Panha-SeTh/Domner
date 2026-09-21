const TelegramBot = require('node-telegram-bot-api');
import { Express } from 'express';
import { notifyTeam } from '../utils/telegram';
import pool from '../config/db';

export function initializeChatbot(app?: Express) {
  const token = process.env.TELEGRAM_WORKSHOP_BOT_TOKEN;
  
  if (!token) {
    console.warn("⚠️ TELEGRAM_WORKSHOP_BOT_TOKEN is missing. Workshop chatbot is disabled.");
    return;
  }

  // Ensure tracking table exists for rate limiting
  pool.query(`
    CREATE TABLE IF NOT EXISTS telegram_workshop_requests (
      id SERIAL PRIMARY KEY,
      telegram_id BIGINT NOT NULL,
      requested_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `).catch(err => console.error("Failed to create telegram_workshop_requests table:", err));

  // Use Webhook in production (if PUBLIC_URL is set), otherwise Long Polling
  const publicUrl = process.env.PUBLIC_URL;
  const isProduction = process.env.NODE_ENV === 'production' && publicUrl;
  
  let bot: any;

  if (isProduction && app) {
    // Webhook Mode
    bot = new TelegramBot(token, { webHook: true });
    
    // Set the webhook URL on Telegram's side
    const webhookUrl = `${publicUrl.replace(/\/$/, '')}/api/telegram/webhook`;
    bot.setWebHook(webhookUrl)
      .then(() => console.log(`✅ Telegram Webhook set to ${webhookUrl}`))
      .catch((err) => console.error("❌ Failed to set Telegram Webhook:", err));
      
    // Set up the Express route to receive updates from Telegram
    app.post('/api/telegram/webhook', (req, res) => {
      bot.processUpdate(req.body);
      res.sendStatus(200);
    });
    
  } else {
    // Long Polling Mode
    bot = new TelegramBot(token, { polling: true });
    console.log("✅ Telegram Workshop Chatbot started (Long Polling Mode)");
  }

  // Define the Bot's behavior
  bot.onText(/\/start (.+)/, async (msg: any, match: any) => {
    const chatId = msg.chat.id;
    const payload = match ? match[1] : '';

    if (payload.startsWith('workshop_')) {
      const workshopId = payload.replace('workshop_', '');
      const groupId = process.env.TELEGRAM_WORKSHOP_GROUP_ID;
      
      if (!groupId) {
        // Fallback if no group is configured
        bot.sendMessage(chatId, `🎉 *Registration Confirmed!*\n\nThank you for registering for workshop: \`${workshopId}\`.\n\nWe will send you the Zoom link and calendar invite shortly!`, { parse_mode: 'Markdown' });
        return;
      }

      try {
        // Rate Limiting: 10 per month per Telegram ID
        const { rows } = await pool.query(`
          SELECT COUNT(*) FROM telegram_workshop_requests 
          WHERE telegram_id = $1 AND requested_at > NOW() - INTERVAL '1 month'
        `, [msg.from.id]);

        if (parseInt(rows[0].count) >= 10) {
          const limitMessage = `⚠️ *Limit Reached / ឈានដល់ដែនកំណត់*

You have reached your limit of 10 workshop requests per month. Please try again next month! 
អ្នកបានឈានដល់ដែនកំណត់នៃការព្យាយាមស្នើសុំចូលរួមសិក្ខាសាលាចំនួន 10 ដងក្នុងមួយខែ។ សូមព្យាយាមម្តងទៀតនៅខែក្រោយ!`;
          
          bot.sendMessage(chatId, limitMessage, { parse_mode: 'Markdown' });
          return;
        }

        // Log the request
        await pool.query('INSERT INTO telegram_workshop_requests (telegram_id) VALUES ($1)', [msg.from.id]);

      } catch (err) {
        console.error("Database error during workshop rate limiting:", err);
        // We decide to let them proceed if the DB tracking fails rather than block them, 
        // or we could block. Let's let them proceed in case of temporary DB failure.
      }

      try {
        // Generate a one-time invite link
        const inviteLink = await bot.createChatInviteLink(groupId, {
          member_limit: 1, // Only 1 person can use this link
          name: `Workshop Invite: ${workshopId} for ${msg.from?.first_name || 'User'}`
        });

        const welcomeMessage = `
🎉 *Registration Confirmed! / ការចុះឈ្មោះទទួលបានជោគជ័យ!*

Thank you for registering for the workshop. 
Please click the unique link below to join our private community group. 

សូមអរគុណសម្រាប់ការចុះឈ្មោះចូលរួមសិក្ខាសាលា។
សូមចុចតំណភ្ជាប់ខាងក្រោមដើម្បីចូលរួមក្នុងក្រុមសហគមន៍ឯកជនរបស់យើង។

⚠️ *Important / សំខាន់:* This link is for **YOU ONLY** and will expire after 1 use. Do not share it! / តំណភ្ជាប់នេះសម្រាប់តែអ្នកម្នាក់គត់ ហើយនឹងផុតកំណត់ក្រោយពេលប្រើម្តង។ សូមកុំចែករំលែកវាឱ្យសោះ!

🔗 [Join Private Workshop Group / ចូលរួមក្រុមសិក្ខាសាលា](${inviteLink.invite_link})
`;
        bot.sendMessage(chatId, welcomeMessage, { parse_mode: 'Markdown', disable_web_page_preview: true });
        
        // Notify the admin team!
        notifyTeam(`🎟️ *Workshop Registration*\nUser \`${msg.from?.first_name || 'Unknown'}\` (ID: \`${msg.from?.id}\`) has just clicked "Join Workshop" on the website and requested their invite link for workshop: \`${workshopId}\`.`);
        
      } catch (error) {
        console.error("Failed to generate invite link:", error);
        bot.sendMessage(chatId, "⚠️ Sorry, there was an error generating your invite link. Please contact support or try again later.");
      }
    }
  });

  // Track when users join the group
  bot.on('new_chat_members', async (msg: any) => {
    const groupId = msg.chat.id;
    
    // Check if this is our configured workshop group
    if (String(groupId) === process.env.TELEGRAM_WORKSHOP_GROUP_ID) {
      const newMembers = msg.new_chat_members || [];
      
      for (const user of newMembers) {
        // Skip bots
        if (user.is_bot) continue;

        console.log(`👤 User ${user.first_name} (ID: ${user.id}) joined workshop group ${groupId}!`);
        
        // You can update your DB here to track attendance for this specific group/user:
        // await db.query('UPDATE registrations SET has_joined_telegram = true WHERE telegram_id = $1', [user.id]);
        
        bot.sendMessage(groupId, `Welcome to the workshop / សូមស្វាគមន៍មកកាន់សិក្ខាសាលា, [${user.first_name}](tg://user?id=${user.id})! 🎉`, { parse_mode: 'Markdown' });

        // Notify the admin team!
        notifyTeam(`✅ *User Joined Workshop Group*\nUser \`${user.first_name}\` (ID: \`${user.id}\`) successfully used their invite link and entered the workshop group!`);
      }
    }
  });

  bot.onText(/\/start$/, (msg) => {
    bot.sendMessage(msg.chat.id, "Welcome to Domner Workshop! How can we help you today? / សូមស្វាគមន៍មកកាន់សិក្ខាសាលា Domner! តើអ្នកមានអ្វីឱ្យយើងជួយទេថ្ងៃនេះ?");
  });
}
