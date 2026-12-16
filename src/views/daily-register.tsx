"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, BookOpenCheck, CircleAlert, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useAppLocale } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { addDays, format } from "date-fns";

type RegisterEntry = { id: number; direction: "in" | "out"; category: string; amount: number; description: string; createdAt: string };
type RegisterData = {
  register: null | { id: number; businessDate: string; openingCash: number; countedClosingCash: number | null; status: "open" | "closed"; notes: string | null };
  salesByMethod: { paymentMethod: string; total: number }[];
  salesTotal: number;
  cashSales: number;
  expenseTotal: number;
  cashExpenses: number;
  cashIn: number;
  cashOut: number;
  expectedClosing: number | null;
  closingDifference: number | null;
  entries: RegisterEntry[];
};

function todayInPakistan() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

export function DailyRegister() {
  const { t } = useAppLocale();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(todayInPakistan);
  const [openingCash, setOpeningCash] = useState("");
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [countedCash, setCountedCash] = useState("");
  const [closeNotes, setCloseNotes] = useState("");
  const queryKey = useMemo(() => ["daily-register", date], [date]);
  const { data, isLoading, isError } = useQuery({
    queryKey,
    queryFn: () => apiRequest<RegisterData>(`/api/daily-register?date=${encodeURIComponent(date)}`),
    enabled: Boolean(date),
  });

  const refresh = async () => queryClient.invalidateQueries({ queryKey: ["daily-register", date] });
  const showError = () => toast({ title: t("dailyRegister.manageError"), variant: "destructive" });
  const openRegister = useMutation({
    mutationFn: () => apiRequest("/api/daily-register", { method: "POST", body: JSON.stringify({ businessDate: date, openingCash: Number(openingCash) }) }),
    onSuccess: refresh,
    onError: showError,
  });
  const addEntry = useMutation({
    mutationFn: () => apiRequest(`/api/daily-register/${data?.register?.id}/entries`, {
      method: "POST",
      body: JSON.stringify({ direction, category, amount: Number(amount), description }),
    }),
    onSuccess: async () => { setCategory(""); setAmount(""); setDescription(""); await refresh(); },
    onError: showError,
  });
  const closeRegister = useMutation({
    mutationFn: () => apiRequest(`/api/daily-register/${data?.register?.id}/close`, {
      method: "POST",
      body: JSON.stringify({ countedClosingCash: Number(countedCash), notes: closeNotes }),
    }),
    onSuccess: refresh,
    onError: showError,
  });

  const register = data?.register;
  const cards = [
    { label: t("dailyRegister.totalSales"), value: data?.salesTotal ?? 0 },
    { label: t("dailyRegister.cashSales"), value: data?.cashSales ?? 0 },
    { label: t("dailyRegister.cashExpenses"), value: data?.cashExpenses ?? 0 },
    { label: t("dailyRegister.allExpenses"), value: data?.expenseTotal ?? 0 },
    { label: t("dailyRegister.cashIn"), value: data?.cashIn ?? 0 },
    { label: t("dailyRegister.cashOut"), value: data?.cashOut ?? 0 },
  ];

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("dailyRegister.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("dailyRegister.description")}</p>
        </div>
        <div className="flex min-w-0 flex-col gap-2 sm:items-end">
          <label className="flex min-w-0 flex-col gap-1 text-sm sm:w-48">
            <span>{t("dailyRegister.date")}</span>
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setDate(format(addDays(new Date(`${date}T12:00:00+05:00`), -1), "yyyy-MM-dd"))}>{t("dailyRegister.previousDay")}</Button>
            <Button variant="outline" size="sm" disabled={date >= todayInPakistan()} onClick={() => setDate(format(addDays(new Date(`${date}T12:00:00+05:00`), 1), "yyyy-MM-dd"))}>{t("dailyRegister.nextDay")}</Button>
            <Button variant="ghost" size="sm" onClick={() => setDate(todayInPakistan())}>{t("dailyRegister.today")}</Button>
          </div>
        </div>
      </div>

      {isLoading ? <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</div> : null}
      {isError ? <p role="alert" className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive">{t("dailyRegister.loadFailed")}</p> : null}

      {data ? (
        <>
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => (
              <Card key={card.label} className="min-w-0">
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground">{card.label}</p>
                  <p className="mt-2 break-words text-xl font-bold tabular-nums">{formatMoney(card.value)}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {!register ? (
            <Card className="min-w-0">
              <CardHeader className="px-4 sm:px-6">
                <CardTitle className="flex items-center gap-2 text-base sm:text-lg"><BookOpenCheck className="h-5 w-5 text-primary" />{t("dailyRegister.openTitle")}</CardTitle>
                <CardDescription>{t("dailyRegister.notOpened")}</CardDescription>
              </CardHeader>
              <CardContent className="px-4 sm:px-6">
                <form className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(event) => { event.preventDefault(); openRegister.mutate(); }}>
                  <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                    <span>{t("dailyRegister.openingCash")}</span>
                    <Input type="number" min="0" step="0.01" required value={openingCash} onChange={(event) => setOpeningCash(event.target.value)} />
                  </label>
                  <Button className="w-full sm:w-auto" disabled={openRegister.isPending}>{t("dailyRegister.open")}</Button>
                </form>
              </CardContent>
            </Card>
          ) : (
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              <Card className="min-w-0">
                <CardHeader className="px-4 sm:px-6">
                  <CardTitle className="flex min-w-0 items-center justify-between gap-2 text-base sm:text-lg">
                    <span>{t("dailyRegister.expected")}</span>
                    <Badge variant={register.status === "closed" ? "secondary" : "outline"}>{register.status === "closed" ? t("dailyRegister.closed") : t("dailyRegister.openStatus")}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 px-4 sm:px-6">
                  <div className="flex justify-between gap-3 text-sm"><span>{t("dailyRegister.openingCash")}</span><span className="font-medium tabular-nums">{formatMoney(register.openingCash)}</span></div>
                  <div className="flex justify-between gap-3 text-sm"><span>{t("dailyRegister.expected")}</span><span className="font-semibold tabular-nums">{data.expectedClosing == null ? "—" : formatMoney(data.expectedClosing)}</span></div>
                  {register.countedClosingCash != null ? <div className="flex justify-between gap-3 text-sm"><span>{t("dailyRegister.counted")}</span><span className="font-medium tabular-nums">{formatMoney(register.countedClosingCash)}</span></div> : null}
                  {data.closingDifference != null ? <div className="flex items-center justify-between gap-3 border-t pt-3 text-sm"><span className="flex items-center gap-2"><CircleAlert className="h-4 w-4 text-muted-foreground" />{t("dailyRegister.difference")}</span><span className={`font-semibold tabular-nums ${data.closingDifference === 0 ? "text-emerald-600" : "text-destructive"}`}>{formatMoney(data.closingDifference)}</span></div> : null}
                </CardContent>
              </Card>

              {register.status === "open" ? (
                <div className="grid min-w-0 gap-4 md:grid-cols-2">
                  <Card className="min-w-0">
                    <CardHeader className="px-4 sm:px-6"><CardTitle className="flex items-center gap-2 text-base"><Wallet className="h-4 w-4" />{t("dailyRegister.addMovement")}</CardTitle></CardHeader>
                    <CardContent className="px-4 sm:px-6">
                      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); addEntry.mutate(); }}>
                        <label className="flex flex-col gap-1 text-sm"><span>{t("dailyRegister.direction")}</span><select className="h-10 rounded-md border border-input bg-background px-3" value={direction} onChange={(event) => setDirection(event.target.value as "in" | "out")}><option value="in">{t("dailyRegister.cashInOption")}</option><option value="out">{t("dailyRegister.cashOutOption")}</option></select></label>
                        <label className="flex flex-col gap-1 text-sm"><span>{t("dailyRegister.category")}</span><Input required maxLength={80} value={category} onChange={(event) => setCategory(event.target.value)} /></label>
                        <label className="flex flex-col gap-1 text-sm"><span>{t("dailyRegister.amount")}</span><Input type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
                        <label className="flex flex-col gap-1 text-sm"><span>{t("dailyRegister.movementDescription")}</span><Input required maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
                        <Button className="w-full" disabled={addEntry.isPending}>{t("dailyRegister.saveMovement")}</Button>
                      </form>
                    </CardContent>
                  </Card>
                  <Card className="min-w-0">
                    <CardHeader className="px-4 sm:px-6"><CardTitle className="text-base">{t("dailyRegister.closeRegister")}</CardTitle></CardHeader>
                    <CardContent className="px-4 sm:px-6">
                      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); closeRegister.mutate(); }}>
                        <label className="flex flex-col gap-1 text-sm"><span>{t("dailyRegister.closingCash")}</span><Input type="number" min="0" step="0.01" required value={countedCash} onChange={(event) => setCountedCash(event.target.value)} /></label>
                        <label className="flex flex-col gap-1 text-sm"><span>{t("dailyRegister.closeNotes")}</span><Textarea maxLength={1000} value={closeNotes} onChange={(event) => setCloseNotes(event.target.value)} /></label>
                        <Button className="w-full" variant="outline" disabled={closeRegister.isPending}>{t("dailyRegister.closeRegister")}</Button>
                      </form>
                    </CardContent>
                  </Card>
                </div>
              ) : null}
            </div>
          )}

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <Card className="min-w-0">
              <CardHeader className="px-4 sm:px-6"><CardTitle className="text-base sm:text-lg">{t("dailyRegister.salesByMethod")}</CardTitle></CardHeader>
              <CardContent className="space-y-3 px-4 sm:px-6">
                {data.salesByMethod.length ? data.salesByMethod.map((row) => <div key={row.paymentMethod} className="flex justify-between gap-3 border-b pb-2 text-sm last:border-0"><span className="break-words capitalize">{row.paymentMethod.replaceAll("_", " ")}</span><span className="shrink-0 font-medium tabular-nums">{formatMoney(row.total)}</span></div>) : <p className="text-sm text-muted-foreground">—</p>}
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader className="px-4 sm:px-6"><CardTitle className="text-base sm:text-lg">{t("dailyRegister.movements")}</CardTitle></CardHeader>
              <CardContent className="space-y-3 px-4 sm:px-6">
                {data.entries.length ? data.entries.map((entry) => <div key={entry.id} className="flex min-w-0 items-start justify-between gap-3 border-b pb-3 last:border-0">
                  <div className="flex min-w-0 items-start gap-2">
                    {entry.direction === "in" ? <ArrowDownLeft className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}
                    <div className="min-w-0"><p className="break-words text-sm font-medium">{entry.category}</p><p className="break-words text-xs text-muted-foreground">{entry.description}</p></div>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">{entry.direction === "out" ? "−" : "+"}{formatMoney(entry.amount)}</p>
                </div>) : <p className="text-sm text-muted-foreground">{t("dailyRegister.noMovements")}</p>}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
