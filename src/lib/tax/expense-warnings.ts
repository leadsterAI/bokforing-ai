import type { TransactionCategory } from '@/types'

/**
 * Meal/representation keyword pattern: the base heuristic of channel intake's
 * representation question (the WhatsApp trigger extends it with venue words).
 */
export const MEAL_PATTERN = /restaurang|lunch|middag|dinner|café|fika/i

/**
 * Get category suggestions based on description
 */
export function suggestCategory(description: string): string | null {
  const categoryPatterns: { pattern: RegExp; category: string }[] = [
    { pattern: /spotify|netflix|adobe|software|app store/i, category: 'expense_software' },
    { pattern: /kamera|camera|ljud|mikrofon|ring light|studio/i, category: 'expense_equipment' },
    { pattern: /flyg|tåg|hotel|taxi|uber/i, category: 'expense_travel' },
    { pattern: /facebook ads|google ads|instagram|marknadsföring|marketing/i, category: 'expense_marketing' },
    { pattern: /revisor|advokat|konsult|accountant|lawyer/i, category: 'expense_professional_services' },
    { pattern: /kurs|utbildning|course|workshop/i, category: 'expense_education' },
    { pattern: /kontor|office|skriv|hyra/i, category: 'expense_office' },
    { pattern: /bankavgift|bankfee|monthly fee|kontoavgift|serviceavgift/i, category: 'expense_bank_fees' },
    { pattern: /kortavgift|card fee|annual fee/i, category: 'expense_card_fees' },
    { pattern: /valutaväxling|currency|exchange|FX fee/i, category: 'expense_currency_exchange' },
  ]

  for (const { pattern, category } of categoryPatterns) {
    if (pattern.test(description)) {
      return category
    }
  }

  return null
}

/**
 * Every transaction category's name a person reads, the whole
 * TransactionCategory list: a key without a name showed raw in the bank rows
 * list ("expense_consumables"). The suggestions read the same names
 * (lib/transactions/category-suggestions.ts).
 */
export const CATEGORY_DISPLAY_NAMES: Readonly<Record<TransactionCategory, string>> = {
  income_services: 'Tjänster',
  income_products: 'Produkter',
  income_other: 'Övriga intäkter',
  expense_equipment: 'Utrustning',
  expense_software: 'Programvara',
  expense_travel: 'Resor',
  expense_office: 'Kontor',
  expense_marketing: 'Marknadsföring',
  expense_professional_services: 'Konsulter',
  expense_education: 'Utbildning',
  expense_representation: 'Representation',
  expense_consumables: 'Material',
  expense_vehicle: 'Bil & drivmedel',
  expense_telecom: 'Telefon & internet',
  expense_bank_fees: 'Bankavgift',
  expense_card_fees: 'Kortavgift',
  expense_currency_exchange: 'Valutaväxling',
  expense_other: 'Övriga kostnader',
  private: 'Privat',
  uncategorized: 'Ej bokförd',
}

/** Get display name for category. */
export function getCategoryDisplayName(category: string): string {
  return CATEGORY_DISPLAY_NAMES[category as TransactionCategory] || category
}
