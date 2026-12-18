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
    const { PDFDocument, PDFName, PDFArray, PDFStream } = await import("pdf-lib");
    const doc = await PDFDocument.load(await blob.arrayBuffer(), {
      throwOnInvalidObject: true,
      updateMetadata: false
    });
    const pages = doc.getPages();
    if (pages.length === 0 || pages.length !== doc.catalog.Pages().Count().asNumber()) return false;
    return pages.every(page => {
      const { width, height } = page.getSize();
      if (!(Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0)) return false;
      const content = page.node.lookup(PDFName.of("Contents"));
      const streams = content instanceof PDFArray ? content.asArray() : [content];
      return streams.length > 0 && streams.every(item => {
        const stream = doc.context.lookup(item);
        return stream instanceof PDFStream && stream.getContentsSize() > 0;
      });
    });
  } catch {
    return false;
  }
}
