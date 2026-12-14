import { z } from 'zod';

export const reminderKeys = ['breakfast', 'lunch', 'dinner', 'water', 'weight', 'close', 'week'] as const;
export type ReminderKey = typeof reminderKeys[number];
export const reminders = {
  breakfast: { title: 'Desayuno', body: 'Registra lo que desayunaste.', time: '08:00' },
  lunch: { title: 'Almuerzo', body: 'Añade tu almuerzo al diario.', time: '13:00' },
  dinner: { title: 'Cena', body: 'Añade tu cena al diario.', time: '19:30' },
  water: { title: 'Tomar agua', body: 'Haz una pausa y registra el agua que tomaste.', time: '15:00' },
  weight: { title: 'Registrar peso', body: 'Anota tu medición en Progreso.', time: '07:00' },
  close: { title: 'Finalizar el día', body: 'Revisa tu diario antes de cerrar el día.', time: '22:00' },
  week: { title: 'Resumen semanal', body: 'Consulta cómo te fue esta semana.', time: '18:00' },
} as const;

export const reminderTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Usa una hora entre 00:00 y 23:59.');

export const reminderSchema = z.object({
  times: z.record(z.enum(reminderKeys), z.object({
    enabled: z.boolean(),
    time: reminderTime,
  })),
  weekday: z.number().int().min(1).max(7),
});
export type ReminderPlan = z.infer<typeof reminderSchema>;
export function defaultPlan(): ReminderPlan {
  return reminderSchema.parse({
    times: Object.fromEntries(reminderKeys.map(key => [key, {enabled:false, time:reminders[key].time}])),
    weekday: 1,
  });
}

export const notificationPrefix = 'macrolog.reminder.';
export function scheduleFor(plan: ReminderPlan) {
  return reminderKeys.filter(key => plan.times[key].enabled).map(key => {
    const time = plan.times[key].time;
    const weekday = key === 'week' ? plan.weekday : undefined;
    return {
      identifier: notificationPrefix + key + '.' + time.replace(':','') + '.' + (weekday ?? 'daily'),
      key, hour: Number(time.slice(0,2)), minute: Number(time.slice(3)), weekday,
    };
  });
}

export function scheduleChanges(plan: ReminderPlan, existing: string[]) {
  const jobs = scheduleFor(plan);
  const wanted = new Set(jobs.map(job=>job.identifier));
  return {
    cancel: existing.filter(id=>id.startsWith(notificationPrefix) && !wanted.has(id)),
    add: jobs.filter(job=>!existing.includes(job.identifier)),
  };
}
