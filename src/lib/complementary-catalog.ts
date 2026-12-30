import type { ComplementaryActivityOption } from "@/lib/academic-types";

export const DEFAULT_COMPLEMENTARY_CATALOG: ComplementaryActivityOption[] = [
  { id: "ensino-monitoria", group: "Ensino", name: "Monitoria acadêmica", maxHours: 60 },
  { id: "ensino-evento", group: "Ensino", name: "Participação em eventos, palestras, minicursos e oficinas", maxHours: 40 },
  { id: "ensino-curso", group: "Ensino", name: "Cursos de formação complementar ou idiomas", maxHours: 60 },
  { id: "pesquisa-ic", group: "Pesquisa", name: "Iniciação científica, tecnológica ou grupo de estudo", maxHours: 90 },
  { id: "pesquisa-publicacao", group: "Pesquisa", name: "Publicação ou apresentação de trabalho científico", maxHours: 40 },
  { id: "extensao-projeto", group: "Extensão", name: "Participação em projeto ou programa de extensão", maxHours: 90 },
  { id: "extensao-organizacao", group: "Extensão", name: "Organização de evento acadêmico ou comunitário", maxHours: 40 },
  { id: "profissional-estagio", group: "Vivência Profissional", name: "Estágio não obrigatório ou vivência profissional", maxHours: 90 },
  { id: "representacao-estudantil", group: "Representação e Cultura", name: "Representação estudantil, empresa júnior ou atlética", maxHours: 40 },
];
