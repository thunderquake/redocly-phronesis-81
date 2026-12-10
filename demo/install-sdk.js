// This script installs the published SDK package from the internal Redocly registry.
// The "npm start" command in the demo folder runs it before the app.
// It reads the package name and the version from the sdk folder. Thus the app always uses the latest release.

import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REGISTRY_URL = 'http://dev-verdaccio.redocly.host:8000/';

const demoFolder = dirname(fileURLToPath(import.meta.url));
const sdkPackageFile = join(demoFolder, '..', 'sdk', 'package.json');

if (!existsSync(sdkPackageFile)) {
  console.error('The sdk folder has no SDK.');
  console.error('Release the SDK in Redocly. Then run "git pull" and "npm start" again.');
  process.exit(1);
}

const sdkPackage = JSON.parse(readFileSync(sdkPackageFile, 'utf8'));
const packageSpec = `${sdkPackage.name}@${sdkPackage.version}`;

// The name and the version go into a shell command. This check stops a value that is not a package name or a version.
if (!/^(@[a-z0-9._-]+\/)?[a-z0-9._-]+@[0-9A-Za-z.+-]+$/.test(packageSpec)) {
  console.error(`"${packageSpec}" is not a package name with a version.`);
  process.exit(1);
}

console.log(`Installing ${packageSpec} from ${REGISTRY_URL}...`);
try {
  // The package does not need install scripts, so the command does not run them.
  execSync(
    `npm install ${packageSpec} --registry ${REGISTRY_URL} --no-save --no-package-lock --ignore-scripts --no-audit --no-fund --loglevel=error`,
    { cwd: demoFolder, stdio: 'inherit' },
  );
} catch {
  console.error(`\nThe registry does not have ${packageSpec}.`);
  console.error('Check the run of the publish workflow on the Actions tab of your GitHub repository.');
  process.exit(1);
}
console.log('The SDK is ready.\n');
