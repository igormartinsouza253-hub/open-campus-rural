import "server-only";

import { extractText } from "unpdf";
import type { ComplementaryActivityOption } from "@/lib/academic-types";

export type CertificateAnalysis = {
  title: string;
  issuer?: string;
  participant?: string;
  declaredHours?: number;
  dates: string[];
  category?: {
    optionId: string;
    group: string;
    suggestedType: string;
    maxHours: number;
    confidence: "alta" | "média" | "baixa";
    reason: string;
    alternatives: Array<{ optionId: string; group: string; name: string; maxHours: number }>;
  };
  description: string;
  descriptionLimit: number;
  instructions: string[];
  warnings: string[];
  textPreview: string;
};

const SIGAA_DESCRIPTION_LIMIT = 100;
const clean = (value?: string | null) => (value || "").replace(/\s+/g, " ").trim();
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");

function shortenSegment(value: string, maxLength: number) {
  const normalized = clean(value);
  if (normalized.length <= maxLength) return normalized;
  const slice = normalized.slice(0, Math.max(1, maxLength - 1));
  const lastSpace = slice.lastIndexOf(" ");
  const end = lastSpace >= Math.floor(maxLength * 0.6) ? lastSpace : slice.length;
  return `${slice.slice(0, end).replace(/[\s,.;:·–—-]+$/, "")}…`;
}

function sigaaDescription(title: string, issuer: string | undefined, declaredHours: number | undefined, dates: string[]) {
  let titlePart = clean(title);
  let issuerPart = clean(issuer);
  const hoursPart = declaredHours !== undefined ? `${declaredHours}h` : "";
  const datePart = dates.length >= 2 ? `${dates[0]} a ${dates[1]}` : dates[0] || "";
  const build = () => [titlePart, issuerPart, hoursPart, datePart].filter(Boolean).join(" · ");

  let overflow = build().length - SIGAA_DESCRIPTION_LIMIT;
  if (overflow > 0 && issuerPart) issuerPart = shortenSegment(issuerPart, Math.max(16, issuerPart.length - overflow));
  overflow = build().length - SIGAA_DESCRIPTION_LIMIT;
  if (overflow > 0) titlePart = shortenSegment(titlePart, Math.max(24, titlePart.length - overflow));
  if (build().length > SIGAA_DESCRIPTION_LIMIT && datePart) {
    const withoutDate = [titlePart, issuerPart, hoursPart].filter(Boolean).join(" · ");
    if (withoutDate.length <= SIGAA_DESCRIPTION_LIMIT) return withoutDate;
  }
  if (build().length > SIGAA_DESCRIPTION_LIMIT && issuerPart) {
    const withoutIssuer = [titlePart, hoursPart, datePart].filter(Boolean).join(" · ");
    if (withoutIssuer.length <= SIGAA_DESCRIPTION_LIMIT) return withoutIssuer;
  }
  return shortenSegment(build(), SIGAA_DESCRIPTION_LIMIT);
}

function firstMatch(text: string, patterns: RegExp[]) {
  for (const pattern of patterns) {
    const value = clean(text.match(pattern)?.[1]);
    if (value) return value;
  }
}

function certificateTitle(text: string) {
  const captured = firstMatch(text, [
    /(?:participou|concluiu|realizou|frequentou|foi\s+(?:palestrante|ministrante|apresentador(?:a)?))\s+(?:(?:do|da|de|o|a|no|na)\s+)?(?:(?:curso|minicurso|oficina|workshop|evento|palestra|projeto|programa|atividade|congresso|seminário|simpósio)\s*(?:de|do|da|:)?\s*)?["“]?([^"”,\n]{5,160}?)(?=,\s*(?:com carga|realizad[oa]|promovid[oa]|oferecid[oa]|no período|entre os dias|em \d{1,2}\/)|\s+(?:com carga|realizad[oa]|promovid[oa]|oferecid[oa]|no período|entre os dias|em \d{1,2}\/)|[."”]\s)/i,
    /(?:curso|minicurso|oficina|workshop|evento|palestra|congresso|seminário|simpósio|programa|projeto)\s*(?:intitulado|denominado|de|:)\s*["“]?([^"”\n]{5,160})/i,
  ]);
  if (captured) return captured.replace(/\s+(?:com carga horária|realizado).*$/i, "").replace(/[.,;:]+$/, "").trim();
  const lines = text.split(/\r?\n/).map(clean).filter((line) => line.length >= 8 && line.length <= 140);
  return lines.find((line) => !/certific|declara|universidade|fundação|instituto|carga horária|autenticidade/i.test(line)) || "Atividade descrita no certificado";
}

type ClassificationRule = {
  document: RegExp;
  option: RegExp;
  group?: RegExp;
  weight: number;
  reason: string;
};

