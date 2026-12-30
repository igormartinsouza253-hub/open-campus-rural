"use client";
/* eslint-disable @next/next/no-img-element -- authenticated material previews use protected, short-lived URLs */

import { FileText, Image as ImageIcon, LoaderCircle, Presentation } from "lucide-react";
import dynamic from "next/dynamic";
import type { NotebookMaterialKind } from "@/lib/notebook-materials";

const NotesPdfThumbnailPreview = dynamic(() => import("@/components/notes-pdf-thumbnail-preview").then((module) => module.NotesPdfThumbnailPreview), {
  ssr: false,
  loading: () => <span className="material-image-thumbnail material-document-thumbnail"><LoaderCircle className="animate-spin"/><small>PDF</small></span>,
});

export function NotesMaterialThumbnail({ source, title, kind }: { source: string; title: string; kind: NotebookMaterialKind }) {
  if (kind === "image") return <span className="material-image-thumbnail"><img src={source} alt={`Pré-visualização de ${title}`} loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }}/></span>;
  if (kind === "pdf") return <NotesPdfThumbnailPreview source={source} title={title}/>;
  if (kind === "document" || kind === "slides") return <span className={`material-image-thumbnail material-office-thumbnail ${kind}`} aria-label={`Miniatura de ${title}`}>
    {kind === "slides" ? <Presentation/> : <FileText/>}
    <strong>{kind === "slides" ? "Apresentação" : "Documento"}</strong>
    <small>{kind === "slides" ? "PPTX" : "DOCX"}</small>
  </span>;
  return <span className="material-image-thumbnail material-office-thumbnail"><ImageIcon/><strong>Arquivo</strong></span>;
}
