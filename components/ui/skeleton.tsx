import { cn } from "@/lib/utils"

function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-lg bg-[rgb(38,38,38)]",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
