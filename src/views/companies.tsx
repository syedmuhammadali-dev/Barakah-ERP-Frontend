"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Factory, Mail, MapPin, Pencil, Phone, Plus, Search, Trash2, Globe } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { apiRequest } from "@/lib/api";
import { useAppLocale } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api-error";
import { PaginationControls } from "@/components/pagination-controls";

type Company = { id: number; name: string; contactName: string | null; email: string | null; phone: string | null; website: string | null; address: string | null; notes: string | null; productCount: number };
type CompanyForm = Omit<Company, "id" | "productCount">;
const emptyForm: CompanyForm = { name: "", contactName: "", email: "", phone: "", website: "", address: "", notes: "" };

export function Companies() {
  const { t } = useAppLocale();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState<CompanyForm>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<Company | null>(null);
  const queryKey = ["companies"];
  const { data, isLoading, isError } = useQuery({ queryKey, queryFn: () => apiRequest<Company[]>("/api/companies") });
  const rows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (data ?? []).filter((company) => [company.name, company.contactName ?? "", company.phone ?? "", company.email ?? ""].some((value) => value.toLocaleLowerCase().includes(term)));
  }, [data, search]);
  const pageSize = 6;
  const visibleRows = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page]);
  useEffect(() => setPage(1), [search]);
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(rows.length / pageSize));
    if (page > lastPage) setPage(lastPage);
  }, [page, rows.length]);
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: ["listProducts"] }),
    ]);
  };
  const saveCompany = useMutation({
    mutationFn: () => apiRequest<Company>(editing ? `/api/companies/${editing.id}` : "/api/companies", {
      method: editing ? "PATCH" : "POST",
      body: JSON.stringify({ ...form, contactName: form.contactName || null, email: form.email || null, phone: form.phone || null, website: form.website || null, address: form.address || null, notes: form.notes || null }),
    }),
    onSuccess: async () => { setDialogOpen(false); setEditing(null); setForm(emptyForm); await refresh(); },
    onError: (error) => toast({ title: t("companies.saveFailed"), description: getApiErrorMessage(error), variant: "destructive" }),
  });
  const deleteCompany = useMutation({
    mutationFn: () => apiRequest(`/api/companies/${deleteTarget?.id}`, { method: "DELETE" }),
    onSuccess: async () => { setDeleteTarget(null); await refresh(); },
    onError: (error) => toast({ title: t("companies.deleteFailed"), description: getApiErrorMessage(error), variant: "destructive" }),
  });
  const beginAdd = () => { setEditing(null); setForm(emptyForm); setDialogOpen(true); };
  const beginEdit = (company: Company) => {
    setEditing(company);
    setForm({ name: company.name, contactName: company.contactName ?? "", email: company.email ?? "", phone: company.phone ?? "", website: company.website ?? "", address: company.address ?? "", notes: company.notes ?? "" });
    setDialogOpen(true);
  };
  const updateField = (key: keyof CompanyForm, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const contactFields = (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="flex min-w-0 flex-col gap-1 text-sm sm:col-span-2"><span>{t("companies.name")}</span><Input required minLength={2} maxLength={160} value={form.name} onChange={(event) => updateField("name", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("companies.contact")}</span><Input maxLength={160} value={form.contactName ?? ""} onChange={(event) => updateField("contactName", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("companies.phone")}</span><Input maxLength={60} value={form.phone ?? ""} onChange={(event) => updateField("phone", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("companies.email")}</span><Input type="email" value={form.email ?? ""} onChange={(event) => updateField("email", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm"><span>{t("companies.website")}</span><Input type="url" placeholder="https://" value={form.website ?? ""} onChange={(event) => updateField("website", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm sm:col-span-2"><span>{t("companies.address")}</span><Input maxLength={500} value={form.address ?? ""} onChange={(event) => updateField("address", event.target.value)} /></label>
      <label className="flex min-w-0 flex-col gap-1 text-sm sm:col-span-2"><span>{t("companies.notes")}</span><Textarea maxLength={2000} value={form.notes ?? ""} onChange={(event) => updateField("notes", event.target.value)} /></label>
    </div>
  );

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("companies.title")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("companies.description")}</p></div>
        <Button className="w-full sm:w-auto" onClick={beginAdd}><Plus className="mr-2 h-4 w-4" />{t("companies.add")}</Button>
      </div>

      <Card className="min-w-0">
        <CardHeader className="flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div><CardTitle className="flex items-center gap-2 text-base sm:text-lg"><Factory className="h-5 w-5 text-primary" />{t("companies.title")}</CardTitle><CardDescription>{data?.length ?? 0} records</CardDescription></div>
          <div className="relative min-w-0 sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("companies.search")} /></div>
        </CardHeader>
        <CardContent className="min-w-0 px-3 sm:px-6">
          {isLoading ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-40" />)}</div> : null}
          {isError ? <p className="py-8 text-center text-sm text-destructive">{t("companies.loadFailed")}</p> : null}
          {!isLoading && !isError && !rows.length ? <p className="py-8 text-center text-sm text-muted-foreground">{t("companies.empty")}</p> : null}
          {!isLoading && !isError && rows.length ? <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleRows.map((company) => <article key={company.id} className="min-w-0 rounded-xl border p-4">
              <div className="flex min-w-0 items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3"><div className="rounded-lg bg-primary/10 p-2 text-primary"><Building2 className="h-5 w-5" /></div><div className="min-w-0"><h2 className="break-words font-semibold">{company.name}</h2>{company.contactName ? <p className="break-words text-sm text-muted-foreground">{company.contactName}</p> : null}</div></div><Badge variant="secondary" className="shrink-0">{company.productCount} {t("companies.products")}</Badge></div>
              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                {company.phone ? <p className="flex min-w-0 items-center gap-2 break-all"><Phone className="h-4 w-4 shrink-0" />{company.phone}</p> : null}
                {company.email ? <p className="flex min-w-0 items-center gap-2 break-all"><Mail className="h-4 w-4 shrink-0" />{company.email}</p> : null}
                {company.website ? <p className="flex min-w-0 items-center gap-2 break-all"><Globe className="h-4 w-4 shrink-0" />{company.website}</p> : null}
                {company.address ? <p className="flex min-w-0 items-start gap-2 break-words"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{company.address}</p> : null}
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t pt-3"><Button size="sm" variant="outline" onClick={() => beginEdit(company)}><Pencil className="mr-1 h-3.5 w-3.5" />{t("companies.edit")}</Button><Button size="sm" variant="ghost" disabled={company.productCount > 0} title={company.productCount > 0 ? t("companies.linkedDelete") : undefined} onClick={() => setDeleteTarget(company)}><Trash2 className="mr-1 h-3.5 w-3.5" />{t("companies.delete")}</Button></div>
            </article>)}
          </div> : null}
          {!isLoading && !isError ? <PaginationControls page={page} pageSize={pageSize} total={rows.length} onPageChange={setPage} /> : null}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-160"><DialogHeader><DialogTitle>{editing ? t("companies.edit") : t("companies.add")}</DialogTitle><DialogDescription>{t("companies.description")}</DialogDescription></DialogHeader>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); saveCompany.mutate(); }}>{contactFields}<Button className="w-full" disabled={saveCompany.isPending}>{t("companies.save")}</Button></form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("companies.delete")}</AlertDialogTitle><AlertDialogDescription>{deleteTarget?.name}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("common.back")}</AlertDialogCancel><AlertDialogAction disabled={deleteCompany.isPending} onClick={(event) => { event.preventDefault(); deleteCompany.mutate(); }}><Trash2 className="mr-2 h-4 w-4" />{t("companies.delete")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
