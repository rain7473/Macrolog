import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import { ScanBarcode, Search } from 'lucide-react-native';
import { Button, Field, PageTitle, Screen, T } from '@/components/ui';
import { barcodePattern, lookupProduct } from '@/services/products';
import { useLog, useRepo } from '@/stores/use-log';
import { useActiveDay } from '@/hooks/use-day';
import { usePalette } from '@/theme/palette';
import { foodValues } from './food-fields';
import { Review } from './review';
import type { Draft } from './draft';

export function Scanner() {
  const [permission, ask] = useCameraPermissions();
  useFocusEffect(useCallback(() => () => setCamera(false), []));
  const repo = useRepo();
  const p = usePalette();
  const active = useActiveDay();
  const day = useLog(s => s.openedDate) ?? active;
  const [code,setCode] = useState('');
  const [camera,setCamera] = useState(false);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [draft,setDraft] = useState<Draft>();
  const lock = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function scan() {
    if (permission && !permission.granted && !permission.canAskAgain) return Linking.openSettings();
    try {
      const allowed = permission?.granted || (await ask()).granted;
      setCamera(allowed);
      setError(allowed ? '' : 'Puedes introducir los números del envase sin usar la cámara.');
    } catch { setError('No se pudo abrir la cámara.'); }
  }

  function manual(barcode: string) {
    setDraft({values:{...foodValues(),kind:'commercial',barcode,sourceNote:'Código ' + barcode},
      quantity:'100',toCatalog:true,notice:'Completa los datos del envase · ' + barcode});
  }
  async function find(barcode: string) {
    if (lock.current) return;
    setCamera(false);
    setCode(barcode);
    setError('');
    if (!barcodePattern.test(barcode)) return setError('Introduce un código de 8, 12, 13 o 14 dígitos.');
    const food = repo.foodByBarcode(barcode);
    if (food) return setDraft({values:foodValues(food),quantity:food.basis==='grams'?'100':'1',foodId:food.id,notice:'De tu catálogo · ' + food.name});
    lock.current = true;
    setBusy(true);
    const request = new AbortController();
    controller.current = request;
    const timeout = setTimeout(() => request.abort(),12000);
    try {
      const result = await lookupProduct(barcode,request.signal);
      if (!result) return setError('El producto no está en Open Food Facts. Puedes añadirlo a tu catálogo.');
      setDraft({ values:{...foodValues(),...result}, quantity:result.basis === 'grams'?'100':'1', toCatalog:true,
        notice:'Open Food Facts · ' + (result.name || barcode) + (result.basis === 'grams' ? '. Verifica los datos por 100 g.' : '. Cada porción equivale a 100 ml.') + ' Completa los valores que falten.' });
    } catch { setError('No se pudo consultar Open Food Facts. Reintenta o completa el registro manualmente.'); }
    finally { clearTimeout(timeout); lock.current=false; setBusy(false); }
  }
  if (draft) return <Review drafts={[draft]} day={day} cancel={() => setDraft(undefined)} />;
  return <Screen bottom>
    <PageTitle back title="Escanear producto" detail="Usa el código del envase o escribe sus números." />
    {camera && <View style={{height:245,borderRadius:22,overflow:'hidden'}}>
      <CameraView style={{flex:1}} facing="back" barcodeScannerSettings={{barcodeTypes:['ean13','ean8','upc_a','upc_e','itf14']}}
        onMountError={() => {setCamera(false);setError('Cámara no disponible.');}}
        onBarcodeScanned={event => void find(event.data)} />
    </View>}
    <Button icon={ScanBarcode} busy={busy} label={camera ? 'Cerrar cámara' : permission && !permission.granted && !permission.canAskAgain ? 'Permitir cámara en ajustes' : 'Abrir cámara'}
      onPress={() => camera ? setCamera(false) : void scan()} />
    <Field label="Código de barras" value={code} keyboardType="number-pad" editable={!busy} maxLength={14}
      onChangeText={v => {setCode(v.replace(/\D/g,'')); setError('');}} error={error} />
    <Button tone="secondary" icon={Search} label="Buscar producto" disabled={!code || busy} onPress={() => void find(code)} />
    {error && barcodePattern.test(code) && <Button label="Registrar manualmente" onPress={() => manual(code)} />}
    <T size={12} color={p.muted}>Primero buscamos en tu catálogo. Solo se envía el código si no está guardado.</T>
    <T size={12} color={p.accent} accessibilityRole="link" onPress={() => void Linking.openURL('https://world.openfoodfacts.org/data')}>Datos de Open Food Facts · Licencia ODbL</T>
  </Screen>;
}
