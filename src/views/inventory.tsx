"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getGetInventorySummaryQueryKey,
  getListProductsQueryKey,
  useCreateProduct,
  useGetInventorySummary,
  useUpdateProduct,
  useDeleteProduct,
  type Product,
  useGetBusinessProfile,
  useGetSettings,
} from "@barakah/api-client-react";
import { getBusinessTypeConfig } from "@/lib/business-types";
import { computeAdjustedStock, encodePriceCode } from "@/lib/inventory-utils";
import { BusinessTypeExtraFields } from "@/components/business-type-extra-fields";
import { ImageUploadField } from "@/components/image-upload-field";
import { ImportProductsDialog } from "@/components/import-products-dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useForm } from "react-hook-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Package, AlertTriangle, Plus, Search, MoreHorizontal, ShieldCheck, Undo2, Pencil, Trash2, History, Upload, FileSpreadsheet } from "lucide-react";
import { AppLink } from "@/components/route-transition";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { formatMoney } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/api-error";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { useAppLocale } from "@/lib/i18n";
import { PaginationControls } from "@/components/pagination-controls";

function productStatusLabel(t: (key: string) => string, status: string): string {
  switch (status) {
    case "in_stock":
      return t("inventory.statusInStock");
    case "low_stock":
      return t("inventory.statusLowStock");
    case "out_of_stock":
      return t("inventory.statusOutOfStock");
    case "return_due":
      return t("inventory.statusReturnDue");
    default:
      return status.replace("_", " ").toUpperCase();
  }
}

