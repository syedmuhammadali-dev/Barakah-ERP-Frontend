"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getGetSalesSummaryQueryKey,
  getListSalesQueryKey,
  useCreateSale,
  useUpdateSale,
  useGetSalesSummary,
  useListSales,
  useListSalesmen,
  useListProducts,
  useGetBusinessProfile,
  type Sale,
} from "@barakah/api-client-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useFieldArray, useForm } from "react-hook-form";
import { Banknote, CreditCard, Download, Eye, Pencil, Plus, Search, ShieldCheck, ShoppingCart, Trash2, Undo2, Wallet } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatMoney, formatPercent } from "@/lib/format";
import { useAppLocale } from "@/lib/i18n";
import { PaginationControls } from "@/components/pagination-controls";
import { DateRangeControls, type DateRange } from "@/components/date-range-controls";
import { generateBillPdf, type BillData } from "@/lib/bill-pdf";
import { InvoicePreviewDialog } from "@/components/invoice-preview-dialog";

const PAYMENT_METHODS = [
  "cash",
  "card",
  "bank_transfer",
  "jazzcash",
  "easypaisa",
  "sadapay",
  "credit",
  "other",
] as const;

const saleItemSchema = z.object({
  productId: z.string().optional(),
  productName: z.string().min(1, "Product name is required"),
  quantity: z.coerce.number().positive("Quantity must be positive"),
  unitPrice: z.coerce.number().min(0, "Price must be positive"),
});

const saleFormSchema = z.object({
  invoiceId: z.string().optional().default(""),
  saleDate: z.string().optional().default(""),
  customerId: z.string().optional().default(""),
  customerName: z.string().optional().default(""),
  customerPhone: z.string().optional().default(""),
  salesmanId: z.string().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  discount: z.coerce.number().min(0).default(0),
  total: z.coerce.number().min(0).optional(),
  items: z.array(saleItemSchema).min(1, "Add at least one item"),
});

type SaleFormValues = z.infer<typeof saleFormSchema>;

type CustomerOption = {
  id: number;
  name: string;
  contactEmail: string | null;
  contactPhone?: string | null;
  totalPurchases: number;
};

