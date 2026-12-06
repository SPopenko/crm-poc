import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** A dashboard widget: icon + title row, then a card */
export const DashboardSection = ({
  icon: Icon,
  title,
  action,
  children,
  className,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <section className="flex flex-col gap-2" aria-label={title}>
    <div className="flex items-center">
      <Icon className="text-muted-foreground w-6 h-6 mr-3" />
      <h2 className="text-xl font-semibold text-muted-foreground flex-1">
        {title}
      </h2>
      {action}
    </div>
    <Card className={cn("p-4", className)}>{children}</Card>
  </section>
);
