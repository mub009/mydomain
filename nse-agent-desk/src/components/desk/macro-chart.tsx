"use client";

/** Click Gold, Brent crude or USD/INR: a full chart of it in a window. */
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { MACRO_CHARTS, type MacroChartId } from "@/lib/market/chart-data";
import { StockChart } from "./stock-chart";

export function MacroChartButton({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const m = MACRO_CHARTS[id as MacroChartId];
  if (!m) return <div className={className}>{children}</div>;
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className={`${className ?? ""} w-full cursor-pointer text-left transition-shadow hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary`} title={`Open the ${m.name} chart`} aria-label={`Open the ${m.name} chart`}>
          {children}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Dialog.Content className="card fixed inset-x-2 top-[4vh] z-50 mx-auto flex max-h-[92vh] max-w-5xl flex-col gap-3 overflow-y-auto p-4 sm:inset-x-6 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[17px] font-bold">{m.name} <span className="text-[13px] font-normal text-muted-foreground">{m.unit}</span></Dialog.Title>
              <Dialog.Description className="text-[12px] text-muted-foreground">{m.note}. The Macro Agent uses this to find the stocks it helps or hurts.</Dialog.Description>
            </div>
            <Dialog.Close className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close"><X className="size-4" /></Dialog.Close>
          </div>
          <StockChart symbol={m.symbol} currency={m.currency} tvSymbol={m.tv} className="min-h-[420px] lg:min-h-[480px]" />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
