"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Popover } from "@base-ui/react/popover";
import { ArrowLeft, Check, ChevronDown, LoaderCircle, Plus, Search, type LucideIcon } from "lucide-react";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { COLOR_PALETTE } from "@/lib/category-icons";
import { normalize } from "@/lib/import/text";
import { cn } from "@/lib/utils";

export type PickerOption = {
  value: string;
  label: string;
  /** Cor da bolinha do ícone (categorias, cartões). */
  color?: string;
  /** Nome do ícone de categoria (com `color`). */
  categoryIcon?: string;
  /** Ícone Lucide (formas de pagamento etc.). */
  icon?: LucideIcon;
  /** Título do grupo, ex.: "Cartões". Opções do mesmo grupo devem vir juntas. */
  group?: string;
  /** Opção "vazia" (Sem categoria, Todos…): texto mais apagado. */
  muted?: boolean;
};

type CreateConfig = {
  /** Texto do botão, ex.: "Criar categoria". */
  label: string;
  /** Cria e devolve a nova opção (ou null se deu erro; quem chama mostra o aviso). */
  onCreate: (name: string, color: string) => Promise<PickerOption | null>;
};

type Props = {
  options: PickerOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Nome do campo no formulário (vai num input escondido). */
  name?: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  pending?: boolean;
  placeholder?: string;
  "aria-label"?: string;
  /** Busca no topo; por padrão aparece com mais de 7 opções. */
  searchable?: boolean;
  /** "field": campo de formulário; "pill": pílula colorida (categoria na lista de lançamentos). */
  variant?: "field" | "pill";
  size?: "default" | "sm";
  className?: string;
  /** Botão de criar no rodapé (só onde faz sentido, ex.: categorias). */
  create?: CreateConfig;
  /**
   * Várias escolhas ao mesmo tempo: o valor vira a lista separada por vírgula ("a,b") e a lista fica
   * aberta enquanto a pessoa marca. A opção de valor "" (ex.: "Todas") limpa a seleção.
   */
  multiple?: boolean;
  /** Texto do botão com várias marcadas, ex.: (3) => "3 categorias". */
  countLabel?: (count: number) => string;
};

/**
 * Lista suspensa padrão do Bufunfa: popup arredondado, busca, ícones e (opcional) criar nova opção.
 * Funciona em formulários comuns (input escondido com `name`) e controlado (`value` + `onValueChange`).
 */
