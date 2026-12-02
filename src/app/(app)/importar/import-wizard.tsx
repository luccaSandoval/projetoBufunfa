"use client";

import { useMemo, useState, useTransition } from "react";
import {
  ArrowLeft,
  CheckCheck,
  CreditCard,
  Landmark,
  Copy,
  FileText,
  FileUp,
  KeyRound,
  Loader2,
  ReceiptText,
  RotateCcw,
  Sparkles,
  TriangleAlert,
  X,
} from "lucide-react";
import { MascotLoader } from "@/components/bufunfa/mascot-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export function ImportWizard({ cards, categories, rules, today }: { cards: Card[]; categories: Category[]; rules: MerchantRule[]; today: string }) {
  // Fatura do cartão ou extrato da conta corrente
  const [kind, setKind] = useState<Kind>(cards.length ? "card" : "account");
  const [cardId, setCardId] = useState(cards[0]?.id ?? "");
  const [month, setMonth] = useState(() => (cards[0] ? isoToMonthInput(lastClosedStatementMonth(cards[0], today)) : today.slice(0, 7)));
  const [monthTouched, setMonthTouched] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  // categorias criadas na revisão: aparecem em todas as linhas
  const [extraCategories, setExtraCategories] = useState<Category[]>([]);
  const allCategories = [...categories, ...extraCategories];

  const [source, setSource] = useState<ImportSource | null>(null);
  const [result, setResult] = useState<ParseResult | null>(null);
  const [rawText, setRawText] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [existing, setExisting] = useState<ExistingItem[]>([]);
  const [learn, setLearn] = useState(true);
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

  /** Escolhe (ou troca) o arquivo; null limpa. */
  function pickFile(next: File | null) {
    setFile(next);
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
    <div role="radiogroup" aria-label="O que você vai importar" className="grid grid-cols-2 gap-1 rounded-full border bg-muted/50 p-1 sm:w-fit">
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
            "inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
            kind === value && "bg-background text-foreground shadow-sm",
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
        <Label htmlFor="card">Cartão</Label>
        <Picker
          id="card"
          value={cardId}
          onValueChange={changeCard}
          options={cards.map((c) => ({ value: c.id, label: c.last4 ? `${c.name} •••• ${c.last4}` : c.name, color: c.color, categoryIcon: "credit-card" }))}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="month">Mês da fatura (vencimento)</Label>
        <Input id="month" type="month" value={month} onChange={(e) => changeMonth(e.target.value)} className="h-10" />
      </div>
    </div>
  );

  if (step === "upload") {
    return (
      <div className="grid max-w-2xl gap-5">
        {kindSwitch}
        {error && <FormAlert>{error}</FormAlert>}
        {cardAndMonth}
        {isAccount && (
          <p className="text-sm text-muted-foreground">
            Só as <strong className="text-foreground">saídas</strong> viram lançamentos (Pix, débito, boletos…). Entradas, aplicações/resgates e
            pagamentos de fatura ficam de fora.
          </p>
        )}
        <div className="grid gap-1.5">
          <Label htmlFor="file">{isAccount ? "Arquivo do extrato" : "Arquivo da fatura"}</Label>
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
            className={cn("rounded-xl transition-colors", dragging && "bg-primary/5 ring-2 ring-primary/40")}
          >
            {file ? (
              <div className="flex items-center gap-3 rounded-xl border p-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <FileText className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {(detectSource(file) ?? "arquivo").toUpperCase()} · {file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`}
                  </p>
                </div>
                <label
                  htmlFor="file"
                  className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors hover:bg-muted"
                >
                  <RotateCcw className="size-3.5" aria-hidden /> Trocar
                </label>
                <button
                  type="button"
                  onClick={() => pickFile(null)}
                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label="Remover arquivo"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            ) : (
              <label
                htmlFor="file"
                className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors hover:bg-muted"
              >
                <FileUp className="size-8 text-primary" aria-hidden />
                <span className="text-sm font-medium">Toque para escolher ou arraste o PDF, CSV ou OFX</span>
                <span className="text-xs text-muted-foreground">
                  {isAccount ? "Baixe o extrato da conta corrente no app ou site do banco." : "Baixe a fatura no app ou site do seu banco. Funciona com qualquer banco."}
                </span>
              </label>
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

        {(needsPassword || (file && detectSource(file) === "pdf")) && (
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
              className="h-10"
              aria-invalid={needsPassword || undefined}
            />
            <p className="text-xs text-muted-foreground">A senha é usada só para abrir o arquivo aqui no seu aparelho. Ela não é enviada nem guardada.</p>
          </div>
        )}

        <Button onClick={readFile} disabled={reading || !file || (!isAccount && !card)} className="h-10 w-full sm:w-fit">
          {reading ? <Loader2 className="animate-spin" aria-hidden /> : <FileText aria-hidden />}
          {reading ? "Lendo..." : isAccount ? "Ler extrato" : "Ler fatura"}
        </Button>
        {reading && <MascotLoader variant="inline" label={isAccount ? "Lendo o extrato" : "Lendo a fatura"} />}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Passo 2: revisão editável
  // -------------------------------------------------------------------------
  const statementTotal = result?.statementTotalCents ?? null;
  const totalMatches = statementTotal !== null && Math.abs(allRowsTotal - statementTotal) <= 1;

  return (
    <div className="grid gap-5 pb-40 md:pb-24">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            reset();
            pickFile(null);
          }}
          className="h-9"
        >
          <ArrowLeft aria-hidden /> Trocar arquivo
        </Button>
        <p className="text-sm text-muted-foreground">
          {isAccount ? "Extrato da conta" : "Fatura do cartão"} · {file?.name} · {source?.toUpperCase()}
          {result?.bank && <> · {result.bank}</>}
        </p>
      </div>

      {error && <FormAlert>{error}</FormAlert>}
      {cardAndMonth}

      {/* Resumo da leitura */}
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border p-3">
          <p className="text-xs text-muted-foreground">Encontrados</p>
          <p className="text-base font-semibold">{rows.length} lançamentos</p>
        </div>
        <div className="rounded-xl border p-3">
          <p className="text-xs text-muted-foreground">Soma do que foi lido</p>
          <p className="text-base font-semibold tabular-nums">{formatBRL(allRowsTotal)}</p>
        </div>
        {isAccount ? (
          <div className="rounded-xl border p-3">
            <p className="text-xs text-muted-foreground">Período</p>
            <p className="text-base font-semibold">
              {rows.length ? `${formatDateBR(rows[0].date)} a ${formatDateBR(rows[rows.length - 1].date)}` : "—"}
            </p>
          </div>
        ) : (
        <div className={cn("rounded-xl border p-3", statementTotal !== null && (totalMatches ? "border-primary/40 bg-primary/5" : "border-amber-500/40 bg-amber-500/5"))}>
          <p className="text-xs text-muted-foreground">Total informado na fatura</p>
          <p className="text-base font-semibold tabular-nums">{statementTotal !== null ? formatBRL(statementTotal) : "não encontrado"}</p>
          {statementTotal !== null && (
            <p className={cn("text-xs", totalMatches ? "text-primary" : "text-amber-600 dark:text-amber-400")}>
              {totalMatches ? "Bateu certinho!" : `Diferença de ${formatBRL(Math.abs(allRowsTotal - statementTotal))} (pode incluir saldo anterior ou encargos)`}
            </p>
          )}
        </div>
        )}
      </div>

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
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setRows((p) => p.map((r) => ({ ...r, include: true })))}>
            <CheckCheck aria-hidden /> Marcar todos
          </Button>
          <Button variant="outline" size="sm" onClick={() => setRows((p) => p.map((r) => ({ ...r, include: !duplicates.has(r.key) })))}>
            <Copy aria-hidden /> Desmarcar duplicados
          </Button>
          <Button variant="outline" size="sm" onClick={() => setRows((p) => p.map((r) => ({ ...r, include: false })))}>
            <RotateCcw aria-hidden /> Desmarcar todos
          </Button>
        </div>
      )}

      <ul className="grid gap-2">
        {rows.map((r) => {
          const dup = duplicates.has(r.key);
          return (
            <li key={r.key} className={cn("rounded-xl border p-3 transition-opacity", !r.include && "opacity-55")}>
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={r.include}
                  onChange={(e) => updateRow(r.key, { include: e.target.checked })}
                  className="mt-2.5 size-4 shrink-0 accent-primary"
                  aria-label={`Importar ${r.description}`}
                />
                <div className="grid min-w-0 flex-1 gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="min-w-0 truncate text-sm font-medium" title={r.description}>
                      {r.description}
                    </p>
                    {r.installmentNumber && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                        parcela {r.installmentNumber}/{r.installmentTotal}
                      </span>
                    )}
                    {r.uncheckedReason && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{r.uncheckedReason}</span>
                    )}
                    {dup && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">já lançado?</span>}
                    {r.fromRule && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        <Sparkles className="size-3" aria-hidden /> regra sua
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-[9.5rem_8rem_1fr_1fr]">
                    <Input
                      type="date"
                      value={r.date}
                      onChange={(e) => updateRow(r.key, { date: e.target.value })}
                      className="h-9"
                      aria-label="Data da compra"
                    />
                    <Input
                      inputMode="decimal"
                      value={r.amount}
                      onChange={(e) => updateRow(r.key, { amount: e.target.value })}
                      className={cn("h-9 text-right tabular-nums", r.isRefund && "text-primary")}
                      aria-label="Valor"
                      aria-invalid={!(parseBRLToCents(r.amount)! > 0) || undefined}
                    />
                    <Input
                      value={r.displayName}
                      onChange={(e) => updateRow(r.key, { displayName: e.target.value })}
                      placeholder="Nome amigável (opcional)"
                      className="col-span-2 h-9 sm:col-span-1"
                      aria-label="Nome amigável"
                    />
                    <div className="col-span-2 sm:col-span-1">
                      <CategoryPicker
                        size="sm"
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
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                    {isAccount ? (
                      <span className="inline-flex items-center gap-1.5">
                        Forma:
                        <Picker
                          variant="pill"
                          value={r.paymentMethod}
                          onValueChange={(next) => updateRow(r.key, { paymentMethod: next as PaymentMethod })}
                          aria-label="Forma de pagamento"
                          className="bg-background"
                          options={ACCOUNT_METHODS.map((p) => ({ value: p.value, label: p.label, icon: p.icon }))}
                        />
                      </span>
                    ) : (
                    <label className="inline-flex items-center gap-1.5">
                      <input type="checkbox" checked={r.isRefund} onChange={(e) => updateRow(r.key, { isRefund: e.target.checked })} className="accent-primary" />
                      Estorno / crédito
                    </label>
                    )}
                    <label className="inline-flex items-center gap-1.5">
                      <input type="checkbox" checked={r.isFee} onChange={(e) => updateRow(r.key, { isFee: e.target.checked })} className="accent-primary" />
                      Taxa / encargo
                    </label>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {rows.length === 0 && (
        <FormAlert variant="info">
          <span className="inline-flex items-center gap-1">
            <TriangleAlert className="size-4" aria-hidden /> Nenhum lançamento reconhecido.
          </span>
        </FormAlert>
      )}

      {rawText !== null && (
        <details className="rounded-xl border">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Ver o texto extraído do PDF</summary>
          <textarea
            readOnly
            value={rawText}
            className="h-64 w-full resize-y border-t bg-muted/40 p-3 font-mono text-xs outline-none"
            aria-label="Texto extraído do PDF"
          />
        </details>
      )}

      {/* Barra fixa de confirmação */}
      <div className="fixed inset-x-0 bottom-16 z-20 border-t bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 md:left-60">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={learn} onChange={(e) => setLearn(e.target.checked)} className="accent-primary" />
            Lembrar nomes e categorias que eu mudar
          </label>
          <div className="flex items-center gap-3">
            <p className="text-sm">
              <span className="text-muted-foreground">{selected.length} itens · </span>
              <span className="font-semibold tabular-nums">{formatBRL(totalCents)}</span>
            </p>
            <Button onClick={save} disabled={saving || selected.length === 0} className="h-10">
              {saving ? <Loader2 className="animate-spin" aria-hidden /> : <ReceiptText aria-hidden />}
              {saving ? "Importando..." : isAccount ? `Importar ${selected.length} lançamentos` : `Importar para ${formatMonthBR(refMonth)}`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
