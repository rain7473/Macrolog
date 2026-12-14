import type { Food, Meal } from './models';

const numerals: Record<string,number> = { un:1, una:1, uno:1, dos:2, tres:3, cuatro:4, cinco:5, seis:6, siete:7, ocho:8, nueve:9, diez:10 };
export const normalize = (s:string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const singular = (value:string) => normalize(value).split(' ').map(w => w.replace(/s$/, '')).join(' ');

// Accept only exact catalog matches with a compatible measurement.
export function fromCatalog(text:string, foods:Food[]) {
  const input = normalize(text).replace(/[.!?]+$/, '').replace(/\b(un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/g, w=>String(numerals[w]));
  const meal: Meal | undefined = input.startsWith('desayune') ? 'breakfast' : input.startsWith('almorce') ? 'lunch' : input.startsWith('cene') ? 'dinner' : undefined;
  const chunks = input.replace(/^(comi|desayune|almorce|cene|me tome|tome)\s+/, '').split(/\s+y\s+|;\s*/);
  if (chunks.length>10) return [];
  const rows: {food:Food;quantity:number;meal?:Meal}[] = [];
  for (const chunk of chunks) {
    const parts = chunk.match(/^(\d+(?:[.,]\d+)?)\s*(g(?:ramos?)?|unidad(?:es)?|porcion(?:es)?|scoops?)?\s+(?:de\s+)?(.+?)(?:,?\s+(?:pero\s+)?deje\s+(\d+))?$/);
    if (!parts) return [];
    const [,count,unit,name,left] = parts;
    const quantity = Number(count!.replace(',','.')) - Number(left ?? 0);
    if (!(quantity > 0 && quantity <= 10000)) return [];
    const expected = unit?.startsWith('g') ? 'grams' : (unit?.startsWith('porci') || unit?.startsWith('scoop')) ? 'portion' : 'unit';
    const candidates = foods.filter(food => food.basis === expected &&
      [food.name,food.name+' '+food.brand].some(value=>singular(value)===singular(name!)));
    if (candidates.length !== 1) return [];
    if (unit?.startsWith('scoop') && !normalize(candidates[0]!.sourceNote).includes('scoop')) return [];
    rows.push({food:candidates[0]!,quantity,meal});
  }
  return rows;
}
