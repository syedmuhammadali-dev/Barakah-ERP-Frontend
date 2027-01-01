"use client";

import { useEffect, useRef, useState } from "react";
import { Printer, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getBillPdfPreviewUrl, type BillData } from "@/lib/bill-pdf";
import { formatMoney } from "@/lib/format";
import { useAppLocale } from "@/lib/i18n";

interface InvoicePreviewDialogProps {
  bill: BillData | null;
  onOpenChange: (open: boolean) => void;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function printThermalReceipt(bill: BillData) {
  const popup = window.open("", "_blank", "width=340,height=640");
  if (!popup) return;
  const rows = bill.items
    .map((item) => {
      const lineTotal = item.lineTotal ?? item.quantity * item.unitPrice;
      return `<tr>
        <td>${escapeHtml(item.productName)}</td>
        <td style="text-align:right">${item.quantity}</td>
        <td style="text-align:right">${escapeHtml(formatMoney(lineTotal))}</td>
      </tr>`;
    })
    .join("");
  const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(bill.invoiceId)}</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  body { font-family: monospace; width: 72mm; margin: 0 auto; font-size: 11px; color: #000; }
  h2 { text-align: center; margin: 0 0 2px; font-size: 14px; }
  .center { text-align: center; }
  .muted { color: #333; font-size: 10px; }
  hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 2px 0; vertical-align: top; }
  .total { font-weight: bold; font-size: 12px; }
</style></head>
<body>
  <h2>${escapeHtml(bill.shopName)}</h2>
  <div class="center muted">${escapeHtml(bill.labels.billTitle)}</div>
  <hr />
  <div>${escapeHtml(bill.labels.billInvoice)}: ${escapeHtml(bill.invoiceId)}</div>
  <div>${escapeHtml(bill.labels.billDate)}: ${escapeHtml(bill.saleDate)}</div>
  <div>${escapeHtml(bill.labels.billCustomer)}: ${escapeHtml(bill.customerName)}</div>
  <div>${escapeHtml(bill.labels.billPayment)}: ${escapeHtml(bill.paymentMethodLabel)}</div>
  <hr />
  <table>
    <thead><tr><th style="text-align:left">${escapeHtml(bill.labels.billItem)}</th><th style="text-align:right">${escapeHtml(bill.labels.billQty)}</th><th style="text-align:right">${escapeHtml(bill.labels.billTotal)}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <hr />
  ${bill.discount > 0 ? `<div style="display:flex;justify-content:space-between"><span>${escapeHtml(bill.labels.billDiscount)}</span><span>-${escapeHtml(formatMoney(bill.discount))}</span></div>` : ""}
  <div class="total" style="display:flex;justify-content:space-between"><span>${escapeHtml(bill.labels.billGrandTotal)}</span><span>${escapeHtml(formatMoney(bill.total))}</span></div>
  <hr />
  <div class="center muted">Goods once sold can be exchanged within 7 days with receipt.</div>
</body></html>`;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();
  popup.print();
}

/** Renders a sale/bill invoice PDF inline in a dialog (an <iframe> pointed
 *  at a Blob URL) so the user can look before downloading or printing. */
export function InvoicePreviewDialog({ bill, onOpenChange }: InvoicePreviewDialogProps) {
  const { t } = useAppLocale();
  const [url, setUrl] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (!bill) {
      setUrl(null);
      return;
    }
    const objectUrl = getBillPdfPreviewUrl(bill);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [bill]);

  return (
    <Dialog open={Boolean(bill)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl h-[85vh] flex flex-col">
        <DialogHeader className="flex flex-row items-center justify-between gap-2 pr-8">
          <DialogTitle>{t("sales.invoicePreview")}</DialogTitle>
          {bill ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => printThermalReceipt(bill)}>
                <Receipt className="mr-1.5 h-4 w-4" /> Thermal 80mm
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => iframeRef.current?.contentWindow?.print()}
              >
                <Printer className="mr-1.5 h-4 w-4" /> Print A4
              </Button>
            </div>
          ) : null}
        </DialogHeader>
        <div className="flex-1 min-h-0 rounded-md border border-border overflow-hidden">
          {url ? (
            <iframe ref={iframeRef} src={url} title="Invoice preview" className="w-full h-full" />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
