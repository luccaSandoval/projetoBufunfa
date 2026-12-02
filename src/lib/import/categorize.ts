/**
 * Sugestão de categoria sem IA:
 *  1. regras do usuário (merchant_rules), que vêm das edições dele;
 *  2. dicionário de palavras-chave de estabelecimentos brasileiros comuns.
 */

import { normalize } from "./text";

export type MerchantRule = {
  id: string;
  pattern: string;
  match_type: "contains" | "exact" | "starts_with";
  display_name: string | null;
  category_id: string | null;
};

/** Chave estável de um estabelecimento: sem acento, sem números e sem códigos soltos. */
export function merchantKey(description: string): string {
  return normalize(description)
    .replace(/\d+\/\d+/g, " ")
    .replace(/[0-9]+/g, " ")
    .replace(/[^A-Z*& .-]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s.*-]+$/g, "")
    .trim()
    .slice(0, 60);
}

export function matchRule(description: string, rules: MerchantRule[]): MerchantRule | null {
  // compara com a chave limpa (sem números) e com o texto completo, para regras como "99FOOD"
  const texts = [merchantKey(description), normalize(description)].filter(Boolean);
  if (!texts.length) return null;
  // regra mais específica (padrão mais longo) vence
  const sorted = [...rules].sort((a, b) => b.pattern.length - a.pattern.length);
  for (const r of sorted) {
    const p = normalize(r.pattern);
    for (const text of texts) {
      if (r.match_type === "exact" && text === p) return r;
      if (r.match_type === "starts_with" && text.startsWith(p)) return r;
      if (r.match_type === "contains" && text.includes(p)) return r;
    }
  }
  return null;
}

/** Nome da categoria padrão → palavras-chave (já normalizadas). */
const KEYWORDS: Record<string, string[]> = {
  Delivery: ["IFOOD", "IFD*", "RAPPI", "UBER EATS", "UBEREATS", "AIQFOME", "ZE DELIVERY", "JAMES DELIVERY", "LOGGI", "DELIVERY"],
  Transporte: [
    "UBER", "99APP", "99 APP", "99 TAXI", "99POP", "CABIFY", "INDRIVE", "POSTO", "SHELL", "IPIRANGA", "PETROBRAS", "BR MANIA", "ALE COMBUST",
    "COMBUSTIVEL", "AUTO POSTO", "ESTACIONAMENTO", "ESTAPAR", "SEM PARAR", "CONECTCAR", "VELOE", "PEDAGIO", "METRO", "BILHETE UNICO", "TOP SP",
    "RIOCARD", "ZUL DIGITAL", "MOVE MAIS", "LOCALIZA", "MOVIDA", "UNIDAS",
  ],
  Mercado: [
    "SUPERMERC", "MERCADO ", "MINIMERCADO", "CARREFOUR", "PAO DE ACUCAR", "EXTRA", "ASSAI", "ATACADAO", "ATACAD", "BIG BOMPRECO", "GUANABARA", "SONDA",
    "ZAFFARI", "DIA ", "HORTIFRUTI", "SACOLAO", "OXXO", "MINUTO PA", "ST MARCHE", "MAMBO", "HIPER", "COMPER", "SAVEGNAGO", "BRETAS", "MUFFATO", "FORT ATACADISTA",
  ],
  Alimentação: [
    "RESTAURANTE", "LANCHONETE", "PADARIA", "PANIFICADORA", "BAR ", "BOTECO", "CAFE", "CAFETERIA", "STARBUCKS", "MCDONALDS", "MC DONALDS",
    "BURGER KING", "BK ", "SUBWAY", "OUTBACK", "HABIBS", "GIRAFFAS", "SPOLETO", "CHURRASC", "PIZZ", "SUSHI", "LANCHES", "SORVETE", "ACAI",
    "DOCERIA", "CONFEITARIA", "KFC", "POPEYES", "COCO BAMBU", "MADERO", "JERONIMO", "CHOCOLATE", "CACAU SHOW", "KOPENHAGEN", "BACIO DI LATTE", "FOOD",
  ],
  Assinaturas: [
    "NETFLIX", "SPOTIFY", "DISNEY", "HBO", "MAX.COM", "PRIME VIDEO", "AMAZON PRIME", "AMAZONPRIME", "GLOBOPLAY", "DEEZER", "YOUTUBE", "GOOGLE ONE",
    "GOOGLE STORAGE", "ICLOUD", "APPLE.COM", "APPLE COM BILL", "MICROSOFT", "XBOX", "PLAYSTATION", "PSN", "STEAM", "TWITCH", "CRUNCHYROLL",
    "PARAMOUNT", "STAR+", "TELECINE", "CHATGPT", "OPENAI", "ADOBE", "CANVA", "DROPBOX", "NOTION", "LINKEDIN", "DUOLINGO", "TINDER", "KINDLE UNLTD",
    "ASSINATURA", "MENSALIDADE",
  ],
  Saúde: [
    "DROGA", "FARMA", "RAIA", "DROGASIL", "PACHECO", "PAGUE MENOS", "PANVEL", "SAO JOAO FARM", "ULTRAFARMA", "HOSPITAL", "CLINICA", "LABORAT",
    "FLEURY", "DASA", "ODONTO", "DENTIST", "MEDIC", "UNIMED", "AMIL", "SULAMERICA SAUDE", "HAPVIDA", "BRADESCO SAUDE", "PSICOLOG", "FISIOTERAP",
    "ACADEMIA", "SMART FIT", "SMARTFIT", "BLUEFIT", "BODYTECH", "GYMPASS", "WELLHUB", "TOTALPASS",
  ],
  Lazer: [
    "CINEMA", "CINEMARK", "CINEPOLIS", "UCI ", "KINOPLEX", "INGRESSO", "SYMPLA", "EVENTIM", "TICKET", "TEATRO", "SHOW", "PARQUE", "CLUBE",
    "BOLICHE", "KARAOKE", "BALADA", "PUB ", "CERVEJARIA",
  ],
  Compras: [
    "AMAZON", "AMZN", "MERCADOLIVRE", "MERCADO LIVRE", "MERCADOLIBRE", "MAGALU", "MAGAZINE LUIZA", "AMERICANAS", "SHOPEE", "SHEIN", "ALIEXPRESS",
    "ALIPAY", "TEMU", "CASAS BAHIA", "PONTO FRIO", "KABUM", "RENNER", "RIACHUELO", "C&A", "CEA ", "ZARA", "HERING", "CENTAURO", "NETSHOES",
    "DECATHLON", "NIKE", "ADIDAS", "SEPHORA", "BOTICARIO", "O BOTICARIO", "NATURA", "AVON", "EPOCA COSMETICOS", "LOJAS", "SHOPPING", "FAST SHOP",
    "SAMSUNG", "APPLE STORE", "LIVRARIA", "SARAIVA", "PET", "COBASI", "PETZ",
  ],
  Casa: [
    "LEROY", "TELHA NORTE", "C&C", "TOK STOK", "TOKSTOK", "ETNA", "CAMICADO", "MOBLY", "MADEIRAMADEIRA", "ENEL", "SABESP", "CEMIG", "COPEL",
    "LIGHT ", "CPFL", "COELBA", "CELPE", "EQUATORIAL", "COMGAS", "NATURGY", "VIVO", "CLARO", "TIM ", "OI ", "NET SERVICOS", "SKY ", "CONDOMINIO",
    "ALUGUEL", "QUINTOANDAR", "MATERIAIS DE CONSTRUCAO", "CONSTRUCAO", "FERRAGENS", "LAVANDERIA",
  ],
  Educação: [
    "ESCOLA", "COLEGIO", "FACULDADE", "UNIVERSIDADE", "CURSO", "UDEMY", "ALURA", "COURSERA", "HOTMART", "EDUZZ", "KIWIFY", "ROCKETSEAT",
    "LIVRO", "PAPELARIA", "KALUNGA", "ESTUDO",
  ],
  Viagem: [
    "LATAM", "GOL ", "GOL LINHAS", "AZUL ", "AZUL LINHAS", "TAP ", "AIR ", "AIRLINES", "BOOKING", "AIRBNB", "HOTEL", "POUSADA", "HOSTEL",
    "DECOLAR", "123MILHAS", "MAXMILHAS", "HURB", "CVC", "SMILES", "LIVELO", "AEROPORTO", "RODOVIARIA", "BUSER", "CLICKBUS", "TRIVAGO", "EXPEDIA",
  ],
  Taxas: ["IOF", "ANUIDADE", "JUROS", "MULTA", "ENCARGO", "TARIFA", "MORA", "ROTATIVO", "SEGURO FATURA", "AVALIACAO EMERGENCIAL"],
};

