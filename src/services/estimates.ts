import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { z } from 'zod';
import { MEALS, STATES, BASES } from '@/domain/models';
import { backend } from './firebase';
import type { Draft } from '@/features/foods/draft';
import { entrySchema } from '@/schemas/forms';

const host = __DEV__ ? process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST : undefined;
const functions = backend ? getFunctions(backend.auth.app, 'us-east1') : null;
if (functions && host) connectFunctionsEmulator(functions, host, 5001);
export async function checkService() {
  if (!functions || !backend?.auth.currentUser) return false;
  try {
    const check = httpsCallable<{checkAvailability:boolean},{ready:boolean}>(functions,'estimateMeal',{timeout:7000});
    return (await check({checkAvailability:true})).data.ready === true;
  } catch { return false; }
}

const n = z.number().nonnegative();
const result = z.object({items:z.array(z.object({
  name:z.string(), brand:z.string(), assumption:z.string(), basis:z.enum(BASES), state:z.enum(STATES),
  meal:z.enum(MEALS).nullable(), gramsPerServing:n.nullable(), quantity:n.positive(),
  nutrition:z.object({kcal:n,protein:n,carbs:n.nullable(),fat:n.nullable(),sugar:n.nullable(),fiber:n.nullable(),sodium:n.nullable()}),
})).max(10)});
export interface EstimateRequest { text:string; image?:string; grams?:number }

export async function estimateMeal(data: EstimateRequest): Promise<Draft[]> {
  if (!backend?.auth.currentUser || !functions) throw new Error('Inicia sesión en Perfil para solicitar estimaciones.');
  try {
    const request = httpsCallable<EstimateRequest,unknown>(functions, 'estimateMeal', {timeout: 65000});
    const response = result.parse((await request(data)).data);
    return response.items.map(item => {
      const {kcal,protein,carbs,fat,sugar,fiber,sodium}=item.nutrition;
      const values = {
        name:item.name, brand:item.brand, state:item.state, basis:item.basis, kind:'custom',
        gramsPerServing:item.basis === 'grams' ? '' : String(item.gramsPerServing ?? ''),
        source:'estimate', sourceNote:'OpenAI · ' + item.assumption,
        nutrition: { kcal:String(kcal), protein:String(protein), carbs:String(carbs ?? ''), fat:String(fat ?? ''),
          sugar:String(sugar ?? ''), fiber:String(fiber ?? ''), sodium:String(sodium ?? '') },
      } as const;
      const quantity = String(item.quantity);
      entrySchema.omit({ date:true, meal:true, saveToCatalog:true }).parse({...values,quantity});
      return {values,quantity,meal:item.meal ?? undefined,notice:'Estimación de OpenAI · ' + item.assumption};
    });
  } catch (error) {
    if ((error as {code?:string}).code === 'functions/resource-exhausted') throw new Error('Se alcanzó el límite diario de estimaciones.');
    throw new Error('La estimación de OpenAI no está disponible. Revisa tu conexión o continúa con el registro manual.');
  }
}
