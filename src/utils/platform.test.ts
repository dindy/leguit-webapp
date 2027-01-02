import { describe, expect, it } from 'vitest'
import { detectPlatform, supportsCookieCopy } from './platform'

const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15'
const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8)'

describe('detectPlatform', () => {
  it.each([
    [`${iphone} Version/17.1 Mobile/15E148 Safari/604.1`, 5, 'ios-safari'],
    [`${iphone} CriOS/120.0 Mobile/15E148 Safari/604.1`, 5, 'ios-chrome'],
    [`${iphone} Mobile/15E148`, 5, 'webview'],
    [`${iphone} Mobile/15E148 Instagram 300.0`, 5, 'webview'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.4 Safari/605.1.15', 5, 'ios-safari'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.4 Safari/605.1.15', 0, 'desktop'],
    [`${android} Chrome/120.0 Mobile Safari/537.36`, 5, 'android-chromium'],
    ['Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0', 5, 'android-firefox'],
    ['Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) Chrome/120.0 Mobile Safari/537.36', 5, 'webview'],
  ])('reconnaît %s', (userAgent, touchPoints, platform) => {
    expect(detectPlatform(userAgent, touchPoints)).toBe(platform)
  })

  it('signale les versions d’iOS sans copie des cookies', () => {
    expect(supportsCookieCopy(`${iphone} Safari/604.1`)).toBe(false)
    expect(supportsCookieCopy('iPhone; CPU iPhone OS 17_2 like Mac OS X')).toBe(true)
  })
})
