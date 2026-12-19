import type { VatDeclarationRutor } from '@/types'

/** The ruta 05 part per rate the sales table's rows 10-12 show as their Underlag. */
export interface SalesBases {
  base25: number
  base12: number
  base6: number
}

/** Where the moms page's "Summa utgående moms" sits: the foot of the last table with output moms. */
export type OutputVatSumPlace = 'sales' | 'reverse_charge' | 'import'

export interface VatOutputSections {
  /** Utgående moms (försäljning): rutor 05-08 and 10-12. */
  salesShown: boolean
  /** Omvänd skattskyldighet (inköp): rutor 20-24 and 30-32. */
  reverseChargeShown: boolean
  /** Moms vid import: rutor 50 and 60-62. */
  importShown: boolean
  sumPlace: OutputVatSumPlace
  /** Summa utgående moms: rutor 10-12, 30-32 and 60-62. */
  outputVatSum: number
}

/**
 * The output side of the moms page (VatDeclarationView, Granska), in the
 * order of SKV 4700: sales (A, B), reverse-charge purchases (C, D), import
 * (H, I). "Summa utgående moms" adds rutor 30-32 and 60-62 to 10-12, so it
 * sits under the last table that shows output moms, never above rows it
 * counts: a company buying a service from another EU country read a sum
 * larger than ruta 10 directly under ruta 10.
 *
 * The sales heading is left out when its table has no row and output moms
 * shows elsewhere (a building firm invoicing only under omvänd
 * betalningsskyldighet): it stood empty above a sum of moms it did not hold.
 * A period with nothing at all keeps it, with its sum of 0.
 */
export function vatOutputSections(rutor: VatDeclarationRutor, bases: SalesBases): VatOutputSections {
  const reverseChargeShown = [
    rutor.ruta20, rutor.ruta21, rutor.ruta22, rutor.ruta23, rutor.ruta24,
    rutor.ruta30, rutor.ruta31, rutor.ruta32,
  ].some((value) => value !== 0)
  const importShown = [rutor.ruta50, rutor.ruta60, rutor.ruta61, rutor.ruta62].some((value) => value !== 0)
  // The rows VatRutaRow draws: a row hides only when both its moms and its
  // Underlag are 0 (rows 10-12 carry the ruta 05 part per rate).
  const salesRows = [
    rutor.ruta05, rutor.ruta06, rutor.ruta07, rutor.ruta08,
    rutor.ruta10, rutor.ruta11, rutor.ruta12,
    bases.base25, bases.base12, bases.base6,
  ].some((value) => value !== 0)
  return {
    salesShown: salesRows || (!reverseChargeShown && !importShown),
    reverseChargeShown,
    importShown,
    sumPlace: importShown ? 'import' : reverseChargeShown ? 'reverse_charge' : 'sales',
    outputVatSum:
      rutor.ruta10 + rutor.ruta11 + rutor.ruta12 +
      rutor.ruta30 + rutor.ruta31 + rutor.ruta32 +
      rutor.ruta60 + rutor.ruta61 + rutor.ruta62,
  }
}
