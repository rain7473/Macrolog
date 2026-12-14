import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entrySchema, nutritionSchema } from '../src/schemas/forms';
import { dailyAverage, portion, sum } from '../src/domain/nutrition';
import { fromCatalog } from '../src/domain/catalog-text';
import { answer } from '../src/domain/assistant';
import { snapshot, applyRecord } from '../src/sync/records';
import { productValues } from '../src/services/products';
import { connect } from './sqlite';
import { food, profile, targets } from './fixtures';

const basics = {kcal:'210',protein:'24,5'};
const nutrition = nutritionSchema.parse(basics);
const day='2026-12-12';
const meal={...food,nutrition,date:day,quantity:120,meal:'lunch' as const,foodId:null};
const unit={...food,name:'Huevo',basis:'unit' as const,id:'x',items:[],favorite:false,lastUsed:null};

test('el registro requiere solo calorías y proteína entre los nutrientes, distingue cero y omisión y valida lo opcional',()=>{
  assert.equal(entrySchema.safeParse({...meal,gramsPerServing:'',nutrition:basics,quantity:'120',saveToCatalog:false}).success,true);
  for (const key of ['kcal','protein']) assert.equal(nutritionSchema.safeParse({...basics,[key]:''}).success,false);
  assert.deepEqual(nutrition,{kcal:210,protein:24.5,carbs:null,fat:null,sugar:null,fiber:null,sodium:null});
  for (const key of ['carbs','fat','sugar','fiber','sodium'] as const) {
    assert.equal(nutritionSchema.parse({...basics,[key]:'0'})[key],0);
    assert.equal(nutritionSchema.parse({...basics,[key]:''})[key],null);
    assert.equal(nutritionSchema.safeParse({...basics,[key]:'-1'}).success,false);
  }
  assert.equal(nutritionSchema.parse({...basics,protein:'0'}).protein,0);
  assert.equal(nutritionSchema.safeParse({...basics,fiber:'-1'}).success,false);
  assert.equal(portion(meal,120).total.protein,29.4);
  assert.equal(sum([food.nutrition,nutrition]).sugar,null);
});

test('cada promedio usa sus propios días completos y conserva ceros explícitos',()=>{
  const rows=[nutrition,{...nutrition,carbs:0,fat:7},{...nutrition,carbs:30,protein:11}];
  assert.equal(sum(rows).fat,null);
  assert.equal(sum(rows).carbs,null);
  assert.deepEqual(dailyAverage(rows),{kcal:210,protein:20,carbs:15,fat:7,sugar:null,fiber:null,sodium:null});
  assert.equal(dailyAverage([]),null);
  const ctx={total:nutrition,target:targets,foods:[],water:0,week:[]};
  assert.match(answer('¿Cómo voy de grasas y carbohidratos?',ctx),/Grasa · Faltan datos[\s\S]*Carbohidratos · Faltan datos/);
});

test('SQLite, catálogo y sincronización conservan los datos desconocidos y excluyen las fotos',context=>{
  const a=connect(), b=connect();
  context.after(()=>{a.sql.close();b.sql.close();});
  a.repo.onboard(profile,targets);
  const id=a.repo.saveEntry({...meal,barcode:'3017620422003'},{saveToCatalog:true,photo:'PRIVATEPHOTO'});
  a.repo.saveEntry({...meal,nutrition:food.nutrition});
  assert.equal(a.repo.entryPhoto(id),'PRIVATEPHOTO');
  const total=a.repo.dayTotals({start:day,end:day})[0]!;
  assert.equal(total.fiber,null);
  assert.equal(total.carbs,null);
  assert.equal(total.fat,null);
  assert.ok(Math.abs(total.protein - 54.6) < 1e-9);
  assert.equal(total.kcal,456);
  const foodId=a.repo.foods()[0]!.id;
  for(const key of ['profile_main','food_'+foodId,'meal_'+id]){
    const record=snapshot(a.db,key)!;
    assert.ok(!record.includes('PRIVATEPHOTO'));
    applyRecord(b.db,key,record);
  }
  assert.equal(b.repo.entry(id)?.total.sodium,null);
  assert.equal(b.repo.entry(id)?.total.fat,null);
  assert.equal(b.repo.food(foodId)?.nutrition.carbs,null);
  assert.equal(b.repo.food(foodId)?.barcode,'3017620422003');
  assert.equal(b.repo.entryPhoto(id),null);
  a.repo.deleteEntry(id);
  assert.equal(a.repo.entryPhoto(id),null);
  assert.notEqual(a.repo.dayTotals({start:day,end:day})[0]?.fiber,null);
});

test('Open Food Facts convierte sodio a mg, deja campos vacíos y no confunde ml con gramos',()=>{
  const product=productValues('12345678',{quantity:'1 L',nutriments:{'energy-kcal_100g':0,sodium_100g:0.112,proteins_100g:2.5}});
  assert.equal(product.basis,'portion');
  assert.equal(product.nutrition.sodium,'112');
  assert.equal(product.nutrition.kcal,'0');
  assert.equal(product.nutrition.fiber,'');
  assert.equal(product.nutrition.fat,'');
});

test('el texto local interpreta sobrantes y dos alimentos, y evita adivinar coincidencias',()=>{
  const foods=[unit,{...unit,name:'Pan',basis:'grams' as const}];
  assert.deepEqual(fromCatalog('Desayuné cuatro huevos y 98 g de pan',foods).map(r=>r.quantity),[4,98]);
  assert.equal(fromCatalog('Comí ocho huevos, pero dejé tres.',foods)[0]?.quantity,5);
  assert.equal(fromCatalog('100 g de huevo',foods).length,0);
  assert.equal(fromCatalog('Una unidad de huevo',foods)[0]?.quantity,1);
  assert.equal(fromCatalog('1 huevo',[unit,unit]).length,0);
});

test('asistente usa metas, omisiones y días registrados, con recomendaciones del catálogo',()=>{
  const ctx={total:nutrition,target:targets,foods:[unit],water:250,week:[{kcal:2200,goal:2200,protein:150}]};
  assert.match(answer('¿Cuántas calorías me quedan?',ctx),/1,990/);
  assert.match(answer('¿Cómo voy de grasas y azúcares?',ctx),/Faltan datos/);
  assert.match(answer('¿Qué puedo comer para completar mis proteínas?',ctx),/Huevo/);
  assert.match(answer('¿Cómo me fue esta semana?',ctx),/150 g/);
  assert.doesNotMatch(answer('Completar proteínas',{...ctx, total:{...nutrition,kcal:2201}}),/Huevo/);
});
