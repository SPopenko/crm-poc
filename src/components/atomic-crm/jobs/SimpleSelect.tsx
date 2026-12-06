import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface SimpleSelectOption {
  value: string;
  label: string;
}

export interface SimpleSelectProps {
  id?: string;
  value: string | null;
  options: SimpleSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
}

/** A controlled select over plain string options, for dialogs and filters */
export const SimpleSelect = ({
  id,
  value,
  options,
  onChange,
  placeholder,
  className = "w-full",
  "aria-label": ariaLabel,
}: SimpleSelectProps) => (
  <Select
    value={value}
    onValueChange={(next) => {
      if (next != null) onChange(String(next));
    }}
    items={options}
  >
    <SelectTrigger id={id} className={className} aria-label={ariaLabel}>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={option.value} value={option.value}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);
