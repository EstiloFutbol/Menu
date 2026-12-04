import { describe, expect, it } from 'vitest'
import { detectPlatform, type DeviceInfo } from './install'

const base: DeviceInfo = { standalone: false, userAgent: '', maxTouchPoints: 0, hasPrompt: false, installed: false }
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0'

describe('instalar la app', () => {
  it('si ya está instalada no ofrece nada', () => {
    expect(detectPlatform({ ...base, standalone: true, userAgent: android, hasPrompt: true })).toBe('installed')
    expect(detectPlatform({ ...base, installed: true, userAgent: windows })).toBe('installed')
  })

  it('si el navegador lo permite, botón de instalar (Android u ordenador)', () => {
    expect(detectPlatform({ ...base, userAgent: android, hasPrompt: true })).toBe('prompt')
    expect(detectPlatform({ ...base, userAgent: windows, hasPrompt: true })).toBe('prompt')
  })

  it('en iPhone y iPad, instrucciones (el iPad dice ser un Mac, pero es táctil)', () => {
    expect(detectPlatform({ ...base, userAgent: iphone, maxTouchPoints: 5 })).toBe('ios')
    expect(detectPlatform({ ...base, userAgent: ipad, maxTouchPoints: 5 })).toBe('ios')
    expect(detectPlatform({ ...base, userAgent: ipad, maxTouchPoints: 0 })).toBe('none')
  })

  it('en Android sin aviso del navegador, instrucciones del menú; en ordenador sin aviso, nada', () => {
    expect(detectPlatform({ ...base, userAgent: android })).toBe('android')
    expect(detectPlatform({ ...base, userAgent: windows })).toBe('none')
  })
})
