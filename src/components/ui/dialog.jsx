import { X } from 'lucide-react'
import { Dialog as Radix } from 'radix-ui'
import { cn } from '../../lib.js'
import { Button } from './button.jsx'

/** A centred dialog, or a panel from the left with side="left". */
export function Dialog({ open, onOpenChange, title, description, side, className, children }) {
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 animate-in bg-black/45 backdrop-blur-[2px]" />
        <Radix.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(
            'fixed z-50 overflow-y-auto bg-card shadow-float',
            side === 'left'
              ? 'inset-y-0 left-0 w-[min(340px,88vw)] animate-sheet border-r'
              : 'inset-0 m-auto h-fit max-h-[88dvh] w-[min(560px,calc(100vw-32px))] animate-in rounded-3xl border p-6',
            className,
          )}
        >
          <div className={cn('flex items-start justify-between gap-4', side === 'left' && 'p-4 pb-0')}>
            <Radix.Title className="pt-1.5 text-lg font-semibold tracking-tight">{title}</Radix.Title>
            <Radix.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close" className="-mt-1 -mr-2">
                <X />
              </Button>
            </Radix.Close>
          </div>
          {description && <Radix.Description className="text-[15px] text-muted">{description}</Radix.Description>}
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
