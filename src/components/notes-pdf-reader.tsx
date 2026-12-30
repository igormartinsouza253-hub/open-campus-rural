"use client";

import { ChevronLeft, ChevronRight, Download, Images, LoaderCircle, Printer, RotateCw, Search, X, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { toast } from "sonner";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
type LoadedPdf = Parameters<NonNullable<ComponentProps<typeof Document>["onLoadSuccess"]>>[0];

function LazyPage({ number, root, scale, rotation, register, onVisible }: { number: number; root: HTMLElement | null; scale: number; rotation: number; register: (number: number, node: HTMLDivElement | null) => void; onVisible: (number: number) => void }) {
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const [shouldRender, setShouldRender] = useState(number <= 2);
  useEffect(() => {
    const node = nodeRef.current; if (!node || !root) return;
    const preloadObserver = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setShouldRender(true); }, { root, rootMargin: "1100px 0px" });
    const visibilityObserver = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.intersectionRatio >= .35)) onVisible(number); }, { root, threshold: [.35, .7] });
    preloadObserver.observe(node); visibilityObserver.observe(node);
    return () => { preloadObserver.disconnect(); visibilityObserver.disconnect(); };
  }, [number, onVisible, root]);
  const setNode = useCallback((node: HTMLDivElement | null) => { nodeRef.current = node; register(number, node); }, [number, register]);
  const landscape = rotation % 180 !== 0;
  return <div ref={setNode} data-pdf-page={number} className="scroll-mt-6 bg-white shadow-2xl" style={{ minHeight: Math.round((landscape ? 612 : 792) * scale), minWidth: Math.round((landscape ? 792 : 612) * scale) }}>{shouldRender && <Page pageNumber={number} scale={scale} rotate={rotation} renderAnnotationLayer renderTextLayer />}</div>;
}

function LazyThumbnail({ number, active, root, nodeRef, select }: { number: number; active: boolean; root: HTMLElement | null; nodeRef: (node: HTMLButtonElement | null) => void; select: () => void }) {
  const ownRef = useRef<HTMLButtonElement | null>(null);
  const [shouldRender, setShouldRender] = useState(number <= 6);
  useEffect(() => {
    const node = ownRef.current; if (!node || !root) return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) setShouldRender(true); }, { root, rootMargin: "500px 0px" });
    observer.observe(node); return () => observer.disconnect();
  }, [number, root]);
  const setNode = useCallback((node: HTMLButtonElement | null) => { ownRef.current = node; nodeRef(node); }, [nodeRef]);
  return <button ref={setNode} type="button" aria-label={`Ir para a página ${number}`} aria-current={active ? "page" : undefined} onClick={select} className={`group mx-auto block w-[126px] rounded-xl border p-2 text-left transition ${active ? "border-emerald-400 bg-emerald-400/15" : "border-white/10 bg-white/[.035] hover:border-white/25"}`}><div className="grid min-h-[142px] place-items-center overflow-hidden rounded-md bg-white text-black/25 shadow">{shouldRender ? <Page pageNumber={number} width={108} renderAnnotationLayer={false} renderTextLayer={false} /> : <LoaderCircle className="size-4 animate-spin" />}</div><span className={`mt-2 block text-center text-[11px] font-semibold ${active ? "text-emerald-300" : "text-white/55"}`}>Página {number}</span></button>;
}

function downloadUrl(source: string) { return `${source}${source.includes("?") ? "&" : "?"}download=1`; }

