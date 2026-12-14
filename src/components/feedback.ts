import { Alert } from 'react-native';

export function displayError(error: unknown) {
  if (__DEV__) console.error(error);
  Alert.alert('Ocurrió un error', 'No se pudo completar la acción. Intenta de nuevo.');
}

export function safely(operation: () => void) {
  try { operation(); } catch (error) { displayError(error); }
}

export function confirm(title: string, detail: string, action: () => void, label = 'Eliminar', destructive = true) {
  Alert.alert(title, detail, [
    { text: 'Cancelar', style: 'cancel' },
    { text: label, style: destructive ? 'destructive' : 'default', onPress: () => safely(action) },
  ]);
}
