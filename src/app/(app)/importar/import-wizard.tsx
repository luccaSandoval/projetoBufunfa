"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import {
  ArrowLeft,
  CheckCheck,
  ChevronDown,
  CreditCard,
  Landmark,
  Copy,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";
import { MascotLoader } from "@/components/bufunfa/mascot-loader";
import { MonthField } from "@/components/bufunfa/month-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { StickyFooter } from "@/components/bufunfa/page-header";
import { CategoryPicker } from "@/components/bufunfa/category-picker";
import { Picker } from "@/components/bufunfa/picker";
import { FormAlert } from "@/components/bufunfa/form-alert";
import { getExistingForAccount, getExistingForImport, importAccountStatement, importStatement, type ExistingItem } from "@/lib/actions/imports";
import { parseAccountPdfText } from "@/lib/import/account";
import { parseCsv } from "@/lib/import/csv";
import { parseOfx } from "@/lib/import/ofx";
import { parsePdfText } from "@/lib/import/pdf-parse";
import { extractPdfText, PdfPasswordError } from "@/lib/import/pdf-text";
import { merchantKey, suggest, type MerchantRule } from "@/lib/import/categorize";
import type { ImportSource, ParseResult } from "@/lib/import/types";
import { addMonths, creditReferenceMonth, daysInMonth, formatDateBR, formatMonthBR, isoToMonthInput, monthInputToISO, monthOf } from "@/lib/dates";
import { formatBRL, parseBRLToCents } from "@/lib/money";
import { PAYMENT_METHODS } from "@/lib/payment-methods";
import type { Card, Category, PaymentMethod } from "@/lib/types";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Row = {
  key: number;
  include: boolean;
  date: string;
  description: string;
  displayName: string;
  amount: string;
  categoryId: string;
  isRefund: boolean;
  isFee: boolean;
  installmentNumber: number | null;
  installmentTotal: number | null;
  /** Extrato de conta: Pix, débito, boleto… */
  paymentMethod: PaymentMethod;
  /** Por que a linha veio desmarcada (ex.: "para você mesmo"). */
  uncheckedReason?: string;
  /** Sugestões iniciais, para saber o que o usuário mudou (aprendizado). */
  suggestedCategoryId: string;
  suggestedDisplayName: string;
  fromRule: boolean;
  /** O usuário mexeu na categoria/nome desta linha. */
  touched: boolean;
};

/** Mês da fatura que fechou por último (a que normalmente se importa). */
function lastClosedStatementMonth(card: Card, today: string): string {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const d = Number(today.slice(8, 10));
  let closingMonth = `${y}-${String(m).padStart(2, "0")}-01`;
  if (d < Math.min(card.closing_day, daysInMonth(y, m))) closingMonth = addMonths(closingMonth, -1);
  const cy = Number(closingMonth.slice(0, 4));
  const cm = Number(closingMonth.slice(5, 7));
  const closingDate = `${closingMonth.slice(0, 8)}${String(Math.min(card.closing_day, daysInMonth(cy, cm))).padStart(2, "0")}`;
  return creditReferenceMonth(closingDate, card.closing_day, card.due_day);
}

function detectSource(file: File): ImportSource | null {
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") || file.type === "application/pdf") return "pdf";
  if (name.endsWith(".ofx") || name.endsWith(".qfx")) return "ofx";
  if (name.endsWith(".csv") || name.endsWith(".txt") || file.type === "text/csv") return "csv";
  return null;
}

// "Compartilhar > Bufunfa": o service worker (public/sw.js) guarda o arquivo aqui
const SHARE_CACHE = "bufunfa-share";
const SHARE_KEY = "/__arquivo-compartilhado__";

/** Pega (e apaga) o arquivo recebido pelo menu Compartilhar do celular. */
async function takeSharedFile(): Promise<File | null> {
  if (!("caches" in window)) return null;
  const cache = await caches.open(SHARE_CACHE);
  const response = await cache.match(SHARE_KEY);
  if (!response) return null;
  await cache.delete(SHARE_KEY);
  const blob = await response.blob();
  const name = decodeURIComponent(response.headers.get("x-file-name") ?? "fatura");
  return new File([blob], name, { type: blob.type });
}

