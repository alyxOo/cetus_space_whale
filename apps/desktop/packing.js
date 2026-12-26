// What electron-builder needs to know to make the installers. The version comes from the package.json of the game, so there is only one place to change it.
// This file must not be called electron-builder.js, for Windows would take it for the program itself.
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const artifactName = 'cetus-space-whale-${version}-${os}-${arch}.${ext}';
// GitHub hands over a secret that does not exist as an empty text, and electron-builder would look for a certificate with an empty name
for (const name of ['CSC_LINK', 'CSC_KEY_PASSWORD', 'APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID'])
  if (!process.env[name]) delete process.env[name];

export default {
  appId: 'io.github.alyxoo.cetus',
  extraMetadata: { version },
  directories: { output: 'dist' },
  toolsets: { appimage: '1.0.3' }, // the older one makes AppImages that need the package libfuse2, which Ubuntu does not bring along
  publish: null, // nothing is published from here, .github/workflows/release.yml collects the files
  icon: '../../icons/512.png',
  files: ['main.js', 'preload.cjs'],
  extraResources: [{ from: '../web', to: 'web' }], // made by `npm run build:apps` in the main folder
  electronLanguages: ['en-US'], // the app has no menus of its own that would need others
  electronFuses: {
    // nobody can use the app to run other code
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
    grantFileProtocolExtraPrivileges: false,
  },
  linux: {
    target: ['AppImage', 'deb'],
    category: 'Game',
    synopsis: 'A space whale game in an outrun look',
    syncDesktopName: true,
    artifactName,
  },
  win: { target: ['nsis', 'portable'], artifactName },
  nsis: { artifactName: 'cetus-space-whale-${version}-win-setup.${ext}' },
  portable: { artifactName: 'cetus-space-whale-${version}-win-portable.${ext}' },
  mac: {
    target: [{ target: 'dmg', arch: ['arm64', 'x64'] }],
    category: 'public.app-category.games',
    // Without a certificate from Apple the app gets a signature that is made here. A Mac needs at least that, and asks before it opens the app the first time.
    // With a certificate in CSC_LINK it is signed properly, see docs/releasing.md
    ...(process.env.CSC_LINK ? {} : { identity: '-', hardenedRuntime: false }),
    artifactName,
  },
};