export function Picker({
  options,
  value: controlled,
  defaultValue,
  onValueChange,
  name,
  id,
  disabled,
  invalid,
  pending,
  placeholder = "Escolha…",
  "aria-label": ariaLabel,
  searchable,
  variant = "field",
  size = "default",
  className,
  create,
  multiple,
  countLabel = (n) => `${n} selecionadas`,
}: Props) {
  const [inner, setInner] = useState(defaultValue ?? (multiple ? "" : (options[0]?.value ?? "")));
  const value = controlled ?? inner;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState<string>(COLOR_PALETTE[0]);
  const [saving, setSaving] = useState(false);
  // opções criadas aqui aparecem na hora, antes de a página recarregar os dados
  const [created, setCreated] = useState<PickerOption[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const all = [...options, ...created.filter((c) => !options.some((o) => o.value === c.value))];
  const picked = multiple ? value.split(",").filter(Boolean) : [value];
  const isOn = (v: string) => (multiple ? (v ? picked.includes(v) : picked.length === 0) : v === value);
  const pickedOptions = multiple ? all.filter((o) => o.value && picked.includes(o.value)) : [];
  // com várias marcadas, o botão mostra a primeira e "+N"
  const selected = multiple ? (pickedOptions[0] ?? all.find((o) => o.value === "")) : all.find((o) => o.value === value);
  const triggerLabel =
    multiple && pickedOptions.length > 1
      ? pickedOptions.length > 2
        ? countLabel(pickedOptions.length)
        : pickedOptions.map((o) => o.label).join(", ")
      : selected?.label;
  const showSearch = searchable ?? all.length > 7;
  const q = normalize(query);
  const filtered = q ? all.filter((o) => normalize(o.label).includes(q)) : all;
  const exact = all.some((o) => normalize(o.label) === q);

  useEffect(() => {
    if (creating) nameRef.current?.focus();
  }, [creating]);

  function reset() {
    setQuery("");
    setCreating(false);
    setNewName("");
  }

  function choose(next: string) {
    if (multiple) return toggle(next);
    setOpen(false);
    reset();
    if (controlled === undefined) setInner(next);
    if (next !== value) onValueChange?.(next);
  }

  /** Modo várias escolhas: marca/desmarca sem fechar; "" limpa tudo. Mantém a ordem da lista. */
  function toggle(v: string) {
    const set = new Set(v ? (picked.includes(v) ? picked.filter((p) => p !== v) : [...picked, v]) : []);
    const next = all.filter((o) => o.value && set.has(o.value)).map((o) => o.value).join(",");
    if (!v) setOpen(false);
    if (controlled === undefined) setInner(next);
    if (next !== value) onValueChange?.(next);
  }

  function startCreate() {
    setNewName(query.trim());
    setNewColor(COLOR_PALETTE.find((c) => !all.some((o) => o.color === c)) ?? COLOR_PALETTE[0]);
    setCreating(true);
  }

  async function submitCreate() {
    const label = newName.trim();
    if (!label || !create) return nameRef.current?.focus();
    setSaving(true);
    const option = await create.onCreate(label, newColor);
    setSaving(false);
    if (!option) return;
    setCreated((list) => [...list, option]);
    choose(option.value);
  }

  /** Setas ↑/↓ andam pelas opções; ↓ na busca vai para a primeira. */
  function onListKeys(e: KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const buttons = [...(listRef.current?.querySelectorAll<HTMLButtonElement>("button[data-option]") ?? [])];
    if (!buttons.length) return;
    e.preventDefault();
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "ArrowDown" ? (at + 1) % buttons.length : at <= 0 ? buttons.length - 1 : at - 1;
    buttons[next].focus();
  }

  const isPill = variant === "pill";
  const pillStyle = isPill && selected?.color ? ({ "--cat": selected.color, borderColor: `color-mix(in oklab, ${selected.color} 40%, transparent)` } as CSSProperties) : undefined;
  const busy = pending || saving;

  return (
    <>
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) reset();
        }}
      >
        <Popover.Trigger
          id={id}
          disabled={disabled || busy}
          aria-label={ariaLabel ? `${ariaLabel}: ${multiple && pickedOptions.length > 1 ? pickedOptions.map((o) => o.label).join(", ") : (triggerLabel ?? placeholder)}` : undefined}
          aria-invalid={invalid || undefined}
          style={pillStyle}
          className={cn(
            "inline-flex min-w-0 cursor-pointer items-center gap-2 border text-left outline-none transition-[color,background-color,box-shadow,filter] focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60 data-popup-open:ring-3 data-popup-open:ring-ring/30",
            isPill
              ? cn("h-8 max-w-full rounded-full pl-3 pr-2 text-xs font-semibold hover:brightness-95 dark:hover:brightness-125", selected?.color && "cat-chip")
              : cn(
                  "w-full rounded-lg border-input bg-card pl-3.5 pr-3 text-base hover:bg-muted/60 dark:bg-input/20",
                  size === "sm" ? "h-11 text-sm" : "h-13",
                  "aria-invalid:border-destructive aria-invalid:ring-destructive/20",
                ),
            // pílula vazia ("Sem categoria"): tracejada para chamar atenção
            isPill && !selected?.color && (!selected || selected.muted) && "border-dashed border-muted-foreground/50 bg-muted text-muted-foreground",
            isPill && !selected?.color && selected && !selected.muted && "border-input",
            className,
          )}
        >
          {!isPill && selected && <OptionIcon option={selected} small />}
          <span className={cn("min-w-0 flex-1 truncate", (!selected || selected.muted) && !isPill && "text-muted-foreground")}>
            {triggerLabel ?? placeholder}
          </span>
          {busy ? (
            <LoaderCircle className="size-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden />
          ) : (
            <ChevronDown className={cn("shrink-0 text-muted-foreground", isPill ? "size-3.5" : "size-4")} aria-hidden />
          )}
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={12} className="isolate z-50 outline-none">
            <Popover.Popup
              initialFocus={creating ? nameRef : showSearch ? searchRef : undefined}
              className="flex max-h-[min(24rem,var(--available-height))] w-[max(var(--anchor-width),16rem)] max-w-[calc(100vw-24px)] origin-(--transform-origin) flex-col overflow-hidden rounded-2xl bg-popover text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
            >
              {creating && create ? (
                <form
                  className="grid gap-3 p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation(); // não envia o formulário da página
                    void submitCreate();
                  }}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCreating(false)}
                      className="flex size-7 items-center justify-center rounded-full hover:bg-muted"
                      aria-label="Voltar para a lista"
                    >
                      <ArrowLeft className="size-4" aria-hidden />
                    </button>
                    <p className="text-sm font-semibold">{create.label}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CategoryIcon color={newColor} icon="tag" className="size-9 rounded-full" />
                    <input
                      ref={nameRef}
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      maxLength={40}
                      placeholder="Nome, ex.: Farmácia"
                      aria-label="Nome"
                      className="h-9 min-w-0 flex-1 rounded-full border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  </div>
                  <fieldset>
                    <legend className="mb-1.5 text-xs text-muted-foreground">Cor</legend>
                    <div className="flex flex-wrap gap-1.5">
                      {COLOR_PALETTE.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewColor(c)}
                          aria-label={`Cor ${c}`}
                          aria-pressed={c === newColor}
                          className={cn(
                            "size-6 rounded-full ring-offset-2 ring-offset-popover transition-transform hover:scale-110",
                            c === newColor && "ring-2 ring-foreground",
                          )}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </fieldset>
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center justify-center gap-2 rounded-full bg-primary text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                    disabled={!newName.trim() || saving}
                  >
                    {saving && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    Criar e usar
                  </button>
                </form>
              ) : (
                <>
                  {showSearch && (
                    <div className="p-2 pb-1">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                        <input
                          ref={searchRef}
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "ArrowDown") return onListKeys(e);
                            if (e.key !== "Enter") return;
                            e.preventDefault();
                            if (filtered.length === 1) choose(filtered[0].value);
                            else if (create && query.trim() && !exact) startCreate();
                          }}
                          placeholder={create ? "Buscar ou criar…" : "Buscar…"}
                          aria-label="Buscar"
                          className="h-9 w-full rounded-full bg-muted pl-9 pr-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                        />
                      </div>
                    </div>
                  )}

                  <ul ref={listRef} onKeyDown={onListKeys} className="min-h-0 flex-1 overflow-y-auto p-1.5" role="listbox" aria-label={ariaLabel ?? "Opções"} aria-multiselectable={multiple || undefined}>
                    {filtered.map((o, i) => (
                      <li key={o.value} role="none">
                        {o.group && o.group !== filtered[i - 1]?.group && (
                          <p className="px-2.5 pb-1 pt-2 text-xs font-medium text-muted-foreground">{o.group}</p>
                        )}
                        <button
                          type="button"
                          role="option"
                          aria-selected={isOn(o.value)}
                          data-option
                          onClick={() => choose(o.value)}
                          className={cn(
                            "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[15px] transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
                            isOn(o.value) && "bg-muted font-medium",
                            o.muted && "text-muted-foreground",
                          )}
                        >
                          <OptionIcon option={o} />
                          <span className="min-w-0 flex-1 truncate">{o.label}</span>
                          {multiple && o.value ? (
                            <span
                              aria-hidden
                              className={cn(
                                "flex size-4 shrink-0 items-center justify-center rounded-[5px] border",
                                isOn(o.value) ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
                              )}
                            >
                              {isOn(o.value) && <Check className="size-3" strokeWidth={3} />}
                            </span>
                          ) : (
                            isOn(o.value) && <Check className="size-4 shrink-0 text-primary" aria-hidden />
                          )}
                        </button>
                      </li>
                    ))}
                    {filtered.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Nada encontrado.</li>}
                  </ul>

                  {create && (
                    <div className="border-t p-1.5">
                      <button
                        type="button"
                        onClick={startCreate}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
                      >
                        <span className="flex size-7 items-center justify-center rounded-full bg-primary/15">
                          <Plus className="size-4" aria-hidden />
                        </span>
                        <span className="truncate">{query.trim() && !exact ? `Criar "${query.trim()}"` : create.label}</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}

/** Ícone redondo da opção: categoria colorida, ícone Lucide ou nada. */
function OptionIcon({ option, small }: { option: PickerOption; small?: boolean }) {
  const size = small ? "size-5 [&_svg]:size-3" : "size-7 [&_svg]:size-3.5";
  if (option.color) return <CategoryIcon color={option.color} icon={option.categoryIcon ?? "tag"} className={cn("rounded-full", size)} />;
  if (option.icon) {
    const Icon = option.icon;
    return (
      <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground", size)}>
        <Icon aria-hidden />
      </span>
    );
  }
  return null;
}
