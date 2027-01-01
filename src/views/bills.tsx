"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useDeleteBill,
  useListProducts,
  useListSuppliers,
  getGetInventorySummaryQueryKey,
  getListProductsQueryKey,
  getListSuppliersQueryKey,
} from "@barakah/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useFieldArray, useForm } from "react-hook-form";
import { FileText, Pencil, Plus, Receipt, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/api-error";
import { useAppLocale } from "@/lib/i18n";
import { extractBillItemsFromFile } from "@/lib/bill-ocr";
import { PaginationControls } from "@/components/pagination-controls";
import type { Bill } from "@barakah/api-client-react";
import { DateRangeControls, type DateRange } from "@/components/date-range-controls";

const billItemSchema = z.object({
  productId: z.string().optional(),
  productName: z.string().min(1, "Product name is required"),
  quantity: z.coerce.number().positive("Quantity must be positive"),
  unitPrice: z.coerce.number().min(0, "Price must be positive"),
});

const billFormSchema = z.object({
  billNumber: z.string().optional(),
  supplierId: z.string().optional(),
  supplierName: z.string().min(2, "Supplier name is required"),
  paymentMethod: z.string().optional(),
  paidAmount: z.coerce.number().min(0).optional(),
  billDate: z.string().optional(),
  notes: z.string().optional(),
  total: z.coerce.number().min(0).optional(),
  items: z.array(billItemSchema).min(1, "Add at least one item"),
});

type BillFormValues = z.infer<typeof billFormSchema>;

const emptyItem = { productId: "", productName: "", quantity: 1, unitPrice: 0 };

export function Bills() {
  const { t } = useAppLocale();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingBillId, setEditingBillId] = useState<number | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<"success" | "failed" | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [openProductRow, setOpenProductRow] = useState<number | null>(null);
  const [rowProductSearch, setRowProductSearch] = useState<Record<number, string>>({});
  const [purchasePage, setPurchasePage] = useState(1);
  const purchasePageSize = 25;
  const [dateRange, setDateRange] = useState<DateRange>({ from: "", to: "" });

  const { data: purchaseData, isLoading, error } = useQuery({
    queryKey: ["purchasePage", purchasePage, dateRange.from, dateRange.to],
    queryFn: () => {
      const params = new URLSearchParams({ limit: String(purchasePageSize), offset: String((purchasePage - 1) * purchasePageSize) });
      if (dateRange.from) params.set("from", dateRange.from);
      if (dateRange.to) params.set("to", dateRange.to);
      return apiRequest<{ items: Bill[]; total: number }>(`/api/bills/page?${params}`);
    },
  });
  const bills = purchaseData?.items;
  const editingBill = useMemo(() => bills?.find((b) => b.id === editingBillId) ?? null, [bills, editingBillId]);
  const { data: allProducts } = useListProducts();
  const { data: suppliers } = useListSuppliers();
  const deleteBill = useDeleteBill();
  const [isSavingBill, setIsSavingBill] = useState(false);

  const getFilteredProducts = (query: string) => {
    if (!query.trim()) return (allProducts ?? []).slice(0, 10);
    const q = query.toLowerCase();
    return (allProducts ?? []).filter((p) =>
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.barcode ?? "").toLowerCase().includes(q) ||
      (p.partNumber ?? "").toLowerCase().includes(q) ||
      (p.compatibleModels ?? "").toLowerCase().includes(q),
    ).slice(0, 10);
  };

  const form = useForm({
    resolver: zodResolver(billFormSchema),
    defaultValues: {
      billNumber: "",
      supplierId: "none",
      supplierName: "",
      paymentMethod: "cash",
      paidAmount: 0,
      billDate: "",
      notes: "",
      total: 0,
      items: [emptyItem],
    },
  });

  const { fields: itemFields, append: appendItem, remove: removeItem, replace: replaceItems } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const [isTotalManual, setIsTotalManual] = useState(false);
  const watchedItems = form.watch("items");
  const computedTotal = useMemo(
    () => (watchedItems ?? []).reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0),
    [watchedItems],
  );

  useEffect(() => {
    if (!isTotalManual) {
      form.setValue("total", computedTotal);
    }
  }, [computedTotal, isTotalManual, form]);

  const resetForm = () => {
    form.reset({ billNumber: "", supplierId: "none", supplierName: "", paymentMethod: "cash", paidAmount: 0, billDate: "", notes: "", total: 0, items: [emptyItem] });
    setRowProductSearch({});
    setSourceFileName(null);
    setImageUrl(null);
    setUploadNotice(null);
    setIsTotalManual(false);
  };

  useEffect(() => {
    if (!isAddOpen) return;
    if (editingBill) {
      form.reset({
        billNumber: editingBill.billNumber,
        supplierName: editingBill.supplierName,
        billDate: editingBill.billDate ? editingBill.billDate.slice(0, 10) : "",
        notes: editingBill.notes ?? "",
        total: editingBill.total,
        items: editingBill.items && editingBill.items.length > 0
          ? editingBill.items.map((item) => ({
            productId: item.productId ? String(item.productId) : "",
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          }))
          : [emptyItem],
      });
      setSourceFileName(editingBill.sourceFileName ?? null);
      setImageUrl(editingBill.imageUrl ?? null);
      setIsTotalManual(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAddOpen, editingBill]);

  const openEditDialog = (id: number) => {
    setEditingBillId(id);
    setIsAddOpen(true);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsUploading(true);
    setUploadNotice(null);
    setSourceFileName(file.name);

    void (async () => {
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", "bills");
        const response = await fetch("/api/uploads/image", {
          method: "POST",
          credentials: "include",
          body: formData,
        });
        const data = await response.json().catch(() => null);
        if (response.ok) {
          setImageUrl(data.url as string);
        }
      } catch {
        // Non-fatal: the bill can still be saved without a Drive photo copy.
      }
    })();

    try {
      const extracted = await extractBillItemsFromFile(file);
      if (extracted.length > 0) {
        replaceItems(extracted.map((item) => {
          const normalizedName = item.productName.trim().toLowerCase();
          const match = (allProducts ?? []).find(
            (p) => p.name.trim().toLowerCase() === normalizedName,
          );
          return {
            productId: match ? String(match.id) : "",
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          };
        }));
        setUploadNotice("success");
      } else {
        setUploadNotice("failed");
      }
    } catch (error) {
      setUploadNotice("failed");
      toast({
        title: t("bills.extractionFailed"),
        description: getApiErrorMessage(error, t("bills.checkForm")),
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const payloadItems = values.items.map((item) => ({
      productId: item.productId ? Number(item.productId) : undefined,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    }));

    try {
      if (editingBill) {
        setIsSavingEdit(true);
        await apiRequest(`/api/bills/${editingBill.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            billNumber: values.billNumber || undefined,
            supplierName: values.supplierName,
            billDate: values.billDate ? new Date(values.billDate).toISOString() : undefined,
            notes: values.notes || null,
            imageUrl: imageUrl ?? null,
            total: values.total,
            items: payloadItems,
          }),
        });
        toast({
          title: t("bills.billUpdated"),
          description: t("bills.billSaved").replace("{name}", values.supplierName),
        });
      } else {
        setIsSavingBill(true);
        try {
          const parsedSupplierId = values.supplierId && values.supplierId !== "none" ? Number(values.supplierId) : null;
          const paymentMethod = values.paymentMethod || "cash";
          const paidAmount =
            paymentMethod === "credit"
              ? Math.max(0, Number(values.paidAmount) || 0)
              : undefined;
          await apiRequest("/api/bills", {
            method: "POST",
            body: JSON.stringify({
              billNumber: values.billNumber || undefined,
              supplierId: parsedSupplierId,
              supplierName: values.supplierName,
              paymentMethod,
              paidAmount,
              billDate: values.billDate ? new Date(values.billDate).toISOString() : undefined,
              notes: values.notes || undefined,
              total: values.total,
              sourceFileName: sourceFileName ?? undefined,
              imageUrl: imageUrl ?? undefined,
              items: payloadItems,
            }),
          });
        } finally {
          setIsSavingBill(false);
        }
        toast({
          title: t("bills.billRecorded"),
          description: t("bills.billSaved").replace("{name}", values.supplierName),
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["purchasePage"] });
      await queryClient.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["productsPage"] });
      await queryClient.invalidateQueries({ queryKey: getGetInventorySummaryQueryKey() });
      resetForm();
      setEditingBillId(null);
      setIsAddOpen(false);
    } catch (error) {
      toast({
        title: editingBill ? t("bills.unableToUpdateBill") : t("bills.unableToSaveBill"),
        description: getApiErrorMessage(error, t("bills.checkForm")),
        variant: "destructive",
      });
    } finally {
      setIsSavingEdit(false);
    }
  });

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteBill.mutateAsync({ id: deleteTarget.id });
      await queryClient.invalidateQueries({ queryKey: ["purchasePage"] });
      setDeleteTarget(null);
    } catch (error) {
      toast({ title: t("bills.unableToSaveBill"), description: getApiErrorMessage(error), variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("bills.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("bills.description")}</p>
        </div>
        <Dialog
          open={isAddOpen}
          onOpenChange={(open) => {
            setIsAddOpen(open);
            if (!open) {
              resetForm();
              setEditingBillId(null);
            }
          }}
        >
          <DialogTrigger asChild>
            <Button
              className="bg-primary text-primary-foreground hover:bg-primary/90"
              onClick={() => setEditingBillId(null)}
            >
              <Plus className="w-4 h-4 mr-2" /> {t("bills.addBill")}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-140 max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingBill ? t("bills.editBill") : t("bills.addNewBill")}</DialogTitle>
              <DialogDescription>{editingBill ? t("bills.editBillDescription") : t("bills.addBillDescription")}</DialogDescription>
            </DialogHeader>

            <div className="space-y-2 pt-2">
              <label
                htmlFor="bill-upload"
                className="flex items-center justify-center gap-2 border border-dashed border-border rounded-md py-4 cursor-pointer hover:bg-accent transition-colors text-sm"
              >
                <Upload className="w-4 h-4" />
                {isUploading ? t("bills.processingUpload") : t("bills.uploadBill")}
              </label>
              <input
                id="bill-upload"
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                disabled={isUploading}
                onChange={handleFileUpload}
              />
              <p className="text-xs text-muted-foreground">{t("bills.uploadBillHint")}</p>
              {uploadNotice === "success" && (
                <p className="text-xs text-primary">{t("bills.extractedItemsNotice")}</p>
              )}
              {uploadNotice === "failed" && (
                <p className="text-xs text-destructive">{t("bills.extractionFailed")}</p>
              )}
              {imageUrl ? (
                <a href={imageUrl} target="_blank" rel="noopener noreferrer" className="block text-xs text-primary hover:underline">
                  {t("bills.viewPhoto")}
                </a>
              ) : null}
            </div>

            <Form {...form}>
              <form onSubmit={onSubmit} className="space-y-4 pt-2">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FormField control={form.control} name="supplierId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("bills.linkedSupplier")}</FormLabel>
                      <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={field.value ?? "none"}
                        onChange={(e) => {
                          const val = e.target.value;
                          field.onChange(val);
                          if (val !== "none") {
                            const s = (suppliers ?? []).find((item) => String(item.id) === val);
                            if (s) form.setValue("supplierName", s.name);
                          }
                        }}
                      >
                        <option value="none">{t("bills.noLinkedSupplier")}</option>
                        {(suppliers ?? []).map((s) => (
                          <option key={s.id} value={String(s.id)}>{s.name}</option>
                        ))}
                      </select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="supplierName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("bills.supplierName")}</FormLabel>
                      <FormControl><Input placeholder={t("bills.supplierNamePlaceholder")} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <FormField control={form.control} name="billNumber" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("bills.billNumber")}</FormLabel>
                      <FormControl><Input placeholder={t("bills.billNumberPlaceholder")} {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="paymentMethod" render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t("bills.paymentMethod")}</FormLabel>
                      <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={field.value ?? "cash"}
                        onChange={field.onChange}
                      >
                        <option value="cash">{t("bills.payCash")}</option>
                        <option value="bank_transfer">{t("bills.payBank")}</option>
                        <option value="credit">{t("bills.payCredit")}</option>
                      </select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  {form.watch("paymentMethod") === "credit" ? (
                    <FormField control={form.control} name="paidAmount" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("bills.paidAmount")}</FormLabel>
                        <FormControl><Input type="number" min="0" step="0.01" {...field} value={field.value as number} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  ) : null}
                </div>

                <FormField control={form.control} name="billDate" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("bills.billDate")}</FormLabel>
                    <FormControl><Input type="date" placeholder={t("bills.billDate")} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <div className="space-y-3">
                  <p className="text-sm font-medium leading-none">{t("sales.productItem")}</p>
                  <div className="hidden grid-cols-[minmax(0,1fr)_70px_110px_auto] gap-2 px-0.5 text-xs text-muted-foreground sm:grid">
                    <span>{t("bills.productName")}</span>
                    <span>{t("bills.quantity")}</span>
                    <span>{t("bills.unitPrice")}</span>
                    <span />
                  </div>
                  {itemFields.map((itemField, index) => {
                    const query = rowProductSearch[index] ?? form.getValues(`items.${index}.productName`) ?? "";
                    const options = openProductRow === index ? getFilteredProducts(query) : [];
                    return (
                      <div key={itemField.id} className="relative grid min-w-0 grid-cols-[minmax(0,1fr)_48px_68px_28px] items-start gap-1 sm:grid-cols-[minmax(0,1fr)_70px_110px_auto] sm:gap-2">
                        <FormField
                          control={form.control}
                          name={`items.${index}.productName`}
                          render={({ field }) => (
                            <FormItem className="relative">
                              <FormControl>
                                <Input
                                  placeholder={t("sales.searchProductOrCustom")}
                                  {...field}
                                  onChange={(e) => {
                                    field.onChange(e.target.value);
                                    setRowProductSearch((prev) => ({ ...prev, [index]: e.target.value }));
                                    form.setValue(`items.${index}.productId`, "");
                                    setOpenProductRow(index);
                                  }}
                                  onFocus={() => setOpenProductRow(index)}
                                  onBlur={() => setTimeout(() => setOpenProductRow((cur) => (cur === index ? null : cur)), 200)}
                                />
                              </FormControl>
                              {options.length > 0 && (
                                <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-card border border-border rounded-md shadow-lg max-h-48 overflow-y-auto">
                                  {options.map((p) => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      className="w-full text-left px-3 py-2 text-sm hover:bg-accent transition-colors"
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        field.onChange(p.name);
                                        form.setValue(`items.${index}.productId`, String(p.id));
                                        setRowProductSearch((prev) => ({ ...prev, [index]: p.name }));
                                        setOpenProductRow(null);
                                      }}
                                    >
                                      <span className="font-medium">{p.name}</span>
                                      <span className="text-muted-foreground ml-2 text-xs">{p.sku}</span>
                                    </button>
                                  ))}
                                </div>
                              )}
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`items.${index}.quantity`}
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <Input type="number" min="0" step="1" placeholder={t("sales.itemQuantity")} {...field} value={field.value as number} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`items.${index}.unitPrice`}
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <Input type="number" min="0" step="0.01" placeholder={t("sales.itemUnitPrice")} {...field} value={field.value as number} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-9 w-9 p-0 text-destructive"
                          disabled={itemFields.length === 1}
                          onClick={() => removeItem(index)}
                        >
                          <span className="sr-only">{t("sales.removeItem")}</span>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => appendItem(emptyItem)}
                  >
                    <Plus className="h-4 w-4 mr-1" /> {t("sales.addItem")}
                  </Button>
                </div>

                <FormField control={form.control} name="notes" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("bills.notes")}</FormLabel>
                    <FormControl><Input placeholder={t("bills.notesPlaceholder")} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />

                <FormField control={form.control} name="total" render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-4 py-3 gap-4">
                      <FormLabel className="text-sm font-medium shrink-0">{t("bills.total")}</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          className="text-right text-lg font-bold h-9 max-w-40"
                          {...field}
                          value={field.value as number}
                          onChange={(e) => {
                            setIsTotalManual(true);
                            field.onChange(e.target.valueAsNumber || 0);
                          }}
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )} />

                <Button type="submit" className="w-full" disabled={isSavingBill || isSavingEdit}>
                  {(isSavingBill || isSavingEdit) ? t("bills.saving") : t("bills.saveBill")}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("bills.deleteBillTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("bills.deleteBillDescription").replace("{name}", deleteTarget?.name ?? "")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("bills.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>{t("bills.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Card>
        <CardHeader className="pb-3 border-b border-border/50">
          <div className="flex min-w-0 flex-col gap-3">
            <CardTitle className="flex items-center gap-2"><Receipt className="w-5 h-5 text-primary" /> {t("bills.title")}</CardTitle>
            <DateRangeControls value={dateRange} onChange={(next) => { setDateRange(next); setPurchasePage(1); }} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : (
            <>
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead>{t("bills.billNumber")}</TableHead>
                  <TableHead>{t("bills.supplierName")}</TableHead>
                  <TableHead>{t("bills.billDate")}</TableHead>
                  <TableHead>{t("bills.sourceFile")}</TableHead>
                  <TableHead className="text-right">{t("bills.total")}</TableHead>
                  <TableHead className="text-right">{t("bills.delete")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(bills ?? []).map((bill) => (
                  <TableRow
                    key={bill.id}
                    className="hover:bg-muted/20 cursor-pointer"
                    onClick={() => openEditDialog(bill.id)}
                  >
                    <TableCell className="font-mono text-xs">{bill.billNumber}</TableCell>
                    <TableCell>{bill.supplierName}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(parseISO(bill.billDate), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      {bill.sourceFileName ? (
                        <Badge variant="outline" className="text-xs gap-1">
                          <FileText className="w-3 h-3" /> {bill.sourceFileName}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                      {bill.imageUrl ? (
                        <a
                          href={bill.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="ml-2 text-xs text-primary hover:underline"
                        >
                          {t("bills.viewPhoto")}
                        </a>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right font-medium">{formatMoney(bill.total)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          title={t("bills.editBill")}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditDialog(bill.id);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget({ id: bill.id, name: bill.billNumber });
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!isLoading && (bills ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      {error ? t("bills.billsUnavailable") : t("bills.noBills")}
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
            <PaginationControls page={purchasePage} pageSize={purchasePageSize} total={purchaseData?.total ?? 0} onPageChange={setPurchasePage} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
