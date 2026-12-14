import { useEffect, useState } from 'react';
import { AppState, Linking, Switch, View } from 'react-native';
import { BellRing, Coffee, Droplets, Moon, Save, Scale, Soup, Sun, ChartNoAxesColumn } from 'lucide-react-native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Choices, Field, PageTitle, Screen, T } from '@/components/ui';
import { reminderKeys, reminders, reminderSchema, reminderTime, type ReminderPlan } from '@/domain/reminders';
import { notificationAccess, PermissionRequired, saveReminders, testReminder } from '@/services/reminders';
import { useRepo } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';

const icons = { breakfast:Coffee, lunch:Soup, dinner:Moon, water:Droplets, weight:Scale, close:Sun, week:ChartNoAxesColumn };
const days = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'].map((label,i)=>({label,value:String(i+1)}));
function formatTime(raw:string) {
  const digits=raw.replace(/\D/g,'').slice(0,4);
  return digits.length<3 ? digits : digits.slice(0,2)+':'+digits.slice(2);
}

export function Reminders() {
  const p = usePalette(), repo = useRepo();
  const form = useForm<ReminderPlan>({resolver:zodResolver(reminderSchema), defaultValues:repo.reminderPlan()});
  const times = useWatch({control:form.control,name:'times'});
  const [blocked, setBlocked] = useState(false);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const [failed,setFailed] = useState(false);

  useEffect(()=>{
    const check = () => void notificationAccess().then(s=>setBlocked(s==='blocked')).catch(()=>setBlocked(false));
    check();
    const sub=AppState.addEventListener('change',s=>{if(s==='active')check();});
    return ()=>sub.remove();
  },[]);

  async function apply(plan?:ReminderPlan) {
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      if (plan) {
        await saveReminders(repo,plan);
        form.reset(plan);
      } else await testReminder(repo.reminderPlan());
      setFailed(false);
      setMessage(plan ? 'Horarios guardados en este dispositivo.' : 'Aviso de prueba enviado.');
    } catch (error) {
      setFailed(true);
      if (error instanceof PermissionRequired) {
        setBlocked(true);
        setMessage('Para recibir avisos, habilita las notificaciones de MacroLog en los ajustes del dispositivo.');
      } else setMessage('No se pudo actualizar la programación. Vuelve a intentarlo.');
    } finally { setBusy(false); }
  }
  return <Screen bottom>
    <PageTitle back title="Recordatorios" detail="Elige tus avisos para este dispositivo. Usamos la hora local en formato de 24 horas." />
    <View>
      {reminderKeys.map(key=>{
        const Icon=icons[key], item=reminders[key], enabled=times[key].enabled;
        return <View key={key} className="gap-3 py-4" style={{borderBottomWidth:1,borderColor:p.line}}>
          <View className="flex-row items-center gap-3">
            <View className="h-10 w-10 rounded-[14px] items-center justify-center" style={{backgroundColor:enabled?p.accentSoft:p.raised}}>
              <Icon size={20} color={enabled?p.accent:p.muted} />
            </View>
            <View className="flex-1">
              <T weight="strong">{item.title}</T>
              <T size={12} color={p.muted}>{key==='week'?'Cada semana':'Todos los días'} · {times[key].time}</T>
            </View>
            <Controller control={form.control} name={`times.${key}.enabled`} render={({field})=>
              <Switch accessibilityLabel={item.title} value={field.value} disabled={busy}
                trackColor={{true:p.accentSoft,false:p.track}} thumbColor={enabled?p.accent:p.muted}
                onValueChange={on=>{
                  setMessage('');
                  if (!on && !reminderTime.safeParse(times[key].time).success) {
                    form.setValue(`times.${key}.time`, item.time, {shouldValidate:true});
                  }
                  field.onChange(on);
                }} />} />
          </View>
          {enabled && <Controller control={form.control} name={`times.${key}.time`} render={({field,fieldState})=>
            <Field ref={field.ref} label={'Hora de ' + item.title.toLowerCase() + ' (HH:MM)'} keyboardType="number-pad"
              value={field.value} placeholder="08:30" selectTextOnFocus editable={!busy} onBlur={field.onBlur}
              onChangeText={text=>{setMessage('');field.onChange(formatTime(text));}} error={fieldState.error?.message} />} />}
          {enabled && key==='week' && <Controller control={form.control} name="weekday" render={({field})=>
            <Choices items={days} value={String(field.value)} onChange={v=>{setMessage('');field.onChange(Number(v));}} />} />}
        </View>;
      })}
    </View>
    {blocked && <Button label="Abrir ajustes de notificaciones" tone="secondary" onPress={()=>void Linking.openSettings()} />}
    {!!message && <T size={13} color={failed?p.danger:p.accent} accessibilityLiveRegion="polite">{message}</T>}
    <Button label="Guardar recordatorios" icon={Save} busy={busy} onPress={form.handleSubmit(plan=>apply(plan))} />
    <Button label="Enviar aviso de prueba" tone="secondary" icon={BellRing} disabled={busy} onPress={()=>void apply()} />
    <T color={p.muted} size={12}>El aviso de cierre te invita a revisar el diario. La hora de cierre se configura en Preferencias.</T>
  </Screen>;
}
