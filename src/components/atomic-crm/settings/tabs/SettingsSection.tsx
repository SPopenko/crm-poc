import type { ReactNode } from "react";
import { useInput, useTranslate } from "ra-core";
import { Card, CardContent } from "@/components/ui/card";

/** A titled card inside a settings tab, with optional header actions */
export const SettingsSection = ({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) => {
  const translate = useTranslate();
  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold text-muted-foreground">
            {translate(title, { smart_count: 2 })}
          </h2>
          {actions}
        </div>
        {children}
      </CardContent>
    </Card>
  );
};

export const SettingsSubheading = ({ title }: { title: string }) => {
  const translate = useTranslate();
  return (
    <h3 className="text-lg font-medium text-muted-foreground">
      {translate(title, { smart_count: 2 })}
    </h3>
  );
};

/** A minimal color picker input compatible with ra-core's useInput. */
export const ColorInput = ({ source }: { source: string }) => {
  const { field } = useInput({ source });
  return (
    <input
      type="color"
      {...field}
      value={field.value || "#000000"}
      className="w-9 h-9 shrink-0 cursor-pointer appearance-none rounded border bg-transparent p-0.5 [&::-webkit-color-swatch-wrapper]:cursor-pointer [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:cursor-pointer [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-none [&::-moz-color-swatch]:cursor-pointer [&::-moz-color-swatch]:rounded-sm [&::-moz-color-swatch]:border-none"
    />
  );
};
