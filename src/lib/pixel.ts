type Fbq = (...args: unknown[]) => void

declare global {
  interface Window {
    fbq?: Fbq
  }
}

// Fires Lead only after the webhook has confirmed a qualified registration.
export function trackLead(eventId: string, contentName: string): void {
  try {
    window.fbq?.('track', 'Lead', { content_name: contentName }, { eventID: eventId })
  } catch {
    // The pixel must never break the registration flow.
  }
}
