"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, CircleDollarSign, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiRequest } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useAppLocale } from "@/lib/i18n";
import { PaginationControls } from "@/components/pagination-controls";

type PriceHistoryEntry = {
  id: number;
  productId: number;
  productName: string;
  priceType: "sale" | "cost";
  oldPrice: number | null;
  newPrice: number;
  source: string;
  createdAt: string;
};

export function PriceHistory() {
  const { t, isUrdu } = useAppLocale();
  const [search, setSearch] = useState("");
  const [priceType, setPriceType] = useState<"all" | "sale" | "cost">("all");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["product-price-history"],
    queryFn: () => apiRequest<PriceHistoryEntry[]>("/api/products/price-history?limit=500"),
  });

  const rows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (data ?? []).filter((entry) =>
      (priceType === "all" || entry.priceType === priceType) &&
      (!term || entry.productName.toLocaleLowerCase().includes(term)),
    );
  }, [data, priceType, search]);
  const pageSize = 25;
  const visibleRows = useMemo(() => rows.slice((page - 1) * pageSize, page * pageSize), [rows, page]);
  useEffect(() => setPage(1), [search, priceType]);

  const typeLabel = (entry: PriceHistoryEntry) =>
    entry.priceType === "sale" ? t("priceHistory.salePrice") : t("priceHistory.costPrice");
  const sourceLabel = (source: string) => {
    if (source === "product_created") return t("priceHistory.newProduct");
    if (source === "import") return t("priceHistory.import");
    if (source === "purchase_bill") return t("priceHistory.purchaseBill");
    if (source === "initial_snapshot") return t("priceHistory.initialSnapshot");
    return t("priceHistory.manualEdit");
  };
  const dateLabel = (value: string) => new Intl.DateTimeFormat(isUrdu ? "ur-PK" : "en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("priceHistory.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("priceHistory.description")}</p>
        </div>
        <div className="flex min-w-0 flex-col gap-2 sm:w-80 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("priceHistory.search")} />
          </div>
          <select
            className="h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm sm:w-40"
            value={priceType}
            onChange={(event) => setPriceType(event.target.value as "all" | "sale" | "cost")}
            aria-label={t("priceHistory.allTypes")}
          >
            <option value="all">{t("priceHistory.allTypes")}</option>
            <option value="sale">{t("priceHistory.salePrice")}</option>
            <option value="cost">{t("priceHistory.costPrice")}</option>
          </select>
        </div>
      </div>

      <Card className="min-w-0">
        <CardHeader className="px-4 sm:px-6">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <CircleDollarSign className="h-5 w-5 shrink-0 text-primary" />
            {t("priceHistory.title")}
          </CardTitle>
          <CardDescription>{t("priceHistory.showingLimit")}</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0 px-3 sm:px-6">
          {isLoading ? (
            <div className="space-y-3 py-2">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-14 w-full" />)}</div>
          ) : isError ? (
            <p className="py-8 text-center text-sm text-destructive">{t("priceHistory.error")}</p>
          ) : rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("priceHistory.empty")}</p>
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {visibleRows.map((entry) => (
                  <article key={entry.id} className="min-w-0 rounded-lg border p-3">
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{entry.productName}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{dateLabel(entry.createdAt)}</p>
                      </div>
                      <Badge variant="outline" className="shrink-0">{typeLabel(entry)}</Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 text-sm">
                      <div><p className="text-xs text-muted-foreground">{t("priceHistory.previous")}</p><p>{entry.oldPrice == null ? "—" : formatMoney(entry.oldPrice)}</p></div>
                      <div><p className="text-xs text-muted-foreground">{t("priceHistory.current")}</p><p className="flex items-center gap-1 font-semibold">{entry.oldPrice != null && (entry.newPrice > entry.oldPrice ? <ArrowUp className="h-3.5 w-3.5 text-emerald-600" /> : entry.newPrice < entry.oldPrice ? <ArrowDown className="h-3.5 w-3.5 text-destructive" /> : null)}{formatMoney(entry.newPrice)}</p></div>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{sourceLabel(entry.source)}</p>
                  </article>
                ))}
              </div>
              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("priceHistory.product")}</TableHead>
                      <TableHead>{t("priceHistory.type")}</TableHead>
                      <TableHead>{t("priceHistory.previous")}</TableHead>
                      <TableHead>{t("priceHistory.current")}</TableHead>
                      <TableHead>{t("priceHistory.source")}</TableHead>
                      <TableHead>{t("priceHistory.changedAt")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleRows.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-medium">{entry.productName}</TableCell>
                        <TableCell><Badge variant="outline">{typeLabel(entry)}</Badge></TableCell>
                        <TableCell>{entry.oldPrice == null ? "—" : formatMoney(entry.oldPrice)}</TableCell>
                        <TableCell className="font-semibold">{formatMoney(entry.newPrice)}</TableCell>
                        <TableCell>{sourceLabel(entry.source)}</TableCell>
                        <TableCell className="whitespace-nowrap">{dateLabel(entry.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <PaginationControls page={page} pageSize={pageSize} total={rows.length} onPageChange={setPage} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
