"use client";

import { useEffect, useMemo, useState } from "react";
import { getListProductsQueryKey, getListSupplierReturnsQueryKey, getListSuppliersQueryKey, useCreateSupplier, useListProducts, useListSuppliers, useListSupplierReturns } from "@barakah/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useForm } from "react-hook-form";
import { useAppLocale } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format, parseISO } from "date-fns";
import { Truck, Undo2, Building2, Search, Plus, Pencil, Trash2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatMoney } from "@/lib/format";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api-error";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PaginationControls } from "@/components/pagination-controls";

export function Suppliers() {
  const [searchTerm, setSearchTerm] = useState("");
  const [supplierPage, setSupplierPage] = useState(1);
  const [returnPage, setReturnPage] = useState(1);
  const pageSize = 25;
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isReturnOpen, setIsReturnOpen] = useState(false);
  const [ledgerSupplier, setLedgerSupplier] = useState<{ id: number; name: string; totalBalance: number } | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const [returnProductId, setReturnProductId] = useState<string>("none");
  const [isSavingReturn, setIsSavingReturn] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState<{
    id: number;
    name: string;
    contactEmail?: string | null;
    phone?: string | null;
    nicNumber?: string | null;
    address?: string | null;
    totalBalance?: number;
  } | null>(null);
  const createSupplier = useCreateSupplier();
  const { data: allProducts } = useListProducts();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { t } = useAppLocale();

  const { data: suppliers, isLoading: suppliersLoading, error: suppliersError } = useListSuppliers();
  const { data: returns, isLoading: returnsLoading, error: returnsError } = useListSupplierReturns();

  const { data: ledgerData, isLoading: ledgerLoading } = useQuery<{
    supplier: { id: number; name: string; totalBalance: number };
    entries: { id: number; type: string; amount: number; paymentMethod: string; notes: string | null; createdAt: string }[];
  }>({
    queryKey: ["supplierLedger", ledgerSupplier?.id],
    enabled: Boolean(ledgerSupplier?.id),
    queryFn: () => apiRequest(`/api/suppliers/${ledgerSupplier!.id}/ledger`),
  });

  const handleRecordPayment = async () => {
    const amount = Number(paymentAmount);
    if (!ledgerSupplier || !Number.isFinite(amount) || amount <= 0) return;
    setIsPaying(true);
    try {
      await apiRequest(`/api/suppliers/${ledgerSupplier.id}/payments`, {
        method: "POST",
        body: JSON.stringify({ amount, paymentMethod, notes: paymentNotes.trim() || undefined }),
      });
      await queryClient.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["supplierLedger", ledgerSupplier.id] });
      toast({ title: t("suppliers.paymentRecorded") });
      setPaymentAmount("");
      setPaymentNotes("");
    } catch (error) {
      toast({ title: t("suppliers.paymentFailed"), description: getApiErrorMessage(error), variant: "destructive" });
    } finally {
      setIsPaying(false);
    }
  };

  const supplierSchema = useMemo(() => z.object({
    name: z.string().min(2, "Supplier name is required"),
    companyName: z.string().optional().or(z.literal("")),
    contactEmail: z.string().email("Invalid email").optional().or(z.literal("")),
    phone: z.string().optional().or(z.literal("")),
    nicNumber: z.string().optional().or(z.literal("")),
    address: z.string().optional().or(z.literal("")),
    totalBalance: z.coerce.number().min(0).optional(),
  }), []);

  type SupplierFormValues = z.infer<typeof supplierSchema>;

  const form = useForm({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: "",
      companyName: "",
      contactEmail: "",
      phone: "",
      nicNumber: "",
      address: "",
      totalBalance: 0,
    },
  });

  const editForm = useForm({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: "",
      companyName: "",
      contactEmail: "",
      phone: "",
      nicNumber: "",
      address: "",
      totalBalance: 0,
    },
  });

  const returnSchema = useMemo(() => z.object({
    supplierId: z.coerce.number().min(1, "Supplier is required"),
    productName: z.string().min(2, "Product name is required"),
    quantity: z.coerce.number().positive("Quantity must be positive").default(1),
    amount: z.coerce.number().min(0, "Amount must be positive"),
    dueDate: z.string().optional().or(z.literal("")),
  }), []);

  type ReturnFormValues = z.infer<typeof returnSchema>;

  const returnForm = useForm({
    resolver: zodResolver(returnSchema),
    defaultValues: {
      supplierId: 0,
      productName: "",
      quantity: 1,
      amount: 0,
      dueDate: "",
    },
  });

  useEffect(() => {
    if (!isEditOpen || !selectedSupplier) {
      return;
    }

    editForm.reset({
      name: selectedSupplier.name,
      companyName: (selectedSupplier as any).companyName ?? "",
      contactEmail: selectedSupplier.contactEmail ?? "",
      phone: (selectedSupplier as any).phone ?? "",
      nicNumber: (selectedSupplier as any).nicNumber ?? "",
      address: (selectedSupplier as any).address ?? "",
      totalBalance: (selectedSupplier as any).totalBalance ?? 0,
    });
  }, [editForm, isEditOpen, selectedSupplier]);

  useEffect(() => {
    if (!isReturnOpen || !selectedSupplier) {
      return;
    }

    returnForm.reset({
      supplierId: selectedSupplier.id,
      productName: "",
      quantity: 1,
      amount: 0,
      dueDate: "",
    });
  }, [isReturnOpen, returnForm, selectedSupplier]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await createSupplier.mutateAsync({
        data: {
          name: values.name,
          companyName: values.companyName || undefined,
          contactEmail: values.contactEmail || undefined,
          phone: values.phone || undefined,
          nicNumber: values.nicNumber || undefined,
          address: values.address || undefined,
          totalBalance: values.totalBalance || undefined,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getListSupplierReturnsQueryKey() });
      toast({
        title: t("suppliers.supplierAdded"),
        description: t("suppliers.supplierSaved").replace("{name}", values.name),
      });
      form.reset();
      setIsAddOpen(false);
    } catch (error) {
      toast({
        title: t("suppliers.unableToSaveSupplier"),
        description: getApiErrorMessage(error, t("suppliers.verifyFields")),
        variant: "destructive",
      });
    }
  });

  const handleEditSupplier = editForm.handleSubmit(async (values) => {
    if (!selectedSupplier) {
      return;
    }

    try {
      await apiRequest(`/api/suppliers/${selectedSupplier.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: values.name,
          companyName: values.companyName || null,
          contactEmail: values.contactEmail || null,
          phone: values.phone || null,
          nicNumber: values.nicNumber || null,
          address: values.address || null,
          totalBalance: values.totalBalance,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
      toast({
        title: t("suppliers.supplierUpdated"),
        description: t("suppliers.supplierUpdatedMsg").replace("{name}", values.name),
      });
      setIsEditOpen(false);
      setSelectedSupplier(null);
    } catch (error) {
      toast({
        title: t("suppliers.unableToUpdateSupplier"),
        description: getApiErrorMessage(error, t("suppliers.checkDetails")),
        variant: "destructive",
      });
    } finally {
      setIsSavingReturn(false);
    }
  });

  const handleCreateReturn = returnForm.handleSubmit(async (values) => {
    setIsSavingReturn(true);
    try {
      const productId = returnProductId !== "none" ? Number(returnProductId) : null;
      await apiRequest("/api/supplier-returns", {
        method: "POST",
        body: JSON.stringify({
          supplierId: values.supplierId,
          productId,
          productName: values.productName,
          quantity: values.quantity,
          amount: values.amount,
          dueDate: values.dueDate || null,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: getListSupplierReturnsQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["productsPage"] });
      toast({
        title: t("suppliers.returnLogged"),
        description: t("suppliers.returnRecorded"),
      });
      setIsReturnOpen(false);
      setSelectedSupplier(null);
      setReturnProductId("none");
      returnForm.reset();
    } catch (error) {
      toast({
        title: t("suppliers.unableToLogReturn"),
        description: getApiErrorMessage(error, t("suppliers.reviewForm")),
        variant: "destructive",
      });
    }
  });

  const handleDeleteSupplier = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      await apiRequest(`/api/suppliers/${deleteTarget.id}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getListSupplierReturnsQueryKey() });
      toast({
        title: t("suppliers.supplierDeleted"),
        description: t("suppliers.supplierRemoved").replace("{name}", deleteTarget.name),
      });
      setDeleteTarget(null);
    } catch (error) {
      toast({
        title: t("suppliers.unableToDeleteSupplier"),
        description: getApiErrorMessage(error, t("suppliers.couldNotRemove")),
        variant: "destructive",
      });
    }
  };

  const filteredSuppliers = suppliers?.filter(s =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const visibleSuppliers = (filteredSuppliers ?? []).slice((supplierPage - 1) * pageSize, supplierPage * pageSize);
  const visibleReturns = (returns ?? []).slice((returnPage - 1) * pageSize, returnPage * pageSize);
  useEffect(() => setSupplierPage(1), [searchTerm]);
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil((filteredSuppliers ?? []).length / pageSize));
    if (supplierPage > lastPage) setSupplierPage(lastPage);
  }, [filteredSuppliers?.length, supplierPage]);
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil((returns ?? []).length / pageSize));
    if (returnPage > lastPage) setReturnPage(lastPage);
  }, [returns?.length, returnPage]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("suppliers.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("suppliers.description")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-card">
          <CardContent className="pt-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("suppliers.activeSuppliers")}</p>
                {suppliersLoading ? <Skeleton className="h-8 w-24 mt-1" /> : (
                  <h3 className="text-3xl font-bold mt-1 text-primary">{suppliers?.length || 0}</h3>
                )}
              </div>
              <div className="p-3 bg-primary/10 text-primary rounded-lg">
                <Building2 className="w-6 h-6" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("suppliers.totalPendingReturns")}</p>
                {returnsLoading ? <Skeleton className="h-8 w-32 mt-1" /> : (
                  <h3 className="text-3xl font-bold mt-1">
                    {formatMoney((returns ?? []).filter(r => r.status === 'pending').reduce((sum, r) => sum + r.amount, 0))}
                  </h3>
                )}
                {returnsError ? <p className="text-xs text-destructive mt-2">{t("suppliers.returnTotalsUnavailable")}</p> : null}
              </div>
              <div className="p-3 bg-amber-500/10 text-amber-500 rounded-lg">
                <Undo2 className="w-6 h-6" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-130">
          <DialogHeader>
            <DialogTitle>{t("suppliers.editSupplier")}</DialogTitle>
            <DialogDescription>
              {t("suppliers.editSupplierDescription")}
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={handleEditSupplier} className="space-y-4 pt-4">
              <FormField
                control={editForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("suppliers.supplierName")}</FormLabel>
                    <FormControl>
                      <Input placeholder="Ali Traders" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="companyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Alibaba Group" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="contactEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("suppliers.contactEmail")}</FormLabel>
                    <FormControl>
                      <Input placeholder="vendor@example.com" type="email" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={editForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("suppliers.phoneOptional")}</FormLabel>
                      <FormControl>
                        <Input placeholder="03xx-xxxxxxx" {...field} value={field.value ?? ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="nicNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("suppliers.nicOptional")}</FormLabel>
                      <FormControl>
                        <Input placeholder="xxxxx-xxxxxxx-x" {...field} value={field.value ?? ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={editForm.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("suppliers.addressOptional")}</FormLabel>
                    <FormControl>
                      <Input placeholder="Street, City" {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={editForm.control}
                name="totalBalance"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("suppliers.openingBalanceOptional")}</FormLabel>
                    <FormControl>
                      <Input type="number" min="0" step="0.01" placeholder="0.00" {...field} value={field.value as number} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full">
                {t("suppliers.saveSupplier")}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isReturnOpen} onOpenChange={setIsReturnOpen}>
        <DialogContent className="sm:max-w-130">
          <DialogHeader>
            <DialogTitle>{t("suppliers.logSupplierReturn")}</DialogTitle>
            <DialogDescription>
              {t("suppliers.logReturnDescription")}
            </DialogDescription>
          </DialogHeader>
          <Form {...returnForm}>
            <form onSubmit={handleCreateReturn} className="space-y-4 pt-4">
              <FormField
                control={returnForm.control}
                name="supplierId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("suppliers.supplier")}</FormLabel>
                    <Select
                      value={String(field.value || "")}
                      onValueChange={(value) => field.onChange(Number(value))}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a supplier" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {(suppliers ?? []).map((supplier) => (
                          <SelectItem key={supplier.id} value={String(supplier.id)}>
                            {supplier.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="space-y-2">
                <FormLabel>{t("suppliers.linkedProduct")}</FormLabel>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={returnProductId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setReturnProductId(val);
                    if (val !== "none") {
                      const p = (allProducts ?? []).find((item) => String(item.id) === val);
                      if (p) returnForm.setValue("productName", p.name);
                    }
                  }}
                >
                  <option value="none">{t("suppliers.noLinkedProduct")}</option>
                  {(allProducts ?? []).map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name} ({p.stockLevel})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-[1fr_100px] gap-4">
                <FormField
                  control={returnForm.control}
                  name="productName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("suppliers.productName")}</FormLabel>
                      <FormControl>
                        <Input placeholder="Returned product name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={returnForm.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("suppliers.quantityReturned")}</FormLabel>
                      <FormControl>
                        <Input type="number" min="0" step="1" placeholder="1" {...field} value={field.value as number} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={returnForm.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("suppliers.expectedAmountPkr")}</FormLabel>
                      <FormControl>
                        <Input type="number" min="0" step="0.01" placeholder="0.00" {...field} value={field.value as number} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={returnForm.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("suppliers.dueDate")}</FormLabel>
                      <FormControl>
                        <Input type="date" placeholder={t("suppliers.dueDate")} {...field} value={field.value ?? ""} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <Button type="submit" className="w-full" disabled={isSavingReturn}>
                {isSavingReturn ? t("inventory.saving") : t("suppliers.saveReturn")}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("suppliers.deleteSupplierTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("suppliers.deleteSupplierDescription").replace("{name}", deleteTarget?.name ?? "this supplier")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSupplier}>{t("inventory.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Tabs defaultValue="suppliers" className="w-full">
        <TabsList className="grid w-full grid-cols-2 bg-muted/50 p-1">
          <TabsTrigger value="suppliers" className="data-[state=active]:bg-background data-[state=active]:text-foreground">
            <Truck className="w-4 h-4 mr-2" /> {t("suppliers.suppliersList")}
          </TabsTrigger>
          <TabsTrigger value="returns" className="data-[state=active]:bg-background data-[state=active]:text-foreground">
            <Undo2 className="w-4 h-4 mr-2" /> {t("suppliers.returnLedger")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="suppliers" className="mt-4">
          <Card>
            <CardHeader className="pb-3 border-b border-border/50 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-lg">{t("suppliers.registeredSuppliers")}</CardTitle>
              <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
                <div className="relative w-full min-w-0 sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={t("suppliers.searchSupplier")}
                    className="pl-9 bg-muted/50 border-none h-9"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" className="h-9 w-full sm:w-auto">
                      <Plus className="w-4 h-4 mr-1" /> {t("suppliers.addSupplier")}
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-130">
                    <DialogHeader>
                      <DialogTitle>{t("suppliers.addNewSupplier")}</DialogTitle>
                      <DialogDescription>
                        {t("suppliers.addSupplierDescription")}
                      </DialogDescription>
                    </DialogHeader>
                    <Form {...form}>
                      <form onSubmit={onSubmit} className="space-y-4 pt-4">
                        <FormField
                          control={form.control}
                          name="name"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t("suppliers.supplierName")}</FormLabel>
                              <FormControl>
                                <Input placeholder="Ali Traders" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="companyName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Company Name</FormLabel>
                              <FormControl>
                                <Input placeholder="Alibaba Group" {...field} value={field.value ?? ""} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="contactEmail"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t("suppliers.contactEmail")}</FormLabel>
                              <FormControl>
                                <Input placeholder="vendor@example.com" type="email" {...field} value={field.value ?? ""} />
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
                                <FormLabel>{t("suppliers.phoneOptional")}</FormLabel>
                                <FormControl>
                                  <Input placeholder="03xx-xxxxxxx" {...field} value={field.value ?? ""} />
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
                                <FormLabel>{t("suppliers.nicOptional")}</FormLabel>
                                <FormControl>
                                  <Input placeholder="xxxxx-xxxxxxx-x" {...field} value={field.value ?? ""} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        <FormField
                          control={form.control}
                          name="address"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t("suppliers.addressOptional")}</FormLabel>
                              <FormControl>
                                <Input placeholder="Street, City" {...field} value={field.value ?? ""} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="totalBalance"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t("suppliers.openingBalanceOptional")}</FormLabel>
                              <FormControl>
                                <Input type="number" min="0" step="0.01" placeholder="0.00" {...field} value={field.value as number} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <Button type="submit" className="w-full" disabled={createSupplier.isPending}>
                          {createSupplier.isPending ? t("inventory.saving") : t("suppliers.saveSupplier")}
                        </Button>
                      </form>
                    </Form>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {suppliersLoading ? (
                <div className="p-6 space-y-4">
                  {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : (
                <>
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead>{t("suppliers.supplierName")}</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>{t("suppliers.contactEmail")}</TableHead>
                      <TableHead>{t("suppliers.joinedDate")}</TableHead>
                      <TableHead className="text-right">{t("suppliers.outstandingBalance")}</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleSuppliers.map((supplier) => (
                      <TableRow key={supplier.id} className="hover:bg-muted/20">
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-muted-foreground" />
                            {supplier.name}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{(supplier as any).companyName || "N/A"}</TableCell>
                        <TableCell className="text-muted-foreground">{supplier.contactEmail || "N/A"}</TableCell>
                        <TableCell className="text-sm">{format(parseISO(supplier.createdAt), 'MMM d, yyyy')}</TableCell>
                        <TableCell className={`text-right font-medium ${supplier.totalBalance > 0 ? "text-destructive" : ""}`}>
                          {formatMoney(supplier.totalBalance)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setLedgerSupplier({ id: supplier.id, name: supplier.name, totalBalance: supplier.totalBalance });
                                setPaymentAmount("");
                                setPaymentNotes("");
                              }}
                            >
                              {t("suppliers.ledger")}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedSupplier(supplier);
                                setIsEditOpen(true);
                              }}
                            >
                              <Pencil className="mr-1 h-4 w-4" /> {t("suppliers.manage")}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setDeleteTarget({ id: supplier.id, name: supplier.name })}
                            >
                              <Trash2 className="mr-1 h-4 w-4" /> Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                    {(filteredSuppliers ?? []).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          {suppliersError ? t("suppliers.suppliersUnavailable") : t("suppliers.noSuppliersFound").replace("{search}", searchTerm)}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                <PaginationControls page={supplierPage} pageSize={pageSize} total={(filteredSuppliers ?? []).length} onPageChange={setSupplierPage} />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="returns" className="mt-4">
          <Card>
            <CardHeader className="pb-3 border-b border-border/50 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">{t("suppliers.returnLedger")}</CardTitle>
                <CardDescription>{t("suppliers.returnLedgerDescription")}</CardDescription>
              </div>
              <Button size="sm" variant="outline" className="h-9" onClick={() => setIsReturnOpen(true)}>
                <Plus className="w-4 h-4 mr-1" /> {t("suppliers.logReturn")}
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {returnsLoading ? (
                <div className="p-6 space-y-4">
                  {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : (
                <>
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead>{t("suppliers.dateLogged")}</TableHead>
                      <TableHead>{t("suppliers.supplier")}</TableHead>
                      <TableHead>{t("suppliers.productReturned")}</TableHead>
                      <TableHead className="text-right">{t("suppliers.quantityReturned")}</TableHead>
                      <TableHead className="text-right">{t("suppliers.amountExpected")}</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>{t("suppliers.dueDate")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleReturns.map((ret) => (
                      <TableRow key={ret.id} className="hover:bg-muted/20">
                        <TableCell className="text-sm text-muted-foreground">{format(parseISO(ret.createdAt), 'MMM d, yyyy')}</TableCell>
                        <TableCell className="font-medium">{ret.supplierName}</TableCell>
                        <TableCell>{ret.productName}</TableCell>
                        <TableCell className="text-right">{ret.quantity}</TableCell>
                        <TableCell className="text-right font-medium">{formatMoney(ret.amount)}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              ret.status === 'completed' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                                ret.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' :
                                  'bg-destructive/10 text-destructive border-destructive/20'
                            }
                          >
                            {ret.status.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          {ret.dueDate ? format(parseISO(ret.dueDate), 'MMM d, yyyy') : "N/A"}
                        </TableCell>
                      </TableRow>
                    ))}
                    {(returns ?? []).length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                          {returnsError ? t("suppliers.returnsUnavailable") : t("suppliers.noReturns")}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                <PaginationControls page={returnPage} pageSize={pageSize} total={(returns ?? []).length} onPageChange={setReturnPage} />
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(ledgerSupplier)} onOpenChange={(open) => !open && setLedgerSupplier(null)}>
        <DialogContent className="sm:max-w-140">
          <DialogHeader>
            <DialogTitle>{ledgerSupplier?.name} — {t("suppliers.ledger")}</DialogTitle>
            <DialogDescription>
              {t("suppliers.currentBalance")}: {formatMoney(ledgerData?.supplier.totalBalance ?? ledgerSupplier?.totalBalance ?? 0)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_130px_1fr_auto]">
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder={t("suppliers.paymentAmount")}
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="cash">{t("bills.payCash")}</option>
                <option value="bank_transfer">{t("bills.payBank")}</option>
              </select>
              <Input
                placeholder={t("suppliers.paymentNotes")}
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
              />
              <Button disabled={isPaying || !(Number(paymentAmount) > 0)} onClick={handleRecordPayment}>
                {isPaying ? t("inventory.saving") : t("suppliers.pay")}
              </Button>
            </div>
            <div className="max-h-72 overflow-y-auto rounded-md border">
              {ledgerLoading ? (
                <div className="p-4 text-sm text-muted-foreground">{t("suppliers.loadingLedger")}</div>
              ) : (ledgerData?.entries ?? []).length === 0 ? (
                <div className="p-4 text-sm text-muted-foreground">{t("suppliers.noLedgerEntries")}</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("bills.billDate")}</TableHead>
                      <TableHead>{t("suppliers.entryType")}</TableHead>
                      <TableHead>{t("suppliers.notes")}</TableHead>
                      <TableHead className="text-right">{t("bills.total")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(ledgerData?.entries ?? []).map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="text-xs">{format(parseISO(entry.createdAt), "MMM d, yyyy")}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">{entry.type}</Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{entry.notes || entry.paymentMethod}</TableCell>
                        <TableCell className="text-right font-medium">{formatMoney(entry.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
