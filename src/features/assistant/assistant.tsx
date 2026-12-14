import { useMemo, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { MessageCircle, Send } from 'lucide-react-native';
import { Button, Field, PageTitle, Panel, T, Screen } from '@/components/ui';
import { Row } from '@/components/row';
import { answer } from '@/domain/assistant';
import { period } from '@/domain/dates';
import { sum } from '@/domain/nutrition';
import { useActiveDay } from '@/hooks/use-day';
import { useLog, useRepo, targetFor } from '@/stores/use-log';
import { formatDate } from '@/i18n/locale';
import { usePalette } from '@/theme/palette';

const prompts = ['¿Cuántas calorías me quedan?', '¿Cómo voy de grasas y azúcares?', '¿Qué puedo comer para completar mis proteínas?', '¿Cómo me fue esta semana?'];

export function Assistant() {
  const [text,setText] = useState('');
  const [question,setQuestion] = useState('Resumen');
  const p = usePalette(), active = useActiveDay(), repo = useRepo();
  const day = useLog(s=>s.openedDate) ?? active;
  const goals = useLog(s=>s.goals);
  const revision = useLog(s=>s.revision);
  const target = targetFor(goals,day);
  function ask(q:string) { setQuestion(q); setText(''); Keyboard.dismiss(); }
  const response = useMemo(() => target && answer(question,{
    total:sum(repo.entries(day).map(e=>e.total)),target,water:repo.water(day),
    foods:/prot/i.test(question)?repo.foods():[],
    week:/semana/i.test(question)?repo.dayTotals(period(day,'week')).map(row=>({...row,goal:targetFor(goals,row.date)?.kcal})):[],
  }),[day,repo,goals,question,revision,target]);
  return <Screen bottom>
    <PageTitle title="Mi asistente" back detail={formatDate(day,{dateStyle:'full'})} />
    <Panel style={{backgroundColor:p.accentSoft}}>
      <View className="flex-row gap-2 items-center"><MessageCircle size={19} color={p.accent} />
        <T style={{flex:1}} weight="strong" color={p.accent}>{question}</T></View>
      <T accessibilityLiveRegion="polite">{response ?? 'Configura tus objetivos para consultar el diario.'}</T>
      <T color={p.muted} size={12}>Cálculo local a partir de tu diario. Los resultados dependen de los alimentos registrados y pueden incluir estimaciones.</T>
    </Panel>
    <Field label="Pregunta sobre tu diario" placeholder="¿Cómo voy de proteína?" value={text} onChangeText={setText}
      maxLength={200} returnKeyType="send" onSubmitEditing={()=>{if(text.trim())ask(text.trim());}} />
    <Button label="Consultar" icon={Send} disabled={!text.trim()} onPress={()=>ask(text.trim())} />
    <View>{prompts.map(item=><Row key={item} title={item} onPress={()=>ask(item)} />)}</View>
    <T size={12} color={p.muted}>Información orientativa. No sustituye la atención de un profesional de nutrición o salud.</T>
  </Screen>;
}
