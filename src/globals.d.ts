/** true in the build for tests, see build.mjs */
declare const __TEST__: boolean;

/** put there by an app around the page, see play/host.js */
declare var app: any;

interface Navigator {
  /** gigabytes, only Chrome and Edge tell */
  deviceMemory?: number;
}
interface Window {
  /** older Safari */
  webkitAudioContext?: typeof AudioContext;
  /** inside a Claude artifact the page asks its host for what it may do */
  claude?: { use?(name: string): Promise<any> };
}
