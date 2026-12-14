import { normalize } from './catalog-text';
import type { Food, Nutrition, Targets } from './models';
import { portion, withinGoal } from './nutrition';
import { number, quantities } from '../i18n/locale';

type Day = {kcal:number; protein:number; goal?:number};
type Context = {total:Nutrition; target:Targets; water:number; foods:Food[]; week:Day[]};

function balance(name:string, amount:number|null, goal:number, unit:string) {
  if (amount === null) return name + ' · Faltan datos en algunos alimentos.';
  const diff = goal - amount;
  const status = diff === 0 ? 'Meta alcanzada.' : number(Math.abs(diff)) + ' ' + unit + (diff > 0 ? ' disponibles.' : ' por encima.');
  return name + ' · ' + number(amount) + ' de ' + number(goal) + ' ' + unit + '. ' + status;
}

function suggestions({foods,total,target}: Context) {
  const gap = target.protein - total.protein;
  const energy = target.kcal - total.kcal;
  if (gap <= 0) return 'Ya alcanzaste tu objetivo de proteína.';
  if (energy <= 0) return 'Ya alcanzaste la meta de energía. No hay margen calórico para sugerir una porción adicional.';
  const options = foods.flatMap(food => {
    const {protein,kcal} = food.nutrition;
    if (protein <= 0 || kcal <= 0) return [];
    const grams = food.basis === 'grams';
    const factor = Math.min(gap / protein, energy / kcal, grams ? 3 : 2);
    const qty = grams ? Math.floor(factor * 100) : Math.floor(factor * 10) / 10;
    if (!qty) return [];
    const {total:n} = portion(food,qty);
    return [{name:food.name, qty, units:quantities[food.basis], n, estimated:food.source==='estimate'}];
  }).sort((a,b)=>b.n.protein-a.n.protein || a.n.kcal-b.n.kcal);
  if (!options.length) return 'No encuentro una porción en tu catálogo que encaje con ambas metas. Añade tus alimentos habituales con sus valores de proteína y energía.';
  return 'Alternativas de tu catálogo, elige una.\n' + options.slice(0,3).map(o=>
    '• ' + o.name + ' · ' + number(o.qty) + ' ' + o.units + ' · ' + number(o.n.protein) + ' g de proteína · ' + number(o.n.kcal) + ' kcal' + (o.estimated?' (estimación)':'')
  ).join('\n');
}

export function answer(question:string, ctx:Context) {
  const q=normalize(question);
  const {total:t,target:g,week}=ctx;
  if (/semana|semanal/.test(q)) {
    if (!week.length) return 'No hay comidas registradas esta semana.';
    const days = week.filter(day=>day.goal && withinGoal(day.kcal,day.goal)).length;
    const kcal = week.reduce((a,d)=>a+d.kcal,0)/week.length;
    const protein = week.reduce((a,d)=>a+d.protein,0)/week.length;
    return 'De ' + week.length + ' días con registros, ' + days + ' quedaron dentro del 5 % de la meta calórica. Promedio diario de ' + number(kcal) + ' kcal y ' + number(protein) + ' g de proteína.';
  }
  const lines:string[]=[];
  if (/calor|kcal|energia|objetivo|meta|resumen/.test(q)) {
    lines.push(balance('Energía',t.kcal,g.kcal,'kcal'));
    if (/cumpl|objetivo|meta/.test(q)) lines.push(withinGoal(t.kcal,g.kcal) ? 'Dentro del margen del 5 %.' : 'Fuera del margen del 5 % por ahora.');
  }
  if (/prot|resumen/.test(q)) {
    lines.push(balance('Proteína',t.protein,g.protein,'g'));
    if (/comer|complet|opcion|sugier|recom|alcanz/.test(q)) lines.push(suggestions(ctx));
  }
  if (/gras|lipid|resumen/.test(q)) lines.push(balance('Grasa',t.fat,g.fat,'g'));
  if (/azucar|resumen/.test(q)) lines.push(balance('Azúcares (límite)',t.sugar,g.sugar,'g'));
  if (/carb|hidrato|resumen/.test(q)) lines.push(balance('Carbohidratos',t.carbs,g.carbs,'g'));
  if (/fibra/.test(q)) lines.push(balance('Fibra',t.fiber,g.fiber,'g'));
  if (/sodio/.test(q)) lines.push(t.sodium===null ? 'Faltan datos de sodio.' : 'Sodio registrado · ' + number(t.sodium) + ' mg.');
  if (/agua|hidrat/.test(q)) lines.push(balance('Agua',ctx.water,g.water,'ml'));
  return lines.join('\n\n') || 'Puedo revisar tus calorías, nutrientes, agua y resumen semanal. Prueba con «¿Cómo voy de grasas y azúcares?».';
}