// Ordem importa: "UBER EATS" (Delivery) antes de "UBER" (Transporte); taxas antes de tudo.
const ORDER = ["Taxas", "Delivery", "Assinaturas", "Transporte", "Mercado", "Saúde", "Viagem", "Educação", "Casa", "Lazer", "Alimentação", "Compras"];

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Palavras curtas ("BK", "TIM ") precisam aparecer inteiras; as longas podem ser parte do texto. */
function keywordMatches(text: string, keyword: string): boolean {
  const k = keyword.trim();
  if (k.length > 4 && !keyword.endsWith(" ")) return text.includes(k);
  return new RegExp(`(^|[^A-Z0-9])${escapeRe(k)}([^A-Z0-9]|$)`).test(text);
}

export function suggestCategoryName(description: string): string | null {
  const text = normalize(description);
  for (const name of ORDER) {
    if (KEYWORDS[name].some((kw) => keywordMatches(text, kw))) return name;
  }
  return null;
}

export type CategoryLike = { id: string; name: string };

/** Sugestão final (id da categoria e nome amigável), regras do usuário primeiro. */
export function suggest(
  description: string,
  rules: MerchantRule[],
  categories: CategoryLike[],
  opts: { isFee?: boolean } = {},
): { categoryId: string | null; displayName: string | null; fromRule: boolean } {
  const rule = matchRule(description, rules);
  if (rule) return { categoryId: rule.category_id, displayName: rule.display_name, fromRule: true };

  const name = opts.isFee ? "Taxas" : suggestCategoryName(description);
  const byName = new Map(categories.map((c) => [normalize(c.name), c.id]));
  return { categoryId: name ? (byName.get(normalize(name)) ?? null) : null, displayName: null, fromRule: false };
}