const classificationRules: ClassificationRule[] = [
  { document: /\b(lingua estrangeira|idioma|ingles|espanhol|frances|alemao|italiano)\b/, option: /lingua estrangeira/, weight: 160, reason: "O certificado indica um curso regular de língua estrangeira." },
  { document: /\b(estagio|estagiario)\b/, option: /estagios extracurriculares/, weight: 160, reason: "O documento comprova um estágio extracurricular." },
  { document: /\b(monitoria|monitor|bolsista|bolsa de ensino)\b/, option: /bolsas concedidas/, group: /^ensino$/, weight: 150, reason: "O documento indica bolsa ou monitoria vinculada ao ensino." },
  { document: /\b(material didatico|apostila|objeto de aprendizagem)\b/, option: /material didatico/, weight: 150, reason: "O documento descreve desenvolvimento de material didático." },
  { document: /\b(concurso de monografia|monografia premiada)\b/, option: /concursos de monografia/, weight: 150, reason: "O documento indica participação em concurso de monografia." },
  { document: /\b(intercambio|convenio cultural)\b/, option: /intercambio|convenio cultural/, weight: 150, reason: "O documento comprova intercâmbio ou convênio cultural." },
  { document: /\b(disciplina|componente curricular)\b/, option: /disciplina nao curricular/, weight: 145, reason: "O documento comprova uma disciplina cursada fora da grade regular." },
  { document: /\b(artigo|periodico|capitulo de livro|autoria de livro)\b/, option: /artigos publicados|capitulo de livro|autoria de livro/, weight: 170, reason: "O documento está ligado à publicação de produção científica." },
  { document: /\b(resumo|anais de evento)\b/, option: /resumos e anais/, weight: 165, reason: "O documento comprova publicação de resumo ou trabalho em anais." },
  { document: /\b(iniciacao cientifica|pibic|agencia de fomento|cnpq|faperj)\b/, option: /bolsas de iniciacao cientifica/, weight: 165, reason: "O documento comprova participação em iniciação científica." },
  { document: /\b(pesquisa com produto final|relatorio de pesquisa|projeto de pesquisa)\b/, option: /desenvolvimento de pesquisa com produto final/, weight: 145, reason: "O documento descreve pesquisa com produto final." },
  { document: /\b(apresentacao|apresentou|trabalho cientifico)\b/, option: /apresentacao de trabalho cientifico/, group: /^pesquisa$/, weight: 155, reason: "O documento indica apresentação de trabalho científico." },
  { document: /\b(centro academico|diretorio academico|representacao estudantil|orgao colegiado|comissao|conselho)\b/, option: /orgaos colegiados|comissoes/, group: /representacao estudantil/, weight: 170, reason: "O documento indica representação estudantil em órgão ou comissão." },
  { document: /\b(organizou|organizacao|comissao organizadora)\b/, option: /organizacao de eventos/, weight: 155, reason: "O documento comprova atuação na organização de evento." },
  { document: /\b(conferencista|mediador|debatedor|palestrante)\b/, option: /conferencista|mediador|debatedor/, weight: 155, reason: "O documento comprova participação ativa como conferencista, mediador ou debatedor." },
  { document: /\b(voluntario|voluntariado|humanitario|acao social)\b/, option: /voluntari|humanitario|social/, weight: 155, reason: "O documento comprova atividade voluntária de caráter humanitário ou social." },
  { document: /\b(coral)\b/, option: /coral/, weight: 155, reason: "O documento comprova participação em coral." },
  { document: /\b(teatro|grupo regional)\b/, option: /grupos de teatro|grupos regionais/, weight: 155, reason: "O documento comprova participação em grupo cultural reconhecido." },
  { document: /\b(esport|competicao|campeonato|atleta)\b/, option: /atividades esportivas|competicoes internas/, weight: 145, reason: "O documento comprova participação em atividade ou competição esportiva." },
  { document: /\b(representou a instituição|evento esportivo oficial)\b/, option: /representacao institucional em eventos esportivos/, weight: 170, reason: "O documento comprova representação institucional em evento esportivo." },
  { document: /\b(programa de extensao|projeto de extensao|acao de extensao)\b/, option: /programas e projetos de extensao/, group: /^extensao$/, weight: 145, reason: "O documento caracteriza participação em programa ou projeto de extensão." },
  { document: /\b(extensionista|ch extensionista|carga horaria extensionista)\b/, option: /programas e projetos de extensao/, group: /extensao com ch-extensionista/, weight: 175, reason: "O documento identifica explicitamente carga horária extensionista." },
  { document: /\b(apresentacao|apresentou)\b.*\b(extensao|extensionista)\b|\b(extensao|extensionista)\b.*\b(apresentacao|apresentou)\b/, option: /apresentacao de trabalho em eventos de extensao/, weight: 165, reason: "O documento indica apresentação de trabalho em evento de extensão." },
  { document: /\b(ouvinte|participou|participacao)\b.*\b(congresso|seminario|simposio|conferencia|evento|oficina)\b/, option: /participacao como ouvinte/, weight: 145, reason: "O documento comprova participação como ouvinte em evento." },
  { document: /\b(curso|minicurso|capacitacao|treinamento|oficina|workshop|formacao)\b/, option: /cursos de extensao|participacao em oficinas/, group: /^extensao$/, weight: 140, reason: "O documento comprova realização de curso de extensão, capacitação ou oficina." },
];