const noopSubscribe = () => () => {};

/** Lê texto tentando UTF-8 e caindo para Latin-1 (muitos bancos exportam assim). */
async function readText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(buffer);
  return utf8.includes("�") ? new TextDecoder("windows-1252").decode(buffer) : utf8;
}

function isDuplicate(row: Pick<Row, "date" | "amount" | "isRefund" | "installmentNumber" | "installmentTotal">, existing: ExistingItem[], refMonth: string) {
  const cents = parseBRLToCents(row.amount);
  return existing.some(
    (e) =>
      e.amount_cents === cents &&
      e.is_refund === row.isRefund &&
      (e.purchase_date === row.date ||
        (row.installmentNumber !== null &&
          e.installment_number === row.installmentNumber &&
          e.installment_total === row.installmentTotal &&
          e.reference_month === refMonth)),
  );
}

type Kind = "card" | "account";
const ACCOUNT_METHODS = PAYMENT_METHODS.filter((p) => p.value !== "credito");

type WizardProps = {
  cards: Card[];
  categories: Category[];
  rules: MerchantRule[];
  today: string;
  /** Cartão já escolhido (ex.: vindo de "falta importar"). */
  initialCardId?: string;
  /** Mês da fatura já escolhido, "YYYY-MM". */
  initialMonth?: string;
};

