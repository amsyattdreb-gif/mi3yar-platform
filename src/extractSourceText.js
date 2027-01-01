import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import mammoth from "mammoth/mammoth.browser";
import { createWorker } from "tesseract.js";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_EXTRACT_BYTES = 50 * 1024 * 1024;

export async function extractSourceText(file, onProgress = () => {}) {
  if (!file) throw new Error("لم يتم اختيار ملف.");
  if (file.size > MAX_EXTRACT_BYTES) throw new Error("حجم الملف يتجاوز 50 MB.");
  const name = file.name.toLowerCase();

  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await pdfjsLib.getDocument({ data }).promise;
    const pages = [];
    for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
      const page = await pdf.getPage(pageNo);
      const content = await page.getTextContent();
      const text = content.items.map(item => item.str || "").join(" ").replace(/\s+/g, " ").trim();
      pages.push(`--- الصفحة ${pageNo} ---\n${text}`);
      onProgress({ page: pageNo, total: pdf.numPages, percent: Math.round(pageNo / pdf.numPages * 100) });
    }
    return { text: pages.join("\n\n"), pages: pdf.numPages, method: "pdf-text" };
  }

  if (name.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return { text: result.value || "", pages: null, method: "docx-text" };
  }

  if (/\.(png|jpe?g|webp|bmp|tiff?)$/.test(name) || file.type.startsWith("image/")) {
    const worker = await createWorker("ara+eng", 1, {
      logger: message => {
        if (message.status === "recognizing text") onProgress({ percent: Math.round((message.progress || 0) * 100) });
      }
    });
    try {
      const result = await worker.recognize(file);
      return { text: result.data.text || "", pages: 1, method: "ocr-ara-eng" };
    } finally {
      await worker.terminate();
    }
  }

  if (name.endsWith(".txt")) {
    return { text: await file.text(), pages: 1, method: "plain-text" };
  }

  if (name.endsWith(".doc")) {
    throw new Error("ملفات DOC القديمة غير مدعومة للاستخراج المباشر. احفظها بصيغة DOCX ثم أعد رفعها.");
  }

  throw new Error("نوع الملف غير مدعوم. استخدم PDF أو DOCX أو صورة أو TXT.");
}
