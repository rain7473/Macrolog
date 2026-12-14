import { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { Cloud, CloudOff, LogOut, RefreshCw } from 'lucide-react-native';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { FormInput } from '@/components/forms';
import { Button, Choices, PageTitle, Panel, Screen, T } from '@/components/ui';
import { confirm, displayError, safely } from '@/components/feedback';
import { backend } from '@/services/firebase';
import { chooseVersion, copyGuest, logout, syncNow, useCloud } from '@/stores/cloud';
import { useLog } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';

const formSchema = z.object({
  email: z.string().trim().email('Introduce un correo válido.'),
  password: z.string().min(6, 'La contraseña requiere al menos 6 caracteres.'),
});
type Mode = 'signin' | 'signup' | 'reset';

function Login() {
  const p = usePalette();
  const [mode, setMode] = useState<Mode>('signin');
  const [error, setError] = useState('');
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema), defaultValues: { email: '', password: '' },
  });
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (!backend || busy) return;
    if (!await form.trigger(mode === 'reset' ? ['email'] : ['email','password'])) return;
    const { email, password } = form.getValues();
    setError('');
    setBusy(true);
    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(backend.auth, email.trim());
        Alert.alert('Revisa tu correo', 'Si hay una cuenta asociada, recibirás un enlace para cambiar la contraseña.');
        setMode('signin');
      } else if (mode === 'signup') {
        await createUserWithEmailAndPassword(backend.auth, email.trim(), password);
      } else await signInWithEmailAndPassword(backend.auth, email.trim(), password);
    } catch (reason) {
      const code = (reason as { code?: string }).code;
      setError(code === 'auth/network-request-failed' ? 'Comprueba tu conexión a internet.'
        : mode === 'signin' ? 'No se pudo iniciar sesión. Revisa tu correo y contraseña.'
        : 'No se pudo completar la solicitud. Revisa el correo e inténtalo de nuevo.');
    } finally { setBusy(false); }
  }
  return <>
    <Choices value={mode} onChange={next => { setMode(next); setError(''); form.clearErrors(); }} items={[
      { value: 'signin', label: 'Iniciar sesión' }, { value: 'signup', label: 'Crear cuenta' }, { value: 'reset', label: 'Recuperar acceso' },
    ]} />
    <FormInput control={form.control} name="email" label="Correo electrónico" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
    {mode !== 'reset' && <FormInput control={form.control} name="password" label="Contraseña" secureTextEntry autoCapitalize="none"
      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} />}
    {error && <T color={p.danger} accessibilityLiveRegion="polite">{error}</T>}
    <Button busy={busy} label={mode === 'reset' ? 'Enviar enlace' : mode === 'signup' ? 'Crear cuenta' : 'Iniciar sesión'} onPress={() => void submit()} />
    <T color={p.muted} size={13}>Al entrar, se recupera el diario de tu cuenta. Tu diario de invitado se guarda por separado en este dispositivo.</T>
  </>;
}

export function SyncPanel() {
  const cloud = useCloud();
  const p = usePalette();
  return <>
    <Panel>
      <View className="flex-row items-center gap-2">
        {cloud.problem ? <CloudOff color={p.danger} /> : <Cloud color={p.accent} />}
        <T weight="strong" style={{ flex: 1 }}>{cloud.email}</T>
      </View>
      <T size={13} color={p.muted}>{cloud.busy ? 'Sincronizando…' : cloud.problem ??
        (cloud.lastSync ? 'Última sincronización · ' + new Date(cloud.lastSync).toLocaleString('es-PA') : 'Esperando conexión')}</T>
      <T size={13} color={p.muted}>{cloud.pending} {cloud.pending === 1 ? 'cambio pendiente' : 'cambios pendientes'}</T>
      <Button label="Sincronizar ahora" icon={RefreshCw} busy={cloud.busy} onPress={() => void syncNow()} />
    </Panel>
    {cloud.conflicts > 0 && <Panel>
      <T weight="strong">Cambios en dos dispositivos</T>
      <T color={p.muted}>Hay {cloud.conflicts} registros en conflicto. Elige qué versión conservar para todos ellos.</T>
      {[false, true].map(remote => <Button key={String(remote)} disabled={cloud.busy} tone="secondary"
        label={remote ? 'Conservar la nube' : 'Conservar este dispositivo'} onPress={() => confirm(
          '¿Confirmar la elección?', 'Se descartará la otra versión de los registros en conflicto.', () => chooseVersion(remote), 'Confirmar',
        )} />)}
    </Panel>}
    {cloud.canImport && <Button label="Copiar mi diario de invitado" disabled={cloud.busy} onPress={() => confirm(
      '¿Copiar a esta cuenta?', 'Se subirán tus datos locales a ' + cloud.email + '. El diario de invitado seguirá en este dispositivo.',
      () => safely(copyGuest), 'Copiar', false,
    )} />}
    <Button icon={LogOut} label="Cerrar sesión" tone="secondary" onPress={() => confirm(
      '¿Cerrar sesión?', 'Volverás al diario de invitado. Los cambios pendientes se guardan para tu próxima sesión.',
      () => { void logout().catch(displayError); }, 'Cerrar sesión', false,
    )} />
  </>;
}

export function AccountScreen() {
  const uid = useCloud(state => state.uid);
  const profile = useLog(state => state.profile);
  const p = usePalette();
  return <Screen bottom>
    <PageTitle title="Cuenta y sincronización" back={router.canGoBack()} />
    {!backend ? <Panel><T weight="strong">Modo local</T>
      <T color={p.muted}>Esta compilación guarda el diario en el dispositivo. Para activar la sincronización, configura Firebase y vuelve a compilar la aplicación.</T>
    </Panel> : uid ? <SyncPanel /> : <Login />}
    {uid && <Button tone="quiet" label={profile ? 'Ir al diario' : 'Configurar perfil'} onPress={() => router.replace(profile ? '/' : '/bienvenida')} />}
  </Screen>;
}