export function ImportWizard({ cards, categories, rules, today, initialCardId, initialMonth }: WizardProps) {
  const initialCard = cards.find((c) => c.id === initialCardId) ?? cards[0];
  // Fatura do cartão ou extrato da conta corrente
  const [kind, setKind] = useState<Kind>(cards.length ? "card" : "account");
  const [cardId, setCardId] = useState(initialCard?.id ?? "");
  const [month, setMonth] = useState(() => initialMonth ?? (initialCard ? isoToMonthInput(lastClosedStatementMonth(initialCard, today)) : today.slice(0, 7)));
  const [monthTouched, setMonthTouched] = useState(Boolean(initialMonth));
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  // arquivo chegou pelo menu Compartilhar do celular
  const [sharedNotice, setSharedNotice] = useState(false);
  const isAndroid = useSyncExternalStore(noopSubscribe, () => /android/i.test(navigator.userAgent), () => false);
  // categorias criadas na revisão: aparecem em todas as linhas
  const [extraCategories, setExtraCategories] = useState<Category[]>([]);
  const allCategories = [...categories, ...extraCategories];

  const [source, setSource] = useState<ImportSource | null>(null);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [rawText, setRawText] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [existing, setExisting] = useState<ExistingItem[]>([]);
  const [learn, setLearn] = useState(true);
  // conferência: todos os itens ou só os sem categoria
  const [view, setView] = useState<"todos" | "sem">("todos");
  const [saving, startSaving] = useTransition();

  const card = cards.find((c) => c.id === cardId) ?? cards[0];
  const refMonth = monthInputToISO(month) ?? (card ? lastClosedStatementMonth(card, today) : monthOf(today));
  const isAccount = kind === "account";
  const step = result ? "review" : "upload";

  function changeCard(id: string) {
    setCardId(id);
    const next = cards.find((c) => c.id === id);
    if (next && !monthTouched) setMonth(isoToMonthInput(lastClosedStatementMonth(next, today)));
    if (result && !isAccount) void refreshExisting(id, monthInputToISO(month) ?? refMonth);
  }

  function changeMonth(value: string) {
    setMonth(value);
    setMonthTouched(true);
    const iso = monthInputToISO(value);
    if (result && iso && !isAccount) void refreshExisting(cardId, iso);
  }

  async function refreshExisting(id: string, m: string) {
    setExisting(await getExistingForImport(id, m));
  }

  async function readFile() {
    setError(null);
    if (!file) return setError(isAccount ? "Escolha o arquivo do extrato." : "Escolha o arquivo da fatura.");
    if (!isAccount && !card) return setError("Cadastre um cartão para importar faturas.");
    const src = detectSource(file);
    if (!src) return setError("Formato não suportado. Use PDF, CSV ou OFX.");
    if (file.size > 15 * 1024 * 1024) return setError("Arquivo grande demais (máximo 15 MB).");

    setReading(true);
    try {
      let parsed: ParseResult;
      let text: string | null = null;
      if (src === "pdf") {
        text = await extractPdfText(await file.arrayBuffer(), password);
        parsed = isAccount ? parseAccountPdfText(text, monthOf(today)) : parsePdfText(text, { referenceMonth: refMonth });
      } else {
        const content = await readText(file);
        const mode = isAccount ? "account" : "card";
        parsed = src === "ofx" ? parseOfx(content, mode) : parseCsv(content, { referenceMonth: isAccount ? monthOf(today) : refMonth }, mode);
      }
      setNeedsPassword(false);

      // O vencimento lido da fatura define o mês, a menos que o usuário tenha escolhido outro
      let effectiveMonth = refMonth;
      if (!isAccount && parsed.dueDate && !monthTouched) {
        effectiveMonth = `${parsed.dueDate.slice(0, 7)}-01`;
        setMonth(isoToMonthInput(effectiveMonth));
      }

      const dates = parsed.items.map((i) => i.date).sort();
      const found = isAccount
        ? dates.length
          ? await getExistingForAccount(dates[0], dates[dates.length - 1])
          : []
        : await getExistingForImport(cardId, effectiveMonth);
      const built: Row[] = parsed.items.map((item, i) => {
        const s = suggest(item.description, rules, categories, { isFee: item.isFee });
        const row: Row = {
          key: i,
          include: true,
          date: item.date,
          description: item.description,
          displayName: s.displayName ?? "",
          amount: (item.amountCents / 100).toFixed(2).replace(".", ","),
          categoryId: s.categoryId ?? "",
          isRefund: item.isRefund,
          isFee: item.isFee,
          installmentNumber: item.installmentNumber,
          installmentTotal: item.installmentTotal,
          paymentMethod: item.paymentMethod ?? "credito",
          uncheckedReason: item.uncheckedReason,
          suggestedCategoryId: s.categoryId ?? "",
          suggestedDisplayName: s.displayName ?? "",
          fromRule: s.fromRule,
          touched: false,
        };
        row.include = !row.uncheckedReason && !isDuplicate(row, found, effectiveMonth);
        return row;
      });

      setExisting(found);
      setSource(src);
      setRawText(text);
      setRows(built);
      setResult(parsed);
    } catch (err) {
      if (err instanceof PdfPasswordError) {
        setNeedsPassword(true);
        setError(err.incorrect ? "Senha incorreta. Confira e tente de novo." : "Este PDF é protegido por senha. Digite a senha da fatura (geralmente os primeiros dígitos do CPF).");
      } else {
        console.error(err);
        setError("Não consegui ler este arquivo. Ele está corrompido ou num formato diferente do esperado.");
      }
    } finally {
      setReading(false);
    }
  }

  function updateRow(key: number, patch: Partial<Row>) {
    setRows((prev) => {
      const target = prev.find((r) => r.key === key);
      if (!target) return prev;
      const learning = "categoryId" in patch || "displayName" in patch;
      const k = learning ? merchantKey(target.description) : "";
      return prev.map((r) => {
        if (r.key === key) return { ...r, ...patch, touched: r.touched || learning };
        // Mesma loja em outras linhas ainda não editadas recebe a mesma categoria/nome
        if (learning && !r.touched && k && merchantKey(r.description) === k) {
          const copy: Partial<Row> = {};
          if ("categoryId" in patch) copy.categoryId = patch.categoryId;
          if ("displayName" in patch) copy.displayName = patch.displayName;
          return { ...r, ...copy };
        }
        return r;
      });
    });
  }

  // "Compartilhar > Bufunfa": abre o Importar já com o arquivo escolhido
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shared = params.get("compartilhado");
    if (!shared) return;
    // tira o aviso da URL (um recarregar não repete)
    params.delete("compartilhado");
    window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`);
    takeSharedFile()
      .then((received) => {
        if (received) {
          pickFile(received);
          setSharedNotice(true);
        } else {
          setError("Não deu para receber o arquivo compartilhado. Escolha o arquivo aqui embaixo.");
        }
      })
      .catch(() => setError("Não deu para receber o arquivo compartilhado. Escolha o arquivo aqui embaixo."));
  }, []);

  /** Escolhe (ou troca) o arquivo; null limpa. */
  function pickFile(next: File | null) {
    setFile(next);
    if (!next) setSharedNotice(false);
    setNeedsPassword(false);
    setPassword("");
    setError(null);
  }

  function reset() {
    setResult(null);
    setRows([]);
    setRawText(null);
    setSource(null);
    setError(null);
  }

  const duplicates = useMemo(() => new Set(rows.filter((r) => isDuplicate(r, existing, refMonth)).map((r) => r.key)), [rows, existing, refMonth]);
  const selected = rows.filter((r) => r.include);
  const invalid = selected.filter((r) => !r.date || !(parseBRLToCents(r.amount)! > 0) || !r.description.trim());
  const totalCents = selected.reduce((s, r) => {
    const c = parseBRLToCents(r.amount) ?? 0;
    return s + (r.isRefund ? -c : c);
  }, 0);
  const allRowsTotal = rows.reduce((s, r) => {
    const c = parseBRLToCents(r.amount) ?? 0;
    return s + (r.isRefund ? -c : c);
  }, 0);

  function save() {
    setError(null);
    if (invalid.length) return setError(`${invalid.length} lançamento(s) selecionado(s) com data, descrição ou valor inválido.`);
    if (!selected.length) return setError("Selecione pelo menos um lançamento para importar.");

    const learned = learn
      ? selected
          .filter((r) => r.touched && (r.categoryId !== r.suggestedCategoryId || r.displayName.trim() !== r.suggestedDisplayName))
          .map((r) => ({ pattern: merchantKey(r.description), display_name: r.displayName.trim() || null, category_id: r.categoryId || null }))
          .filter((r) => r.pattern.length >= 2 && (r.display_name || r.category_id))
      : [];

    startSaving(async () => {
      if (isAccount) {
        const res = await importAccountStatement({
          source: source!,
          items: selected.map((r) => ({
            purchase_date: r.date,
            description_original: r.description.trim(),
            display_name: r.displayName.trim() || null,
            amount_cents: parseBRLToCents(r.amount)!,
            category_id: r.categoryId || null,
            is_fee: r.isFee,
            payment_method: r.paymentMethod === "credito" ? "debito" : r.paymentMethod,
          })),
          rules: learned,
        });
        if (res?.error) setError(res.error);
        return;
      }
      const res = await importStatement({
        card_id: cardId,
        reference_month: refMonth,
        source: source!,
        statement_total_cents: result?.statementTotalCents ?? null,
        items: selected.map((r) => ({
          purchase_date: r.date,
          description_original: r.description.trim(),
          display_name: r.displayName.trim() || null,
          amount_cents: parseBRLToCents(r.amount)!,
          category_id: r.categoryId || null,
          is_refund: r.isRefund,
          is_fee: r.isFee,
          installment_number: r.installmentNumber,
          installment_total: r.installmentTotal,
        })),
        rules: learned,
      });
      if (res?.error) setError(res.error);
    });
  }

  // -------------------------------------------------------------------------
  // Passo 1: escolher cartão, mês e arquivo
  // -------------------------------------------------------------------------
  const kindSwitch = (
    <div role="radiogroup" aria-label="O que você vai importar" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
      {(
        [
          { value: "card", label: "Fatura do cartão", icon: CreditCard },
          { value: "account", label: "Extrato da conta", icon: Landmark },
        ] as const
      ).map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={kind === value}
          onClick={() => {
            setKind(value);
            setError(null);
          }}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
            kind === value && "bg-card text-foreground shadow-sm dark:shadow-none",
          )}
        >
          <Icon className="size-4" aria-hidden /> {label}
        </button>
      ))}
    </div>
  );

  const cardAndMonth = isAccount ? null : !card ? (
    <FormAlert variant="info">
      Para importar fatura, cadastre um cartão primeiro.{" "}
      <Link href="/cartoes/novo" className="font-medium underline">
        Novo cartão
      </Link>
    </FormAlert>
  ) : (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="grid gap-1.5">
        <Label htmlFor="card">Para qual cartão?</Label>
        <Picker
          id="card"
          value={cardId}
          onValueChange={changeCard}
          options={cards.map((c) => ({ value: c.id, label: c.last4 ? `${c.name} •••• ${c.last4}` : c.name, color: c.color, categoryIcon: "credit-card" }))}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="month">Mês da fatura (vencimento)</Label>
        <MonthField id="month" value={month} onChange={changeMonth} />
      </div>
    </div>
  );

  if (step === "upload") {
    const isPdf = Boolean(file && detectSource(file) === "pdf");
    return (
      <div className="mx-auto grid w-full max-w-2xl gap-5">
        <Steps current={1} />
        {kindSwitch}
        {error && <FormAlert>{error}</FormAlert>}
        {sharedNotice && file && (
          <FormAlert variant="success">
            Recebemos o arquivo pelo Compartilhar. Confira {isAccount ? "a conta" : "o cartão e o mês"} e toque em <strong>Ler arquivo</strong>.
          </FormAlert>
        )}
        {cardAndMonth}
        {isAccount && (
          <p className="text-[15px] text-muted-foreground">
            Só as <strong className="text-foreground">saídas</strong> viram lançamentos (Pix, débito, boletos…). Entradas, aplicações/resgates e
            pagamentos de fatura ficam de fora.
          </p>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="file" className="sr-only">
            {isAccount ? "Arquivo do extrato" : "Arquivo da fatura"}
          </Label>
          {/* Arrastar e soltar também troca o arquivo */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) pickFile(dropped);
            }}
            className={cn("rounded-2xl transition-colors", dragging && "bg-accent ring-2 ring-primary/50")}
          >
            {file ? (
              <div className="flex items-center gap-3 rounded-2xl border bg-card p-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <FileText className="size-6" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold" title={file.name}>
                    {file.name}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
                    {(detectSource(file) ?? "arquivo").toUpperCase()} · {file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`}
                    {needsPassword && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-warning-surface px-2 py-0.5 text-xs font-semibold text-warning-foreground">
                        <Lock className="size-3" aria-hidden /> Com senha
                      </span>
                    )}
                  </p>
                </div>
                <label
                  htmlFor="file"
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors hover:bg-muted"
                >
                  <RotateCcw className="size-4" aria-hidden /> Trocar
                </label>
                <button
                  type="button"
                  onClick={() => pickFile(null)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="Remover arquivo"
                >
                  <X className="size-5" aria-hidden />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-primary/50 bg-card px-5 py-10 text-center">
                <span className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                  <Upload className="size-7" aria-hidden />
                </span>
                <span className="text-lg font-semibold">Escolha a fatura ou o extrato</span>
                <span className="text-[15px] text-muted-foreground">PDF (até com senha), CSV ou OFX</span>
                <span className="text-[13px] text-muted-foreground">
                  {isAccount ? "Baixe o extrato da conta corrente no app ou site do banco." : "Baixe a fatura no app ou site do seu banco. Funciona com qualquer banco."}
                </span>
                <label
                  htmlFor="file"
                  className="mt-3 inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Escolher arquivo
                </label>
                {isAndroid && (
                  <span className="mt-2 flex items-start gap-2 text-left text-[13px] text-muted-foreground">
                    <Share2 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    Dica: com o Bufunfa instalado, dá para mandar a fatura direto do app do banco, em Compartilhar &gt; Bufunfa.
                  </span>
                )}
              </div>
            )}
          </div>
          <input
            id="file"
            type="file"
            accept=".pdf,.csv,.ofx,.qfx,.txt,application/pdf,text/csv"
            className="sr-only"
            onChange={(e) => {
              pickFile(e.target.files?.[0] ?? null);
              // permite escolher de novo o mesmo arquivo (senão o navegador não avisa a mudança)
              e.target.value = "";
            }}
          />
        </div>

        {(needsPassword || isPdf) && (
          <div className="grid gap-1.5">
            <Label htmlFor="pdf-password">
              <KeyRound className="size-4" aria-hidden /> Senha do PDF {needsPassword ? "" : "(se tiver)"}
            </Label>
            <Input
              id="pdf-password"
              type="password"
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && readFile()}
              placeholder="Ex.: 5 primeiros dígitos do CPF"
              aria-invalid={needsPassword || undefined}
            />
            <p className="text-[13px] text-muted-foreground">Costuma ser parte do seu CPF. A senha não é salva nem enviada.</p>
          </div>
        )}

        {reading && <MascotLoader variant="inline" label={isAccount ? "Lendo o extrato…" : "Lendo a fatura…"} />}

        <p className="flex items-start gap-2.5 rounded-2xl bg-muted px-4 py-3 text-[13px] text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          O arquivo é lido aqui no seu aparelho e não fica guardado. Só os lançamentos que você confirmar são salvos.
        </p>

        <StickyFooter>
          <Button onClick={readFile} disabled={reading || !file || (!isAccount && !card)} size="xl" className="md:w-auto md:min-w-56">
            {reading ? <Loader2 className="animate-spin" aria-hidden /> : <FileText aria-hidden />}
            {reading ? "Lendo..." : "Ler arquivo"}
          </Button>
        </StickyFooter>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Passo 2: revisão editável
  // -------------------------------------------------------------------------
  const statementTotal = result?.statementTotalCents ?? null;
  const totalMatches = statementTotal !== null && Math.abs(allRowsTotal - statementTotal) <= 1;
  const fromRules = rows.filter((r) => r.fromRule && r.categoryId).length;
  const uncategorized = rows.filter((r) => !r.categoryId).length;
  const visible = view === "sem" ? rows.filter((r) => !r.categoryId) : rows;

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5 pb-44 md:pb-28">
      <Steps current={saving ? 3 : 2} />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            reset();
            pickFile(null);
          }}
        >
          <ArrowLeft aria-hidden /> Trocar arquivo
        </Button>
        <p className="min-w-0 truncate text-[13px] text-muted-foreground">
          {isAccount ? "Extrato da conta" : "Fatura do cartão"} · {file?.name} · {source?.toUpperCase()}
          {result?.bank && <> · {result.bank}</>}
        </p>
      </div>

      {error && <FormAlert>{error}</FormAlert>}
      {cardAndMonth}

      {/* Resumo da leitura */}
      <section className="rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">
              {rows.length} {rows.length === 1 ? "item encontrado" : "itens encontrados"}
            </p>
            {isAccount && rows.length > 0 && (
              <p className="text-[13px] text-muted-foreground">
                {formatDateBR(rows[0].date)} a {formatDateBR(rows[rows.length - 1].date)}
              </p>
            )}
          </div>
          <p className="valor text-2xl font-bold tracking-tight">{formatBRL(allRowsTotal)}</p>
        </div>
        {rows.length > 0 && (
          <p className="mt-3 flex items-start gap-2 text-[13px] text-muted-foreground">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              {fromRules > 0
                ? `${fromRules} ${fromRules === 1 ? "já veio categorizado" : "já vieram categorizados"} pelas suas regras.`
                : "Categorias sugeridas pelo nome de cada estabelecimento."}{" "}
              {uncategorized > 0 ? `Faltam ${uncategorized}.` : "Nenhum ficou sem categoria."}
            </span>
          </p>
        )}
        {!isAccount && (
          <p
            className={cn(
              "mt-2 text-[13px] font-medium",
              statementTotal === null ? "text-muted-foreground" : totalMatches ? "text-success" : "text-warning-foreground dark:text-warning",
            )}
          >
            Total informado na fatura: {statementTotal !== null ? <span className="valor">{formatBRL(statementTotal)}</span> : "não encontrado"}
            {statementTotal !== null &&
              (totalMatches ? " · bateu certinho!" : ` · diferença de ${formatBRL(Math.abs(allRowsTotal - statementTotal))} (pode incluir saldo anterior ou encargos)`)}
          </p>
        )}
      </section>

      {(result?.warnings.length ?? 0) > 0 && (
        <FormAlert variant="info">
          <ul className="grid gap-0.5">
            {result!.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </FormAlert>
      )}
      {duplicates.size > 0 && (
        <FormAlert variant="info">
          {duplicates.size} lançamento(s) parecem já estar no Bufunfa ({isAccount ? "mesma data e valor, fora do cartão" : "mesmo cartão, valor e data ou parcela"}). Eles vieram desmarcados.
        </FormAlert>
      )}

      {rows.length > 0 && (
        <>
          <div role="tablist" aria-label="Quais itens mostrar" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {(
              [
                ["todos", `Todos · ${rows.length}`],
                ["sem", `Sem categoria · ${uncategorized}`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={view === value}
                onClick={() => setView(value)}
                className={cn(
                  "min-h-11 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors",
                  view === value && "bg-card text-foreground shadow-sm dark:shadow-none",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => setRows((p) => p.map((r) => ({ ...r, include: true })))}>
              <CheckCheck aria-hidden /> Marcar todos
            </Button>
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => setRows((p) => p.map((r) => ({ ...r, include: !duplicates.has(r.key) })))}>
              <Copy aria-hidden /> Desmarcar duplicados
            </Button>
            <Button variant="outline" size="sm" className="shrink-0" onClick={() => setRows((p) => p.map((r) => ({ ...r, include: false })))}>
              <RotateCcw aria-hidden /> Desmarcar todos
            </Button>
          </div>
        </>
      )}

      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {visible.map((r) => {
          const dup = duplicates.has(r.key);
          const renamed = r.displayName.trim() && r.displayName.trim() !== r.description;
          const cents = parseBRLToCents(r.amount);
          return (
            <li key={r.key} className={cn("px-4 py-3.5 transition-opacity", !r.categoryId && "bg-warning-surface", !r.include && "opacity-60")}>
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={r.include}
                  onChange={(e) => updateRow(r.key, { include: e.target.checked })}
                  className="mt-0.5 size-5 shrink-0 cursor-pointer rounded accent-[var(--primary)]"
                  aria-label={`Importar ${r.description}`}
                />
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate text-[15px] font-medium" title={r.description}>
                      {renamed ? r.displayName : r.description}
                    </p>
                    <span className={cn("valor shrink-0 text-[15px] font-semibold", r.isRefund && "text-success")}>
                      {cents ? `${r.isRefund ? "+ " : ""}${formatBRL(cents)}` : r.amount}
                    </span>
                  </div>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {r.date ? formatDateBR(r.date) : "sem data"}
                    {renamed && <> · era “{r.description}”</>}
                    {r.installmentNumber && <> · parcela {r.installmentNumber}/{r.installmentTotal}</>}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1">
                      {r.fromRule && r.categoryId === r.suggestedCategoryId && r.categoryId && (
                        <Sparkles className="size-3.5 text-primary" aria-label="Categoria vinda de uma regra sua" />
                      )}
                      <CategoryPicker
                        variant="pill"
                        categories={allCategories}
                        value={r.categoryId}
                        onValueChange={(next) => updateRow(r.key, { categoryId: next })}
                        onCategoryCreated={(o) =>
                          setExtraCategories((list) => [
                            ...list,
                            { id: o.value, name: o.label, color: o.color ?? "#64748b", icon: o.categoryIcon ?? "tag" } as Category,
                          ])
                        }
                        aria-label="Categoria"
                      />
                    </span>
                    {r.uncheckedReason && (
                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{r.uncheckedReason}</span>
                    )}
                    {dup && (
                      <span className="rounded-full bg-warning-surface px-2.5 py-1 text-xs font-semibold text-warning-foreground ring-1 ring-warning-border">
                        já lançado?
                      </span>
                    )}
                  </div>

                  {/* Ajustes da linha */}
                  <details className="group">
                    <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1 text-[13px] font-semibold text-primary [&::-webkit-details-marker]:hidden">
                      Editar detalhes <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                    </summary>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[10rem_8rem_1fr]">
                      <Input type="date" value={r.date} onChange={(e) => updateRow(r.key, { date: e.target.value })} className="h-11" aria-label="Data da compra" />
                      <Input
                        inputMode="decimal"
                        value={r.amount}
                        onChange={(e) => updateRow(r.key, { amount: e.target.value })}
                        className={cn("valor h-11 text-right", r.isRefund && "text-success")}
                        aria-label="Valor"
                        aria-invalid={!(parseBRLToCents(r.amount)! > 0) || undefined}
                      />
                      <Input
                        value={r.displayName}
                        onChange={(e) => updateRow(r.key, { displayName: e.target.value })}
                        placeholder="Nome amigável (opcional)"
                        className="col-span-2 h-11 sm:col-span-1"
                        aria-label="Nome amigável"
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
                      {isAccount ? (
                        <span className="inline-flex items-center gap-1.5">
                          Forma:
                          <Picker
                            variant="pill"
                            value={r.paymentMethod}
                            onValueChange={(next) => updateRow(r.key, { paymentMethod: next as PaymentMethod })}
                            aria-label="Forma de pagamento"
                            className="bg-card"
                            options={ACCOUNT_METHODS.map((p) => ({ value: p.value, label: p.label, icon: p.icon }))}
                          />
                        </span>
                      ) : (
                        <label className="inline-flex min-h-9 items-center gap-2">
                          <input type="checkbox" checked={r.isRefund} onChange={(e) => updateRow(r.key, { isRefund: e.target.checked })} className="size-4 accent-[var(--primary)]" />
                          Estorno / crédito
                        </label>
                      )}
                      <label className="inline-flex min-h-9 items-center gap-2">
                        <input type="checkbox" checked={r.isFee} onChange={(e) => updateRow(r.key, { isFee: e.target.checked })} className="size-4 accent-[var(--primary)]" />
                        Taxa / encargo
                      </label>
                    </div>
                  </details>
                </div>
              </div>
            </li>
          );
        })}
        {view === "sem" && visible.length === 0 && rows.length > 0 && (
          <li className="px-4 py-6 text-center text-[15px] text-muted-foreground">Todos os itens já têm categoria.</li>
        )}
      </ul>

      {rows.length === 0 && (
        <FormAlert variant="info">
          <span className="inline-flex items-center gap-1">
            <TriangleAlert className="size-4" aria-hidden /> Nenhum lançamento reconhecido.
          </span>
        </FormAlert>
      )}

      <div className="flex items-start gap-3 rounded-2xl border bg-card p-4">
        <Sparkles className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <label htmlFor="learn" className="min-w-0 flex-1 cursor-pointer text-[13px] text-muted-foreground">
          <span className="block text-[15px] font-medium text-foreground">Lembrar nomes e categorias que eu mudar</span>
          Mudou a categoria de um estabelecimento? O Bufunfa aprende e usa nas próximas importações.
        </label>
        <Switch id="learn" checked={learn} onCheckedChange={setLearn} />
      </div>

      {rawText !== null && (
        <details className="rounded-2xl border bg-card">
          <summary className="cursor-pointer px-4 py-3.5 text-sm font-medium">Ver o texto extraído do PDF</summary>
          <textarea
            readOnly
            value={rawText}
            className="h-64 w-full resize-y border-t bg-muted/40 p-3 font-mono text-xs outline-none"
            aria-label="Texto extraído do PDF"
          />
        </details>
      )}

      {/* Barra fixa de confirmação */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card px-4 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))] md:left-[248px] md:pb-4">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <p className="text-center text-[13px] text-muted-foreground md:text-left">
            {selected.length} {selected.length === 1 ? "marcado" : "marcados"} · <span className="valor font-semibold text-foreground">{formatBRL(totalCents)}</span>
            {!isAccount && <> · fatura de {formatMonthBR(refMonth)}</>}
          </p>
          <Button onClick={save} disabled={saving || selected.length === 0} size="xl" className="md:w-auto md:min-w-64">
            {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
            {saving ? "Salvando..." : `Salvar ${selected.length} ${selected.length === 1 ? "lançamento" : "lançamentos"}`}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Etapas no topo: 1. Arquivo, 2. Conferir, 3. Salvar. */
function Steps({ current }: { current: 1 | 2 | 3 }) {
  const steps = ["Arquivo", "Conferir", "Salvar"];
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Etapas da importação">
      {steps.map((label, i) => {
        const n = i + 1;
        return (
          <li key={label} aria-current={n === current ? "step" : undefined}>
            <span className={cn("block h-1.5 rounded-full", n <= current ? "bg-primary" : "bg-muted")} />
            <span className={cn("mt-1.5 block text-xs font-semibold", n === current ? "text-foreground" : "text-muted-foreground")}>
              {n}. {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
