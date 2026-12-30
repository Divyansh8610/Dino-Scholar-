import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const args = process.argv.slice(2);
const requestedMode = args.includes('--debug') ? 'debug' : args.includes('--release') ? 'release' : 'auto';

const debugCandidates = [
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'god-debug.apk'),
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'god.apk'),
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
];

const releaseCandidates = [
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'god.apk'),
  path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
];

function verifyAndCopy(candidates, targetName) {
  const sourceApk = candidates.find((candidate) => fs.existsSync(candidate));
  if (!sourceApk) {
    return null;
  }

  const stat = fs.statSync(sourceApk);
  if (stat.size < 102400) {
    console.error(
      `Refusing to copy ${sourceApk}: file is only ${stat.size} bytes and is not a valid Android APK.`
    );
    process.exit(1);
  }

  const fd = fs.openSync(sourceApk, 'r');
  const header = Buffer.alloc(4);
  fs.readSync(fd, header, 0, 4, 0);
  fs.closeSync(fd);
  const isZip =
    header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04;
  if (!isZip) {
    console.error(`Refusing to copy ${sourceApk}: missing valid APK/ZIP header.`);
    process.exit(1);
  }

  const targetApk = path.join(rootDir, 'src', targetName);
  fs.mkdirSync(path.dirname(targetApk), { recursive: true });
  fs.copyFileSync(sourceApk, targetApk);
  console.log(`Verified (${stat.size} bytes) and copied ${sourceApk} -> ${targetApk}`);
  return targetApk;
}

if (requestedMode === 'debug') {
  const copied = verifyAndCopy(debugCandidates, 'god-debug.apk');
  if (!copied) {
    console.error('No compiled Debug APK found under android/app/build/outputs/apk/debug/.');
    process.exit(1);
  }
} else if (requestedMode === 'release') {
  const copied = verifyAndCopy(releaseCandidates, 'god.apk');
  if (!copied) {
    console.error('No compiled signed Release APK found under android/app/build/outputs/apk/release/.');
    process.exit(1);
  }
} else {
  const releaseCopied = verifyAndCopy(releaseCandidates, 'god.apk');
  const debugCopied = verifyAndCopy(
    debugCandidates,
    releaseCopied ? 'god-debug.apk' : 'god.apk'
  );
  if (!releaseCopied && !debugCopied) {
    console.error(
      'No compiled APK found under android/app/build/outputs/apk/. Run the GitHub Actions workflow or npm run android:build-apk locally first.'
    );
    process.exit(1);
  }
}
