import {
  Baby, Bike, BookOpen, Briefcase, Bus, Car, Cat, Coffee, CreditCard, Dog, Dumbbell, Fuel, Gamepad2, Gift,
  GraduationCap, HandCoins, Heart, HeartPulse, House, Lightbulb, Music, PartyPopper, Pill, Plane, ReceiptText,
  Repeat, Scissors, Shirt, ShoppingBag, ShoppingCart, Smartphone, Sparkles, Stethoscope, Tag, Ticket, TreePalm,
  Tv, Utensils, Wifi, Wine, Wrench, type LucideIcon,
} from "lucide-react";

/** Ícones disponíveis para categorias (nome salvo no banco → componente Lucide). */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  bike: Bike,
  "shopping-cart": ShoppingCart,
  car: Car,
  repeat: Repeat,
  "heart-pulse": HeartPulse,
  "party-popper": PartyPopper,
  "shopping-bag": ShoppingBag,
  house: House,
  "graduation-cap": GraduationCap,
  plane: Plane,
  "receipt-text": ReceiptText,
  tag: Tag,
  coffee: Coffee,
  wine: Wine,
  fuel: Fuel,
  bus: Bus,
  pill: Pill,
  stethoscope: Stethoscope,
  dumbbell: Dumbbell,
  shirt: Shirt,
  scissors: Scissors,
  sparkles: Sparkles,
  gift: Gift,
  heart: Heart,
  baby: Baby,
  dog: Dog,
  cat: Cat,
  "gamepad-2": Gamepad2,
  music: Music,
  tv: Tv,
  ticket: Ticket,
  "book-open": BookOpen,
  smartphone: Smartphone,
  wifi: Wifi,
  lightbulb: Lightbulb,
  wrench: Wrench,
  briefcase: Briefcase,
  "hand-coins": HandCoins,
  "credit-card": CreditCard,
  "tree-palm": TreePalm,
};

export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS);

export function categoryIcon(name: string | null | undefined): LucideIcon {
  return (name && CATEGORY_ICONS[name]) || Tag;
}

/** Paleta sugerida para categorias e cartões. */
export const COLOR_PALETTE = [
  "#ef4444", "#f97316", "#eab308", "#22c55e", "#059669", "#06b6d4",
  "#0ea5e9", "#3b82f6", "#6366f1", "#8b5cf6", "#ec4899", "#a16207",
  "#64748b", "#111827",
];
