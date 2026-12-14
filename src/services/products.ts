import { z } from 'zod';

export const barcodePattern = /^(?:\d{8}|\d{12,14})$/;
const product = z.object({
  product_name: z.string().optional(), product_name_es: z.string().optional(),
  brands: z.string().optional(), product_quantity_unit:z.string().optional(), quantity:z.string().optional(), nutriments: z.record(z.string(), z.unknown()).optional(),
});
function field(value: unknown, factor = 1) {
  if ((typeof value !== 'string' && typeof value !== 'number') || String(value).trim() === '') return '';
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? String(Math.round(n * factor * 10000) / 10000) : '';
}

export function productValues(code: string, raw: unknown) {
  const data = product.parse(raw);
  const n = data.nutriments ?? {};
  const liquid = /^(?:ml|cl|dl|l)$/i.test(data.product_quantity_unit ?? '') || /\d\s*(ml|cl|dl|l)\b/i.test(data.quantity ?? '');

  return {
    barcode: code, name: (data.product_name_es || data.product_name || '').slice(0,100),
    brand: (data.brands ?? '').slice(0,100), kind: 'commercial' as const,
    basis: liquid ? 'portion' as const : 'grams' as const,
    source: 'manual' as const, sourceNote: 'Open Food Facts · ' + code + (liquid ? ' · Porción de 100 ml' : ' · Revisar etiqueta'),
    nutrition: {
      kcal: field(n['energy-kcal_100g']) || field(n['energy-kj_100g'], 1 / 4.184),
      protein: field(n.proteins_100g), carbs: field(n.carbohydrates_100g), fat: field(n.fat_100g),
      sugar: field(n.sugars_100g), fiber: field(n.fiber_100g), sodium: field(n.sodium_100g, 1000),
    },
  };
}

export async function lookupProduct(code: string, signal: AbortSignal) {
  if (!barcodePattern.test(code)) throw new Error('Código inválido');
  const fields = 'product_name,product_name_es,brands,quantity,product_quantity_unit,nutriments';
  const response = await fetch('https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=' + fields,
    { signal, headers: { 'User-Agent': 'MacroLog/1.2 (app.macrolog.mobile)' } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Servicio no disponible');
  const data = z.object({ status: z.number(), product: product.optional() }).parse(await response.json());
  return data.status === 1 && data.product ? productValues(code, data.product) : null;
}
