"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Search, Trash2, UserRound, Wrench } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api-error";
import { useToast } from "@/hooks/use-toast";
import { useAppLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { PaginationControls } from "@/components/pagination-controls";

type Mechanic = { id: number; name: string; phone: string | null; notes: string | null; status: "active" | "inactive" };
type FormState = { name: string; phone: string; notes: string };
const emptyForm: FormState = { name: "", phone: "", notes: "" };

export function Mechanics() {
  const { t } = useAppLocale();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Mechanic | null>(null);
  const [deleting, setDeleting] = useState<Mechanic | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const { data: mechanics = [], isLoading, isError } = useQuery({
    queryKey: ["mechanics"], queryFn: () => apiRequest<Mechanic[]>("/api/mechanics"),
  });
  const filtered = useMemo(() => mechanics.filter((item) =>
    (statusFilter === "all" || item.status === statusFilter) &&
    `${item.name} ${item.phone ?? ""}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())),
  [mechanics, search, statusFilter]);
  const pageSize = 10;
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [search, statusFilter]);
  useEffect(() => { if (page > Math.max(1, Math.ceil(filtered.length / pageSize))) setPage(1); }, [filtered.length, page]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (item: Mechanic) => { setEditing(item); setForm({ name: item.name, phone: item.phone ?? "", notes: item.notes ?? "" }); setOpen(true); };
  const refresh = async () => queryClient.invalidateQueries({ queryKey: ["mechanics"] });
  const save = async () => {
    if (form.name.trim().length < 2) { toast({ title: t("mechanics.nameRequired"), variant: "destructive" }); return; }
    setSaving(true);
    try {
      await apiRequest(editing ? `/api/mechanics/${editing.id}` : "/api/mechanics", {
        method: editing ? "PATCH" : "POST", body: JSON.stringify({ name: form.name.trim(), phone: form.phone.trim() || null, notes: form.notes.trim() || null }),
      });
      await refresh(); setOpen(false);
      toast({ title: editing ? t("mechanics.updated") : t("mechanics.added") });
    } catch (error) { toast({ title: t("mechanics.saveFailed"), description: getApiErrorMessage(error, t("mechanics.tryAgain")), variant: "destructive" }); }
    finally { setSaving(false); }
  };
  const setStatus = async (item: Mechanic) => {
    try { await apiRequest(`/api/mechanics/${item.id}`, { method: "PATCH", body: JSON.stringify({ status: item.status === "active" ? "inactive" : "active" }) }); await refresh(); }
    catch (error) { toast({ title: t("mechanics.updateFailed"), description: getApiErrorMessage(error, t("mechanics.tryAgain")), variant: "destructive" }); }
  };
  const remove = async () => {
    if (!deleting) return;
    try { await apiRequest(`/api/mechanics/${deleting.id}`, { method: "DELETE" }); await refresh(); toast({ title: t("mechanics.deleted") }); }
    catch (error) { toast({ title: t("mechanics.deleteFailed"), description: getApiErrorMessage(error, t("mechanics.tryAgain")), variant: "destructive" }); }
    finally { setDeleting(null); }
  };

  return <div className="mx-auto w-full max-w-7xl space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h1 className="text-2xl font-bold tracking-tight">{t("mechanics.title")}</h1><p className="mt-1 text-sm text-muted-foreground">{t("mechanics.description")}</p></div>
      <Button onClick={openCreate} className="gap-2"><Plus className="h-4 w-4" />{t("mechanics.add")}</Button>
    </div>
    <Card><CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="relative w-full sm:max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" placeholder={t("mechanics.search")} value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("mechanics.filterStatus")}>
        {(["all", "active", "inactive"] as const).map((status) => <Button key={status} size="sm" variant={statusFilter === status ? "default" : "outline"} onClick={() => setStatusFilter(status)}>{t(`mechanics.${status}`)}</Button>)}
      </div>
    </CardContent></Card>
    <Card className="overflow-hidden"><CardContent className="p-0">
      {isLoading ? <div className="space-y-3 p-5"><Skeleton className="h-10 w-full"/><Skeleton className="h-10 w-full"/><Skeleton className="h-10 w-full"/></div> : isError ? <p className="p-6 text-sm text-destructive">{t("mechanics.loadFailed")}</p> : filtered.length === 0 ? <div className="p-10 text-center text-sm text-muted-foreground"><Wrench className="mx-auto mb-3 h-8 w-8"/>{t("mechanics.empty")}</div> : <>
        <div className="hidden overflow-x-auto md:block"><Table><TableHeader><TableRow><TableHead>{t("mechanics.name")}</TableHead><TableHead>{t("mechanics.phone")}</TableHead><TableHead>{t("mechanics.status")}</TableHead><TableHead className="text-right">{t("mechanics.actions")}</TableHead></TableRow></TableHeader><TableBody>{visible.map((item) => <TableRow key={item.id}><TableCell className="font-medium">{item.name}</TableCell><TableCell>{item.phone || "—"}</TableCell><TableCell><Badge variant={item.status === "active" ? "default" : "secondary"}>{t(`mechanics.${item.status}`)}</Badge></TableCell><TableCell><div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => void setStatus(item)}>{item.status === "active" ? t("mechanics.deactivate") : t("mechanics.activate")}</Button><Button size="icon" variant="ghost" aria-label={t("mechanics.edit")} onClick={() => openEdit(item)}><Pencil className="h-4 w-4"/></Button><Button size="icon" variant="ghost" aria-label={t("mechanics.delete")} onClick={() => setDeleting(item)}><Trash2 className="h-4 w-4 text-destructive"/></Button></div></TableCell></TableRow>)}</TableBody></Table></div>
        <div className="space-y-3 p-3 md:hidden">{visible.map((item) => <article key={item.id} className="rounded-lg border p-3"><div className="flex items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><UserRound className="h-4 w-4 shrink-0 text-muted-foreground"/><div className="min-w-0"><p className="truncate font-medium">{item.name}</p><p className="truncate text-sm text-muted-foreground">{item.phone || "—"}</p></div></div><Badge variant={item.status === "active" ? "default" : "secondary"}>{t(`mechanics.${item.status}`)}</Badge></div><div className="mt-3 flex flex-wrap justify-end gap-2"><Button size="sm" variant="outline" onClick={() => void setStatus(item)}>{item.status === "active" ? t("mechanics.deactivate") : t("mechanics.activate")}</Button><Button size="sm" variant="outline" onClick={() => openEdit(item)}><Pencil className="mr-1 h-3.5 w-3.5"/>{t("mechanics.edit")}</Button><Button size="sm" variant="ghost" onClick={() => setDeleting(item)}><Trash2 className="mr-1 h-3.5 w-3.5 text-destructive"/>{t("mechanics.delete")}</Button></div></article>)}</div>
        <PaginationControls page={page} pageSize={pageSize} total={filtered.length} onPageChange={setPage}/>
      </>}
    </CardContent></Card>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-w-lg"><DialogHeader><DialogTitle>{editing ? t("mechanics.edit") : t("mechanics.add")}</DialogTitle><DialogDescription>{t("mechanics.formDescription")}</DialogDescription></DialogHeader><div className="space-y-4"><label className="block space-y-1.5 text-sm font-medium">{t("mechanics.name")}<Input autoFocus maxLength={160} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></label><label className="block space-y-1.5 text-sm font-medium">{t("mechanics.phone")}<Input type="tel" maxLength={60} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })}/></label><label className="block space-y-1.5 text-sm font-medium">{t("mechanics.notes")}<Textarea maxLength={2000} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })}/></label></div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)}>{t("mechanics.cancel")}</Button><Button disabled={saving} onClick={() => void save()}>{saving ? t("mechanics.saving") : t("mechanics.save")}</Button></DialogFooter></DialogContent></Dialog>
    <AlertDialog open={!!deleting} onOpenChange={(value) => { if (!value) setDeleting(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("mechanics.deleteTitle")}</AlertDialogTitle><AlertDialogDescription>{t("mechanics.deleteDescription").replace("{name}", deleting?.name ?? "")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("mechanics.cancel")}</AlertDialogCancel><AlertDialogAction onClick={() => void remove()}>{t("mechanics.delete")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}
