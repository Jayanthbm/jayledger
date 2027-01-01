/**
 * Runtime-gated on-device AI service.
 *
 * When `expo-ai` (Gemini Nano on Android 14+ / S24 Ultra, requires minSdk 26+)
 * is installed in a future native build, this wrapper routes requests on-device.
 * Otherwise it returns `isOnDeviceAIAvailable() === false` and uses lightweight
 * offline rule-based parsing / summary text with zero crashes.
 */
export interface ParsedQuickEntry {
  amount: number;
  note: string;
  type: 'Expense' | 'Income';
}

export function isOnDeviceAIAvailable(): boolean {
  try {
     
    const mod = require('expo-ai');
    return Boolean(mod && typeof mod.generateText === 'function');
  } catch {
    return false;
  }
}

export function parseQuickEntryOffline(input: string): ParsedQuickEntry | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return null;

  const amount = parseFloat(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const lower = trimmed.toLowerCase();
  const isIncome = /\b(salary|refund|cashback|bonus|dividend|received|income)\b/.test(lower);
  const note = trimmed.replace(match[0], '').replace(/[₹,]/g, '').replace(/\s+/g, ' ').trim();

  return {
    amount,
    note: note || (isIncome ? 'Income' : 'Expense'),
    type: isIncome ? 'Income' : 'Expense',
  };
}
