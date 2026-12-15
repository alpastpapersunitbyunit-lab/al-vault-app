export interface ClientSecretStatus {
  telegram: boolean;
  emailJs: boolean;
  telegramBotUsername: string;
}

export function detectClientEnvSecrets(): ClientSecretStatus {
  const env = import.meta.env as Record<string, string | undefined>;
  const tgToken = (env.VITE_TELEGRAM_BOT_TOKEN || '').trim();
  const tgChat = (env.VITE_TELEGRAM_CHAT_ID || '').trim();
  const tgBotUser = (env.VITE_TELEGRAM_BOT_USERNAME || '').replace(/^@/, '').trim();
  const ejsService = (env.VITE_EMAILJS_SERVICE_ID || '').trim();
  const ejsTemplate = (env.VITE_EMAILJS_TEMPLATE_ID || '').trim();
  const ejsKey = (env.VITE_EMAILJS_PUBLIC_KEY || '').trim();

  return {
    telegram: Boolean(tgToken && tgChat),
    emailJs: Boolean(ejsService && ejsTemplate && ejsKey),
    telegramBotUsername: tgBotUser,
  };
}
