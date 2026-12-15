import { DropdownMenu } from 'radix-ui'
import { cn } from '../../lib.js'

export const Menu = ({ trigger, children }) => (
  <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content align="end" sideOffset={6} className="z-30 min-w-48 animate-in rounded-2xl border bg-card p-1.5 shadow-float">
        {children}
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
)

export const MenuItem = ({ className, ...props }) => (
  <DropdownMenu.Item
    className={cn(
      'flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-[15px] outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-40 data-highlighted:bg-raised [&_svg]:size-4',
      className,
    )}
    {...props}
  />
)
