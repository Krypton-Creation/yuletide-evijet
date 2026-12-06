// Normalises a Nigerian mobile number to +234XXXXXXXXXX.
// Accepts 0803..., 803..., 234803..., +234803..., 00234803... with spaces, dots, brackets or hyphens.
export function normaliseNgPhone(input: string): string | null {
  let digits = input.replace(/[\s().-]/g, '')
  if (digits.startsWith('+')) digits = digits.slice(1)
  else if (digits.startsWith('00')) digits = digits.slice(2)
  if (!/^\d+$/.test(digits)) return null
  if (digits.startsWith('234')) digits = digits.slice(3)
  if (digits.startsWith('0')) digits = digits.slice(1)
  if (!/^[789][01]\d{8}$/.test(digits)) return null
  return `+234${digits}`
}
