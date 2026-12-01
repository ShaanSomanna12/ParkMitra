import { cn } from "@/lib/utils"

function TabsList({ className, ...props }) {
  return (
    <div
      role="tablist"
      data-slot="tabs-list"
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1",
        className
      )}
      {...props}
    />
  )
}

function TabsTrigger({ active, className, children, ...props }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      data-state={active ? "active" : "inactive"}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/30 cursor-pointer",
        active
          ? "bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
          : "text-slate-600 hover:text-slate-900",
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export { TabsList, TabsTrigger }
