import { cva } from 'class-variance-authority'
import { cn } from '../../lib.js'

const styles = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,border-color,opacity,scale] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-on-primary hover:opacity-85',
        outline: 'border bg-card hover:bg-raised',
        ghost: 'hover:bg-raised',
        danger: 'bg-miss text-card hover:opacity-85',
      },
      size: { md: 'h-11 px-5 text-[15px]', sm: 'h-9 px-3.5 text-sm pointer-coarse:h-11', icon: 'size-10 pointer-coarse:size-11' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export const Button = ({ variant, size, className, type = 'button', ...props }) => (
  <button type={type} className={cn(styles({ variant, size }), className)} {...props} />
)