export function Sales() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [salesPage, setSalesPage] = useState(1);
  const [dateRange, setDateRange] = useState<DateRange>({ from: "", to: "" });
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [previewBill, setPreviewBill] = useState<BillData | null>(null);
  const [returnTarget, setReturnTarget] = useState<Sale | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [refundMethod, setRefundMethod] = useState("cash");
  const [returnQuantities, setReturnQuantities] = useState<Record<number, number>>({});
  const [isReturning, setIsReturning] = useState(false);

  const { data: returnableData } = useQuery<{
    saleId: number;
    remainingAmount: number;
    items: {
      saleItemId: number;
      productName: string;
      quantity: number;
      returnedQuantity: number;
      remainingQuantity: number;
      unitPrice: number;
    }[];
  }>({
    queryKey: ["saleReturns", returnTarget?.id],
    enabled: Boolean(returnTarget?.id),
    queryFn: () => apiRequest(`/api/sales/${returnTarget!.id}/returns`),
  });

  useEffect(() => {
    if (!returnableData) return;
    const defaults: Record<number, number> = {};
    for (const item of returnableData.items) {
      defaults[item.saleItemId] = item.remainingQuantity;
    }
    setReturnQuantities(defaults);
  }, [returnableData]);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createSale = useCreateSale();
  const updateSale = useUpdateSale();
  const { data: salesmen } = useListSalesmen();
  const { data: allProducts } = useListProducts();
  const { data: customers } = useQuery({
    queryKey: ["customers"],
    queryFn: () => apiRequest<CustomerOption[]>("/api/customers"),
  });
  const { data: businessProfile } = useGetBusinessProfile({ query: { queryKey: ["businessProfile"], retry: false } });
  const { t } = useAppLocale();

  const { data: summary, isLoading: summaryLoading, error: summaryError } =
    useGetSalesSummary();

  const handleSaleReturn = async () => {
    if (!returnTarget || !returnReason.trim()) return;
    const selectedItems = (returnableData?.items ?? [])
      .map((item) => ({
        saleItemId: item.saleItemId,
        quantity: Number(returnQuantities[item.saleItemId] ?? 0),
      }))
      .filter((item) => item.quantity > 0);
    if ((returnableData?.items.length ?? 0) > 0 && selectedItems.length === 0) {
      toast({ title: t("sales.returnFailed"), description: t("sales.selectReturnItem"), variant: "destructive" });
      return;
    }
    setIsReturning(true);
    try {
      await apiRequest(`/api/sales/${returnTarget.id}/return`, {
        method: "POST",
        body: JSON.stringify({
          reason: returnReason.trim(),
          refundMethod,
          ...(selectedItems.length > 0 ? { items: selectedItems } : {}),
        }),
      });
      await queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getGetSalesSummaryQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      await queryClient.invalidateQueries({ queryKey: ["saleReturns", returnTarget.id] });
      toast({ title: t("sales.returnRecorded") });
      setReturnTarget(null); setReturnReason(""); setReturnQuantities({});
    } catch (error) {
      toast({ title: t("sales.returnFailed"), description: getApiErrorMessage(error), variant: "destructive" });
    } finally { setIsReturning(false); }
  };
  const {
    data: sales,
    isLoading: salesLoading,
    error: salesError,
  } = useListSales({
    status: statusFilter !== "all" ? statusFilter : undefined,
  });

  const filteredSales = useMemo(() => {
    const normalized = searchTerm.trim().toLowerCase();
    if (!normalized) {
      return sales ?? [];
    }
    return (sales ?? []).filter((sale) =>
      [
        sale.invoiceId,
        sale.customerName,
        sale.customerPhone ?? "",
        sale.salesmanName ?? "",
        sale.paymentMethod,
        sale.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    );
  }, [sales, searchTerm]);
  const dateFilteredSales = useMemo(() => filteredSales.filter((sale) => {
    const saleDay = sale.saleDate.slice(0, 10);
    return (!dateRange.from || saleDay >= dateRange.from) && (!dateRange.to || saleDay <= dateRange.to);
  }), [filteredSales, dateRange.from, dateRange.to]);
  const salesPageSize = 25;
  const visibleSales = useMemo(() => dateFilteredSales.slice((salesPage - 1) * salesPageSize, salesPage * salesPageSize), [dateFilteredSales, salesPage]);
  useEffect(() => setSalesPage(1), [searchTerm, statusFilter, dateRange.from, dateRange.to]);
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(dateFilteredSales.length / salesPageSize));
    if (salesPage > lastPage) setSalesPage(lastPage);
  }, [dateFilteredSales.length, salesPage]);

  const [openProductRow, setOpenProductRow] = useState<number | null>(null);
  const [rowProductSearch, setRowProductSearch] = useState<Record<number, string>>({});

  const getFilteredProducts = (query: string) => {
    if (!query.trim()) return (allProducts ?? []).slice(0, 10);
    const q = query.toLowerCase();
    return (allProducts ?? []).filter((p) => {
      const attrs = (p.attributes ?? {}) as Record<string, unknown>;
      const partNumber = p.partNumber ?? (typeof attrs.partNumber === "string" ? attrs.partNumber : "");
      const compatibleModels = p.compatibleModels ?? (typeof attrs.compatibleModels === "string" ? attrs.compatibleModels : "");
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q) ||
        partNumber.toLowerCase().includes(q) ||
        compatibleModels.toLowerCase().includes(q)
      );
    }).slice(0, 10);
  };

  const defaultFormValues: SaleFormValues = {
    invoiceId: "",
    saleDate: "",
    customerId: "",
    customerName: "",
    customerPhone: "",
    salesmanId: "none",
    paymentMethod: "cash",
    discount: 0,
    total: 0,
    items: [{ productId: "", productName: "", quantity: 1, unitPrice: 0 }],
  };

  const form = useForm({
    resolver: zodResolver(saleFormSchema),
    defaultValues: defaultFormValues,
  });

  const { fields: itemFields, append: appendItem, remove: removeItem } = useFieldArray({
    control: form.control,
    name: "items",
  });

  const [isTotalManual, setIsTotalManual] = useState(false);
  const watchedItems = form.watch("items");
  const watchedDiscount = form.watch("discount");
  const computedTotal = useMemo(() => {
    const itemsTotal = (watchedItems ?? []).reduce(
      (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
      0,
    );
    return Math.max(0, itemsTotal - (Number(watchedDiscount) || 0));
  }, [watchedItems, watchedDiscount]);

  useEffect(() => {
    if (!isTotalManual) {
      form.setValue("total", computedTotal);
    }
  }, [computedTotal, isTotalManual, form]);

  useEffect(() => {
    if (!isAddOpen) return;
    if (editingSale) {
      form.reset({
        customerId: editingSale.customerId ? String(editingSale.customerId) : "",
        customerName: editingSale.customerName,
        customerPhone: editingSale.customerPhone ?? "",
        salesmanId: editingSale.salesmanId ? String(editingSale.salesmanId) : "none",
        paymentMethod: editingSale.paymentMethod,
        discount: editingSale.discount,
        // The API stores total inclusive of generic tax, while the edit form
        // accepts a pre-tax total and lets the backend recalculate tax.
        total: editingSale.items && editingSale.items.length > 0
          ? Math.max(0, editingSale.items.reduce((sum: number, item: NonNullable<Sale["items"]>[number]) => sum + Number(item.quantity) * Number(item.unitPrice), 0) - Number(editingSale.discount || 0))
          : editingSale.total,
        items: editingSale.items && editingSale.items.length > 0
          ? editingSale.items.map((item: NonNullable<Sale["items"]>[number]) => ({
            productId: item.productId ? String(item.productId) : "",
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          }))
          : [{ productId: "", productName: editingSale.productName ?? "", quantity: 1, unitPrice: editingSale.total }],
      });
      setIsTotalManual(true);
    } else {
      form.reset(defaultFormValues);
      setIsTotalManual(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAddOpen, editingSale, form]);

  const handleExportCsv = () => {
    const rows = [
      [t("sales.invoiceId"), "Date", t("sales.customer"), t("sales.salesman"), t("sales.payment"), t("sales.total"), t("sales.status")],
      ...filteredSales.map((sale) => [
        sale.invoiceId,
        sale.saleDate,
        sale.customerName,
        sale.salesmanName ?? "",
        sale.paymentMethod,
        String(sale.total),
        sale.status,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((value) =>
            `"${String(value ?? "").replaceAll('"', '""')}"`,
          )
          .join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "barakah-sales.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    if (values.paymentMethod === "credit" && !values.customerId) {
      toast({ title: t("sales.creditCustomerRequired"), variant: "destructive" });
      return;
    }
    const payload = {
      ...(editingSale
        ? {}
        : {
            invoiceId: values.invoiceId?.trim() || undefined,
            saleDate: values.saleDate ? new Date(values.saleDate).toISOString() : undefined,
          }),
      customerId: values.customerId ? Number(values.customerId) : null,
      customerName: values.customerName?.trim() || "Walk-in Customer",
      customerPhone: values.customerPhone?.trim() || undefined,
      salesmanId:
        values.salesmanId && values.salesmanId !== "none"
          ? Number(values.salesmanId)
          : undefined,
      paymentMethod: values.paymentMethod,
      discount: values.discount,
      total: values.total,
      items: values.items.map((item) => ({
        productId: item.productId ? Number(item.productId) : undefined,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    };

    try {
      if (editingSale) {
        await updateSale.mutateAsync({ id: editingSale.id, data: payload });
        toast({
          title: t("sales.saleUpdated"),
          description: t("sales.saleSaved").replace("{name}", payload.customerName),
        });
      } else {
        await createSale.mutateAsync({ data: payload });
        toast({
          title: t("sales.saleRecorded"),
          description: t("sales.saleSaved").replace("{name}", payload.customerName),
        });
      }
      await queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getGetSalesSummaryQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      form.reset(defaultFormValues);
      setRowProductSearch({});
      setIsTotalManual(false);
      setIsAddOpen(false);
      setEditingSale(null);
    } catch (error) {
      toast({
        title: editingSale ? t("sales.unableToUpdateSale") : t("sales.unableToSaveSale"),
        description: getApiErrorMessage(error, t("sales.checkForm")),
        variant: "destructive",
      });
    }
  });

  const openEditDialog = (sale: NonNullable<typeof sales>[number]) => {
    setEditingSale(sale);
    setIsAddOpen(true);
  };

  const handleDeleteSale = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/sales/${deleteTarget.id}`, { method: "DELETE" });
      await queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() });
      await queryClient.invalidateQueries({ queryKey: getGetSalesSummaryQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast({ title: t("sales.saleDeleted") });
      setDeleteTarget(null);
    } catch (error) {
      toast({
        title: t("sales.unableToDeleteSale"),
        description: getApiErrorMessage(error),
        variant: "destructive",
      });
    }
  };

  const getPaymentIcon = (method: string) => {
    switch (method) {
      case "cash":
        return <Banknote className="w-4 h-4 text-emerald-500" />;
      case "card":
        return <CreditCard className="w-4 h-4 text-blue-500" />;
      case "bank_transfer":
        return <CreditCard className="w-4 h-4 text-indigo-500" />;
      case "jazzcash":
      case "easypaisa":
      case "sadapay":
        return <Wallet className="w-4 h-4 text-purple-500" />;
      case "credit":
        return <Wallet className="w-4 h-4 text-amber-500" />;
      default:
        return <Banknote className="w-4 h-4" />;
    }
  };

  const paymentMethodLabel = (method: string): string => {
    switch (method) {
      case "cash": return t("sales.paymentCash");
      case "card": return t("sales.paymentCard");
      case "bank_transfer": return t("sales.paymentBankTransfer");
      case "jazzcash": return t("sales.paymentJazzcash");
      case "easypaisa": return t("sales.paymentEasypaisa");
      case "sadapay": return t("sales.paymentSadapay");
      case "credit": return t("sales.paymentCredit");
      case "other": return t("sales.paymentOther");
      default: return method;
    }
  };

  const statusLabel = (status: string): string => {
    switch (status) {
      case "done": return t("sales.done");
      case "pending": return t("sales.pending");
      case "credit": return t("sales.credit");
      case "refunded": return t("sales.refunded");
      default: return status;
    }
  };

  const billLabels = {
    billTitle: t("sales.billTitle"),
    billShop: t("sales.billShop"),
    billCustomer: t("sales.billCustomer"),
    billInvoice: t("sales.billInvoice"),
    billDate: t("sales.billDate"),
    billPayment: t("sales.billPayment"),
    billItem: t("sales.billItem"),
    billQty: t("sales.billQty"),
    billUnitPrice: t("sales.billUnitPrice"),
    billTotal: t("sales.billTotal"),
    billDiscount: t("sales.billDiscount"),
    billGrandTotal: t("sales.billGrandTotal"),
  };

  const buildBillData = (sale: NonNullable<typeof sales>[number]): BillData => ({
    shopName: businessProfile?.businessName || t("sales.businessNameFallback"),
    invoiceId: sale.invoiceId,
    customerName: sale.customerName,
    saleDate: sale.saleDate,
    paymentMethodLabel: paymentMethodLabel(sale.paymentMethod),
    items: (sale.items && sale.items.length > 0)
      ? sale.items.map((item) => ({
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      }))
      : [{ productName: sale.productName ?? t("sales.na"), quantity: 1, unitPrice: sale.total }],
    discount: sale.discount,
    total: sale.total,
    labels: billLabels,
  });

  const handleDownloadBill = (sale: NonNullable<typeof sales>[number]) => {
    generateBillPdf(buildBillData(sale));
  };

  const handlePreviewFormInvoice = () => {
    const values = form.getValues();
    setPreviewBill({
      shopName: businessProfile?.businessName || t("sales.businessNameFallback"),
      invoiceId: editingSale?.invoiceId || values.invoiceId?.trim() || t("sales.previewInvoice"),
      customerName: values.customerName?.trim() || "Walk-in Customer",
      saleDate: editingSale?.saleDate ?? (values.saleDate ? new Date(values.saleDate).toISOString() : new Date().toISOString()),
      paymentMethodLabel: paymentMethodLabel(values.paymentMethod),
      items: values.items.map((item) => ({
        productName: item.productName || t("sales.na"),
        quantity: Number(item.quantity) || 0,
        unitPrice: Number(item.unitPrice) || 0,
      })),
      discount: Number(values.discount) || 0,
      total: Number(values.total) || 0,
      labels: billLabels,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("sales.title")}</h1>
          <p className="text-muted-foreground mt-1">
            {t("sales.description")}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          <Button variant="outline" className="w-full border-border sm:w-auto" onClick={handleExportCsv}>
            <Download className="w-4 h-4 mr-2" /> {t("sales.exportCsv")}
          </Button>
          <Dialog
            open={isAddOpen}
            onOpenChange={(open) => {
              setIsAddOpen(open);
              if (!open) setEditingSale(null);
            }}
          >
            <DialogTrigger asChild>
              <Button
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90 sm:w-auto"
                onClick={() => setEditingSale(null)}
              >
                <ShoppingCart className="w-4 h-4 mr-2" /> {t("sales.addSale")}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-130">
              <DialogHeader>
                <DialogTitle>{editingSale ? t("sales.editSale") : t("sales.addNewSale")}</DialogTitle>
                <DialogDescription>
                  {editingSale ? t("sales.editSaleDescription") : t("sales.addSaleDescription")}
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={onSubmit} className="min-w-0 space-y-4 pt-4">
                  {!editingSale ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="invoiceId"
                        render={({ field }) => (
                          <FormItem className="min-w-0">
                            <FormLabel>{t("sales.invoiceIdLabel")}</FormLabel>
                            <FormControl>
                              <Input placeholder={t("sales.invoiceIdPlaceholder")} {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="saleDate"
                        render={({ field }) => (
                          <FormItem className="min-w-0">
                            <FormLabel>{t("sales.saleDateLabel")}</FormLabel>
                            <FormControl>
                              <Input type="datetime-local" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  ) : null}
                  <FormField
                    control={form.control}
                    name="customerId"
                    render={({ field }) => (
                      <FormItem className="min-w-0">
                        <FormLabel>{t("sales.savedCustomer")}</FormLabel>
                        <Select
                          value={field.value || "none"}
                          onValueChange={(value) => {
                            if (value === "none") {
                              field.onChange("");
                              return;
                            }
                            field.onChange(value);
                            const customer = (customers ?? []).find((item) => String(item.id) === value);
                            if (customer) {
                              form.setValue("customerName", customer.name);
                              form.setValue("customerPhone", customer.contactPhone ?? "");
                            }
                          }}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={t("sales.savedCustomerPlaceholder")} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">{t("sales.walkInCustomer")}</SelectItem>
                            {(customers ?? []).map((customer) => (
                              <SelectItem key={customer.id} value={String(customer.id)}>
                                {customer.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="customerName"
                      render={({ field }) => (
                          <FormItem className="min-w-0">
                          <FormLabel>{t("sales.customerName")}</FormLabel>
                          <FormControl>
                            <Input
                              placeholder={t("sales.customerNamePlaceholder")}
                              {...field}
                              onChange={(event) => {
                                field.onChange(event);
                                form.setValue("customerId", "");
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="customerPhone"
                      render={({ field }) => (
                          <FormItem className="min-w-0">
                          <FormLabel>{t("sales.customerPhone")}</FormLabel>
                          <FormControl>
                            <Input placeholder={t("sales.customerPhonePlaceholder")} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="space-y-3">
                    <p className="text-sm font-medium leading-none">{t("sales.productItem")}</p>
                    {itemFields.map((itemField, index) => {
                      const query = rowProductSearch[index] ?? form.getValues(`items.${index}.productName`) ?? "";
                      const options = openProductRow === index ? getFilteredProducts(query) : [];
                      return (
                        <div key={itemField.id} className="relative grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px] items-start gap-2 sm:grid-cols-[minmax(0,1fr)_70px_110px_auto] sm:gap-2">
                          <FormField
                            control={form.control}
                            name={`items.${index}.productName`}
                            render={({ field }) => (
                              <FormItem className="relative col-span-full min-w-0 sm:col-span-1">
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
                                          form.setValue(`items.${index}.unitPrice`, p.salePrice);
                                          setRowProductSearch((prev) => ({ ...prev, [index]: p.name }));
                                          setOpenProductRow(null);
                                        }}
                                      >
                                        <span className="font-medium">{p.name}</span>
                                        <span className="text-muted-foreground ml-2 text-xs">{p.sku}</span>
                                        {p.partNumber ? (
                                          <span className="text-muted-foreground ml-2 text-xs font-mono">#{p.partNumber}</span>
                                        ) : null}
                                        {p.compatibleModels ? (
                                          <span className="text-primary ml-2 text-xs">{p.compatibleModels}</span>
                                        ) : null}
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
                              <FormItem className="min-w-0">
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
                              <FormItem className="min-w-0">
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
                      onClick={() => appendItem({ productId: "", productName: "", quantity: 1, unitPrice: 0 })}
                    >
                      <Plus className="h-4 w-4 mr-1" /> {t("sales.addItem")}
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="salesmanId"
                      render={({ field }) => (
                        <FormItem className="min-w-0">
                          <FormLabel>{t("sales.salesman")}</FormLabel>
                          <Select
                            value={field.value ?? "none"}
                            onValueChange={field.onChange}
                          >
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder={t("sales.assignSalesman")} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="none">{t("sales.noSalesman")}</SelectItem>
                              {(salesmen ?? []).map((salesman) => (
                                <SelectItem key={salesman.id} value={String(salesman.id)}>
                                  {salesman.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="paymentMethod"
                      render={({ field }) => (
                        <FormItem className="min-w-0">
                          <FormLabel>{t("sales.paymentMethod")}</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder={t("sales.selectPayment")} />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {PAYMENT_METHODS.map((method) => (
                                <SelectItem key={method} value={method}>
                                  {paymentMethodLabel(method)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 items-end sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="discount"
                      render={({ field }) => (
                        <FormItem className="min-w-0">
                          <FormLabel>{t("sales.discount")}</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" step="0.01" placeholder="0.00" {...field} value={field.value as number} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="total"
                      render={({ field }) => (
                        <FormItem className="min-w-0">
                          <FormLabel>{t("sales.totalPkr")}</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              className="font-bold"
                              {...field}
                              value={field.value as number}
                              onChange={(e) => {
                                setIsTotalManual(true);
                                field.onChange(e.target.valueAsNumber || 0);
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
                    <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={handlePreviewFormInvoice}>
                      <Eye className="h-4 w-4 mr-2" /> {t("sales.previewInvoice")}
                    </Button>
                    <Button type="submit" className="w-full flex-1 sm:w-auto" disabled={createSale.isPending || updateSale.isPending}>
                      {(createSale.isPending || updateSale.isPending) ? t("sales.saving") : t("sales.saveSale")}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground">{t("sales.dailySales")}</p>
            {summaryLoading ? (
              <Skeleton className="h-8 w-32 mt-1" />
            ) : (
              <h3 className="text-2xl font-bold mt-1 text-primary">
                {formatMoney(summary?.dailySales)}
              </h3>
            )}
            {summaryLoading ? (
              <Skeleton className="h-4 w-24 mt-2" />
            ) : (
              <p className="text-xs text-muted-foreground mt-2">
                <span
                  className={
                    summary?.dailyChange != null && summary.dailyChange >= 0
                      ? "text-green-500"
                      : "text-red-500"
                  }
                >
                  {summary?.dailyChange != null && summary.dailyChange > 0 ? "+" : ""}
                  {formatPercent(summary?.dailyChange ?? 0, 0)}
                </span>{" "}
                {t("dashboard.vsYesterday")}
              </p>
            )}
            {summaryError ? (
              <p className="text-xs text-destructive mt-2">
                {t("sales.summaryUnavailable")}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground">{t("sales.weeklyVolume")}</p>
            {summaryLoading ? (
              <Skeleton className="h-8 w-32 mt-1" />
            ) : (
              <h3 className="text-2xl font-bold mt-1">
                {formatMoney(summary?.weeklyVolume)}
              </h3>
            )}
            <p className="text-xs text-muted-foreground mt-2">{t("sales.trailing7Days")}</p>
            {summaryError ? (
              <p className="text-xs text-destructive mt-2">
                {t("sales.volumeUnavailable")}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground">
              {t("sales.averageOrder")}
            </p>
            {summaryLoading ? (
              <Skeleton className="h-8 w-32 mt-1" />
            ) : (
              <h3 className="text-2xl font-bold mt-1">
                {formatMoney(summary?.averageOrderValue)}
              </h3>
            )}
            <p className="text-xs text-muted-foreground mt-2">{t("sales.perTransaction")}</p>
            {summaryError ? (
              <p className="text-xs text-destructive mt-2">
                {t("sales.averageUnavailable")}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-primary/20 rounded text-primary">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-primary">{t("sales.shariaStatus")}</p>
                {summaryLoading ? (
                  <Skeleton className="h-6 w-20" />
                ) : (
                  <h3 className="text-lg font-bold">{summary?.complianceStatus}</h3>
                )}
              </div>
            </div>
            {summaryLoading ? (
              <Skeleton className="h-4 w-32 mt-2" />
            ) : (
              <p className="text-xs text-muted-foreground">
                {t("sales.lastAudit")}{" "}
                {summary?.lastAuditDate
                  ? format(parseISO(summary.lastAuditDate), "MMM d, yyyy")
                  : t("sales.na")}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b border-border/50 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
          <CardTitle>{t("sales.transactions")}</CardTitle>
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("sales.searchInvoice")}
                className="pl-9 bg-muted/50 border-none"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-37.5 bg-muted/50 border-none">
                <SelectValue placeholder={t("sales.statusFilterPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("sales.allStatus")}</SelectItem>
                <SelectItem value="done">{t("sales.done")}</SelectItem>
                <SelectItem value="pending">{t("sales.pending")}</SelectItem>
                <SelectItem value="credit">{t("sales.credit")}</SelectItem>
                <SelectItem value="refunded">{t("sales.refunded")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DateRangeControls value={dateRange} onChange={(next) => { setDateRange(next); setSalesPage(1); }} />
        </CardHeader>
        <CardContent className="p-0">
          {salesLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <>
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead>{t("sales.invoiceId")}</TableHead>
                  <TableHead>{t("sales.dateTime")}</TableHead>
                  <TableHead>{t("sales.customer")}</TableHead>
                  <TableHead>{t("sales.salesman")}</TableHead>
                  <TableHead>{t("sales.payment")}</TableHead>
                  <TableHead className="text-right">{t("sales.total")}</TableHead>
                  <TableHead>{t("sales.status")}</TableHead>
                  <TableHead className="text-right">{t("sales.downloadBill")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleSales.map((sale) => (
                  <TableRow key={sale.id} className="hover:bg-muted/20">
                    <TableCell className="font-mono text-sm font-medium">
                      {sale.invoiceId}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(parseISO(sale.saleDate), "MMM d, yyyy HH:mm")}
                    </TableCell>
                    <TableCell>
                      <div>{sale.customerName}</div>
                      {sale.customerPhone ? (
                        <div className="text-xs text-muted-foreground">{sale.customerPhone}</div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarFallback className="text-[10px] bg-secondary text-secondary-foreground">
                            {sale.salesmanInitials}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm">{sale.salesmanName}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 text-sm">
                        {getPaymentIcon(sale.paymentMethod)}
                        {paymentMethodLabel(sale.paymentMethod)}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatMoney(sale.total)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          sale.status === "done"
                            ? "bg-green-500/10 text-green-500 border-green-500/20"
                            : sale.status === "credit"
                              ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                              : sale.status === "refunded"
                                ? "bg-destructive/10 text-destructive border-destructive/20"
                                : "bg-secondary/20 text-secondary-foreground border-secondary/30"
                        }
                      >
                        {statusLabel(sale.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" title={t("sales.previewInvoice")} onClick={() => setPreviewBill(buildBillData(sale))}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" title={t("sales.downloadBill")} onClick={() => handleDownloadBill(sale)}>
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm" title={t("sales.editSale")} onClick={() => openEditDialog(sale)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        {String(sale.status) !== "returned" && <Button variant="ghost" size="sm" title={t("sales.returnSale")} onClick={() => { setReturnTarget(sale); setReturnReason(""); setRefundMethod(sale.paymentMethod); }}>
                          <Undo2 className="h-4 w-4" />
                        </Button>}
                        <Button
                          variant="ghost"
                          size="sm"
                          title={t("sales.deleteSale")}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget({ id: sale.id, name: sale.invoiceId })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {!salesLoading && dateFilteredSales.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      {salesError ? t("sales.transactionsUnavailable") : t("sales.noTransactions")}
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
            <PaginationControls page={salesPage} pageSize={salesPageSize} total={dateFilteredSales.length} onPageChange={setSalesPage} />
            </>
          )}
        </CardContent>
      </Card>

      <InvoicePreviewDialog bill={previewBill} onOpenChange={(open) => !open && setPreviewBill(null)} />

      <Dialog open={Boolean(returnTarget)} onOpenChange={(open) => !open && setReturnTarget(null)}>
        <DialogContent className="sm:max-w-120">
          <DialogHeader><DialogTitle>{t("sales.returnSale")}</DialogTitle><DialogDescription>{t("sales.returnDescription").replace("{invoice}", returnTarget?.invoiceId ?? "")}</DialogDescription></DialogHeader>
          <div className="space-y-4 pt-3">
            {returnableData && returnableData.items.length > 0 ? (
              <div className="space-y-2 max-h-56 overflow-y-auto rounded-md border p-2">
                {returnableData.items.map((item) => (
                  <div key={item.saleItemId} className="flex items-center justify-between gap-2 text-sm py-1">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{item.productName}</div>
                      <div className="text-xs text-muted-foreground">
                        {t("sales.returnableQty").replace("{remaining}", String(item.remainingQuantity)).replace("{total}", String(item.quantity))}
                      </div>
                    </div>
                    <Input
                      type="number"
                      min={0}
                      max={item.remainingQuantity}
                      step="1"
                      className="w-20"
                      disabled={item.remainingQuantity <= 0}
                      value={returnQuantities[item.saleItemId] ?? 0}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(item.remainingQuantity, Number(e.target.value) || 0));
                        setReturnQuantities((prev) => ({ ...prev, [item.saleItemId]: val }));
                      }}
                    />
                  </div>
                ))}
              </div>
            ) : null}
            <div className="space-y-2"><FormLabel>{t("sales.refundMethod")}</FormLabel><Select value={refundMethod} onValueChange={setRefundMethod}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PAYMENT_METHODS.map((method) => <SelectItem key={method} value={method}>{paymentMethodLabel(method)}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><FormLabel>{t("sales.returnReason")}</FormLabel><Input value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder={t("sales.returnReasonPlaceholder")} /></div>
            <Button className="w-full" disabled={isReturning || !returnReason.trim()} onClick={handleSaleReturn}>{isReturning ? t("sales.returning") : t("sales.confirmReturn")}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("sales.deleteSaleTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("sales.deleteSaleDescription").replace("{name}", deleteTarget?.name ?? "")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("bills.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSale}>{t("bills.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
