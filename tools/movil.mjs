// «npm run movil»: copia el juego, compila, lo instala en el móvil conectado por USB y lo abre.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const env = { ...process.env };

// Gradle necesita un JDK 21 y saber dónde está el SDK; se buscan sin tocar las variables del sistema
const jdks = 'C:\\Program Files\\Eclipse Adoptium';
const jdk = existsSync(jdks) && readdirSync(jdks).find((d) => d.startsWith('jdk-21'));
if (jdk) env.JAVA_HOME = `${jdks}\\${jdk}`;
env.ANDROID_HOME ||= `${env.LOCALAPPDATA}\\Android\\Sdk`;
const adb = `"${env.ANDROID_HOME}\\platform-tools\\adb.exe"`;

const run = (cmd, cwd = root) => execSync(cmd, { cwd, env, stdio: 'inherit' });

if (!/\tdevice\r?$/m.test(execSync(`${adb} devices`, { env }).toString())) {
  console.error('No hay ningún móvil: conéctalo por USB, con la depuración USB activada y aceptada.');
  process.exit(1);
}
try {
  run('npm run sync');
  run(`"${root}android\\gradlew.bat" installDebug`, `${root}android`);
  run(`${adb} shell am start -n com.aevloop.headfighter/.MainActivity`);
} catch {
  process.exit(1); // el motivo ya está en pantalla
}
