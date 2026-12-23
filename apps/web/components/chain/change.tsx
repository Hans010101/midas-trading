import { changeText } from '@/lib/industry-chain'
import { cn } from '@/lib/utils'

export function Change({ value, className }: { value: number | null; className?: string }) {
  return (
    <span className={cn('whitespace-nowrap font-mono tabular-nums', value ? (value > 0 ? 'text-up' : 'text-down') : 'text-muted-foreground', className)}>
      {changeText(value)}
    </span>
  )
}
