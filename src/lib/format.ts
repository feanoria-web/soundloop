import { CURRENCY_SYMBOL } from '../config'

const nf = new Intl.NumberFormat('tr-TR')
const compact = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 })
const longDate = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
const shortDate = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' })

/** 187 → "3:07" */
export function fmtTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

/** 4384 → "1 sa 13 dk", 1294 → "21 dk 34 sn" */
export function fmtLength(totalSec: number): string {
  const s = Math.round(totalSec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (h > 0) return `${h} sa ${m} dk`
  return `${m} dk ${s % 60} sn`
}

export const fmtNumber = (n: number) => nf.format(n)
export const fmtCompact = (n: number) => compact.format(n)
export const fmtMoney = (n: number) => `${CURRENCY_SYMBOL}${nf.format(n)}`
export const fmtDate = (iso: string) => longDate.format(new Date(iso))
export const fmtShortDate = (iso: string) => shortDate.format(new Date(iso))
export const fmtYear = (iso: string) => String(new Date(iso).getFullYear())

export function fmtRelative(ts: number, now = Date.now()): string {
  const diff = Math.max(0, now - ts)
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'az önce'
  if (min < 60) return `${min} dk önce`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} saat önce`
  const d = Math.floor(h / 24)
  if (d === 1) return 'dün'
  if (d < 7) return `${d} gün önce`
  return fmtShortDate(new Date(ts).toISOString())
}

/** Saat dilimine göre selam. */
export function greeting(date = new Date()): string {
  const h = date.getHours()
  if (h >= 5 && h < 12) return 'Günaydın'
  if (h >= 12 && h < 18) return 'İyi günler'
  if (h >= 18 && h < 23) return 'İyi akşamlar'
  return 'İyi geceler'
}

/** Geri sayım parçaları. */
export function countdownParts(targetIso: string, now = Date.now()) {
  const ms = Math.max(0, new Date(targetIso).getTime() - now)
  const s = Math.floor(ms / 1000)
  return {
    done: ms === 0,
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  }
}

/** "1 şarkı", "6 şarkı" — Türkçede sayıdan sonra isim tekil kalır. */
export const plural = (n: number, word: string) => `${fmtNumber(n)} ${word}`
