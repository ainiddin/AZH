import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const num = (s: string): number => {
  const n = Number(String(s).replace(/[\s ]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}
