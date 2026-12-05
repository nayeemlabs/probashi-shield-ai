export interface PassportMrzResult {
  passportNumber: string
  issuingCountry: string
  nationality: string
  fullName: string
  birthDate: string
  expiryDate: string
  sex: string
  checkDigitsValid: boolean
  monthsRemaining: number
  sixMonthRuleOk: boolean
  rawLine1: string
  rawLine2: string
}

function charVal(ch: string): number {
  if (ch >= '0' && ch <= '9') return ch.charCodeAt(0) - 48
  if (ch >= 'A' && ch <= 'Z') return ch.charCodeAt(0) - 55
  return 0
}

function verifyCheckDigit(field: string, expectedDigit: string): boolean {
  const weights = [7, 3, 1]
  let sum = 0
  for (let i = 0; i < field.length; i++) {
    sum += charVal(field[i]) * weights[i % 3]
  }
  return String(sum % 10) === expectedDigit
}

function parseMrzDate(yymmdd: string, pivotYear = 50): string {
  const yy = Number(yymmdd.slice(0, 2))
  const mm = yymmdd.slice(2, 4)
  const dd = yymmdd.slice(4, 6)
  const yyyy = yy > pivotYear ? 1900 + yy : 2000 + yy
  return `${yyyy}-${mm}-${dd}`
}

/** Parse ICAO Doc 9303 TD3 2-line passport MRZ from OCR text. */
export function parsePassportMrz(text: string): PassportMrzResult | null {
  const normalized = text
    .toUpperCase()
    .replace(/[«»‹›]/g, '<')
    .replace(/\r/g, '')

  const lines = normalized
    .split('\n')
    .map((l) => l.replace(/\s+/g, ''))
    .filter((l) => l.length >= 30)

  const l1Idx = lines.findIndex((l) => /^P<[A-Z]{3}/.test(l))
  if (l1Idx === -1 || l1Idx + 1 >= lines.length) return null

  const l1 = lines[l1Idx]
  const l2 = lines[l1Idx + 1]

  const m2 = l2.match(/^([A-Z0-9<]{9})(\d)([A-Z]{3})(\d{6})(\d)([MFX<])(\d{6})(\d)/)
  if (!m2) return null

  const [, rawPass, passCd, nat, rawDob, dobCd, sex, rawExp, expCd] = m2
  const passportNumber = rawPass.replace(/<+$/, '')
  const issuingCountry = l1.slice(2, 5)
  const nameParts = l1.slice(5).split('<<')
  const surname = (nameParts[0] ?? '').replace(/</g, ' ').trim()
  const given = (nameParts[1] ?? '').replace(/</g, ' ').trim()
  const fullName = [given, surname].filter(Boolean).join(' ')

  const birthDate = parseMrzDate(rawDob, 35)
  const expiryDate = parseMrzDate(rawExp, 80)
  const expMs = new Date(expiryDate).getTime()
  const monthsRemaining = Number.isNaN(expMs) ? 0 : Math.round((expMs - Date.now()) / (30.44 * 86_400_000))

  const checkDigitsValid =
    verifyCheckDigit(rawPass, passCd) &&
    verifyCheckDigit(rawDob, dobCd) &&
    verifyCheckDigit(rawExp, expCd)

  return {
    passportNumber,
    issuingCountry,
    nationality: nat,
    fullName,
    birthDate,
    expiryDate,
    sex,
    checkDigitsValid,
    monthsRemaining,
    sixMonthRuleOk: monthsRemaining >= 6,
    rawLine1: l1,
    rawLine2: l2,
  }
}
