import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.argv[2] ?? 'dist';
const variables = ['PROJECT_ID', 'API_KEY', 'APP_ID'].map(suffix => 'EXPO_PUBLIC_FIREBASE_' + suffix);
for (const platform of ['android', 'ios']) {
  const dir = join(root, '_expo', 'static', 'js', platform);
  const bundles = readdirSync(dir).filter(name => /\.hbc$/.test(name));
  if (bundles.length !== 1) throw new Error('Se esperaba un paquete Hermes en ' + dir);
  const bytes = readFileSync(join(dir, bundles[0]));
  for (const name of variables) {
    const value = process.env[name];
    if (!value || !bytes.includes(value)) throw new Error(platform + ' sin configuración válida para ' + name);
  }
  console.log(platform + ' · Configuración de Firebase verificada');
}
