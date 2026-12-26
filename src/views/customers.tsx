"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatMoney } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { useAppLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PaginationControls } from "@/components/pagination-controls";

type Customer = {
  id: number;
  name: string;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  totalPurchases: number;
  balance: number;
  createdAt: string;
};
type CustomerLedger = {
  customerId: number;
  balance: number;
  entries: {
    id: string;
    type: "credit_sale" | "sale_return" | "receipt" | "refund";
    description: string;
    invoiceId: string | null;
    paymentMethod: string | null;
    amount: number;
    balance: number;
    createdAt: string;
  }[];
};
type FormState = { name: string; contactEmail: string; contactPhone: string; address: string };
const emptyForm: FormState = { name: "", contactEmail: "", contactPhone: "", address: "" };
const paymentMethods = ["cash", "card", "bank_transfer", "jazzcash", "easypaisa", "sadapay", "other"];

export function Customers() {
  const { t } = useAppLocale();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [ledgerCustomer, setLedgerCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [paymentType, setPaymentType] = useState<"receipt" | "refund">("receipt");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  const { data: customers = [], isLoading, isError } = useQuery({
    queryKey: ["customers"],
    queryFn: () => apiRequest<Customer[]>("/api/customers"),
  });
  const {
    data: ledger,
    isLoading: ledgerLoading,
    isError: ledgerError,
  } = useQuery({
    queryKey: ["customer-ledger", ledgerCustomer?.id],
    queryFn: () => apiRequest<CustomerLedger>(`/api/customers/${ledgerCustomer!.id}/ledger`),
    enabled: !!ledgerCustomer,
  });
  const filtered = useMemo(
    () =>
      customers.filter((item) =>
        `${item.name} ${item.contactEmail ?? ""} ${item.contactPhone ?? ""} ${item.address ?? ""}`
          .toLocaleLowerCase()
          .includes(search.trim().toLocaleLowerCase()),
      ),
    [customers, search],
  );
  const pageSize = 10;
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [search]);
  useEffect(() => {
    if (page > Math.max(1, Math.ceil(filtered.length / pageSize))) setPage(1);
  }, [filtered.length, page]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };
  const openEdit = (item: Customer) => {
    setEditing(item);
    setForm({
      name: item.name,
      contactEmail: item.contactEmail ?? "",
      contactPhone: item.contactPhone ?? "",
      address: item.address ?? "",
    });
    setOpen(true);
  };
  const openLedger = (item: Customer) => {
    setPaymentType("receipt");
    setPaymentAmount("");
    setPaymentMethod("cash");
    setPaymentNotes("");
    setLedgerCustomer(item);
  };
  const refresh = async () => queryClient.invalidateQueries({ queryKey: ["customers"] });
  const save = async () => {
    if (form.name.trim().length < 2) {
      toast({ title: t("customers.nameRequired"), variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await apiRequest(editing ? `/api/customers/${editing.id}` : "/api/customers", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          contactEmail: form.contactEmail.trim() || null,
          contactPhone: form.contactPhone.trim() || null,
          address: form.address.trim() || null,
        }),
      });
      await refresh();
      setOpen(false);
      toast({ title: t("customers.saved") });
    } catch (error) {
      toast({
        title: t("customers.saveFailed"),
        description: getApiErrorMessage(error, t("customers.tryAgain")),
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!deleting) return;
    try {
      await apiRequest(`/api/customers/${deleting.id}`, { method: "DELETE" });
      await refresh();
      toast({ title: t("customers.deleted") });
    } catch (error) {
      toast({
        title: t("customers.deleteFailed"),
        description: getApiErrorMessage(error, t("customers.tryAgain")),
        variant: "destructive",
      });
    } finally {
      setDeleting(null);
    }
  };
  const recordPayment = async () => {
    if (!ledgerCustomer) return;
    const amount = Number(paymentAmount);
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6
    ) {
      toast({ title: t("customers.amountRequired"), variant: "destructive" });
      return;
    }
    setSavingPayment(true);
    try {
      await apiRequest(`/api/customers/${ledgerCustomer.id}/payments`, {
        method: "POST",
        body: JSON.stringify({
          type: paymentType,
          amount,
          paymentMethod,
          notes: paymentNotes.trim() || null,
        }),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["customers"] }),
        queryClient.invalidateQueries({ queryKey: ["customer-ledger", ledgerCustomer.id] }),
      ]);
      setPaymentAmount("");
      setPaymentNotes("");
      toast({ title: t("customers.paymentSaved") });
    } catch (error) {
      toast({
        title: t("customers.paymentFailed"),
        description: getApiErrorMessage(error, t("customers.tryAgain")),
        variant: "destructive",
      });
    } finally {
      setSavingPayment(false);
    }
  };
  const balanceLabel = (balance: number) =>
    balance > 0
      ? `${t("customers.due")}: ${formatMoney(balance)}`
      : balance < 0
        ? `${t("customers.customerCredit")}: ${formatMoney(Math.abs(balance))}`
        : formatMoney(0);
  const paymentMethodLabel = (method: string) => {
    const key: Record<string, string> = {
      cash: "sales.paymentCash",
      card: "sales.paymentCard",
      bank_transfer: "sales.paymentBankTransfer",
      jazzcash: "sales.paymentJazzcash",
      easypaisa: "sales.paymentEasypaisa",
      sadapay: "sales.paymentSadapay",
      credit: "sales.paymentCredit",
      other: "sales.paymentOther",
    };
    return key[method] ? t(key[method]) : method;
  };
  const entryDescription = (entry: CustomerLedger["entries"][number]) => {
    if (entry.type === "credit_sale") {
      return `${t("customers.creditSale")} ${entry.invoiceId ?? ""}`;
    }
    if (entry.type === "sale_return") {
      return `${t("customers.saleReturn")} ${entry.invoiceId ?? ""}${entry.description ? ` — ${entry.description}` : ""}`;
    }
    return entry.description || t(entry.type === "receipt" ? "customers.receipt" : "customers.refund");
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("customers.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("customers.description")}</p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="h-4 w-4" />
          {t("customers.add")}
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder={t("customers.search")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <p className="text-sm text-muted-foreground sm:ml-auto">
            {t("customers.count").replace("{count}", String(filtered.length))}
          </p>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : isError ? (
            <p className="p-6 text-sm text-destructive">{t("customers.loadFailed")}</p>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              <Users className="mx-auto mb-3 h-8 w-8" />
              {t("customers.empty")}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("customers.name")}</TableHead>
                      <TableHead>{t("customers.phone")}</TableHead>
                      <TableHead>{t("customers.address")}</TableHead>
                      <TableHead>{t("customers.email")}</TableHead>
                      <TableHead>{t("customers.totalPurchases")}</TableHead>
                      <TableHead>{t("customers.balance")}</TableHead>
                      <TableHead className="text-right">{t("customers.actions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.contactPhone || "—"}</TableCell>
                        <TableCell>{item.address || "—"}</TableCell>
                        <TableCell>{item.contactEmail || "—"}</TableCell>
                        <TableCell className="tabular-nums">{formatMoney(item.totalPurchases)}</TableCell>
                        <TableCell className="tabular-nums">{balanceLabel(item.balance)}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={t("customers.openLedger")}
                              onClick={() => openLedger(item)}
                            >
                              <BookOpen className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={t("customers.edit")}
                              onClick={() => openEdit(item)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={t("customers.delete")}
                              onClick={() => setDeleting(item)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="space-y-3 p-3 md:hidden">
                {visible.map((item) => (
                  <article key={item.id} className="rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{item.name}</p>
                          <p className="truncate text-sm text-muted-foreground">
                            {item.contactPhone || "—"}
                          </p>
                          {item.contactEmail ? <p className="truncate text-xs text-muted-foreground">{item.contactEmail}</p> : null}
                          {item.address ? <p className="truncate text-xs text-muted-foreground">{item.address}</p> : null}
                        </div>
                      </div>
                      <div className="shrink-0 text-right text-sm">
                        <p className="font-semibold tabular-nums">{balanceLabel(item.balance)}</p>
                        <p className="text-muted-foreground">{t("customers.totalPurchases")}: {formatMoney(item.totalPurchases)}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => openLedger(item)}>
                        <BookOpen className="mr-1 h-3.5 w-3.5" />
                        {t("customers.ledger")}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                        <Pencil className="mr-1 h-3.5 w-3.5" />
                        {t("customers.edit")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleting(item)}>
                        <Trash2 className="mr-1 h-3.5 w-3.5 text-destructive" />
                        {t("customers.delete")}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
              <PaginationControls
                page={page}
                pageSize={pageSize}
                total={filtered.length}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? t("customers.edit") : t("customers.add")}</DialogTitle>
            <DialogDescription>{t("customers.formDescription")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <label className="block space-y-1.5 text-sm font-medium">
              {t("customers.name")}
              <Input
                autoFocus
                maxLength={160}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              {t("customers.email")}
              <Input
                type="email"
                maxLength={254}
                value={form.contactEmail}
                onChange={(event) => setForm({ ...form, contactEmail: event.target.value })}
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              {t("customers.phone")}
              <Input
                type="tel"
                maxLength={40}
                value={form.contactPhone}
                onChange={(event) => setForm({ ...form, contactPhone: event.target.value })}
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              {t("customers.address")}
              <Input
                maxLength={500}
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t("customers.cancel")}
            </Button>
            <Button disabled={saving} onClick={() => void save()}>
              {saving ? t("customers.saving") : t("customers.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!ledgerCustomer}
        onOpenChange={(value) => {
          if (!value) setLedgerCustomer(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("customers.ledger")} — {ledgerCustomer?.name}</DialogTitle>
            <DialogDescription>{t("customers.ledgerDescription")}</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border p-4">
            <p className="text-sm text-muted-foreground">{t("customers.currentBalance")}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {ledger ? balanceLabel(ledger.balance) : "—"}
            </p>
          </div>
          <section className="space-y-3 rounded-lg border p-4">
            <h3 className="font-medium">{t("customers.recordPayment")}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">
                {t("customers.paymentType")}
                <Select
                  value={paymentType}
                  onValueChange={(value) => {
                    if (value === "receipt" || value === "refund") setPaymentType(value);
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="receipt">{t("customers.receipt")}</SelectItem>
                    <SelectItem value="refund">{t("customers.refund")}</SelectItem>
                  </SelectContent>
                </Select>
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                {t("customers.amount")}
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                {t("customers.paymentMethod")}
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {paymentMethods.map((method) => (
                      <SelectItem key={method} value={method}>{paymentMethodLabel(method)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                {t("customers.notes")}
                <Input
                  maxLength={500}
                  value={paymentNotes}
                  onChange={(event) => setPaymentNotes(event.target.value)}
                />
              </label>
            </div>
            <div className="flex justify-end">
              <Button disabled={savingPayment} onClick={() => void recordPayment()}>
                {savingPayment ? t("customers.savingPayment") : t("customers.savePayment")}
              </Button>
            </div>
          </section>
          <section className="space-y-3">
            <h3 className="font-medium">{t("customers.statement")}</h3>
            {ledgerLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : ledgerError ? (
              <p className="text-sm text-destructive">{t("customers.ledgerLoadFailed")}</p>
            ) : !ledger?.entries.length ? (
              <p className="rounded-lg border p-4 text-sm text-muted-foreground">{t("customers.noLedgerEntries")}</p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {ledger.entries.map((entry) => (
                  <article key={entry.id} className="flex items-start justify-between gap-3 rounded-lg border p-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium">{entryDescription(entry)}</p>
                      <p className="text-muted-foreground">
                        {new Date(entry.createdAt).toLocaleString()}
                        {entry.paymentMethod ? ` · ${paymentMethodLabel(entry.paymentMethod)}` : ""}
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className={entry.amount > 0 ? "font-medium text-destructive" : "font-medium text-green-700"}>
                        {entry.amount > 0 ? "+" : "−"}{formatMoney(Math.abs(entry.amount))}
                      </p>
                      <p className="text-xs text-muted-foreground">{formatMoney(entry.balance)}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(value) => { if (!value) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("customers.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("customers.deleteDescription").replace("{name}", deleting?.name ?? "")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("customers.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void remove()}>{t("customers.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
