"use client";

import dynamic from "next/dynamic";
import { Check, ExternalLink, File, FileText, Plus, Presentation, Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { AcademicCourse, CourseMaterial } from "@/lib/academic-types";

const NotesPdfReader = dynamic(() => import("@/components/notes-pdf-reader"), { ssr: false });

function materialSource(material: CourseMaterial) { return material.url?.startsWith("https://sigaa.ufrrj.br") ? `/api/sigaa/material?url=${encodeURIComponent(material.url)}` : material.url; }
function isPdf(material: CourseMaterial) { return material.mimeType === "application/pdf" || /\.pdf(?:$|[?#])/i.test(material.url || "") || /\bpdf\b/i.test(`${material.title} ${material.description || ""}`); }

export function NotesCourseResources({ course, linkedIds, onToggleMaterial }: { course?: AcademicCourse; linkedIds: string[]; onToggleMaterial: (id: string) => void }) {
  const [pdf, setPdf] = useState<{ source: string; title: string } | null>(null); const [localFiles, setLocalFiles] = useState<Array<{ id: string; title: string; source: string }>>([]);
  function openMaterial(material: CourseMaterial) { const source = materialSource(material); if (!source) { toast.info("Este item foi identificado no SIGAA, mas ainda não possui endereço direto. Sincronize novamente para atualizar os vínculos."); return; } if (isPdf(material)) setPdf({ source, title: material.title }); else window.open(source, "_blank", "noopener,noreferrer"); }
  if (!course) return <div className="p-5 text-sm text-black/45 dark:text-white/45">Materiais automáticos estão disponíveis para cadernos vinculados ao SIGAA.</div>;
  return <div className="course-resources"><section><div className="resource-heading"><span><FileText/></span><div><h3>Materiais de {course.code}</h3><p>Acesso direto e organizado, sem downloads manuais.</p></div></div><div className="resource-list">{(course.materials || []).map((material) => { const linked = linkedIds.includes(material.id); return <article key={material.id}><button onClick={() => openMaterial(material)} className="resource-open"><span>{isPdf(material) ? <FileText/> : material.kind === "video" ? <Presentation/> : <File/>}</span><span><strong>{material.title}</strong><small>{material.kind}{material.publishedAt ? ` · ${material.publishedAt}` : ""}</small></span><ExternalLink/></button><button onClick={() => onToggleMaterial(material.id)} className={linked ? "is-linked" : ""} aria-label={linked ? `Desvincular ${material.title}` : `Vincular ${material.title}`} title={linked ? "Vinculado à nota" : "Vincular à nota"}>{linked ? <Check/> : <Plus/>}</button></article>; })}{!course.materials?.length && <p className="resource-empty">Nenhum arquivo foi publicado nesta turma.</p>}</div><label className="resource-upload"><input type="file" accept="application/pdf" multiple hidden onChange={(event) => setLocalFiles((items) => [...items, ...Array.from(event.target.files || []).map((file) => ({ id: crypto.randomUUID(), title: file.name, source: URL.createObjectURL(file) }))])}/><Upload/>Abrir PDF deste computador</label>{localFiles.map((file) => <button key={file.id} onClick={() => setPdf(file)} className="local-pdf"><FileText/><span>{file.title}</span><ExternalLink/></button>)}</section>
    {pdf && <NotesPdfReader source={pdf.source} title={pdf.title} close={() => setPdf(null)}/>}</div>;
}
