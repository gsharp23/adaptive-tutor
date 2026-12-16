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

/** Vendor words that people add or drop in front of a product name, such as "Google Cloud Armor" or "AWS Lambda". */
const withoutVendor = (text: string) => text.replace(/^(google cloud|google|amazon|aws) /, '')

/** Finds a product by any of its names. A leading vendor word such as "Google", "Amazon" or "AWS" is ignored. */
export function findProduct(vendor: string, text: string): Product | null {
  const wanted = clean(text)
  const catalog = catalogFor(vendor)
  // An exact match on any spelling wins. Otherwise compare with the vendor word dropped from both sides.
  return (
    catalog.find((product) => spellings(product).includes(wanted)) ??
    catalog.find((product) => spellings(product).map(withoutVendor).includes(withoutVendor(wanted))) ??
    null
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
