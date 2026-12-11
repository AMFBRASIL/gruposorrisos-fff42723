import { NumberFormatBase } from "react-number-format";
import type { ComponentProps } from "react";
import { Input } from "./input";
import { currencyValue } from "@/lib/currency";

type CurrencyInputProps = Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type" | "defaultValue"> & {
  value: number | "";
  onValueChange: (value: number | "") => void;
};

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatCents(numStr: string) {
  if (!numStr) return "";
  const digits = numStr.replace(/\D/g, "");
  if (!digits) return "";
  return brlFormatter.format(Number(digits) / 100);
}

export function CurrencyInput({ value, onValueChange, placeholder = "R$ 0,00", ...props }: CurrencyInputProps) {
  const centsValue = value === "" || !Number.isFinite(value) ? "" : String(Math.round(value * 100));

  return (
    <NumberFormatBase
      {...props}
      customInput={Input}
      type="text"
      inputMode="numeric"
      value={centsValue}
      placeholder={placeholder}
      format={formatCents}
      removeFormatting={(formatted) => formatted.replace(/\D/g, "")}
      onValueChange={(values, source) => {
        if (source.source !== "event") return;
        const digits = values.value.replace(/\D/g, "");
        if (!digits) {
          onValueChange("");
          return;
        }
        onValueChange(currencyValue(Number(digits) / 100));
      }}
    />
  );
}
