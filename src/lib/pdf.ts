let workerConfigured = false;

export async function extractTextFromUploadedFile(file: File) {
  const fileName = file.name.toLowerCase();

  if (file.type === "text/plain" || fileName.endsWith(".txt")) {
    return file.text();
  }

  if (file.type === "application/pdf" || fileName.endsWith(".pdf")) {
    return extractPdfText(file);
  }

  throw new Error("Only PDF and TXT files are supported right now.");
}

async function extractPdfText(file: File) {
  const pdfjs = await import("pdfjs-dist");

  if (!workerConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
    workerConfigured = true;
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    if (text) {
      pages.push(text);
    }
  }

  return pages.join("\n\n");
}
