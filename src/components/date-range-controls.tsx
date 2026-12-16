"use client";

import { useMemo } from "react";
import { addDays, addMonths, endOfMonth, format, startOfMonth } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type DateRange = { from: string; to: string };

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

function monthRange(value: Date): DateRange {
  return { from: format(startOfMonth(value), "yyyy-MM-dd"), to: format(endOfMonth(value), "yyyy-MM-dd") };
}

export function DateRangeControls({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  const currentDate = useMemo(() => new Date(`${today()}T12:00:00+05:00`), []);
  const moveMonth = (offset: number) => {
    const base = value.from ? new Date(`${value.from}T12:00:00+05:00`) : currentDate;
    onChange(monthRange(addMonths(base, offset)));
  };
  const selectCurrentMonth = () => onChange(monthRange(currentDate));
  const moveDay = (offset: number) => {
    const anchor = value.from && value.from === value.to ? value.from : today();
    const base = new Date(`${anchor}T12:00:00+05:00`);
    const next = format(addDays(base, offset), "yyyy-MM-dd");
    onChange({ from: next, to: next });
  };
  const dayAtOrAfterToday = (value.from === value.to && value.from ? value.from : today()) >= today();

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" aria-label="Date range filters">
      <Input aria-label="Start date" type="date" className="h-9 w-full min-w-0 text-xs min-[380px]:w-36" value={value.from} onChange={(event) => onChange({ ...value, from: event.target.value })} />
      <Input aria-label="End date" type="date" className="h-9 w-full min-w-0 text-xs min-[380px]:w-36" value={value.to} onChange={(event) => onChange({ ...value, to: event.target.value })} />
      <div className="flex flex-wrap gap-1">
        <Button type="button" size="sm" variant="outline" onClick={() => moveMonth(-1)}>Prev month</Button>
        <Button type="button" size="sm" variant="outline" onClick={selectCurrentMonth}>This month</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => moveMonth(1)}>Next month</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ from: today(), to: today() })}>Today</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => moveDay(-1)}>Previous day</Button>
        <Button type="button" size="sm" variant="outline" disabled={dayAtOrAfterToday} onClick={() => moveDay(1)}>Next day</Button>
      </div>
    </div>
  );
}
