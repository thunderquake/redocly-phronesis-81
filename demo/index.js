// This app calls the Cafe API through the published SDK package.
// Then it prints the number of calls for each operation.
// The "npm start" command installs the package from the internal Redocly registry before it starts this app.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const demoFolder = dirname(fileURLToPath(import.meta.url));
const releasedPackageFile = join(demoFolder, '..', 'sdk', 'package.json');

if (!existsSync(releasedPackageFile)) {
  console.error('The sdk folder has no SDK.');
  console.error('Release the SDK in Redocly. Then run "git pull" and "npm start".');
  process.exit(1);
}

const releasedPackage = JSON.parse(readFileSync(releasedPackageFile, 'utf8'));
const installedPackageFile = join(demoFolder, 'node_modules', releasedPackage.name, 'package.json');

if (!existsSync(installedPackageFile)) {
  console.error('The SDK package is not installed. Start the app with "npm start".');
  process.exit(1);
}

const sdkPackage = JSON.parse(readFileSync(installedPackageFile, 'utf8'));

if (sdkPackage.version !== releasedPackage.version) {
  console.error('The installed SDK package is not the latest release. Start the app with "npm start".');
  process.exit(1);
}

const sdk = await import(sdkPackage.name);

console.log(`Calling the Cafe API with ${sdkPackage.name} ${sdkPackage.version}...`);

const callCounts = new Map();

// Calls one operation of the SDK 1 to 10 times and returns the result of the last call.
// The number of calls is random. Thus each run of the app sends different usage data to Redocly.
// An SDK does not have an operation that you removed from cafe.yaml. The app skips such an operation.
async function callOperation(operationId, operationArgs) {
  const operation = sdk[operationId];
  if (typeof operation !== 'function') {
    console.log(`  ${operationId}: this SDK does not have the operation. The app skips it.`);
    return undefined;
  }

  const numberOfCalls = Math.floor(Math.random() * 10) + 1;

  let lastResult;
  for (let callNumber = 1; callNumber <= numberOfCalls; callNumber++) {
    const callsBefore = callCounts.get(operationId) ?? 0;
    callCounts.set(operationId, callsBefore + 1);
    try {
      lastResult = await operation(operationArgs);
    } catch (error) {
      console.log(`  ${operationId}: call ${callNumber} failed. ${error.message}`);
    }
  }
  return lastResult;
}

const menu = await callOperation('listMenuItems', { query: { limit: 3 } });

if (menu !== undefined && menu.items.length > 0) {
  const menuItemId = menu.items[0].id;
  await callOperation('getMenuItemPhoto', { path: { menuItemId } });
}

await callOperation('getAuthorizationServerMetadata', undefined);

console.log('\nCalls for each operation:');
for (const [operationId, numberOfCalls] of callCounts) {
  console.log(`  ${operationId}: ${numberOfCalls}`);
}

if (typeof sdk.flushTelemetry !== 'function') {
  console.log('\nThis SDK has no telemetry, so Redocly gets no usage data.');
  console.log('Set "telemetry: on" for the API in redocly.yaml and release the SDK again.');
} else if (process.env.DO_NOT_TRACK === '1' || process.env.REDOCLY_SDK_TELEMETRY === 'off') {
  console.log('\nTelemetry is off on this machine, so the SDK sends no usage data.');
  console.log('Remove the DO_NOT_TRACK and REDOCLY_SDK_TELEMETRY environment variables and start the app again.');
} else {
  // The SDK sends its usage data one time each minute. This call sends the data before the app stops.
  await sdk.flushTelemetry();
  console.log('\nThe app told the SDK to send its usage data to Redocly.');
}
