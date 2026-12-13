// Turns an uploaded file into page images (plus a PDF's text), in the browser.

export type FilePage = { image: string; text: string };

const MAX_SIDE = 2000;
const MAX_PAGES = 20;

function toJpeg(source: CanvasImageSource, width: number, height: number): string {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // transparent areas would turn black in JPEG
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.92);
}

async function pdfPages(file: File): Promise<FilePage[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const loading = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await loading.promise;
  try {
    const pages: FilePage[] = [];
    for (let i = 1; i <= Math.min(pdf.numPages, MAX_PAGES); i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, viewport }).promise;
      const content = await page.getTextContent();
      const text = content.items.map((item) => ("str" in item ? item.str : "")).filter(Boolean).join(" ");
      pages.push({ image: toJpeg(canvas, canvas.width, canvas.height), text });
    }
    return pages;
  } finally {
    await loading.destroy();
  }
}

export async function filePages(file: File): Promise<FilePage[]> {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) return pdfPages(file);
  const bitmap = await createImageBitmap(file);
  return [{ image: toJpeg(bitmap, bitmap.width, bitmap.height), text: "" }];
}
