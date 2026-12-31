function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Prints standalone HTML inside a hidden, isolated iframe so the main React
 * app DOM never mutates, loses focus, or freezes when the user clicks Print.
 */
export function printHtmlSafely(html: string): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  try {
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.opacity = "0";
    iframe.style.pointerEvents = "none";

    const cleanup = () => {
      window.setTimeout(() => {
        iframe.remove();
      }, 1500);
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          return;
        }
        win.focus();
        win.print();
      } catch {
        // Never crash or freeze the main app if browser blocks print
      } finally {
        cleanup();
      }
    };

    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      cleanup();
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();
    return true;
  } catch {
    return false;
  }
}

export function getSafeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export interface PrintableReceiptPayload {
  libraryName: string;
  libraryArea?: string;
  receiptNo: string;
  studentName: string;
  seatShiftLabel: string;
  amount: number;
  totalFee?: number;
  paidTotal?: number;
  balanceDue?: number;
  paidDate: string;
  periodLabel: string;
  method: string;
  isPartial?: boolean;
  discountAmount?: number;
  utrRef?: string;
  note?: string;
  collectedByName?: string;
  googleReviewUrl?: string;
  googleReviewQrDataUrl?: string;
}

export function buildReceiptPrintHtml(r: PrintableReceiptPayload): string {
  const money = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
  const row = (label: string, val: string) =>
    `<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid #ece7df;font-size:13px;">
      <span style="color:#57534e;">${escapeHtml(label)}</span>
      <strong style="color:#1c1917;text-align:right;">${escapeHtml(val)}</strong>
    </div>`;

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeHtml(r.receiptNo)}</title>
  <style>
    @page { size: auto; margin: 14mm; }
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1c1917; margin: 0; padding: 0; background: #fff; }
    .card { max-width: 420px; margin: 0 auto; border: 1.5px solid #d6cfc2; border-radius: 16px; padding: 24px; }
  </style>
</head>
<body>
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:1.5px dashed #d6cfc2;padding-bottom:14px;">
      <div>
        <div style="font-size:18px;font-weight:700;">${escapeHtml(r.libraryName)}</div>
        ${r.libraryArea ? `<div style="font-size:12px;color:#57534e;margin-top:2px;">${escapeHtml(r.libraryArea)}</div>` : ""}
      </div>
      <div style="text-align:right;">
        <div style="font-size:10px;text-transform:uppercase;color:#57534e;letter-spacing:0.06em;">Receipt No</div>
        <div style="font-family:monospace;font-size:13px;font-weight:700;color:#115e59;">${escapeHtml(r.receiptNo)}</div>
      </div>
    </div>

    <div style="margin:18px 0;background:#eef6f4;border:1px solid #cce3df;border-radius:12px;padding:14px;text-align:center;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#134e4a;font-weight:600;">Amount Paid</div>
      <div style="font-size:30px;font-weight:700;color:#115e59;margin-top:2px;">${money(r.amount)}</div>
      <div style="font-size:11px;color:#134e4a;margin-top:4px;">${escapeHtml(r.method)}${r.isPartial ? " · Part Payment" : ""}</div>
    </div>

    ${row("Student", r.studentName)}
    ${row("Seat & Shift", r.seatShiftLabel)}
    ${row("Period", r.periodLabel)}
    ${row("Paid Date", r.paidDate)}
    ${row("Payment Mode", r.method)}
    ${typeof r.totalFee === "number" ? row("Total Fee", money(r.totalFee)) : ""}
    ${typeof r.paidTotal === "number" ? row("Total Paid", money(r.paidTotal)) : ""}
    ${typeof r.balanceDue === "number" ? row("Balance Due", money(r.balanceDue)) : ""}
    ${typeof r.discountAmount === "number" && r.discountAmount > 0 ? row("Discount", `-${money(r.discountAmount)}`) : ""}
    ${r.utrRef ? row("UTR / Ref", r.utrRef) : ""}
    ${r.note ? row("Note", r.note) : ""}
    ${r.collectedByName ? row("Received By", r.collectedByName) : ""}

    ${
      getSafeHttpUrl(r.googleReviewUrl)
        ? `<div style="margin-top:16px;padding-top:12px;border-top:1.5px dashed #d6cfc2;display:flex;align-items:center;justify-content:center;gap:12px;">
            ${
              r.googleReviewQrDataUrl
                ? `<img src="${r.googleReviewQrDataUrl}" alt="Google Review QR" style="width:56px;height:56px;border:1px solid #e7e2d9;border-radius:8px;padding:3px;background:#fff;" />`
                : ""
            }
            <div style="text-align:left;font-size:11px;color:#57534e;max-width:260px;">
              <div style="font-weight:700;color:#115e59;">Google par review dein</div>
              <div style="margin-top:2px;word-break:break-all;font-size:10px;">${escapeHtml(
                getSafeHttpUrl(r.googleReviewUrl)!
              )}</div>
            </div>
          </div>`
        : ""
    }

    <div style="margin-top:18px;text-align:center;font-size:11px;color:#78716c;">
      Powered by SeatSetu · Thank you!
    </div>
  </div>
</body>
</html>`;
}

export interface PrintableQrPosterPayload {
  badge: string;
  libraryName: string;
  libraryArea?: string;
  qrDataUrl: string;
  headline: string;
  subline: string;
  footerNote?: string;
  urlText?: string;
}

export function buildQrPosterPrintHtml(p: PrintableQrPosterPayload): string {
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(p.libraryName)} — QR Poster</title>
  <style>
    @page { size: A4 portrait; margin: 16mm; }
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1c1917; margin: 0; padding: 0; background: #fff; text-align: center; }
    .poster { max-width: 540px; margin: 24px auto; border: 2px solid #115e59; border-radius: 24px; padding: 40px 32px; }
  </style>
</head>
<body>
  <div class="poster">
    <div style="font-size:13px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#0f766e;">
      SeatSetu · ${escapeHtml(p.badge)}
    </div>
    <h1 style="font-size:32px;font-weight:700;margin:10px 0 4px;">${escapeHtml(p.libraryName)}</h1>
    ${p.libraryArea ? `<div style="font-size:15px;color:#57534e;">${escapeHtml(p.libraryArea)}</div>` : ""}

    <div style="margin:30px auto;width:280px;height:280px;border:1.5px solid #e7e2d9;border-radius:20px;padding:14px;display:flex;align-items:center;justify-content:center;background:#fff;">
      <img src="${p.qrDataUrl}" alt="QR Code" style="width:100%;height:100%;object-fit:contain;" />
    </div>

    <div style="font-size:22px;font-weight:700;margin-top:8px;">${escapeHtml(p.headline)}</div>
    <div style="font-size:14px;color:#57534e;margin-top:6px;">${escapeHtml(p.subline)}</div>
    ${p.footerNote ? `<div style="font-size:12px;font-weight:600;color:#0f766e;margin-top:16px;text-transform:uppercase;letter-spacing:0.05em;">${escapeHtml(p.footerNote)}</div>` : ""}
    ${p.urlText ? `<div style="font-size:11px;color:#78716c;margin-top:20px;word-break:break-all;">${escapeHtml(p.urlText)}</div>` : ""}
  </div>
</body>
</html>`;
}
