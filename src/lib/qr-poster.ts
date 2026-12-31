export interface QrPosterPngOptions {
  filename: string;
  badge: string;
  libraryName: string;
  libraryArea?: string;
  qrDataUrl: string;
  headline: string;
  subline: string;
  footerNote?: string;
  urlText?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load QR image"));
    img.src = src;
  });
}

/**
 * Generates and downloads a print-ready 1200x1600 PNG poster containing
 * the library name, heading, crisp QR code, instructions, and SeatSetu footer.
 */
export async function downloadQrPosterPng(
  opts: QrPosterPngOptions
): Promise<boolean> {
  if (typeof document === "undefined") return false;
  try {
    const width = 1200;
    const height = 1600;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;

    const fontStack =
      'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    // Outer white background (print-ready)
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    // Subtle warm poster card with teal border
    drawRoundedRect(ctx, 56, 56, width - 112, height - 112, 48);
    ctx.fillStyle = "#FAF7F2";
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#115E59";
    ctx.stroke();

    // Top badge
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0F766E";
    ctx.font = `700 28px ${fontStack}`;
    ctx.fillText(`SEATSETU  ·  ${opts.badge.toUpperCase()}`, width / 2, 168);

    // Library name (wrapped cleanly if long)
    ctx.fillStyle = "#1C1917";
    ctx.font = `700 64px ${fontStack}`;
    const nameLines = wrapText(ctx, opts.libraryName, width - 220).slice(0, 2);
    let y = 262;
    for (const line of nameLines) {
      ctx.fillText(line, width / 2, y);
      y += 76;
    }

    // Area / City
    if (opts.libraryArea?.trim()) {
      ctx.fillStyle = "#57534E";
      ctx.font = `500 32px ${fontStack}`;
      ctx.fillText(opts.libraryArea.trim(), width / 2, y + 6);
      y += 56;
    }

    // QR Code white card
    const qrBoxSize = 680;
    const qrBoxX = (width - qrBoxSize) / 2;
    const qrBoxY = Math.max(410, y + 28);
    drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 36);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#E7E2D9";
    ctx.stroke();

    const qrImg = await loadImage(opts.qrDataUrl);
    const pad = 42;
    ctx.drawImage(
      qrImg,
      qrBoxX + pad,
      qrBoxY + pad,
      qrBoxSize - pad * 2,
      qrBoxSize - pad * 2
    );

    // Headline below QR
    let belowY = qrBoxY + qrBoxSize + 84;
    ctx.fillStyle = "#1C1917";
    ctx.font = `700 46px ${fontStack}`;
    const headlineLines = wrapText(ctx, opts.headline, width - 200).slice(0, 2);
    for (const line of headlineLines) {
      ctx.fillText(line, width / 2, belowY);
      belowY += 56;
    }

    // Subline
    ctx.fillStyle = "#57534E";
    ctx.font = `500 30px ${fontStack}`;
    const subLines = wrapText(ctx, opts.subline, width - 220).slice(0, 2);
    belowY += 8;
    for (const line of subLines) {
      ctx.fillText(line, width / 2, belowY);
      belowY += 40;
    }

    // Optional footer note (e.g. OPTIONAL ATTENDANCE)
    if (opts.footerNote?.trim()) {
      ctx.fillStyle = "#0F766E";
      ctx.font = `700 24px ${fontStack}`;
      ctx.fillText(opts.footerNote.trim().toUpperCase(), width / 2, belowY + 26);
    }

    // URL at bottom
    if (opts.urlText?.trim()) {
      ctx.fillStyle = "#78716C";
      ctx.font = `500 22px ${fontStack}`;
      const shortUrl =
        opts.urlText.length > 64
          ? `${opts.urlText.slice(0, 61)}...`
          : opts.urlText;
      ctx.fillText(shortUrl, width / 2, height - 122);
    }

    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = opts.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  } catch {
    return false;
  }
}