export function Inventory() {
  const { t } = useAppLocale();
  const [searchTerm, setSearchTerm] = useState("");
  const [fitmentTerm, setFitmentTerm] = useState("");
  const [productPage, setProductPage] = useState(1);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<{
    id: number;
    name: string;
    sku: string;
    category: string;
    brand?: string | null;
    manufacturerId?: number | null;
    salePrice: number;
    priceCode?: string | null;
    costPrice?: number | null;
    imageUrl?: string | null;
    stockLevel: number;
    maxStock: number;
    reorderLevel?: number | null;
    unit?: string;
    warrantyMonths?: number;
    status: string;
    isAmanat: boolean;
    isReturnable: boolean;
    deadline?: string | null;
    attributes?: Record<string, unknown>;
    createdAt: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [adjustDelta, setAdjustDelta] = useState(0);
  const [adjustReason, setAdjustReason] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [addExtraFields, setAddExtraFields] = useState<Record<string, string>>({});
  const [editExtraFields, setEditExtraFields] = useState<Record<string, string>>({});
  const [addImageUrl, setAddImageUrl] = useState<string | null>(null);
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const { data: businessProfile } = useGetBusinessProfile({ query: { queryKey: ["businessProfile"], retry: false } });
  const businessTypeConfig = useMemo(() => getBusinessTypeConfig(businessProfile?.businessType), [businessProfile?.businessType]);
  const { data: shopSettings } = useGetSettings();
  const { data: companies = [] } = useQuery<{ id: number; name: string }[]>({
    queryKey: ["companies"],
    queryFn: () => apiRequest("/api/companies"),
  });
  const priceCodeMap = shopSettings?.priceCodeMap ?? [];

  const { data: summary, isLoading: summaryLoading, error: summaryError } = useGetInventorySummary();
  const historyQuery = useQuery<{ data: Array<{ id: number; beforeStock: number; quantityDelta: number; afterStock: number; reason: string; createdAt: string }>; pagination: { page: number; limit: number; total: number; totalPages: number } }>({
    queryKey: ["stockAdjustments", selectedProduct?.id, historyPage],
    enabled: isHistoryOpen && Boolean(selectedProduct?.id),
    queryFn: () => apiRequest(`/api/products/stock-adjustments?productId=${selectedProduct!.id}&page=${historyPage}&limit=8`),
  });
  const productSearch = searchTerm.trim().length >= 2 ? searchTerm.trim() : "";
  const productFitment = fitmentTerm.trim().length >= 2 ? fitmentTerm.trim() : "";
  const productPageSize = 25;
  const { data: productPageData, isLoading: productsLoading, error: productsError } = useQuery({
    queryKey: ["productsPage", productPage, productSearch, productFitment],
    queryFn: () => {
      const qs = new URLSearchParams({
        limit: String(productPageSize),
        offset: String((productPage - 1) * productPageSize),
      });
      if (productSearch) qs.set("search", productSearch);
      if (productFitment) qs.set("fitment", productFitment);
      return apiRequest<{ items: Product[]; total: number }>(`/api/products/page?${qs.toString()}`);
    },
  });
  const products = productPageData?.items ?? [];
  useEffect(() => setProductPage(1), [productSearch, productFitment]);
  useEffect(() => {
    if (!productPageData) return;
    const lastPage = Math.max(1, Math.ceil((productPageData?.total ?? 0) / productPageSize));
    if (productPage > lastPage) setProductPage(lastPage);
  }, [productPageData, productPage]);
  const productNameSuggestions = useMemo(
    () => Array.from(new Set(products.map((p) => p.name))),
    [products],
  );
  const categorySuggestions = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
    [products],
  );

  const productFormSchema = useMemo(() => z.object({
    name: z.string().min(2, "Product name is required"),
    sku: z.string().min(2, "SKU is required"),
    category: z.string().min(2, "Category is required"),
    brand: z.string().optional().default(""),
    manufacturerId: z.string().optional().default(""),
    salePrice: z.coerce.number().min(0),
    priceCode: z.string().optional().default(""),
    costPrice: z.string().optional().default(""),
    stockLevel: z.coerce.number().min(0),
    maxStock: z.coerce.number().min(0),
    reorderLevel: z.coerce.number().int().min(0).optional(),
    unit: z.string().trim().min(1).max(40).default("piece"),
    warrantyMonths: z.coerce.number().int().min(0).max(1200).default(0),
    isAmanat: z.boolean().default(false),
    isReturnable: z.boolean().default(false),
    salesmanName: z.string().optional().default(""),
  }), []);

  type ProductFormValues = z.infer<typeof productFormSchema>;

  const form = useForm({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: "",
      sku: "",
      category: "",
      brand: "",
      manufacturerId: "",
      salePrice: 0,
      priceCode: "",
      costPrice: "",
      stockLevel: 0,
      maxStock: 0,
      reorderLevel: undefined,
      unit: "piece",
      warrantyMonths: 0,
      isAmanat: false,
      isReturnable: false,
      salesmanName: "",
    },
  });

  const editForm = useForm({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: "",
      sku: "",
      category: "",
      brand: "",
      manufacturerId: "",
      salePrice: 0,
      priceCode: "",
      costPrice: "",
      stockLevel: 0,
      maxStock: 0,
      reorderLevel: undefined,
      unit: "piece",
      warrantyMonths: 0,
      isAmanat: false,
      isReturnable: false,
      salesmanName: "",
    },
  });

  useEffect(() => {
    if (!isEditOpen || !selectedProduct) {
      return;
    }

    editForm.reset({
      name: selectedProduct.name,
      sku: selectedProduct.sku,
      category: selectedProduct.category,
      brand: selectedProduct.brand ?? "",
      manufacturerId: selectedProduct.manufacturerId != null ? String(selectedProduct.manufacturerId) : "",
      salePrice: selectedProduct.salePrice,
      priceCode: selectedProduct.priceCode ?? "",
      costPrice: selectedProduct.costPrice != null ? String(selectedProduct.costPrice) : "",
      stockLevel: selectedProduct.stockLevel,
      maxStock: selectedProduct.maxStock,
      reorderLevel: selectedProduct.reorderLevel ?? undefined,
      unit: selectedProduct.unit ?? "piece",
      warrantyMonths: selectedProduct.warrantyMonths ?? 0,
      isAmanat: selectedProduct.isAmanat,
      isReturnable: selectedProduct.isReturnable,
    });
    const attrs = selectedProduct.attributes ?? {};
    setEditExtraFields(
      Object.fromEntries(businessTypeConfig.extraFields.map((f) => [f.key, String(attrs[f.key] ?? "")])),
    );
    setEditImageUrl(selectedProduct.imageUrl ?? null);
  }, [editForm, isEditOpen, selectedProduct, businessTypeConfig]);

  const openEditProduct = (product: typeof selectedProduct) => {
    setSelectedProduct(product);
    setIsEditOpen(true);
  };

  const openAdjustStock = (product: typeof selectedProduct) => {
    setSelectedProduct(product);
    setAdjustDelta(0);
    setAdjustReason("");
    setIsAdjustOpen(true);
  };

  const openHistory = (product: typeof selectedProduct) => {
    setSelectedProduct(product);
    setHistoryPage(1);
    setIsHistoryOpen(true);
  };

  const handleUpdateProduct = editForm.handleSubmit(async (values) => {
    if (!selectedProduct) {
      return;
    }

    try {
      await updateProduct.mutateAsync({
        id: selectedProduct.id,
        data: {
          name: values.name,
          category: values.category,
          manufacturerId: values.manufacturerId ? Number(values.manufacturerId) : null,
          salePrice: values.salePrice,
          priceCode: values.priceCode,
          costPrice: values.costPrice ? Number(values.costPrice) : null,
          imageUrl: editImageUrl,
          stockLevel: values.stockLevel,
          maxStock: values.maxStock,
          reorderLevel: values.reorderLevel ?? null,
          unit: values.unit,
          warrantyMonths: values.warrantyMonths,
          isAmanat: values.isAmanat,
          isReturnable: values.isReturnable,
          attributes: editExtraFields,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["productsPage"] });
      await queryClient.invalidateQueries({ queryKey: getGetInventorySummaryQueryKey() });
      toast({ title: t("inventory.productUpdated"), description: t("inventory.productUpdatedDescription").replace("{name}", values.name) });
      setIsEditOpen(false);
      setSelectedProduct(null);
    } catch (error) {
      console.error("Failed to update product:", error);
      toast({ title: t("inventory.unableToUpdateProduct"), description: getApiErrorMessage(error, t("inventory.reviewFieldsAndRetry")), variant: "destructive" });
    }
  });

  const handleAdjustStock = async () => {
    if (!selectedProduct) {
      return;
    }
    const newStockLevel = computeAdjustedStock(selectedProduct.stockLevel, adjustDelta);
    try {
      await apiRequest(`/api/products/${selectedProduct.id}/stock-adjustments`, {
        method: "POST",
        body: JSON.stringify({ quantityDelta: adjustDelta, reason: adjustReason.trim() }),
      });
      await queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["productsPage"] });
      await queryClient.invalidateQueries({ queryKey: getGetInventorySummaryQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["stockAdjustments", selectedProduct.id] });
      toast({ title: t("inventory.stockAdjustedToast"), description: t("inventory.stockAdjustedDescription").replace("{name}", selectedProduct.name).replace("{level}", String(newStockLevel)) });
      setIsAdjustOpen(false);
      setSelectedProduct(null);
    } catch (error) {
      console.error("Failed to adjust stock:", error);
      toast({ title: t("inventory.unableToAdjustStock"), description: getApiErrorMessage(error, t("inventory.pleaseTryAgain")), variant: "destructive" });
    }
  };

  const handleDeleteProduct = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      await deleteProduct.mutateAsync({ id: deleteTarget.id });
      await queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["productsPage"] });
      await queryClient.invalidateQueries({ queryKey: getGetInventorySummaryQueryKey() });
      toast({ title: t("inventory.productDeleted"), description: t("inventory.productDeletedDescription").replace("{name}", deleteTarget.name) });
      setDeleteTarget(null);
    } catch (error) {
      console.error("Failed to delete product:", error);
      toast({ title: t("inventory.unableToDeleteProduct"), description: getApiErrorMessage(error, t("inventory.itemCouldNotBeRemoved")), variant: "destructive" });
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await createProduct.mutateAsync({
        data: {
          name: values.name,
          sku: values.sku,
          category: values.category,
          manufacturerId: values.manufacturerId ? Number(values.manufacturerId) : null,
          brand: values.brand || undefined,
          salePrice: values.salePrice,
          priceCode: values.priceCode,
          costPrice: values.costPrice ? Number(values.costPrice) : undefined,
          imageUrl: addImageUrl ?? undefined,
          stockLevel: values.stockLevel,
          maxStock: values.maxStock,
          reorderLevel: values.reorderLevel ?? null,
          unit: values.unit,
          warrantyMonths: values.warrantyMonths,
          isAmanat: values.isAmanat,
          isReturnable: values.isReturnable,
          salesmanName: values.salesmanName || undefined,
          attributes: addExtraFields,
        },
      });
      await queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      await queryClient.invalidateQueries({ queryKey: ["productsPage"] });
      await queryClient.invalidateQueries({ queryKey: getGetInventorySummaryQueryKey() });
      toast({ title: t("inventory.productAdded"), description: t("inventory.productAddedDescription").replace("{name}", values.name) });
      form.reset();
      setAddExtraFields({});
      setAddImageUrl(null);
      setIsAddOpen(false);
    } catch (error) {
      console.error("Failed to create product:", error);
      toast({ title: t("inventory.unableToSaveProduct"), description: getApiErrorMessage(error, t("inventory.reviewFieldsAndRetry")), variant: "destructive" });
    }
  });

  return (
      <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("inventory.title")}</h1>
          <p className="text-muted-foreground mt-1">{t("inventory.description")}</p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <Button variant="outline" asChild>
            <AppLink href="/purchases">
              <Upload className="w-4 h-4 mr-2" /> {t("inventory.bulkUploadBill")}
            </AppLink>
          </Button>
          <Button variant="outline" onClick={() => setIsImportOpen(true)}>
            <FileSpreadsheet className="w-4 h-4 mr-2" /> {t("inventory.importProducts")}
          </Button>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
                <Plus className="w-4 h-4 mr-2" /> {t("inventory.addProduct")}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-160">
              <DialogHeader>
                <DialogTitle>{t("inventory.addNewProduct")}</DialogTitle>
                <DialogDescription>{t("inventory.addNewDescription")}</DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={onSubmit} className="space-y-4 pt-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField control={form.control} name="name" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.productName")}</FormLabel>
                        <FormControl>
                          <Autocomplete
                            value={field.value}
                            onChange={field.onChange}
                            suggestions={productNameSuggestions}
                            placeholder={t("inventory.searchProductNamePlaceholder")}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="sku" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.sku")}</FormLabel>
                        <FormControl><Input placeholder={t("inventory.skuPlaceholder")} {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <FormField control={form.control} name="reorderLevel" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.reorderLevel")}</FormLabel>
                        <FormControl><Input type="number" min="0" step="1" placeholder={t("inventory.reorderLevelPlaceholder")} {...field} value={field.value == null ? "" : String(field.value)} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="unit" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.unit")}</FormLabel>
                        <FormControl><Input maxLength={40} placeholder={t("inventory.unitPlaceholder")} {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="warrantyMonths" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.warrantyMonths")}</FormLabel>
                        <FormControl><Input type="number" min="0" max="1200" step="1" placeholder="0" {...field} value={field.value as number} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField control={form.control} name="category" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.category")}</FormLabel>
                        <FormControl>
                          <Autocomplete
                            value={field.value}
                            onChange={field.onChange}
                            suggestions={categorySuggestions}
                            placeholder={t("inventory.searchCategoryPlaceholder")}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="brand" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.brand")}</FormLabel>
                        <FormControl><Input placeholder={t("inventory.brandPlaceholder")} {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="manufacturerId" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("companies.selectCompany")}</FormLabel>
                        <FormControl>
                          <select className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm" value={field.value} onChange={field.onChange}>
                            <option value="">{t("companies.noCompany")}</option>
                            {companies.map((company) => <option key={company.id} value={String(company.id)}>{company.name}</option>)}
                          </select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="salesmanName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.salesmanLabel")}</FormLabel>
                        <FormControl><Input placeholder={t("inventory.assignedSalesmanPlaceholder")} {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <BusinessTypeExtraFields
                    fields={businessTypeConfig.extraFields}
                    values={addExtraFields}
                    onChange={(key, value) => setAddExtraFields((prev) => ({ ...prev, [key]: value }))}
                  />
                  <div>
                    <Label className="mb-2 block">{t("inventory.productPhoto")}</Label>
                    <ImageUploadField folder="products" value={addImageUrl} onChange={setAddImageUrl} />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField control={form.control} name="salePrice" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.salePrice")}</FormLabel>
                        <FormControl><Input type="number" min="0" step="0.01" placeholder={t("inventory.salePricePlaceholder")} {...field} value={field.value as number} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="priceCode" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.priceCode")}</FormLabel>
                        <FormControl><Input placeholder={t("inventory.priceCodePlaceholder")} {...field} value={field.value as string} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField control={form.control} name="costPrice" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.costPrice")}</FormLabel>
                        <FormControl><Input type="number" min="0" step="0.01" placeholder={t("inventory.costPricePlaceholder")} {...field} value={field.value as string} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField control={form.control} name="stockLevel" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.stockLevel")}</FormLabel>
                        <FormControl><Input type="number" min="0" placeholder={t("inventory.stockLevelPlaceholder")} {...field} value={field.value as number} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="maxStock" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t("inventory.maxStock")}</FormLabel>
                        <FormControl><Input type="number" min="0" placeholder={t("inventory.maxStockPlaceholder")} {...field} value={field.value as number} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <div className="flex items-center gap-6">
                    <FormField control={form.control} name="isAmanat" render={({ field }) => (
                      <FormItem className="flex items-center gap-2 space-y-0">
                        <FormControl>
                          <input type="checkbox" checked={field.value} onChange={field.onChange} />
                        </FormControl>
                        <Label>{t("inventory.amanatItem")}</Label>
                      </FormItem>
                    )} />
                    <FormField control={form.control} name="isReturnable" render={({ field }) => (
                      <FormItem className="flex items-center gap-2 space-y-0">
                        <FormControl>
                          <input type="checkbox" checked={field.value} onChange={field.onChange} />
                        </FormControl>
                        <Label>{t("inventory.returnable")}</Label>
                      </FormItem>
                    )} />
                  </div>
                  <Button type="submit" className="w-full" disabled={createProduct.isPending}>
                    {createProduct.isPending ? t("inventory.saving") : t("inventory.saveProduct")}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-160">
          <DialogHeader>
            <DialogTitle>{t("inventory.editProductTitle")}</DialogTitle>
            <DialogDescription>
              {t("inventory.editProductDescription")}
            </DialogDescription>
          </DialogHeader>
          <Form {...editForm}>
            <form onSubmit={handleUpdateProduct} className="space-y-4 pt-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField control={editForm.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.productName")}</FormLabel>
                    <FormControl>
                      <Autocomplete
                        value={field.value}
                        onChange={field.onChange}
                        suggestions={productNameSuggestions}
                        placeholder={t("inventory.searchProductNamePlaceholder")}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="salePrice" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.salePrice")}</FormLabel>
                    <FormControl><Input type="number" min="0" step="0.01" placeholder={t("inventory.salePricePlaceholder")} {...field} value={field.value as number} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="manufacturerId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("companies.selectCompany")}</FormLabel>
                    <FormControl>
                      <select className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm" value={field.value} onChange={field.onChange}>
                        <option value="">{t("companies.noCompany")}</option>
                        {companies.map((company) => <option key={company.id} value={String(company.id)}>{company.name}</option>)}
                      </select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField control={editForm.control} name="priceCode" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.priceCode")}</FormLabel>
                    <FormControl><Input placeholder={t("inventory.priceCodePlaceholder")} {...field} value={field.value as string} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="costPrice" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.costPrice")}</FormLabel>
                    <FormControl><Input type="number" min="0" step="0.01" placeholder={t("inventory.costPricePlaceholder")} {...field} value={field.value as string} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="stockLevel" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.stockLevel")}</FormLabel>
                    <FormControl><Input type="number" min="0" placeholder={t("inventory.stockLevelPlaceholder")} {...field} value={field.value as number} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField control={editForm.control} name="maxStock" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.maxStock")}</FormLabel>
                    <FormControl><Input type="number" min="0" placeholder={t("inventory.maxStockPlaceholder")} {...field} value={field.value as number} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField control={editForm.control} name="reorderLevel" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.reorderLevel")}</FormLabel>
                    <FormControl><Input type="number" min="0" step="1" placeholder={t("inventory.reorderLevelPlaceholder")} {...field} value={field.value == null ? "" : String(field.value)} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="unit" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.unit")}</FormLabel>
                    <FormControl><Input maxLength={40} placeholder={t("inventory.unitPlaceholder")} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="warrantyMonths" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.warrantyMonths")}</FormLabel>
                    <FormControl><Input type="number" min="0" max="1200" step="1" placeholder="0" {...field} value={field.value as number} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField control={editForm.control} name="category" render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t("inventory.category")}</FormLabel>
                    <FormControl>
                      <Autocomplete
                        value={field.value}
                        onChange={field.onChange}
                        suggestions={categorySuggestions}
                        placeholder={t("inventory.searchCategoryPlaceholder")}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <BusinessTypeExtraFields
                fields={businessTypeConfig.extraFields}
                values={editExtraFields}
                onChange={(key, value) => setEditExtraFields((prev) => ({ ...prev, [key]: value }))}
              />
              <div>
                <Label className="mb-2 block">{t("inventory.productPhoto")}</Label>
                <ImageUploadField folder="products" value={editImageUrl} onChange={setEditImageUrl} />
              </div>
              <div className="flex items-center gap-6">
                <FormField control={editForm.control} name="isAmanat" render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <input type="checkbox" checked={field.value} onChange={field.onChange} />
                    </FormControl>
                    <Label>{t("inventory.amanatItem")}</Label>
                  </FormItem>
                )} />
                <FormField control={editForm.control} name="isReturnable" render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <input type="checkbox" checked={field.value} onChange={field.onChange} />
                    </FormControl>
                    <Label>{t("inventory.returnable")}</Label>
                  </FormItem>
                )} />
              </div>
              <Button type="submit" className="w-full" disabled={updateProduct.isPending}>
                {updateProduct.isPending ? t("inventory.saving") : t("inventory.updateProduct")}
              </Button>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isAdjustOpen} onOpenChange={setIsAdjustOpen}>
        <DialogContent className="sm:max-w-105">
          <DialogHeader>
            <DialogTitle>{t("inventory.adjustStock")}</DialogTitle>
            <DialogDescription>
              {t("inventory.adjustStockDescription")
                .replace("{name}", selectedProduct?.name ?? "this product")
                .replace("{stock}", String(selectedProduct?.stockLevel ?? 0))}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label htmlFor="adjust-delta">{t("inventory.adjustmentLabel")}</Label>
              <Input
                id="adjust-delta"
                type="number"
                placeholder={t("inventory.adjustmentLabel")}
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adjust-reason">{t("inventory.reasonLabel")}</Label>
              <Input
                id="adjust-reason"
                placeholder={t("inventory.reasonPlaceholder")}
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {t("inventory.newStockLevel").replace("{level}", String(computeAdjustedStock(selectedProduct?.stockLevel ?? 0, adjustDelta)))}
            </p>
            <Button type="button" className="w-full" disabled={adjustDelta === 0 || !adjustReason.trim()} onClick={handleAdjustStock}>
              {t("inventory.adjustStock")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
        <DialogContent className="sm:max-w-130">
          <DialogHeader>
            <DialogTitle>{t("inventory.productSnapshot")}</DialogTitle>
            <DialogDescription>
              {t("inventory.productSnapshotDescription").replace("{name}", selectedProduct?.name ?? "this product")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("inventory.sku")}</span>
              <span className="font-medium">{selectedProduct?.sku ?? t("inventory.na")}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("inventory.category")}</span>
              <span className="font-medium">{selectedProduct?.category ?? t("inventory.na")}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("inventory.productSnapshotStock")}</span>
              <span className="font-medium">{selectedProduct?.stockLevel ?? 0} / {selectedProduct?.maxStock ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("inventory.salePrice")}</span>
              <span className="font-medium">{formatMoney(selectedProduct?.salePrice)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t("inventory.status")}</span>
              <span className="font-medium">{selectedProduct ? productStatusLabel(t, selectedProduct.status) : t("inventory.na")}</span>
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader><TableRow><TableHead>{t("inventory.historyDate")}</TableHead><TableHead>{t("inventory.historyChange")}</TableHead><TableHead>{t("inventory.historyReason")}</TableHead></TableRow></TableHeader>
                <TableBody>
                  {historyQuery.data?.data.map((entry) => <TableRow key={entry.id}><TableCell className="whitespace-nowrap text-xs">{new Date(entry.createdAt).toLocaleString()}</TableCell><TableCell className="whitespace-nowrap">{entry.beforeStock} → {entry.afterStock} <span className="text-xs text-muted-foreground">({entry.quantityDelta > 0 ? "+" : ""}{entry.quantityDelta})</span></TableCell><TableCell className="min-w-32 break-words">{entry.reason}</TableCell></TableRow>)}
                  {!historyQuery.isLoading && !historyQuery.data?.data.length && <TableRow><TableCell colSpan={3} className="py-5 text-center text-muted-foreground">{t("inventory.historyEmpty")}</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
            {historyQuery.data?.pagination && <PaginationControls page={historyPage} pageSize={8} total={historyQuery.data.pagination.total} onPageChange={setHistoryPage} />}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("inventory.deleteProductTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("inventory.deleteProductDescription").replace("{name}", deleteTarget?.name ?? "this product")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("inventory.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteProduct}>{t("inventory.delete")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ImportProductsDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        existingSkus={products.map((p) => p.sku)}
        onImported={() => {
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
          queryClient.invalidateQueries({ queryKey: ["productsPage"] });
          queryClient.invalidateQueries({ queryKey: getGetInventorySummaryQueryKey() });
        }}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("inventory.totalValue")}</p>
                {summaryLoading ? <Skeleton className="h-8 w-32 mt-1" /> : (
                  <h3 className="text-2xl font-bold mt-1 text-primary">{formatMoney(summary?.totalValue)}</h3>
                )}
                {summaryError ? <p className="text-xs text-destructive mt-2">{t("inventory.productsUnavailable")}</p> : null}
              </div>
              <div className="p-3 bg-primary/10 text-primary rounded-lg">
                <Package className="w-5 h-5" />
              </div>
            </div>
            {summaryLoading ? <Skeleton className="h-4 w-24 mt-4" /> : (
              <p className="text-xs text-muted-foreground mt-4">
                <span className={summary?.totalValueChange != null && summary.totalValueChange >= 0 ? "text-green-500" : "text-red-500"}>
                  {summary?.totalValueChange != null && summary.totalValueChange > 0 ? "+" : ""}{summary?.totalValueChange}%
                </span> {t("inventory.vsLastMonth")}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className={summary?.lowStockCount != null && summary.lowStockCount > 0 ? "border-destructive/30" : ""}>
          <CardContent className="pt-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("inventory.lowStock")}</p>
                {summaryLoading ? <Skeleton className="h-8 w-24 mt-1" /> : (
                  <h3 className="text-2xl font-bold mt-1">{summary?.lowStockCount} {t("dashboard.items")}</h3>
                )}
              </div>
              <div className={`p-3 rounded-lg ${summary?.lowStockCount != null && summary.lowStockCount > 0 ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-4">{t("inventory.requiresAttention")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("inventory.pendingReturns")}</p>
                {summaryLoading ? <Skeleton className="h-8 w-32 mt-1" /> : (
                  <h3 className="text-2xl font-bold mt-1">{formatMoney(summary?.pendingReturnsValue)}</h3>
                )}
                {summaryError ? <p className="text-xs text-destructive mt-2">{t("inventory.productsUnavailable")}</p> : null}
              </div>
              <div className="p-3 bg-secondary text-secondary-foreground rounded-lg">
                <Undo2 className="w-5 h-5" />
              </div>
            </div>
            {summaryLoading ? <Skeleton className="h-4 w-24 mt-4" /> : (
              <p className="text-xs text-muted-foreground mt-4">{t("inventory.acrossProducts").replace("{count}", String(summary?.pendingReturnsCount ?? 0))}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b border-border/50 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>{t("inventory.productCatalog")}</CardTitle>
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <Input
              placeholder={t("inventory.fitmentPlaceholder")}
              className="w-full sm:w-44 bg-muted/50 border-none"
              value={fitmentTerm}
              onChange={(e) => { setProductPage(1); setFitmentTerm(e.target.value); }}
            />
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("inventory.searchSku")}
                className="pl-9 bg-muted/50 border-none"
                value={searchTerm}
                onChange={(e) => { setProductPage(1); setSearchTerm(e.target.value); }}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {productsLoading ? (
            <div className="p-6 space-y-4">
              {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead className="w-25">{t("inventory.sku")}</TableHead>
                  <TableHead>{t("inventory.productDetails")}</TableHead>
                  <TableHead>{priceCodeMap.length > 0 ? t("inventory.costCode") : t("inventory.priceMargin")}</TableHead>
                  <TableHead className="w-25">{t("inventory.priceCode")}</TableHead>
                  <TableHead className="w-50">{t("inventory.stockLevel")}</TableHead>
                  <TableHead>{t("inventory.status")}</TableHead>
                  <TableHead className="text-right">{t("inventory.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const stockPercent = product.maxStock > 0
                    ? Math.min(100, Math.round((product.stockLevel / product.maxStock) * 100))
                    : 0;

                  return (
                    <TableRow key={product.id} className="group hover:bg-muted/20">
                      <TableCell className="font-mono text-xs text-muted-foreground">{product.sku}</TableCell>
                      <TableCell>
                        <div className="font-medium">{product.name}</div>
                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <span className="text-xs text-muted-foreground">{product.category}</span>
                          {product.warrantyMonths ? (
                            <Badge variant="outline" className="text-[10px] h-4 px-1.5 py-0">
                              {product.warrantyMonths} {t("inventory.warrantyMonthsShort")}
                            </Badge>
                          ) : null}
                          {product.reorderLevel != null ? (
                            <span className="text-[10px] text-muted-foreground">
                              {t("inventory.reorderAt")}: {product.reorderLevel}
                            </span>
                          ) : null}
                          {product.partNumber ? (
                            <Badge variant="outline" className="text-[10px] h-4 px-1.5 py-0 font-mono">
                              #{product.partNumber}
                            </Badge>
                          ) : null}
                          {product.compatibleModels ? (
                            <Badge variant="secondary" className="text-[10px] h-4 px-1.5 py-0">
                              {product.compatibleModels}
                            </Badge>
                          ) : null}
                          {product.isAmanat && (
                            <Badge variant="outline" className="text-[10px] h-4 px-1.5 py-0 bg-primary/5 text-primary border-primary/20">
                              <ShieldCheck className="w-3 h-3 mr-1" /> {t("inventory.amanatItem")}
                            </Badge>
                          )}
                          {product.isReturnable && (
                            <Badge variant="outline" className="text-[10px] h-4 px-1.5 py-0 bg-secondary/20 text-secondary-foreground border-secondary/30">
                              <Undo2 className="w-3 h-3 mr-1" /> {t("inventory.returnable")}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {priceCodeMap.length > 0 && product.costPrice != null ? (
                          <div className="font-mono font-medium">{encodePriceCode(product.costPrice, priceCodeMap)}</div>
                        ) : (
                          <div className="font-medium">{formatMoney(product.salePrice)}</div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{product.priceCode || "—"}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium">{product.stockLevel} {product.unit || t("inventory.unitPiece")}</span>
                          <span className="text-xs text-muted-foreground">{stockPercent}%</span>
                        </div>
                        <Progress
                          value={stockPercent}
                          className={`h-1.5 ${product.status === "out_of_stock" ? "bg-destructive/20 [&>div]:bg-destructive" : product.status === "low_stock" ? "bg-amber-500/20 [&>div]:bg-amber-500" : "bg-primary/20 [&>div]:bg-primary"}`}
                        />
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            product.status === 'in_stock' ? 'bg-green-500/10 text-green-500 border-green-500/20' :
                              product.status === 'low_stock' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' :
                                product.status === 'out_of_stock' ? 'bg-destructive/10 text-destructive border-destructive/20' :
                                  'bg-secondary/20 text-secondary-foreground border-secondary/30'
                          }
                        >
                          {productStatusLabel(t, product.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">{t("inventory.openMenu")}</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEditProduct(product)}>
                              <Pencil className="mr-2 h-4 w-4" /> {t("inventory.editProduct")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openAdjustStock(product)}>
                              <Package className="mr-2 h-4 w-4" /> {t("inventory.adjustStock")}
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openHistory(product)}>
                              <History className="mr-2 h-4 w-4" /> {t("inventory.viewHistory")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => setDeleteTarget({ id: product.id, name: product.name })}
                            >
                              <Trash2 className="mr-2 h-4 w-4" /> {t("inventory.delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!productsLoading && products.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      {productsError ? t("inventory.productsUnavailable") : t("inventory.noProducts")}
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          )}
          {!productsLoading ? (
            <PaginationControls
              page={productPage}
              pageSize={productPageSize}
              total={productPageData?.total ?? 0}
              onPageChange={setProductPage}
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

