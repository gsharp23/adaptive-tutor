// Looks products up in a vendor's catalog. Used by the product drill (to keep answer choices
// to real products) and by the explanations (to say what a product is for).
import { PRODUCT_CATALOGS } from '../data/products.ts'
import type { Product } from '../types.ts'

const clean = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ')

/** Every way a product can be written: its name, the name without "(GKE)", the short form, and its other names. */
function spellings(product: Product): string[] {
  const all = [product.name, ...(product.aka ?? [])]
  const short = product.name.match(/^(.*?)\s*\(([^)]+)\)$/)
  if (short) all.push(short[1], short[2])
  return all.map(clean)
}

/** The catalog for a vendor, or an empty list when the app has none for it yet. */
export function catalogFor(vendor: string): Product[] {
  return PRODUCT_CATALOGS[vendor] ?? []
}

/** Finds a product by any of its names. A leading "Google" or "Google Cloud" is ignored. */
export function findProduct(vendor: string, text: string): Product | null {
  const wanted = clean(text)
  const trimmed = wanted.replace(/^google (cloud )?/, '')
  return (
    catalogFor(vendor).find((product) => {
      const names = spellings(product)
      return names.includes(wanted) || names.includes(trimmed)
    }) ?? null
  )
}

/**
 * Splits an answer choice into the products it names. Most choices are one product.
 * Hard drill questions use combinations written like "Pub/Sub + Dataflow + BigQuery".
 */
export function productsIn(vendor: string, optionText: string): { text: string; product: Product | null }[] {
  return optionText
    .split(/\s+\+\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => ({ text: part, product: findProduct(vendor, part) }))
}
