// Build time values. vite.config.ts stops the build if the webhook or group link is missing.
export const WEBHOOK_URL = String(import.meta.env.VITE_N8N_WEBHOOK_URL ?? '').trim()
export const WHATSAPP_URL = String(import.meta.env.VITE_WHATSAPP_GROUP_URL ?? '').trim()