const stopWords = new Set(["para", "como", "pela", "pelo", "entre", "outras", "outros", "participacao", "realizacao", "atividades", "atividade", "instituicao"]);

function classify(text: string, options: ComplementaryActivityOption[]): CertificateAnalysis["category"] {
  const value = normalize(text);
  const ranked = options.map((option) => {
    const optionText = normalize(`${option.group} ${option.name}`);
    const optionTokens = optionText.split(/[^a-z0-9]+/).filter((token) => token.length >= 5 && !stopWords.has(token));
    let score = optionTokens.reduce((total, token) => total + (value.includes(token) ? 3 : 0), 0);
    let reason = "";
    for (const rule of classificationRules) {
      if (!rule.document.test(value) || !rule.option.test(optionText) || (rule.group && !rule.group.test(normalize(option.group)))) continue;
      score += rule.weight;
      if (!reason || rule.weight >= 150) reason = rule.reason;
    }
    return { option, score, reason };
  }).sort((a, b) => b.score - a.score || a.option.name.localeCompare(b.option.name, "pt-BR"));
  const selected = ranked[0];
  if (!selected || selected.score < 25) return undefined;
  return {
    optionId: selected.option.id,
    group: selected.option.group,
    suggestedType: selected.option.name,
    maxHours: selected.option.maxHours,
    confidence: selected.score >= 140 ? "alta" : selected.score >= 70 ? "média" : "baixa",
    reason: selected.reason || "Esta é a opção disponível no seu SIGAA com maior correspondência ao texto do certificado.",
    alternatives: ranked.slice(1).filter((candidate) => candidate.score >= Math.max(20, selected.score - 40)).slice(0, 2).map(({ option }) => ({
      optionId: option.id,
      group: option.group,
      name: option.name,
      maxHours: option.maxHours,
    })),
  };
}

export async function analyzeCertificatePdf(bytes: Uint8Array, options: ComplementaryActivityOption[]): Promise<CertificateAnalysis> {
  const extracted = await extractText(bytes, { mergePages: true });
  const rawText = extracted.text;
  const text = rawText.replace(/\u0000/g, "").trim();
  if (clean(text).length < 40) throw new Error("O PDF não possui texto legível. Use um certificado digital ou um PDF com OCR.");

  const title = certificateTitle(text);
  const issuer = firstMatch(text, [
    /(?:emitido|promovido|oferecido|realizado|certificado)\s+(?:pela|pelo|por)\s+([^,.\n]{3,120})/i,
    /(?:instituição|entidade|organização|promotor(?:a)?):\s*([^,.\n]{3,120})/i,
  ]);
  const participant = firstMatch(text, [
    /certificamos\s+(?:para os devidos fins\s+)?que\s+([^,\n]{5,120}?)(?=\s+(?:participou|concluiu|realizou|frequentou|foi))/i,
    /(?:participante|aluno|discente):\s*([^,\n]{5,120})/i,
  ]);
  const hoursText = firstMatch(text, [
    /carga hor[áa]ria(?:\s+total)?\s*(?:de|:)?\s*(\d+(?:[,.]\d+)?)\s*(?:h|horas?)/i,
    /(\d+(?:[,.]\d+)?)\s*(?:h|horas?)\s+de\s+(?:duração|atividades?)/i,
  ]);
  const declaredHours = hoursText ? Number(hoursText.replace(",", ".")) : undefined;
  const dates = Array.from(new Set<string>(text.match(/\b\d{2}\/\d{2}\/\d{4}\b/g) || [])).slice(0, 4);
  const category = classify(text, options);
  const description = sigaaDescription(title, issuer, declaredHours, dates);
  const warnings: string[] = [];
  if (!declaredHours) warnings.push("Não foi possível identificar a carga horária. Confira se ela aparece claramente no certificado.");
  if (!issuer) warnings.push("A instituição emissora não foi identificada com segurança.");
  if (!dates.length) warnings.push("A data ou o período da atividade não foi identificado.");
  if (!category) warnings.push("O conteúdo não correspondeu com segurança a nenhuma opção do catálogo local. Confirme a categoria com a coordenação.");
  else if (category.confidence === "baixa") warnings.push("A categoria é uma sugestão de baixa confiança; confirme com a coordenação do curso.");

  return {
    title,
    issuer,
    participant,
    declaredHours,
    dates,
    category,
    description,
    descriptionLimit: SIGAA_DESCRIPTION_LIMIT,
    instructions: [
      "Confira se a categoria sugerida corresponde ao regulamento de atividades complementares do seu curso.",
      category
        ? `Categoria sugerida: “${category.group} / ${category.suggestedType}” (limite de referência: ${category.maxHours}h).`
        : "Confirme primeiro com a coordenação do curso qual categoria se aplica a este certificado.",
      "Revise a carga horária declarada e salve o registro no seu controle de horas complementares.",
    ],
    warnings,
    textPreview: clean(text).slice(0, 700),
  };
}
