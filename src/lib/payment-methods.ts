import { Banknote, CreditCard, Landmark, QrCode, ReceiptText, Wallet, type LucideIcon } from "lucide-react";
import type { PaymentMethod } from "./types";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string; icon: LucideIcon }[] = [
  { value: "credito", label: "Cartão de crédito", icon: CreditCard },
  { value: "debito", label: "Débito", icon: Landmark },
  { value: "pix", label: "Pix", icon: QrCode },
  { value: "dinheiro", label: "Dinheiro", icon: Banknote },
  { value: "boleto", label: "Boleto", icon: ReceiptText },
  { value: "outro", label: "Outro", icon: Wallet },
];

export const PAYMENT_METHOD_VALUES = PAYMENT_METHODS.map((p) => p.value) as [PaymentMethod, ...PaymentMethod[]];

export function paymentMethodInfo(value: PaymentMethod) {
  return PAYMENT_METHODS.find((p) => p.value === value) ?? PAYMENT_METHODS[PAYMENT_METHODS.length - 1];
}
