"use client";

import { FileText, LoaderCircle } from "lucide-react";
import { Document, Page, pdfjs } from "react-pdf";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export function NotesPdfThumbnailPreview({ source, title }: { source: string; title: string }) {
  return <span className="material-image-thumbnail material-document-thumbnail" aria-label={`Miniatura do PDF ${title}`}>
    <Document file={source} options={{ withCredentials: true }} loading={<LoaderCircle className="animate-spin"/>} error={<FileText/>}>
      <Page pageNumber={1} width={230} renderAnnotationLayer={false} renderTextLayer={false}/>
    </Document>
    <small>PDF</small>
  </span>;
}