export default function NotesPdfReader({ source, title, close }: { source: string; title: string; close: () => void }) {
  const [pdfDocument, setPdfDocument] = useState<LoadedPdf | null>(null); const [pages, setPages] = useState(0); const [page, setPage] = useState(1); const [scale, setScale] = useState(1.15); const [rotation, setRotation] = useState(0); const [query, setQuery] = useState(""); const [matches, setMatches] = useState<number[]>([]); const [searching, setSearching] = useState(false); const [viewerRoot, setViewerRoot] = useState<HTMLElement | null>(null); const [thumbnailRoot, setThumbnailRoot] = useState<HTMLElement | null>(null);
  const pageNodes = useRef(new Map<number, HTMLDivElement>()); const thumbnailNodes = useRef(new Map<number, HTMLButtonElement>()); const options = useMemo(() => ({ withCredentials: true }), []);
  const registerPage = useCallback((number: number, node: HTMLDivElement | null) => { if (node) pageNodes.current.set(number, node); else pageNodes.current.delete(number); }, []);
  const showVisiblePage = useCallback((number: number) => setPage(number), []);
  const goToPage = useCallback((requested: number, behavior: ScrollBehavior = "smooth") => { const target = Math.max(1, Math.min(pages || 1, requested)); setPage(target); pageNodes.current.get(target)?.scrollIntoView({ behavior, block: "start" }); }, [pages]);
  useEffect(() => { thumbnailNodes.current.get(page)?.scrollIntoView({ block: "nearest" }); }, [page]);

  async function search() { if (!pdfDocument || !query.trim()) { setMatches([]); return; } setSearching(true); const found: number[] = []; for (let index = 1; index <= pdfDocument.numPages; index += 1) { const content = await (await pdfDocument.getPage(index)).getTextContent(); const text = content.items.map((item) => "str" in item ? item.str : "").join(" "); if (text.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR"))) found.push(index); } setMatches(found); setSearching(false); if (found[0]) goToPage(found[0]); else toast.info("Texto não encontrado no documento."); }
  function print() { const frame = window.document.createElement("iframe"); frame.style.display = "none"; frame.src = source; frame.onload = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); window.setTimeout(() => frame.remove(), 2_000); }; window.document.body.append(frame); }
  return <div role="dialog" aria-modal="true" aria-label={`Leitor de PDF: ${title}`} className="fixed inset-0 z-[180] flex flex-col bg-[#151815] text-white">
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5"><strong className="min-w-0 flex-1 truncate text-sm">{title}</strong><div className="flex items-center gap-1 rounded-xl bg-white/7 p-1"><button onClick={() => goToPage(page - 1)} aria-label="Página anterior" className="pdf-tool"><ChevronLeft /></button><label className="flex items-center gap-1 px-2 text-xs"><input value={page} onChange={(event) => setPage(Math.max(1, Math.min(pages || 1, Number(event.target.value) || 1)))} onBlur={() => goToPage(page)} onKeyDown={(event) => event.key === "Enter" && goToPage(page)} aria-label="Página atual" className="w-10 bg-transparent text-center outline-none" />/ {pages || "—"}</label><button onClick={() => goToPage(page + 1)} aria-label="Próxima página" className="pdf-tool"><ChevronRight /></button></div><div className="flex items-center gap-1 rounded-xl bg-white/7 p-1"><button onClick={() => setScale((value) => Math.max(.55, value - .15))} aria-label="Diminuir zoom" className="pdf-tool"><ZoomOut /></button><span className="w-12 text-center text-[11px]">{Math.round(scale * 100)}%</span><button onClick={() => setScale((value) => Math.min(2.6, value + .15))} aria-label="Aumentar zoom" className="pdf-tool"><ZoomIn /></button><button onClick={() => setRotation((value) => (value + 90) % 360)} aria-label="Girar páginas" className="pdf-tool"><RotateCw /></button></div><a href={downloadUrl(source)} download aria-label="Baixar para abrir no leitor do dispositivo" title="Baixe o PDF e abra-o com o leitor padrão do dispositivo" className="flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-emerald-950 transition hover:bg-emerald-400"><Download className="size-4" /><span className="hidden xl:inline">Baixar para abrir</span></a><button onClick={print} aria-label="Imprimir PDF" className="pdf-tool"><Printer /></button><button onClick={close} aria-label="Fechar leitor" className="pdf-tool"><X /></button></header>
    <Document file={source} options={options} className="flex min-h-0 flex-1" loading={<div className="grid flex-1 place-items-center text-white/45"><LoaderCircle className="size-7 animate-spin" /></div>} error={<div className="grid flex-1 place-items-center text-sm text-red-300">Não foi possível carregar este PDF.</div>} onLoadSuccess={(value) => { setPdfDocument(value); setPages(value.numPages); setPage((current) => Math.min(current, value.numPages)); }} onLoadError={() => toast.error("Não foi possível abrir este PDF.")}>
      {pages > 0 && <div className="flex min-h-0 flex-1"><aside className="flex w-72 shrink-0 flex-col border-r border-white/10 bg-[#1b1f1b]"><div className="border-b border-white/10 p-4"><div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-white/45"><Images className="size-4" />Miniaturas · {pages} páginas</div><div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3"><Search className="size-4 text-white/40" /><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void search()} placeholder="Buscar no PDF" className="h-10 min-w-0 flex-1 bg-transparent text-xs outline-none" /><button onClick={() => void search()} className="text-xs font-semibold text-emerald-300">Buscar</button></div>{searching ? <p className="mt-3 flex items-center gap-2 text-xs text-white/45"><LoaderCircle className="size-4 animate-spin" />Procurando…</p> : matches.length ? <div className="mt-3 flex flex-wrap gap-1.5">{matches.slice(0, 12).map((item) => <button key={item} onClick={() => goToPage(item)} className="rounded-lg bg-white/7 px-2 py-1 text-[10px] hover:bg-emerald-500/20">Pág. {item}</button>)}</div> : query ? <p className="mt-3 text-xs text-white/35">Use Enter ou Buscar para pesquisar.</p> : null}</div><div ref={setThumbnailRoot} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-label="Miniaturas das páginas">{Array.from({ length: pages }, (_, index) => index + 1).map((number) => <LazyThumbnail key={number} number={number} active={number === page} root={thumbnailRoot} nodeRef={(node) => { if (node) thumbnailNodes.current.set(number, node); else thumbnailNodes.current.delete(number); }} select={() => goToPage(number)} />)}</div></aside><main ref={setViewerRoot} className="min-w-0 flex-1 overflow-auto bg-[#292d29] px-8 py-7" aria-label="Páginas do PDF"><div className="mx-auto flex w-fit flex-col gap-7">{Array.from({ length: pages }, (_, index) => index + 1).map((number) => <LazyPage key={number} number={number} root={viewerRoot} scale={scale} rotation={rotation} register={registerPage} onVisible={showVisiblePage} />)}</div></main></div>}
    </Document>
  </div>;
}
