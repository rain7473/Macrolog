import { BookOpen, PenLine, ScanBarcode, Camera, MessageCircle, TextQuote } from 'lucide-react-native';
import { router } from 'expo-router';
import { PageTitle, Panel, Screen } from '@/components/ui';
import { Row } from '@/components/row';
import { formatDate } from '@/i18n/locale';
import { useActiveDay } from '@/hooks/use-day';
import { useLog } from '@/stores/use-log';

export function Register() {
  const selected = useLog(state => state.openedDate);
  const active = useActiveDay();
  const day = selected ?? active;
  return <Screen>
    <PageTitle title="Registrar alimento" detail={formatDate(day, { dateStyle: 'full' })} />
    <Panel>
      <Row icon={PenLine} title="Registro manual" detail="Introduce el alimento, la cantidad y sus valores nutricionales."
        onPress={() => router.push({ pathname: '/food/entrada', params: { day } })} />
      <Row icon={BookOpen} title="Mi catálogo" detail="Reutiliza un alimento o una receta." divide={false}
        onPress={() => router.push({ pathname: '/food/catalogo', params: { day, pick: '1' } })} />
    </Panel>
    <Panel>
      <Row icon={ScanBarcode} title="Código de barras" detail="Escanea un envase o escribe el código."
        onPress={() => router.push('/food/escaner')} />
      <Row icon={TextQuote} title="Describir comida" detail="Usa tu catálogo o pide una estimación."
        onPress={() => router.push('/food/captura')} />
      <Row icon={Camera} title="Foto de la comida" detail="Cámara o galería." divide={false}
        onPress={() => router.push({ pathname:'/food/captura', params:{mode:'photo'} })} />
    </Panel>
    <Row icon={MessageCircle} title="Mi asistente" detail="Consulta tus metas y registros." divide={false}
      onPress={()=>router.push('/food/asistente')} />
  </Screen>;
}
