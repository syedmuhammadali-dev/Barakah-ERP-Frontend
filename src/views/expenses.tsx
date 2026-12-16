"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search, WalletCards } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useAppLocale } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { PaginationControls } from "@/components/pagination-controls";
import { DateRangeControls, type DateRange } from "@/components/date-range-controls";

type Expense = {
  id: number; title: string; category: string; vendorName: string | null; amount: number; paidAmount: number;
  paymentMethod: string; expenseDate: string; notes: string | null; status: "posted" | "cancelled"; cancelReason: string | null;
};
type ExpenseForm = { title: string; category: string; vendorName: string; amount: string; paidAmount: string; paymentMethod: string; expenseDate: string; notes: string };

function todayInPakistan() { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date()); }
function emptyExpenseForm(): ExpenseForm { return { title: "", category: "", vendorName: "", amount: "", paidAmount: "", paymentMethod: "cash", expenseDate: todayInPakistan(), notes: "" }; }

export function Expenses() {
  const { t } = useAppLocale();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>({ from: "", to: "" });
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [form, setForm] = useState<ExpenseForm>(emptyExpenseForm);
  const [cancelTarget, setCancelTarget] = useState<Expense | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const queryKey = ["expenses"];
  const { data, isLoading, isError } = useQuery({ queryKey, queryFn: () => apiRequest<Expense[]>("/api/expenses") });
  const rows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (data ?? []).filter((expense) =>
      (!dateRange.from || expense.expenseDate >= dateRange.from) &&
      (!dateRange.to || expense.expenseDate <= dateRange.to) &&
      (!term || [expense.title, expense.category, expense.vendorName ?? ""].some((value) => value.toLocaleLowerCase().includes(term))),
    );
  }, [data, dateRange.from, dateRange.to, search]);
  const pageSize = 25;
  const visibleRows = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page]);
  useEffect(() => setPage(1), [search]);
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(rows.length / pageSize));
    if (page > lastPage) setPage(lastPage);
  }, [page, rows.length]);
  const posted = rows.filter((expense) => expense.status === "posted");
  const total = posted.reduce((sum, expense) => sum + expense.amount, 0);
  const paid = posted.reduce((sum, expense) => sum + expense.paidAmount, 0);
  const balance = posted.reduce((sum, expense) => sum + Math.max(0, expense.amount - expense.paidAmount), 0);

  const refresh = async () => queryClient.invalidateQueries({ queryKey });
  const saveExpense = useMutation({
    mutationFn: () => {
      const payload = { ...form, amount: Number(form.amount), paidAmount: form.paidAmount === "" ? Number(form.amount) : Number(form.paidAmount), vendorName: form.vendorName || null, notes: form.notes || null };
      return apiRequest<Expense>(editing ? `/api/expenses/${editing.id}` : "/api/expenses", { method: editing ? "PATCH" : "POST", body: JSON.stringify(payload) });
    },
    onSuccess: async () => { setDialogOpen(false); setEditing(null); setForm(emptyExpenseForm()); await refresh(); },
    onError: () => toast({ title: t("expenses.saveFailed"), variant: "destructive" }),
  });
  const cancelExpense = useMutation({
    mutationFn: () => apiRequest<Expense>(`/api/expenses/${cancelTarget?.id}/cancel`, { method: "POST", body: JSON.stringify({ reason: cancelReason }) }),
    onSuccess: async () => { setCancelTarget(null); setCancelReason(""); await refresh(); },
    onError: () => toast({ title: t("expenses.cancelFailed"), variant: "destructive" }),
  });

  const startAdd = () => { setEditing(null); setForm(emptyExpenseForm()); setDialogOpen(true); };
  const startEdit = (expense: Expense) => {
    setEditing(expense);
    setForm({ title: expense.title, category: expense.category, vendorName: expense.vendorName ?? "", amount: String(expense.amount), paidAmount: String(expense.paidAmount), paymentMethod: expense.paymentMethod, expenseDate: expense.expenseDate, notes: expense.notes ?? "" });
    setDialogOpen(true);
  };
  const updateField = (key: keyof ExpenseForm, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const methodLabel = (method: string) => {
    const labels: Record<string, string> = { cash: t("expenses.paymentCash"), card: t("expenses.paymentCard"), bank_transfer: t("expenses.paymentBank"), jazzcash: t("expenses.paymentJazzCash"), easypaisa: t("expenses.paymentEasyPaisa"), sadapay: t("expenses.paymentSadaPay"), credit: t("expenses.paymentCredit"), other: t("expenses.paymentOther") };
    return labels[method] ?? method;
  };
  const expenseFields = (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="flex min-w-0 flex-col gap-1 text-sm sm:col-span-2"><span>{t("expenses.titleField")}</span><Input required maxLength={160} value={form.title} onChange={(event) => updateField("title", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("expenses.category")}</span><Input required maxLength={80} value={form.category} onChange={(event) => updateField("category", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("expenses.vendor")}</span><Input maxLength={160} value={form.vendorName} onChange={(event) => updateField("vendorName", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("expenses.amount")}</span><Input required type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => updateField("amount", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("expenses.paidAmount")}</span><Input type="number" min="0" step="0.01" value={form.paidAmount} onChange={(event) => updateField("paidAmount", event.target.value)} placeholder={form.amount || "0"} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("expenses.paymentMethod")}</span><select className="h-10 min-w-0 rounded-md border border-input bg-background px-3" value={form.paymentMethod} onChange={(event) => updateField("paymentMethod", event.target.value)}><option value="cash">{t("expenses.paymentCash")}</option><option value="card">{t("expenses.paymentCard")}</option><option value="bank_transfer">{t("expenses.paymentBank")}</option><option value="jazzcash">{t("expenses.paymentJazzCash")}</option><option value="easypaisa">{t("expenses.paymentEasyPaisa")}</option><option value="sadapay">{t("expenses.paymentSadaPay")}</option><option value="credit">{t("expenses.paymentCredit")}</option><option value="other">{t("expenses.paymentOther")}</option></select></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("expenses.date")}</span><Input required type="date" value={form.expenseDate} onChange={(event) => updateField("expenseDate", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm sm:col-span-2"><span>{t("expenses.notes")}</span><Textarea maxLength={2000} value={form.notes} onChange={(event) => updateField("notes", event.target.value)} /></label>
    </div>
  );

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("expenses.title")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("expenses.description")}</p></div>
        <Button className="w-full sm:w-auto" onClick={startAdd}><Plus className="mr-2 h-4 w-4" />{t("expenses.add")}</Button>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
        {[{ label: t("expenses.total"), value: total }, { label: t("expenses.paid"), value: paid }, { label: t("expenses.balance"), value: balance }].map((item) => <Card key={item.label} className="min-w-0"><CardContent className="p-4"><p className="text-sm text-muted-foreground">{item.label}</p><p className="mt-2 break-words text-xl font-bold tabular-nums">{formatMoney(item.value)}</p></CardContent></Card>)}
      </div>

      <Card className="min-w-0">
        <CardHeader className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div><CardTitle className="flex items-center gap-2 text-base sm:text-lg"><WalletCards className="h-5 w-5 text-primary" />{t("expenses.title")}</CardTitle><CardDescription>{data?.length ?? 0} records</CardDescription></div>
          <div className="flex min-w-0 flex-col gap-2 sm:w-auto"><div className="relative min-w-0 sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("priceHistory.search")} /></div><DateRangeControls value={dateRange} onChange={(next) => { setDateRange(next); setPage(1); }} /></div>
        </CardHeader>
        <CardContent className="min-w-0 px-3 sm:px-6">
          {isLoading ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div> : null}
          {isError ? <p className="py-8 text-center text-sm text-destructive">{t("expenses.loadFailed")}</p> : null}
          {!isLoading && !isError && rows.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">{t("expenses.empty")}</p> : null}
          {!isLoading && !isError && rows.length > 0 ? <>
            <div className="space-y-3 sm:hidden">
              {visibleRows.map((expense) => <article key={expense.id} className="min-w-0 rounded-lg border p-3">
                <div className="flex min-w-0 items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-medium">{expense.title}</p><p className="mt-1 break-words text-xs text-muted-foreground">{expense.category}{expense.vendorName ? ` · ${expense.vendorName}` : ""}</p></div><Badge variant={expense.status === "posted" ? "outline" : "secondary"}>{expense.status === "posted" ? t("expenses.posted") : t("expenses.cancelled")}</Badge></div>
                <div className="mt-3 grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 text-sm"><div className="min-w-0"><p className="text-xs text-muted-foreground">{t("expenses.amount")}</p><p className="break-words font-semibold">{formatMoney(expense.amount)}</p></div><div className="min-w-0"><p className="text-xs text-muted-foreground">{t("expenses.balance")}</p><p className="break-words">{formatMoney(Math.max(0, expense.amount - expense.paidAmount))}</p></div><div className="min-w-0"><p className="text-xs text-muted-foreground">{t("expenses.date")}</p><p>{expense.expenseDate}</p></div><div className="min-w-0"><p className="text-xs text-muted-foreground">{t("expenses.paymentMethod")}</p><p className="break-words">{methodLabel(expense.paymentMethod)}</p></div></div>
                {expense.status === "posted" ? <div className="mt-3 flex flex-wrap justify-end gap-2"><Button size="sm" variant="outline" onClick={() => startEdit(expense)}><Pencil className="mr-1 h-3.5 w-3.5" />{t("expenses.edit")}</Button><Button size="sm" variant="ghost" onClick={() => setCancelTarget(expense)}>{t("expenses.cancel")}</Button></div> : null}
              </article>)}
            </div>
            <div className="hidden sm:block"><Table><TableHeader><TableRow><TableHead>{t("expenses.titleField")}</TableHead><TableHead>{t("expenses.category")}</TableHead><TableHead>{t("expenses.date")}</TableHead><TableHead>{t("expenses.amount")}</TableHead><TableHead>{t("expenses.paid")}</TableHead><TableHead>{t("expenses.balance")}</TableHead><TableHead>{t("expenses.status")}</TableHead><TableHead /></TableRow></TableHeader><TableBody>{visibleRows.map((expense) => <TableRow key={expense.id}><TableCell className="font-medium">{expense.title}<div className="text-xs text-muted-foreground">{expense.vendorName}</div></TableCell><TableCell>{expense.category}</TableCell><TableCell className="whitespace-nowrap">{expense.expenseDate}</TableCell><TableCell>{formatMoney(expense.amount)}</TableCell><TableCell>{formatMoney(expense.paidAmount)}</TableCell><TableCell>{formatMoney(Math.max(0, expense.amount - expense.paidAmount))}</TableCell><TableCell><Badge variant={expense.status === "posted" ? "outline" : "secondary"}>{expense.status === "posted" ? t("expenses.posted") : t("expenses.cancelled")}</Badge></TableCell><TableCell>{expense.status === "posted" ? <div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => startEdit(expense)} aria-label={t("expenses.edit")}><Pencil className="h-4 w-4" /></Button><Button size="sm" variant="ghost" onClick={() => setCancelTarget(expense)}>{t("expenses.cancel")}</Button></div> : null}</TableCell></TableRow>)}</TableBody></Table></div>
            <PaginationControls page={page} pageSize={pageSize} total={rows.length} onPageChange={setPage} />
          </> : null}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-160"><DialogHeader><DialogTitle>{editing ? t("expenses.edit") : t("expenses.add")}</DialogTitle><DialogDescription>{t("expenses.description")}</DialogDescription></DialogHeader>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); saveExpense.mutate(); }}>{expenseFields}<Button className="w-full" disabled={saveExpense.isPending}>{t("expenses.save")}</Button></form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => { if (!open) { setCancelTarget(null); setCancelReason(""); } }}>
        <DialogContent><DialogHeader><DialogTitle>{t("expenses.cancel")}</DialogTitle><DialogDescription>{cancelTarget?.title}</DialogDescription></DialogHeader>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); cancelExpense.mutate(); }}><label className="flex flex-col gap-1 text-sm"><span>{t("expenses.cancelReason")}</span><Textarea required minLength={3} maxLength={500} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} /></label><Button className="w-full" variant="destructive" disabled={cancelExpense.isPending}>{t("expenses.confirmCancel")}</Button></form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
