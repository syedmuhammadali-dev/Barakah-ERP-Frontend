"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Upload, Trash2, AlertTriangle, FileSpreadsheet } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api-error";
import { useToast } from "@/hooks/use-toast";
import { useAppLocale } from "@/lib/i18n";
import { PaginationControls } from "@/components/pagination-controls";
import {
  extractRowsFromFile,
  validateImportRows,
  type ImportRow,
} from "@/lib/product-import";

interface ImportProductsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingSkus: string[];
  onImported: () => void;
}

type EditableField = "name" | "sku" | "category" | "brand" | "salePrice" | "costPrice" | "stockLevel" | "maxStock";

export function ImportProductsDialog({ open, onOpenChange, existingSkus, onImported }: ImportProductsDialogProps) {
  const { t } = useAppLocale();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 25;
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(rows.length / pageSize));
    if (page > lastPage) setPage(lastPage);
  }, [page, rows.length]);

  const existingSkuSet = useMemo(
    () => new Set(existingSkus.map((sku) => sku.trim().toLowerCase())),
    [existingSkus],
  );

  const reset = () => {
    setRows([]);
    setFileName(null);
    setIsParsing(false);
    setIsSaving(false);
    setPage(1);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setFileName(file.name);
    setIsParsing(true);
    try {
      const extracted = await extractRowsFromFile(file);
      if (extracted.length === 0) {
        toast({
          title: t("inventory.importNoRowsFound"),
          description: t("inventory.importNoRowsFoundHint"),
          variant: "destructive",
        });
      }
      setRows(validateImportRows(extracted, existingSkuSet));
    } catch (error) {
      toast({
        title: t("inventory.importExtractionFailed"),
        description: getApiErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsParsing(false);
    }
  };

  const updateRow = (id: string, field: EditableField, value: string) => {
    setRows((current) => {
      const next = current.map((row) => (row.id === id ? { ...row, [field]: value } : row));
      return validateImportRows(next, existingSkuSet);
    });
  };

  const toggleInclude = (id: string) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, include: !row.include } : row)));
  };

  const removeRow = (id: string) => {
    setRows((current) => validateImportRows(current.filter((row) => row.id !== id), existingSkuSet));
  };

  const includedCount = rows.filter((row) => row.include).length;
  const duplicateCount = rows.filter((row) => row.isDuplicate).length;
  const invalidCount = rows.filter((row) => row.issues.length > 0 && !row.isDuplicate).length;

  const handleSave = async () => {
    const toSave = rows.filter((row) => row.include);
    if (toSave.length === 0) return;
    setIsSaving(true);
    try {
      const payload = toSave.map((row) => ({
        name: row.name.trim(),
        sku: row.sku.trim(),
        category: row.category.trim(),
        brand: row.brand.trim() || undefined,
        salePrice: Number(row.salePrice),
        costPrice: row.costPrice.trim() ? Number(row.costPrice) : undefined,
        priceCode: row.priceCode.trim() || undefined,
        barcode: row.barcode.trim() || undefined,
        stockLevel: row.stockLevel.trim() ? Number(row.stockLevel) : 0,
        maxStock: row.maxStock.trim() ? Number(row.maxStock) : 100,
      }));
      const result = await apiRequest<{ created: number; skipped: { sku: string; reason: string }[] }>(
        "/api/products/bulk",
        { method: "POST", body: JSON.stringify({ products: payload }) },
      );
      toast({
        title: t("inventory.importSuccessTitle"),
        description: t("inventory.importSuccessDescription")
          .replace("{created}", String(result.created))
          .replace("{skipped}", String(result.skipped.length)),
      });
      onImported();
      handleOpenChange(false);
    } catch (error) {
      toast({
        title: t("inventory.importSaveFailed"),
        description: getApiErrorMessage(error),
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const editableCell = (row: ImportRow, field: EditableField, className?: string) => (
    <Input
      value={row[field]}
      onChange={(e) => updateRow(row.id, field, e.target.value)}
      className={`h-8 text-xs ${className ?? ""}`}
    />
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{t("inventory.importProductsTitle")}</DialogTitle>
          <DialogDescription>{t("inventory.importProductsDescription")}</DialogDescription>
        </DialogHeader>

        {rows.length === 0 ? (
          <div className="space-y-3">
            <label
              htmlFor="product-import-file"
              className="flex flex-col items-center justify-center gap-2 border border-dashed border-border rounded-md py-10 cursor-pointer hover:bg-accent transition-colors text-sm"
            >
              <Upload className="w-6 h-6 text-muted-foreground" />
              {isParsing ? t("inventory.importProcessing") : t("inventory.importUploadPrompt")}
            </label>
            <input
              ref={fileInputRef}
              id="product-import-file"
              type="file"
              accept=".csv,.xlsx,.xls,application/pdf"
              className="hidden"
              disabled={isParsing}
              onChange={handleFileChange}
            />
            <p className="text-xs text-muted-foreground">{t("inventory.importUploadHint")}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <FileSpreadsheet className="w-4 h-4" /> {fileName}
              </div>
              <div className="flex gap-2 text-xs">
                <Badge variant="outline">{t("inventory.importRowsTotal").replace("{count}", String(rows.length))}</Badge>
                <Badge variant="outline" className="border-primary/30 text-primary">
                  {t("inventory.importRowsIncluded").replace("{count}", String(includedCount))}
                </Badge>
                {duplicateCount > 0 ? (
                  <Badge variant="outline" className="border-amber-500/30 text-amber-600 dark:text-amber-400">
                    {t("inventory.importRowsDuplicate").replace("{count}", String(duplicateCount))}
                  </Badge>
                ) : null}
                {invalidCount > 0 ? (
                  <Badge variant="outline" className="border-destructive/30 text-destructive">
                    {t("inventory.importRowsInvalid").replace("{count}", String(invalidCount))}
                  </Badge>
                ) : null}
              </div>
            </div>

            <div className="overflow-x-auto border border-border rounded-md max-h-[45vh]">
              <Table>
                <TableHeader className="bg-muted/30 sticky top-0">
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead className="min-w-37.5">{t("inventory.productName")}</TableHead>
                    <TableHead className="min-w-25">{t("inventory.sku")}</TableHead>
                    <TableHead className="min-w-25">{t("inventory.category")}</TableHead>
                    <TableHead className="min-w-25">{t("inventory.brand")}</TableHead>
                    <TableHead className="min-w-20">{t("inventory.salePrice")}</TableHead>
                    <TableHead className="min-w-20">{t("inventory.costPrice")}</TableHead>
                    <TableHead className="min-w-16">{t("inventory.stockLevel")}</TableHead>
                    <TableHead className="min-w-16">{t("inventory.maxStock")}</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <AnimatePresence initial={false}>
                    {rows.slice((page - 1) * pageSize, page * pageSize).map((row) => (
                      <motion.tr
                        key={row.id}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.15 }}
                        className={`border-b border-border/50 ${
                          row.isDuplicate
                            ? "bg-amber-500/10"
                            : row.issues.length > 0
                              ? "bg-destructive/5"
                              : ""
                        }`}
                      >
                        <TableCell className="align-top pt-2.5">
                          <input
                            type="checkbox"
                            checked={row.include}
                            disabled={row.issues.length > 0}
                            onChange={() => toggleInclude(row.id)}
                            title={row.issues.join(", ")}
                          />
                        </TableCell>
                        <TableCell>{editableCell(row, "name", "min-w-35")}</TableCell>
                        <TableCell>{editableCell(row, "sku", "min-w-22")}</TableCell>
                        <TableCell>{editableCell(row, "category", "min-w-22")}</TableCell>
                        <TableCell>{editableCell(row, "brand", "min-w-22")}</TableCell>
                        <TableCell>{editableCell(row, "salePrice", "w-20")}</TableCell>
                        <TableCell>{editableCell(row, "costPrice", "w-20")}</TableCell>
                        <TableCell>{editableCell(row, "stockLevel", "w-16")}</TableCell>
                        <TableCell>{editableCell(row, "maxStock", "w-16")}</TableCell>
                        <TableCell>
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeRow(row.id)}>
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          </Button>
                        </TableCell>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </TableBody>
              </Table>
            </div>
            <PaginationControls page={page} pageSize={pageSize} total={rows.length} onPageChange={setPage} />
            {rows.some((row) => row.issues.length > 0) ? (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> {t("inventory.importIssuesHint")}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          {rows.length > 0 ? (
            <Button type="button" variant="outline" onClick={reset} disabled={isSaving}>
              {t("inventory.importStartOver")}
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={handleSave}
            disabled={rows.length === 0 || includedCount === 0 || isSaving}
          >
            {isSaving
              ? t("inventory.importSaving")
              : t("inventory.importSaveButton").replace("{count}", String(includedCount))}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
