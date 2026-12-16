"use client";

import { useEffect, useMemo, useState } from "react";
import { getGetDashboardOverviewQueryKey, getListSalesmenQueryKey, useCreateSalesman, useListSalesmen } from "@barakah/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, Plus, Percent, Search, Trophy, Pencil, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ImageUploadField } from "@/components/image-upload-field";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { formatMoney } from "@/lib/format";
import { apiRequest } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api-error";
import { useAppLocale } from "@/lib/i18n";
import { PaginationControls } from "@/components/pagination-controls";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  initials: z.string().min(1, "Initials required").max(3, "Max 3 characters"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  nicNumber: z.string().optional().or(z.literal("")),
  fatherName: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  profileImageUrl: z.string().optional().or(z.literal("")),
  target: z.coerce.number().min(0, "Target must be positive"),
  commissionRate: z.coerce.number().min(0, "Commission rate must be positive").max(100, "Cannot exceed 100%"),
});

type SalesmanFormValues = z.infer<typeof formSchema>;

export function Salesmen() {
  const { t } = useAppLocale();
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedSalesmanId, setSelectedSalesmanId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: salesmen, isLoading, error } = useListSalesmen();
  const createMutation = useCreateSalesman();

  const selectedSalesman = useMemo(
    () => salesmen?.find((salesman) => salesman.id === selectedSalesmanId) ?? null,
    [salesmen, selectedSalesmanId],
  );

  const filteredSalesmen = salesmen?.filter(
    (salesman) =>
      salesman.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      salesman.initials.toLowerCase().includes(searchTerm.toLowerCase()),
  );
  const pageSize = 25;
  const visibleSalesmen = (filteredSalesmen ?? []).slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [searchTerm]);
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil((filteredSalesmen ?? []).length / pageSize));
    if (page > lastPage) setPage(lastPage);
  }, [filteredSalesmen?.length, page]);

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      initials: "",
      email: "",
      phone: "",
      nicNumber: "",
      fatherName: "",
      address: "",
      profileImageUrl: "",
      target: 10000,
      commissionRate: 5,
    },
  });

  useEffect(() => {
    if (!isFormOpen) {
      return;
    }

    if (selectedSalesman) {
      form.reset({
        name: selectedSalesman.name,
        initials: selectedSalesman.initials,
        email: selectedSalesman.email ?? "",
        phone: selectedSalesman.phone ?? "",
        nicNumber: selectedSalesman.nicNumber ?? "",
        fatherName: selectedSalesman.fatherName ?? "",
        address: selectedSalesman.address ?? "",
        profileImageUrl: selectedSalesman.profileImageUrl ?? "",
        target: selectedSalesman.target,
        commissionRate: selectedSalesman.commissionRate,
      });
      return;
    }

    form.reset({
      name: "",
      initials: "",
      email: "",
      phone: "",
      nicNumber: "",
      fatherName: "",
      address: "",
      profileImageUrl: "",
      target: 10000,
      commissionRate: 5,
    });
  }, [form, isFormOpen, selectedSalesman]);

  const openCreateDialog = () => {
    setSelectedSalesmanId(null);
    setIsFormOpen(true);
  };

  const openEditDialog = (salesmanId: number) => {
    setSelectedSalesmanId(salesmanId);
    setIsFormOpen(true);
  };

  const saveSalesman = async (values: SalesmanFormValues) => {
    try {
      if (selectedSalesman) {
        await apiRequest(`/api/salesmen/${selectedSalesman.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: values.name,
            initials: values.initials,
            email: values.email || null,
            phone: values.phone || null,
            nicNumber: values.nicNumber || null,
            fatherName: values.fatherName || null,
            address: values.address || null,
            profileImageUrl: values.profileImageUrl || null,
            target: values.target,
            commissionRate: values.commissionRate,
          }),
        });
        toast({
          title: t("salesmen.salesmanUpdated"),
          description: t("salesmen.salesmanUpdatedDescription").replace("{name}", values.name),
        });
      } else {
        await createMutation.mutateAsync({
          data: {
            name: values.name,
            initials: values.initials,
            email: values.email || undefined,
            phone: values.phone || undefined,
            nicNumber: values.nicNumber || undefined,
            fatherName: values.fatherName || undefined,
            address: values.address || undefined,
            profileImageUrl: values.profileImageUrl || undefined,
            target: values.target,
            commissionRate: values.commissionRate,
          },
        });
        toast({
          title: t("salesmen.salesmanAdded"),
          description: t("salesmen.salesmanAddedDescription").replace("{name}", values.name),
        });
      }

      await queryClient.invalidateQueries({ queryKey: getListSalesmenQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getGetDashboardOverviewQueryKey() });
      setIsFormOpen(false);
      setSelectedSalesmanId(null);
      form.reset();
    } catch (error) {
      toast({
        title: t("salesmen.unableToSaveSalesman"),
        description: getApiErrorMessage(error, t("salesmen.checkDetailsAndRetry")),
        variant: "destructive",
      });
    }
  };

  const handleDeleteSalesman = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      await apiRequest(`/api/salesmen/${deleteTarget.id}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: getListSalesmenQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getGetDashboardOverviewQueryKey() });
      toast({
        title: t("salesmen.salesmanRemoved"),
        description: t("salesmen.salesmanRemovedDescription").replace("{name}", deleteTarget.name),
      });
      setDeleteTarget(null);
    } catch (error) {
      toast({
        title: t("salesmen.unableToRemoveSalesman"),
        description: getApiErrorMessage(error),
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("salesmen.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("salesmen.description")}</p>
        </div>

        <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={openCreateDialog}>
          <Plus className="w-4 h-4 mr-2" /> {t("salesmen.addSalesman")}
        </Button>
      </div>

      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-106.25">
          <DialogHeader>
            <DialogTitle>{selectedSalesman ? t("salesmen.editSalesman") : t("salesmen.addNewSalesman")}</DialogTitle>
            <DialogDescription>
              {selectedSalesman
                ? t("salesmen.editSalesmanDescription")
                : t("salesmen.addSalesmanDescription")}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(saveSalesman)} className="space-y-4 pt-4">
              <div className="grid grid-cols-4 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem className="col-span-3">
                      <FormLabel>{t("salesmen.fullName")}</FormLabel>
                      <FormControl>
                        <Input placeholder="Ahmed Abdullah" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="initials"
                  render={({ field }) => (
                    <FormItem className="col-span-1">
                      <FormLabel>{t("salesmen.initials")}</FormLabel>
                      <FormControl>
                        <Input placeholder="AA" {...field} maxLength={3} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("salesmen.emailOptional")}</FormLabel>
                    <FormControl>
                      <Input placeholder="ahmed@example.com" type="email" {...field} value={field.value || ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="profileImageUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("salesmen.profilePhoto")}</FormLabel>
                    <FormControl>
                      <ImageUploadField
                        folder="profiles"
                        value={field.value || null}
                        onChange={(url) => field.onChange(url ?? "")}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("salesmen.phoneOptional")}</FormLabel>
                      <FormControl>
                        <Input placeholder="03xx-xxxxxxx" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="nicNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("salesmen.nicOptional")}</FormLabel>
                      <FormControl>
                        <Input placeholder="xxxxx-xxxxxxx-x" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="fatherName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("salesmen.fatherNameOptional")}</FormLabel>
                      <FormControl>
                        <Input placeholder="Abdullah Khan" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("salesmen.addressOptional")}</FormLabel>
                      <FormControl>
                        <Input placeholder="Street, City" {...field} value={field.value || ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="target"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("salesmen.monthlyTargetPkr")}</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="10000" {...field} value={field.value as number} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="commissionRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("salesmen.commissionPercent")}</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.1" placeholder="5" {...field} value={field.value as number} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <Button type="submit" className="w-full mt-4" disabled={createMutation.isPending}>
                {createMutation.isPending ? t("inventory.saving") : selectedSalesman ? t("salesmen.updateSalesman") : t("salesmen.saveSalesman")}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("salesmen.deleteSalesmanTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("salesmen.deleteSalesmanDescription").replace("{name}", deleteTarget?.name ?? "this salesman")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSalesman}>{t("inventory.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-primary">{t("salesmen.topPerformer")}</p>
                {isLoading ? (
                  <Skeleton className="h-8 w-32 mt-1" />
                ) : (
                  <h3 className="text-2xl font-bold mt-1 text-foreground">
                    {salesmen && salesmen.length > 0 ? [...salesmen].sort((a, b) => b.totalSales - a.totalSales)[0].name : "N/A"}
                  </h3>
                )}
                {error ? <p className="text-xs text-destructive mt-2">{t("salesmen.salesTeamUnavailable")}</p> : null}
              </div>
              <div className="p-3 bg-primary/20 text-primary rounded-lg">
                <Trophy className="w-5 h-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("salesmen.totalTeamSize")}</p>
                {isLoading ? <Skeleton className="h-8 w-16 mt-1" /> : <h3 className="text-2xl font-bold mt-1">{salesmen?.length || 0} {t("salesmen.members")}</h3>}
              </div>
              <div className="p-3 bg-muted text-muted-foreground rounded-lg">
                <Users className="w-5 h-5" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between">
          <CardTitle>{t("salesmen.directory")}</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("salesmen.searchName")}
              className="pl-9 bg-muted/50 border-none"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : (
            <>
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead>Salesman</TableHead>
                  <TableHead className="text-right">{t("salesmen.monthlyTarget")}</TableHead>
                  <TableHead className="w-50">{t("salesmen.progress")}</TableHead>
                  <TableHead className="text-right">{t("salesmen.commissionRate")}</TableHead>
                  <TableHead className="text-right">{t("salesmen.totalSales")}</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleSalesmen.map((salesman) => {
                  const progress = Math.min(100, (salesman.totalSales / salesman.target) * 100) || 0;
                  return (
                    <TableRow key={salesman.id} className="hover:bg-muted/20">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={salesman.profileImageUrl || undefined} />
                            <AvatarFallback className="bg-secondary text-secondary-foreground font-bold">{salesman.initials}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium">{salesman.name}</div>
                            {salesman.email && <div className="text-xs text-muted-foreground">{salesman.email}</div>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">{formatMoney(salesman.target)}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-muted-foreground">{progress.toFixed(1)}%</span>
                        </div>
                        <Progress
                          value={progress}
                          className={`h-2 ${progress >= 100 ? "bg-primary/20 [&>div]:bg-primary" : "bg-secondary/20 [&>div]:bg-secondary-foreground"}`}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center text-sm font-medium bg-muted px-2 py-1 rounded">
                          {salesman.commissionRate}% <Percent className="w-3 h-3 ml-1 text-muted-foreground" />
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-bold text-primary">{formatMoney(salesman.totalSales)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" className="h-8" onClick={() => openEditDialog(salesman.id)}>
                            <Pencil className="w-4 h-4 mr-1" /> {t("salesmen.edit")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget({ id: salesman.id, name: salesman.name })}
                          >
                            <Trash2 className="w-4 h-4 mr-1" /> {t("inventory.delete")}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {(filteredSalesmen ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      {error ? t("salesmen.salesmenUnavailable") : t("salesmen.noSalesmenFound")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <PaginationControls page={page} pageSize={pageSize} total={(filteredSalesmen ?? []).length} onPageChange={setPage} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
