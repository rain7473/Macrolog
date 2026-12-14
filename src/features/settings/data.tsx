import { useState } from 'react';
import { Alert } from 'react-native';
import { Download, Trash2 } from 'lucide-react-native';
import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Button, PageTitle, Panel, Screen, T } from '@/components/ui';
import { confirm, displayError } from '@/components/feedback';
import { useLog, useRepo } from '@/stores/use-log';
import { usePalette } from '@/theme/palette';

import { useCloud } from '@/stores/cloud';

export function DataScreen() {
  const cloud = useCloud();
  const repo = useRepo();
  const p = usePalette();
  const refresh = useLog(state => state.refresh);
  const [busy, setBusy] = useState(false);

  async function exportLocal() {
    setBusy(true);
    const file = new File(Paths.cache, 'macrolog-datos.json');
    try {
      if (!(await isAvailableAsync())) {
        Alert.alert('Exportación no disponible', 'El dispositivo no ofrece una forma de compartir archivos.');
        return;
      }
      file.write(JSON.stringify(repo.exportData(), null, 2));
      await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Exportar datos de MacroLog' });
    } catch (error) {
      displayError(error);
    } finally {
      // Some Android share targets read the URI as their activity opens.
      setBusy(false);
    }
  }

  return <Screen bottom>
    <PageTitle back title="Mis datos" />
    <Panel>
      <T weight="strong">{cloud.uid ? 'Diario de ' + cloud.email : 'Tu diario está en este dispositivo'}</T>
      <T color={p.muted} size={13}>La exportación JSON incluye tu perfil, catálogo, registros, fotos de comidas, objetivos y mediciones. Contiene datos personales.</T>
    </Panel>
    <Button label="Exportar mis datos" icon={Download} busy={busy} onPress={() => { void exportLocal(); }} />
    <Button label="Eliminar todos mis datos" icon={Trash2} tone="danger" disabled={busy || cloud.busy || cloud.conflicts > 0} onPress={() => confirm(
      '¿Eliminar todos los datos?', cloud.uid ? 'El borrado del diario se sincronizará con tu cuenta y los demás dispositivos cuando haya conexión. Se conservará tu acceso a la cuenta.' : 'Se borrará tu diario local y volverás a la configuración inicial. Esta acción es permanente.',
      () => {
        const file = new File(Paths.cache, 'macrolog-datos.json');
        if (file.exists) file.delete();
        repo.eraseData();
        refresh();
      },
    )} />
  </Screen>;
}
