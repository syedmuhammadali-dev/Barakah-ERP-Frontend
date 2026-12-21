"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, PieChart as PieChartIcon, TrendingUp, Wallet } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";
import { apiRequest } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useAppLocale } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type PaymentReport = {
  from: string;
  to: string;
  total: number;
  transactionCount: number;
  methods: { paymentMethod: string; total: number; count: number; share: number }[];
};

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

function ymd(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return ymd(date);
}

function methodLabel(method: string) {
  const label = method.replaceAll("_", " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function PaymentReport() {
  const { t } = useAppLocale();
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(ymd(new Date()));
  const rangeValid = Boolean(from && to && from <= to);

  const { data, isLoading, isError } = useQuery<PaymentReport>({
    queryKey: ["payment-report", from, to],
    queryFn: () =>
      apiRequest<PaymentReport>(
        `/api/reports/payment-methods?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      ),
    enabled: rangeValid,
  });

  const averageSale = data && data.transactionCount > 0 ? data.total / data.transactionCount : 0;
  const topMethod = data?.methods[0]?.paymentMethod ?? "—";
  const chartData = useMemo(
    () =>
      (data?.methods ?? []).map((method) => ({
        ...method,
        label: methodLabel(method.paymentMethod),
      })),
    [data],
  );

  const applyPreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);
    setFrom(ymd(start));
    setTo(ymd(end));
  };

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      [t("paymentReport.method"), t("paymentReport.count"), t("paymentReport.totalSales"), t("paymentReport.share")],
      ...data.methods.map((method) => [
        methodLabel(method.paymentMethod),
        String(method.count),
        String(method.total),
        `${method.share}%`,
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `payment-report-${from}-to-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("paymentReport.title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("paymentReport.description")}</p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data || data.methods.length === 0}>
          <Download className="mr-2 h-4 w-4" />
          {t("paymentReport.exportCsv")}
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{t("paymentReport.from")}</span>
            <Input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">{t("paymentReport.to")}</span>
            <Input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => applyPreset(0)}>
              {t("paymentReport.today")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => applyPreset(6)}>
              {t("paymentReport.last7")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => applyPreset(29)}>
              {t("paymentReport.last30")}
            </Button>
          </div>
          {!rangeValid && (
            <p className="text-sm text-destructive sm:ml-auto">{t("paymentReport.invalidRange")}</p>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="p-6 text-sm text-destructive">{t("paymentReport.loadFailed")}</CardContent>
        </Card>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              icon={<Wallet className="h-4 w-4" />}
              label={t("paymentReport.totalSales")}
              value={formatMoney(data.total)}
            />
            <SummaryCard
              icon={<TrendingUp className="h-4 w-4" />}
              label={t("paymentReport.transactions")}
              value={String(data.transactionCount)}
            />
            <SummaryCard
              icon={<PieChartIcon className="h-4 w-4" />}
              label={t("paymentReport.averageSale")}
              value={formatMoney(averageSale)}
            />
            <SummaryCard
              icon={<Wallet className="h-4 w-4" />}
              label={t("paymentReport.topMethod")}
              value={topMethod === "—" ? "—" : methodLabel(topMethod)}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">{t("paymentReport.methods")}</CardTitle>
              </CardHeader>
              <CardContent>
                {chartData.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">{t("paymentReport.empty")}</p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          dataKey="total"
                          nameKey="label"
                          innerRadius={55}
                          outerRadius={90}
                          paddingAngle={2}
                        >
                          {chartData.map((entry, index) => (
                            <Cell key={entry.paymentMethod} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <RechartsTooltip formatter={(value) => formatMoney(Number(value))} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {chartData.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {chartData.map((entry, index) => (
                      <div key={entry.paymentMethod} className="flex items-center gap-2 text-sm">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        <span>{entry.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="overflow-hidden lg:col-span-3">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("paymentReport.method")}</TableHead>
                      <TableHead className="text-right">{t("paymentReport.count")}</TableHead>
                      <TableHead className="text-right">{t("paymentReport.totalSales")}</TableHead>
                      <TableHead className="text-right">{t("paymentReport.share")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.methods.map((method) => (
                      <TableRow key={method.paymentMethod}>
                        <TableCell className="font-medium">{methodLabel(method.paymentMethod)}</TableCell>
                        <TableCell className="text-right tabular-nums">{method.count}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatMoney(method.total)}</TableCell>
                        <TableCell className="text-right tabular-nums">{method.share}%</TableCell>
                      </TableRow>
                    ))}
                    {data.methods.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                          {t("paymentReport.empty")}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {icon}
          <span>{label}</span>
        </div>
        <p className="mt-2 break-words text-xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}
