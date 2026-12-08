// All event content and copy lives in this file.
// Changing the event, the wording or the questions should only touch this file.

export const SOURCE_TAG = 'evijet-festive-training'

// TODO before launch: replace these two with the real Evijet values. They appear on /privacy and /terms.
export const CONTACT_EMAIL = 'support@your-evijet-domain.com'
export const SITE_DOMAIN = 'your-evijet-domain.com'

export const event = {
  name: 'Evijet Academy Festive Trading & Training',
  shortName: 'Festive Trading & Training',
  dateLabel: 'Monday 14th December 2026',
  dateIso: '2026-12-14',
  // Countdown target: Monday 14 December 2026, 00:00 West Africa Time.
  startsAt: '2026-12-14T00:00:00+01:00',
  venue: 'Online, live',
  fee: '$50',
}

export const meta = {
  title: 'Trade the Festive Market Smarter | Evijet Academy 5-Day Live Training',
  description:
    'A 5-day exclusive online live trading and training for serious traders, starting Monday 14th December 2026. Top traders, AI guides and an AI trading assistant. $50 access fee. Spots are limited.',
  themeColor: '#0F3A5F',
}

export const hero = {
  eyebrow: 'Evijet Academy',
  headlineStart: 'Trade the Festive Market',
  headlineAccent: 'Smarter',
  intro:
    'A 5-day exclusive online live trading and training for serious traders. Top traders, AI guides and an AI trading assistant. No beginner theory. No noise.',
  startsLabel: 'Starts',
  startsValue: 'Monday 14th December',
  feeLabel: 'Access fee',
  feeValue: `${event.fee}, not free`,
  limited: 'Spots are limited.',
  countdownLabel: 'Time until the training starts',
  countdownUnits: { days: 'Days', hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds' },
}

export const who = {
  heading: "Who it's for",
  intro:
    'This is a closed-door training for traders who already know the basics and want a sharper edge going into the festive period.',
  lines: [
    'You already trade and have a strategy you are ready to sharpen.',
    'You want to read the festive market with top traders, live.',
    'You want AI guides and an AI trading assistant working beside you.',
  ],
  notHeading: 'What you will not get',
  notLines: ['Beginner theory', 'Recorded lectures with no live trading', 'Noise'],
}

export const fee = {
  heading: `The access fee is ${event.fee}`,
  body: `This training is not free. You pay the ${event.fee} access fee when the training starts on Monday 14th December. Registering here does not take any payment. Spots are limited, so register now to be considered.`,
  cta: 'Register today',
  includedHeading: 'What is included',
  included: [
    '5 days of live online trading and training, starting Monday 14th December',
    'Live sessions with top traders',
    'AI guides',
    'An AI trading assistant',
  ],
}

export const form = {
  heading: 'Register for the training',
  // Progress label: "Your details" on the first screen, "Question 2 of 3" on question screens.
  questionLabel: (n: number, total: number) => `Question ${n} of ${total}`,
  step1: {
    title: 'Your details',
    fullName: { label: 'Full Name', placeholder: 'Your full name' },
    email: { label: 'Email Address', placeholder: 'you@example.com' },
    phone: { label: 'WhatsApp Number', placeholder: '0803 000 0000', hint: 'Nigerian number, for example 0803 000 0000' },
    consent:
      'I agree that Evijet Academy can contact me about this training by email, phone or WhatsApp. I have read the',
    consentPrivacy: 'Privacy Policy',
    consentAnd: 'and the',
    consentTerms: 'Terms of Use',
    continue: 'Continue',
  },
  step2: {
    multiHint: 'Select all that apply',
    optionalHint: 'Optional. You can leave this blank and continue.',
    back: 'Back',
    submit: 'Reserve my spot',
    submitting: 'Reserving your spot...',
  },
  errors: {
    fullName: 'Enter your name',
    email: 'Enter a valid email address',
    phone: 'Enter a valid Nigerian phone number, for example 0803 000 0000',
    consent: 'Tick this box to continue',
    choice: 'Choose one option',
  },
  retry:
    'We could not complete your registration just now. Check your connection and tap Reserve my spot again. Your answers are still here.',
  qualified: {
    heading: 'You are registered',
    body: 'Taking you to the WhatsApp group for your next steps.',
    link: 'Open WhatsApp group',
  },
  notQualified:
    'Thank you for your interest. This training is for experienced traders. We will keep you posted on other trainings.',
}

export type Question = {
  key: string
  label: string
  multi: boolean
  // 'text' is a short written answer. Everything else is a choice question.
  type?: 'text'
  placeholder?: string
  // Optional questions can be skipped. Only used for text questions.
  optional?: boolean
  // Shown under the question. Used for the fee notice.
  note?: string
  options: { value: string; label: string }[]
}

// Option values are stable codes for n8n scoring. Labels are what the person sees.
// No option is marked as better or worse here. Qualifying happens only in n8n.
export const questions: Question[] = [
  {
    key: 'trading_experience',
    label: 'How long have you been trading?',
    multi: false,
    options: [
      { value: 'under_1_year', label: '<1 year' },
      { value: '1_to_4_years', label: '1-4 years' },
      { value: '5_plus_years', label: '5+ years' },
    ],
  },
  {
    key: 'festive_strategy',
    label: 'What strategy do you use to trade during the festive season? (Optional)',
    multi: false,
    type: 'text',
    optional: true,
    placeholder: 'e.g. Range trading on EUR/USD (optional)',
    options: [],
  },
  {
    key: 'ready_to_pay_fee',
    label: `Are you ready to pay the ${event.fee} access fee when the training starts on 14th December?`,
    multi: false,
    note: `The training is not free. The access fee is ${event.fee}. No payment is taken on this form.`,
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No' },
    ],
  },
]

