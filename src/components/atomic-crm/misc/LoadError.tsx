import { useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A request that returned nothing: says so, instead of showing it as an empty
 * list, and offers to try again.
 */
export const LoadError = ({
  onRetry,
  className,
}: {
  onRetry: () => void;
  className?: string;
}) => {
  const translate = useTranslate();
  return (
    <div
      role="alert"
      className={cn("flex flex-wrap items-center gap-2 text-sm", className)}
    >
      <span>
        {translate("crm.common.load_error", { _: "Could not load this data" })}
      </span>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        {translate("crm.common.retry", { _: "Retry" })}
      </Button>
    </div>
  );
};
