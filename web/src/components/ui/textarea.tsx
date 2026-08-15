import * as React from 'react';
import { cn } from '@/lib/utils';
import { inputClassName } from '@/components/ui/input';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(inputClassName, 'h-auto min-h-[4.5rem] py-2 leading-normal', className)}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export { Textarea };
