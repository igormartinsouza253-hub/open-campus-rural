/**
 * Configuração do campus usado pela aplicação.
 *
 * EXEMPLO PADRÃO: os dados abaixo representam um campus de demonstração
 * inspirado no campus de Seropédica da UFRRJ. Para usar outra universidade,
 * substitua instituição, campus, centro, zoom e locais neste arquivo.
 * Os componentes não precisam ser alterados.
 */
export type CampusCategory = "Acadêmico" | "Serviços" | "Saúde" | "Convivência" | "Outro";

export type CampusConfigPlace = {
  id: string;
  name: string;
  category: CampusCategory;
  latitude: number;
  longitude: number;
  description?: string;
  aliases?: string;
  address?: string;
  illustration?: { src: string; alt: string; label: string };
};

export type CampusConfig = {
  institutionName: string;
  campusName: string;
  center: { latitude: number; longitude: number };
  initialZoom: number;
  places: CampusConfigPlace[];
  /** Fontes opcionais do conjunto de demonstração; ajuste ou remova para outra instituição. */
  sources: Record<string, string>;
};

// Exemplo editável: substitua este objeto pelos dados da sua instituição.
export const CAMPUS_CONFIG: CampusConfig = {
  institutionName: "Universidade Federal Rural do Rio de Janeiro",
  campusName: "Campus Seropédica",
  center: { latitude: -22.7779121, longitude: -43.6853157 },
  initialZoom: 15,
  places: [
    { id: "pavilhao-central", name: "Pavilhão Central (P1)", category: "Acadêmico", description: "Prédio histórico e referência central do campus.", aliases: "p1 reitoria principal", address: "Rua UAD · Campus Seropédica, RJ", latitude: -22.7648055, longitude: -43.6891144, illustration: { src: "/campus/p1-ilustracao.svg", alt: "Ilustração conceitual do Pavilhão Central; não é uma fotografia documental", label: "Pavilhão Central (P1)" } },
    { id: "ice", name: "ICE — Instituto de Ciências Exatas", category: "Acadêmico", description: "Salas, laboratórios e coordenações.", aliases: "roberto alvahydo sistemas informação computação", address: "Campus Seropédica, RJ", latitude: -22.7654023, longitude: -43.6891076, illustration: { src: "/campus/ice-ilustracao.svg", alt: "Ilustração conceitual de um instituto de ciências exatas", label: "Instituto de Ciências Exatas" } },
    { id: "pat", name: "Pavilhão de Aulas Teóricas (PAT)", category: "Acadêmico", description: "Conjunto de salas de aulas teóricas.", aliases: "pat salas", address: "Rua UAD · Campus Seropédica, RJ", latitude: -22.7711897, longitude: -43.6847244, illustration: { src: "/campus/pat-ilustracao.svg", alt: "Ilustração conceitual de um pavilhão de aulas", label: "Pavilhão de Aulas Teóricas (PAT)" } },
    { id: "pap", name: "Pavilhão de Aulas Práticas (PAP)", category: "Acadêmico", description: "Laboratórios e salas destinados às atividades práticas.", aliases: "pap sistemas laboratório laboratorios", address: "Rua UIZ · Campus Seropédica, RJ", latitude: -22.7728313, longitude: -43.6857598 },
    { id: "pitagoras", name: "Pavilhão Pitágoras", category: "Acadêmico", description: "Salas de aula próximas ao instituto de ciências exatas.", aliases: "pitagoras matemática", address: "Campus Seropédica, RJ", latitude: -22.7668899, longitude: -43.686128, illustration: { src: "/campus/pitagoras-ilustracao.svg", alt: "Ilustração conceitual de um pavilhão acadêmico", label: "Pavilhão Pitágoras" } },
    { id: "biblioteca-central", name: "Biblioteca Central", category: "Serviços", description: "Acervo, empréstimos, salas de estudo e atendimento.", aliases: "biblioteca pergamum livros", address: "Rua UAD · Campus Seropédica, RJ", latitude: -22.7657786, longitude: -43.6884361 },
    { id: "restaurante-universitario", name: "Restaurante Universitário", category: "Serviços", description: "Café da manhã, almoço e jantar para estudantes.", aliases: "ru bandejão alimentação", address: "Campus Seropédica, RJ", latitude: -22.7683458, longitude: -43.6874536 },
    { id: "divisao-saude", name: "Divisão de Saúde", category: "Saúde", description: "Atendimento de saúde no campus.", aliases: "postinho ambulatório médico", address: "Campus Seropédica, RJ", latitude: -22.7670922, longitude: -43.6893245 },
    { id: "sepsi", name: "Serviço de apoio psicológico", category: "Saúde", description: "Atendimento e apoio psicológico.", aliases: "psicologia atendimento apoio", address: "Campus Seropédica, RJ", latitude: -22.7743479, longitude: -43.6665464 },
    { id: "instituto-tecnologia", name: "Instituto de Tecnologia (IT)", category: "Acadêmico", description: "Ensino, pesquisa e laboratórios da área tecnológica.", aliases: "it engenharia", address: "Campus Seropédica, RJ", latitude: -22.7758657, longitude: -43.6867649 },
    { id: "ichs", name: "ICHS", category: "Acadêmico", description: "Instituto de Ciências Humanas e Sociais.", aliases: "humanas sociais", address: "Campus Seropédica, RJ", latitude: -22.7663626, longitude: -43.6834887, illustration: { src: "/campus/instituto-educacao-ilustracao.svg", alt: "Ilustração conceitual de edifício acadêmico", label: "Instituto de Ciências Humanas e Sociais" } },
    { id: "icsa", name: "ICSA", category: "Acadêmico", description: "Instituto de Ciências Sociais Aplicadas.", aliases: "sociais aplicadas administração", address: "Campus Seropédica, RJ", latitude: -22.7668479, longitude: -43.6837173 },
    { id: "instituto-educacao", name: "Instituto de Educação (IE)", category: "Acadêmico", description: "Cursos e serviços do Instituto de Educação.", aliases: "educação", address: "Campus Seropédica, RJ", latitude: -22.7660812, longitude: -43.683021, illustration: { src: "/campus/instituto-educacao-ilustracao.svg", alt: "Ilustração conceitual de um instituto de educação", label: "Instituto de Educação (IE)" } },
    { id: "jardim-botanico", name: "Jardim Botânico", category: "Convivência", description: "Área de visitação, pesquisa e convivência.", aliases: "jardim natureza", address: "Campus Seropédica, RJ", latitude: -22.7656368, longitude: -43.6930493 },
    { id: "praca-alegria", name: "Praça da Alegria", category: "Convivência", description: "Espaço aberto de encontro e circulação estudantil.", aliases: "praça convivência", address: "Campus Seropédica, RJ", latitude: -22.7688393, longitude: -43.6877898 },
    { id: "alojamentos", name: "Alojamentos estudantis", category: "Serviços", description: "Moradia estudantil no campus.", aliases: "residência f1 f2 f3 f4 f5 f6 m1", address: "Campus Seropédica, RJ", latitude: -22.7696532, longitude: -43.6882932 },
  ],
  sources: {
    institutionDomain: "ufrrj.br",
    portalBaseUrl: "https://portal.ufrrj.br",
    portalPostsUrl: "https://portal.ufrrj.br/wp-json/wp/v2/posts",
    academicPortalBaseUrl: "https://sigaa.ufrrj.br/sigaa/",
    calendarUrl: "https://sigaa.ufrrj.br/sigaa/public/curso/calendario.jsf?id=450616&lc=pt_BR",
    curriculumUrl: "https://sigaa.ufrrj.br/sigaa/public/curso/curriculo.jsf?id=450616&lc=pt_BR",
    academicCalendarIndexUrl: "https://portal.ufrrj.br/institucional/calendario/",
    publicCoursePortalUrl: "https://sigaa.ufrrj.br/sigaa/public/curso/portal.jsf?id=450616&lc=pt_BR",
    publicCourseClassesUrl: "https://sigaa.ufrrj.br/sigaa/public/curso/turmas.jsf?id=450616&lc=pt_BR",
    libraryLoginUrl: "http://pergamum.ufrrj.br/biblioteca_s/php/login_usu.php?flag=index.php",
    libraryGuidelinesUrl: "https://institucional.ufrrj.br/biblioteca/produtos-e-servicos/renovacao-e-reservas/",
    libraryEmail: "srbc@ufrrj.br",
    coordinationEmail: "sistemasdeinformacao@ufrrj.br",
    coordinationUrl: "https://cursos.ufrrj.br/grad/sistemas/coordenacao/",
    studentSupportEmail: "seape@ufrrj.br",
    studentSupportUrl: "https://portal.ufrrj.br/pro-reitoria-de-assuntos-estudantis/",
    healthEmail: "divisadesaude@ufrrj.br",
    healthUrl: "https://portal.ufrrj.br/conheca-os-servicos-de-apoio-psicologico-e-social-oferecidos-pela-ufrrj/",
    psychologyEmail: "spa.ufrrj@gmail.com",
    securityUrl: "https://portal.ufrrj.br/manual-do-calouro-da-ufrrj/",
    residenceEmail: "sere@ufrrj.br",
    residenceUrl: "https://institucional.ufrrj.br/residenciaestudantil/informacoes-setoriais/",
    restaurantInstagramUrl: "https://www.instagram.com/ru.ufrrj/",
    restaurantInstagramLabel: "@ru.ufrrj",
    restaurantOfficialUrl: "https://portal.ufrrj.br/pro-reitoria-de-assuntos-estudantis/tiquetes-para-o-ru/",
    transportOfficialUrl: "https://institucional.ufrrj.br/prefeiturauniversitaria/itinerario-circular/",
  },
};
