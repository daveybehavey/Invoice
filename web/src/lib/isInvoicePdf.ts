// Same-origin NoteBill output only. pdf-lib may repair a missing cross-reference
// table when loading, so verify the expected file ending before parsing.
export async function isInvoicePdf(blob: Blob): Promise<boolean> {
  if (!/^%PDF-\d\.\d[\r\n]/.test(await blob.slice(0, 10).text())) return false;
  const tail = await blob.slice(-1024).text();
  const footer = /(?:^|[\r\n])startxref\s+(\d{1,16})\s+%%EOF\s*$/.exec(tail);
  if (!footer) return false;
  const offset = Number(footer[1]);
  if (!Number.isSafeInteger(offset) || offset < 9 || offset >= blob.size) return false;
  const target = await blob.slice(offset, offset + 512).text();
  if (/^xref\s/.test(target)) {
    if (!/\btrailer\s*<<[\s\S]*?\/Root\s+\d+\s+\d+\s+R\b[\s\S]*?>>\s*$/.test(tail.slice(0, footer.index))) return false;
    if (!/^xref\s+\d+\s+\d+\s+\d{10} \d{5} [fn]\s/.test(target)) return false;
  } else if (!/^\d+\s+\d+\s+obj\s*<</.test(target) ||
             !/\/Type\s*\/XRef\b/.test(target) ||
             !/endstream\s+endobj\s*$/.test(tail.slice(0, footer.index))) {
    return false;
  }

  try {
    // Keep the PDF reader out of the initial page bundle.
    const { PDFDocument, PDFName, PDFArray, PDFRawStream } = await import("pdf-lib");
    const doc = await PDFDocument.load(await blob.arrayBuffer(), {
      throwOnInvalidObject: true,
      updateMetadata: false
    });
    const pages = doc.getPages();
    if (pages.length === 0 || pages.length !== doc.catalog.Pages().Count().asNumber()) return false;
    // These ceilings apply to decoded page instructions, not embedded images or fonts.
    let remaining = 16 * 1024 * 1024;
    for (const page of pages) {
      const { width, height } = page.getSize();
      if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) return false;
      const content = page.node.lookup(PDFName.of("Contents"));
      const streams = content instanceof PDFArray ? content.asArray() : [content];
      if (!streams.length) return false;
      for (const item of streams) {
        const stream = doc.context.lookup(item);
        if (!(stream instanceof PDFRawStream)) return false;
        const bytes = stream.getContents();
        const filter = stream.dict.lookup(PDFName.of("Filter"));
        if (!filter) {
          remaining -= bytes.byteLength;
          if (remaining < 0 || !bytes.some(byte => byte > 32)) return false;
          continue;
        }

        // NoteBill uses FlateDecode. Read through EOF to validate the checksum.
        // An unsupported reader or encoding should use the existing print path.
        if (filter !== PDFName.of("FlateDecode") || typeof DecompressionStream !== "function") return false;
        const reader = new Blob([new Uint8Array(bytes)]).stream()
          .pipeThrough(new DecompressionStream("deflate")).getReader();
        try {
          let hasContent = false;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            remaining -= value.byteLength;
            if (remaining < 0) {
              await reader.cancel();
              return false;
            }
            if (!hasContent) hasContent = value.some(byte => byte > 32);
          }
          if (!hasContent) return false;
        } finally {
          reader.releaseLock();
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}
