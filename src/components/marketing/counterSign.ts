import QRCode from "qrcode";
import {qrStyleDefinition,INTEGRATED_QR_COLORS,integratedLogoPlan} from "./qrStyles.mjs";

export const CUSTOMER_ORIGIN = "https://www.localeatssa.co.za";
export const CUSTOMER_ADDRESS = "www.localeatssa.co.za";
export const COUNTER_HEADLINES = ["Hungry? Scan the menu.", "Your next bite starts here.", "Local flavour. One scan away."];
export const QR_OPTIONS = { errorCorrectionLevel: "H" as const, margin: 4, scale: 16,
  color: { dark: "#0F172A", light: "#FFFFFF" } };

// Match the Customer app's customerEntry.qrShopId contract.
function validShopId(id: string | null | undefined): boolean {
  return Boolean(id?.trim() && id.length <= 200 && !Array.from(id).some(ch => {
    const code = ch.charCodeAt(0);
    return code <= 31 || code === 127;
  }));
}

export function shopMenuUrl(id: string | number | null | undefined): string {
  if (id === null || id === undefined || !validShopId(String(id))) throw new Error("Select your verified shop first.");
  const url = new URL(CUSTOMER_ORIGIN);
  url.searchParams.set("shopId", String(id));
  return url.href;
}

export function validateMenuUrl(value: string): string {
  const url = new URL(value);
  if (url.origin !== CUSTOMER_ORIGIN || url.pathname !== "/" || !validShopId(url.searchParams.get("shopId")) || url.searchParams.getAll("shopId").length !== 1
    || [...url.searchParams.keys()].some(key => key !== "shopId") || url.hash || url.username || url.password) {
    throw new Error("A verified LocalEats shop menu link is required.");
  }
  return url.href;
}

// The visible address and all clickable/encoded destinations use the same shop.
export function printableMenuAddress(value: string): string {
  return validateMenuUrl(value).replace(/^https:\/\//, "");
}

export function centreLogoBox(size: number) {
  const unit = QR_OPTIONS.scale, outer = 5 * unit, inset = unit / 2;
  return { left: (size - outer) / 2, top: (size - outer) / 2, outer, inset };
}

export type CounterQrStyle = "dots" | "warm-dots" | "minimal" | "classic";

export async function createCounterQr(value: string, withLogo = true, style: CounterQrStyle = "dots"): Promise<string> {
  const url = validateMenuUrl(value);
  const canvas = document.createElement("canvas");
  const appearance=qrStyleDefinition(style);
  const dark=appearance.dark;
  const integrated = style === "warm-dots";
  await QRCode.toCanvas(canvas, url, {...QR_OPTIONS,color:{...QR_OPTIONS.color,dark}});
  if (appearance.dotted) {
    const matrix = QRCode.create(url, { errorCorrectionLevel: "H" }).modules;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("QR preview could not be created.");
    const unit = QR_OPTIONS.scale, offset = QR_OPTIONS.margin * unit, n = matrix.size;
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const center=(n/2+QR_OPTIONS.margin)*unit;
    const warm=integrated?ctx.createRadialGradient(center,center,0,center,center,n*unit*.68):null;
    if(warm){warm.addColorStop(0,INTEGRATED_QR_COLORS.inner);warm.addColorStop(.5,INTEGRATED_QR_COLORS.middle);warm.addColorStop(1,INTEGRATED_QR_COLORS.outer);}
    ctx.fillStyle = warm ?? dark;
    const finder = (row: number, col: number) => (row < 7 && col < 7) || (row < 7 && col >= n - 7) || (row >= n - 7 && col < 7);
    for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
      if (!matrix.get(row, col) || (!integrated && finder(row, col))) continue;
      ctx.fillStyle=integrated&&finder(row,col)?INTEGRATED_QR_COLORS.finder:(warm??dark);
      const x = offset + col * unit, y = offset + row * unit;
      // Keep timing/alignment/format modules exact. Only data modules become dots.
      if (matrix.isReserved(row, col)) ctx.fillRect(x, y, unit, unit);
      else { ctx.beginPath(); ctx.arc(x + unit / 2, y + unit / 2, unit * (integrated?0.47:0.5), 0, Math.PI * 2); ctx.fill(); }
    }
    if(!integrated) for (const [col, row] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      const x = offset + col * unit, y = offset + row * unit;
      for (const [inset, size, radius, color] of [[0, 7, 0.6, dark], [1, 5, 0.45, "#FFFFFF"], [2, 3, 0.35, dark]] as const) {
        ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x + inset * unit, y + inset * unit, size * unit, size * unit, radius * unit); ctx.fill();
      }
    }
  }
  if (withLogo) {
    const matrix = QRCode.create(url, {errorCorrectionLevel:"H"}).modules;
    const integratedBox=integrated?integratedLogoPlan(matrix):null;
    if(integratedBox){
      const logo=new Image();logo.src="/marketing-studio/qr-brand-mark.png";await logo.decode();
      const ctx=canvas.getContext("2d");if(!ctx)throw new Error("QR preview could not be created.");
      const u=QR_OPTIONS.scale,left=(QR_OPTIONS.margin+integratedBox.col)*u,top=(QR_OPTIONS.margin+integratedBox.row)*u;
      ctx.fillStyle="#FFFFFF";ctx.fillRect(left,top,integratedBox.outerModules*u,integratedBox.outerModules*u);
      ctx.drawImage(logo,left+u,top+u,integratedBox.logoModules*u,integratedBox.logoModules*u);
    }else{
    const logo = new Image();
    logo.src = "/icon.svg"; // Existing LocalEats brand asset, never a remote merchant image.
    await logo.decode();
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("QR preview could not be created.");
    const box = centreLogoBox(canvas.width);
    const first = (matrix.size - 5) / 2;
    // Longer real IDs can produce a central alignment pattern. Use the nearest
    // safe data-only square; omit the mark if no such square is near the centre.
    let placement: {row: number; col: number; distance: number} | undefined;
    for (let row = Math.max(0, first - 7); row <= Math.min(matrix.size - 5, first + 7); row++) {
      for (let col = Math.max(0, first - 7); col <= Math.min(matrix.size - 5, first + 7); col++) {
        const distance = (row - first)**2 + (col - first)**2;
        if (placement && distance >= placement.distance) continue;
        let safe = true;
        for (let r = row; r < row + 5; r++) for (let c = col; c < col + 5; c++) {
          if (matrix.isReserved(r, c)) safe = false;
        }
        if (safe) placement = {row, col, distance};
      }
    }
    if (placement) {
      const left = (QR_OPTIONS.margin + placement.col) * QR_OPTIONS.scale;
      const top = (QR_OPTIONS.margin + placement.row) * QR_OPTIONS.scale;
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(left, top, box.outer, box.outer);
      ctx.drawImage(logo, left + box.inset, top + box.inset, box.outer - 2 * box.inset, box.outer - 2 * box.inset);
    }
    }
  }
  // Hard-mask the complete quiet zone after antialiased drawing.
  const margin = QR_OPTIONS.margin * QR_OPTIONS.scale, context = canvas.getContext("2d");
  if (!context) throw new Error("QR preview could not be created.");
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, canvas.width, margin);
  context.fillRect(0, canvas.height - margin, canvas.width, margin);
  context.fillRect(0, 0, margin, canvas.height);
  context.fillRect(canvas.width - margin, 0, margin, canvas.height);
  return canvas.toDataURL("image/png");
}

