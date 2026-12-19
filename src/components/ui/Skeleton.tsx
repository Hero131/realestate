import { Card } from '@/components/ui/Card'

export type SkeletonProps = {
  className?: string
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-[10px] ${className}`.trim()}
    />
  )
}

export function PropertyCardSkeleton() {
  return (
    <Card padding="none" className="overflow-hidden">
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-5 w-1/2" />
        <div className="flex gap-2 pt-1">
          <Skeleton className="h-8 w-20 rounded-[14px]" />
          <Skeleton className="h-8 w-24 rounded-[14px]" />
        </div>
        <Skeleton className="mt-2 h-[52px] w-full rounded-[14px]" />
      </div>
    </Card>
  )
}
