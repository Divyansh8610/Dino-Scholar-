import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const candidates = [
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'rpg.apk'),
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'rpg.apk'),
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
];

const sourceApk = candidates.find((candidate) => fs.existsSync(candidate));
const targetApk = path.join(rootDir, 'src', 'rpg.apk');

if (!sourceApk) {
  console.error(
    'No compiled APK found under android/app/build/outputs/apk/. Build the APK with GitHub Actions or locally with Android Studio first.'
  );
  process.exit(1);
}

const stat = fs.statSync(sourceApk);
if (stat.size < 102400) {
  console.error(`Refusing to copy ${sourceApk}: file is only ${stat.size} bytes and is not a valid Android APK.`);
  process.exit(1);
}

const fd = fs.openSync(sourceApk, 'r');
const header = Buffer.alloc(4);
fs.readSync(fd, header, 0, 4, 0);
fs.closeSync(fd);
const isZip = header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04;
if (!isZip) {
  console.error(`Refusing to copy ${sourceApk}: missing valid APK/ZIP header.`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(targetApk), { recursive: true });
fs.copyFileSync(sourceApk, targetApk);
console.log(`Verified (${stat.size} bytes) and copied ${sourceApk} -> ${targetApk}`);
