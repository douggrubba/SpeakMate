import type { ButtonHTMLAttributes } from 'react'
import { cva, type VariantProps } from 'class-variance-authority'

const variants = cva('button inline-flex items-center justify-center gap-2', {
  variants: {
    variant: {
      primary: 'primary',
      secondary: 'secondary',
      ghost: 'ghost',
      icon: 'icon-button',
    },
  },
  defaultVariants: { variant: 'secondary' },
})
export function Button({
  variant,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof variants>) {
  return (
    <button
      type="button"
      className={variants({ variant, className })}
      {...props}
    />
  )
}
