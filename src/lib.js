import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...classes) => twMerge(clsx(classes))

export const LEVELS = ['Unaware', 'Heard of it', 'Can follow along', 'Can do with help', 'Can do independently', 'Can teach it']
