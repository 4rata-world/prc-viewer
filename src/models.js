import { PDFDocument, PDFDict, PDFName, PDFRawStream, decodePDFRawStream } from "pdf-lib";

const name = (s) => PDFName.of(s);

// PDF 内の PRC データをページ順に集める
export async function findModels(bytes) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const isPRC = (o) => o instanceof PDFRawStream && o.dict.get(name("Subtype")) === name("PRC");
  const found = new Map(); // stream -> ページ番号

  doc.getPages().forEach((page, i) => {
    const annots = page.node.Annots();
    for (let j = 0; j < (annots?.size() ?? 0); j++) {
      const annot = annots.lookup(j);
      if (!(annot instanceof PDFDict)) continue;
      let data = annot.lookup(name("3DD"));
      if (data instanceof PDFDict) data = data.lookup(name("3DD")); // 3D 参照辞書
      if (isPRC(data) && !found.has(data)) found.set(data, i + 1);
    }
  });
  // 注釈からたどれないデータも末尾に加える
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (isPRC(obj) && !found.has(obj)) found.set(obj, null);
  }

  return [...found].map(([stream, page], i) => ({
    label: `作品 ${i + 1}${page ? `（${page}ページ）` : ""}`,
    decode: () => decodePDFRawStream(stream).decode(),
  }));
}