export async function createCounterDesign(value: string, withLogo = true, style: CounterQrStyle = "dots") {
  const qr = await createCounterQr(value, withLogo, style);
  const frame = new Image(), code = new Image();
  frame.src = "/marketing-cloche-frame.png"; code.src = qr;
  await Promise.all([frame.decode(), code.decode()]);
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("The counter artwork could not be created.");
  ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, 1440, 1440);
  ctx.drawImage(frame, 0, 0, 1440, 1440);
  // White QR tile sits entirely inside the illustrated frame. Its quiet zone is part of the image.
  ctx.drawImage(code, 317, 367, 806, 806);
  return { qr, artwork: canvas.toDataURL("image/png") };
}

export type CounterSignContent = { shopName: string; url: string; qr: string; artwork?: string; headline: string };

export async function counterSignPdf(content: CounterSignContent, format: "a4" | "a5" = "a4") {
  validateMenuUrl(content.url);
  if (!content.qr.startsWith("data:image/png;base64,")) throw new Error("Wait for the shop QR code before downloading.");
  if (!content.shopName.trim()) throw new Error("Your verified shop name is required.");
  const {jsPDF} = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format });
  const w = doc.internal.pageSize.getWidth(), h = doc.internal.pageSize.getHeight();
  const scale = w / 210;
  const text = (value: string, y: number, size: number, bold = false, color = "#0F172A", max = 174) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size * scale); doc.setTextColor(color);
    doc.text(doc.splitTextToSize(value, max * scale), w / 2, y * scale, { align: "center" });
  };
  doc.setFillColor("#FFFFFF"); doc.rect(0, 0, w, h, "F");
  doc.setFillColor("#EA580C"); doc.rect(0, 0, w, 3 * scale, "F");
  text("VISIT", 15, 10, true, "#64748B");
  doc.setFont("helvetica", "bold"); doc.setFontSize(14 * scale);
  const address = doc.splitTextToSize(printableMenuAddress(content.url), 174 * scale);
  if (address.length > 3) throw new Error("Shop address is too long for this sign. Use the printable menu instead.");
  text(printableMenuAddress(content.url), 24, 14, true);
  doc.link(35 * scale, 18 * scale, 140 * scale, 10 * scale, { url: content.url });
  text(content.shopName.trim().slice(0, 100), 46, 21, true);
  text(content.headline.trim().slice(0, 64) || COUNTER_HEADLINES[0], 67, 29, true, "#9A3412");
  text("Open your camera. Point. Tap the link.", 85, 13);
  if (content.artwork) {
    if (!content.artwork.startsWith("data:image/png;base64,")) throw new Error("The counter artwork is not ready.");
    doc.addImage(content.artwork, "PNG", 25 * scale, 91 * scale, 160 * scale, 160 * scale);
    doc.link(25*scale,91*scale,160*scale,160*scale,{url: content.url});
  } else {
    const qrSize = 112 * scale;
    doc.addImage(content.qr, "PNG", (w - qrSize) / 2, 102 * scale, qrSize, qrSize);
    doc.link((w-qrSize)/2,102*scale,qrSize,qrSize,{url: content.url});
    text("Browse the menu. Find your favourite.", 229, 15, true);
    text("LocalEats", 245, 17, true);
  }
  text("Pickup only  |  Pay at the shop", 262, 13, true, "#9A3412");
  text("Ordering depends on your location and shop availability.", 275, 10);
  text("Camera not scanning? Type the shop address above (join lines).", 287, 9);
  return doc;
}
