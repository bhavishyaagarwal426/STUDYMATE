import * as React from 'react';
import {Slot} from '@radix-ui/react-slot';
import {cva, type VariantProps} from 'class-variance-authority';
import {cn} from './utils';

// shadcn-style, locally owned primitive: links can retain their native semantics.
const variants = cva('button', {
  variants: {variant: {primary: 'button-primary', secondary: 'button-secondary', ghost: 'button-ghost'}},
  defaultVariants: {variant: 'primary'}
});

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof variants> & {asChild?: boolean};

export function Button({asChild = false, className, variant, type = 'button', ...props}: Props) {
  const Component = asChild ? Slot : 'button';
  return <Component className={cn(variants({variant}), className)} {...(!asChild ? {type} : {})} {...props} />;
}