// Selecting this option in a multi select question clears the others, and the other way round.
// Not used by the current questions, kept so multi select questions can be added later.
export const EXCLUSIVE_OPTION = 'none'

export const footer = {
  risk:
    'Trading forex and other leveraged products carries a high level of risk and may not be suitable for everyone. Past results do not guarantee future performance.',
  socials: [
    { label: 'Facebook', value: '@evijetacademy' },
    { label: 'Instagram', value: 'drealrekeaj' },
    { label: 'TikTok', value: 'Evijet Forex Academy' },
    { label: 'YouTube', value: 'EVIJET ACADEMY' },
    { label: 'X', value: 'drealrekeaj' },
  ],
  privacy: 'Privacy Policy',
  terms: 'Terms of Use',
}

export type LegalSection = {
  heading?: string
  body: string
  // When set, the body is followed by this email address as a mailto link and a full stop.
  email?: string
}

export const legal: {
  backLink: string
  effectiveLabel: string
  privacy: { title: string; effectiveDate: string; sections: LegalSection[] }
  terms: { title: string; effectiveDate: string; sections: LegalSection[] }
} = {
  backLink: 'Back to registration',
  effectiveLabel: 'Effective date:',
  privacy: {
    title: 'Privacy Policy',
    effectiveDate: '6 December 2026',
    sections: [
      {
        heading: 'Who we are',
        body: `This registration page on ${SITE_DOMAIN} collects data for the ${event.name}, run by Evijet Academy. Contact for data matters:`,
        email: CONTACT_EMAIL,
      },
      {
        heading: 'What we collect',
        body: 'Full name, email address, WhatsApp number, and your answers to the registration questions.',
      },
      {
        heading: 'Why we collect it',
        body: 'To review your registration, send training updates and reminders by WhatsApp and email, and plan the training. Lawful basis: your consent, given at registration.',
      },
      {
        heading: 'What we never do',
        body: 'We do not sell your data, and we do not share it with third parties outside Evijet Academy and the service providers that power this registration (hosting, data storage, messaging).',
      },
      {
        heading: 'Retention',
        body: 'Registration data is kept for the training and up to 12 months after, then deleted.',
      },
      {
        heading: 'Your rights',
        body: 'Access your data, correct it, withdraw consent, or request deletion at any time by contacting',
        email: CONTACT_EMAIL,
      },
      {
        heading: 'Cookies and tracking',
        body: 'This site uses Meta Pixel to measure advertising performance. No tracking identifies you personally on this site.',
      },
    ],
  },
  terms: {
    title: 'Terms of Use',
    effectiveDate: '6 December 2026',
    sections: [
      {
        body: 'Registration answers must be truthful. Evijet Academy may decline a registration where the information is inaccurate.',
      },
      {
        body: `The training has an access fee of ${event.fee}, payable when the training starts on Monday 14th December 2026. Registering on this page does not take payment and does not guarantee a place.`,
      },
      {
        body: 'Nothing in the training or on this site is financial advice. Trading involves risk, and decisions you make are your own responsibility.',
      },
      {
        body: 'Evijet Academy may record the live sessions for its own use. Joining a session implies acceptance unless you object on the day.',
      },
    ],
  },
}
