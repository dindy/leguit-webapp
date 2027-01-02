// Détermine comment installer la PWA selon le navigateur (détection approximative par user agent).
export type InstallPlatform =
  | 'desktop' | 'webview' | 'ios-safari' | 'ios-chrome' | 'ios-firefox' | 'ios-edge'
  | 'android-firefox' | 'android-chromium' | 'other'

const IN_APP_BROWSERS = /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|TikTok|musical_ly|MicroMessenger|Pinterest|GSA\//

// iPadOS se présente comme un Mac : seul son écran tactile le distingue.
function isIos(userAgent: string, touchPoints: number) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)
}

export function detectPlatform(
  userAgent = navigator.userAgent,
  touchPoints = navigator.maxTouchPoints,
): InstallPlatform {
  const ios = isIos(userAgent, touchPoints)
  const android = /Android/.test(userAgent)
  if (!ios && !android) return 'desktop'
  if (IN_APP_BROWSERS.test(userAgent) || (android && /; wv\)/.test(userAgent))) return 'webview'
  if (ios) {
    if (/CriOS/.test(userAgent)) return 'ios-chrome'
    if (/FxiOS/.test(userAgent)) return 'ios-firefox'
    if (/EdgiOS/.test(userAgent)) return 'ios-edge'
    // Une vue web intégrée à une autre application n'annonce pas « Safari ».
    if (!/Safari\//.test(userAgent)) return 'webview'
    return /OPiOS|OPT\//.test(userAgent) ? 'other' : 'ios-safari'
  }
  if (/Firefox/.test(userAgent)) return 'android-firefox'
  return /Chrome\//.test(userAgent) ? 'android-chromium' : 'other'
}

export function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches === true
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

// La copie des cookies vers l'application installée existe depuis iOS 17.2.
export function supportsCookieCopy(userAgent = navigator.userAgent) {
  const version = userAgent.match(/OS (\d+)_(\d+)/) ?? userAgent.match(/Version\/(\d+)\.(\d+)/)
  if (!version) return true
  const [major, minor] = [Number(version[1]), Number(version[2])]
  return major > 17 || (major === 17 && minor >= 2)
}
