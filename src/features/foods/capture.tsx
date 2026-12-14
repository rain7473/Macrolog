import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { Camera, ImagePlus, NotebookPen, Sparkles, BookOpen } from 'lucide-react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Button, Field, PageTitle, Screen, T } from '@/components/ui';
import { fromCatalog } from '@/domain/catalog-text';
import { optionalDecimal } from '@/schemas/forms';
import { useActiveDay } from '@/hooks/use-day';
import { useLog, useRepo } from '@/stores/use-log';
import { useCloud } from '@/stores/cloud';
import { usePalette } from '@/theme/palette';
import { checkService, estimateMeal } from '@/services/estimates';
import { selectPhoto } from '@/services/photos';
import { foodValues } from './food-fields';
import { Review } from './review';
import type { Draft } from './draft';

export function Capture() {
  const photoMode = useLocalSearchParams<{mode?:string}>().mode === 'photo';
  const repo = useRepo(), p = usePalette();
  const active = useActiveDay();
  const day = useLog(s=>s.openedDate) ?? active;
  const uid = useCloud(s=>s.uid);
  const [enabled,setEnabled] = useState<boolean>();
  useEffect(() => {
    let active = true;
    void checkService().then(value => { if (active) setEnabled(value); });
    return () => { active = false; };
  },[uid]);
  const [image,setImage] = useState<string>();
  const [text,setText] = useState('');
  const [weight,setWeight] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [drafts,setDrafts] = useState<Draft[]>([]);
  const grams = optionalDecimal(0.01,10000).safeParse(weight);
  if (drafts.length) return <Review drafts={drafts} day={day} cancel={() => setDrafts([])} />;

  async function pick(camera:boolean) {
    setError(''); setBusy(true);
    try { const jpeg = await selectPhoto(camera); if (jpeg) setImage(jpeg); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos abrir la imagen.'); }
    finally { setBusy(false); }
  }
  function local() {
    const rows = fromCatalog(text,repo.foods());
    if (!rows.length) return setError('No hay una coincidencia exacta. Prueba con la cantidad y el nombre de tu catálogo, o usa el registro manual.');
    setDrafts(rows.map(({food,meal,quantity})=>({
      values:foodValues(food),meal,foodId:food.id,quantity:String(quantity),notice:'Tu catálogo · ' + food.name,
    })));
  }
  async function analyze() {
    if (!grams.success || busy) return;
    setBusy(true); setError('');
    try {
      const items = await estimateMeal({text:text.trim(),...(image ? {image} : {}),...(grams.data ? {grams:grams.data} : {})});
      if (!items.length) return setError('No se identificaron alimentos. Añade más detalles o regístralos manualmente.');
      setDrafts(items.map(item=>({...item,photo:image})));
    } catch(e) { setError(e instanceof Error ? e.message : 'Vuelve a intentarlo.'); }
    finally { setBusy(false); }
  }
  return <Screen bottom>
    <PageTitle back title={photoMode ? 'Foto de tu comida' : 'Describe tu comida'}
      detail="Revisa cada alimento antes de añadirlo al diario." />
    {photoMode && <>
      {image && <Image source={{uri:'data:image/jpeg;base64,'+image}} style={{height:225,width:'100%',borderRadius:22}} />}
      <View className="flex-row gap-3">
        <View className="flex-1"><Button icon={Camera} label="Cámara" disabled={busy} onPress={()=>void pick(true)} /></View>
        <View className="flex-1"><Button icon={ImagePlus} label="Galería" disabled={busy} tone="secondary" onPress={()=>void pick(false)} /></View>
      </View>
      <Field label="Peso real total (g, opcional)" numeric value={weight} editable={!busy} onChangeText={setWeight} error={grams.success ? undefined : 'Revisa el peso.'} />
    </>}
    <Field label={photoMode?'Detalles (opcional)':'¿Qué comiste?'} multiline maxLength={1200} editable={!busy}
      placeholder={photoMode?'Preparación, ingredientes o marca':'Desayuné cuatro huevos y 98 g de pan'}
      style={{minHeight:104,textAlignVertical:'top'}} value={text} onChangeText={v=>{setError('');setText(v);}} />
    {!photoMode && <Button icon={BookOpen} label="Buscar en mi catálogo" onPress={local} disabled={!text.trim() || busy} />}
    {error && <T color={p.danger} accessibilityLiveRegion="polite">{error}</T>}
    {enabled ? <>
    <T size={13} color={p.muted}>Al pedir una estimación se envían {photoMode?'la imagen y los datos de esta comida':'los detalles de esta comida'} a OpenAI. El resultado es aproximado. Requiere el servicio de IA activo.</T>
    <Button icon={Sparkles} tone="secondary" label="Estimar con OpenAI" busy={busy}
      disabled={!grams.success || (photoMode ? !image : !text.trim())} onPress={()=>void analyze()} />
    </> : <T color={p.muted} size={13}>{enabled === undefined ? 'Comprobando disponibilidad de IA…' :
      'La estimación por IA no está disponible. Puedes usar el registro manual o tu catálogo sin enviar datos a OpenAI.'}</T>}
    {!uid && <Button tone="quiet" label="Acceder a mi cuenta" onPress={()=>router.push('/cuenta')} />}
    <Button tone="quiet" icon={NotebookPen} label={image?'Registrar con foto sin enviar':'Completar manualmente'}
      disabled={busy || !grams.success} onPress={()=>setDrafts([{values:{...foodValues(),name:text.trim().slice(0,100)},
        quantity:String(grams.data ?? 100),photo:image,notice:'Registro manual · Sin envío a OpenAI'}])} />
  </Screen>;
}
