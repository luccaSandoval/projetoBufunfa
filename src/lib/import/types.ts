import type { PaymentMethod } from "../types";

/** Formato de origem de uma fatura importada (espelha o enum statement_source). */
export type ImportSource = "pdf" | "csv" | "ofx";

/** Um item lido do arquivo, antes da revisão do usuário. */
export type ParsedItem = {
  /** "YYYY-MM-DD" */
  date: string;
  /** Descrição como veio do arquivo (sem a parte "03/10" da parcela). */
  description: string;
  /** Sempre positivo. */
  amountCents: number;
  isRefund: boolean;
  isFee: boolean;
  installmentNumber: number | null;
  installmentTotal: number | null;
  /** Só no extrato de conta: forma de pagamento deduzida da descrição. */
  paymentMethod?: PaymentMethod;
  /** Motivo para a linha vir desmarcada na revisão (ex.: transferência para si mesmo). */
  uncheckedReason?: string;
};

export type ParseResult = {
  items: ParsedItem[];
  /** Avisos legíveis para o usuário (linhas ignoradas, pagamentos etc.). */
  warnings: string[];
  /** Banco reconhecido no arquivo, só para exibição. */
  bank: string | null;
  /** Total informado na própria fatura, se encontrado. */
  statementTotalCents: number | null;
  /** Data de vencimento encontrada, "YYYY-MM-DD". */
  dueDate: string | null;
};

/** Contexto que ajuda a completar datas sem ano ("12/11", "12 NOV"). */
export type ParseContext = {
  /** Mês de referência escolhido (ou hoje), "YYYY-MM-01". */
  referenceMonth: string;
};
