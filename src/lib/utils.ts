import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Delay for the `beat` animation classes in styles.css. */
export const beatAt = (ms: number) => ({ '--at': `${ms}ms` }) as React.CSSProperties
