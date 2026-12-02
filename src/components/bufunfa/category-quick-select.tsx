"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Popover } from "@base-ui/react/popover";
import { ArrowLeft, Check, ChevronDown, LoaderCircle, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/bufunfa/category-badge";
import { createCategoryQuick } from "@/lib/actions/categories";
import { setTransactionCategory } from "@/lib/actions/transactions";
import { COLOR_PALETTE } from "@/lib/category-icons";
import { normalize } from "@/lib/import/text";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

type Option = Pick<Category, "id" | "name" | "color" | "icon">;

/**
 * Pílula com a categoria do lançamento. Abre uma lista arredondada com busca
 * e um atalho para criar uma categoria nova sem sair da tela.
 */
export function CategoryQuickSelect({
  transactionId,
  categoryId,
  categories,
  className,
}: {
  transactionId: string;
  categoryId: string | null;
  categories: Category[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(COLOR_PALETTE[0]);
  // categorias criadas aqui aparecem na hora, antes da página recarregar os dados
  const [created, setCreated] = useState<Option[]>([]);
  const [pending, startTransition] = useTransition();
  const [value, setValue] = useOptimistic(categoryId ?? "");
  const searchRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const all: Option[] = [...categories, ...created.filter((c) => !categories.some((k) => k.id === c.id))];
  const selected = all.find((c) => c.id === value);
  const q = normalize(query);
  const filtered = q ? all.filter((c) => normalize(c.name).includes(q)) : all;
  const exact = all.some((c) => normalize(c.name) === q);

  function reset() {
    setQuery("");
    setCreating(false);
    setNewName("");
  }

  function choose(id: string) {
    setOpen(false);
    reset();
    if (id === value) return;
    startTransition(async () => {
      setValue(id);
      const res = await setTransactionCategory(transactionId, id || null);
      if (res.error) toast.error(res.error);
    });
  }

  function startCreate() {
    setNewName(query.trim());
    // cor que ainda não está em uso, se houver
    setNewColor(COLOR_PALETTE.find((c) => !all.some((k) => k.color === c)) ?? COLOR_PALETTE[0]);
    setCreating(true);
  }

  // ao abrir o formulário, o cursor já vai para o nome
  useEffect(() => {
    if (creating) nameRef.current?.focus();
  }, [creating]);

  function submitCreate() {
    const name = newName.trim();
    if (!name) return nameRef.current?.focus();
    setOpen(false);
    startTransition(async () => {
      const res = await createCategoryQuick({ name, color: newColor, transactionId });
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      setCreated((list) => [...list, res.category]);
      setValue(res.category.id);
      reset();
      toast.success(`Categoria "${res.category.name}" criada.`);
    });
  }

  const pill = selected ? { backgroundColor: `${selected.color}26`, borderColor: `${selected.color}66` } : undefined;

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <Popover.Trigger
        disabled={pending}
        aria-label={`Categoria: ${selected?.name ?? "sem categoria"}. Trocar`}
        style={pill}
        className={cn(
          "inline-flex h-7 max-w-full cursor-pointer items-center gap-1 rounded-full border pl-3 pr-2 text-xs font-medium text-foreground shadow-xs outline-none transition-[filter,box-shadow] hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 data-popup-open:ring-3 data-popup-open:ring-ring/30 dark:hover:brightness-125",
          !selected && "border-dashed border-muted-foreground/50 bg-muted text-muted-foreground",
          className,
        )}
      >
        <span className="truncate">{selected?.name ?? "Sem categoria"}</span>
        {pending ? (
          <LoaderCircle className="size-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden />
        ) : (
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        )}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner side="bottom" align="start" sideOffset={6} collisionPadding={12} className="isolate z-50 outline-none">
          <Popover.Popup
            initialFocus={creating ? nameRef : searchRef}
            className="flex max-h-[min(24rem,var(--available-height))] w-72 max-w-[calc(100vw-24px)] origin-(--transform-origin) flex-col overflow-hidden rounded-2xl bg-popover text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
          >
            {creating ? (
              <form
                className="grid gap-3 p-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  submitCreate();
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
                  <p className="text-sm font-semibold">Nova categoria</p>
                </div>
                <div className="flex items-center gap-2">
                  <CategoryIcon color={newColor} icon="tag" className="size-9 rounded-full" />
                  <input
                    ref={nameRef}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={40}
                    placeholder="Nome, ex.: Farmácia"
                    aria-label="Nome da categoria"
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
                  className="h-9 rounded-full bg-primary text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                  disabled={!newName.trim()}
                >
                  Criar e usar neste lançamento
                </button>
              </form>
            ) : (
              <>
                <div className="p-2 pb-1">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <input
                      ref={searchRef}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        if (filtered.length === 1) choose(filtered[0].id);
                        else if (query.trim() && !exact) startCreate();
                      }}
                      placeholder="Buscar ou criar…"
                      aria-label="Buscar categoria"
                      className="h-9 w-full rounded-full bg-muted pl-9 pr-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    />
                  </div>
                </div>

                <ul className="min-h-0 flex-1 overflow-y-auto p-1.5" role="listbox" aria-label="Categorias">
                  {!q && (
                    <OptionRow label="Sem categoria" active={!value} onClick={() => choose("")} muted />
                  )}
                  {filtered.map((c) => (
                    <OptionRow key={c.id} label={c.name} color={c.color} icon={c.icon} active={c.id === value} onClick={() => choose(c.id)} />
                  ))}
                  {q && filtered.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Nenhuma categoria com esse nome.</li>}
                </ul>

                <div className="border-t p-1.5">
                  <button
                    type="button"
                    onClick={startCreate}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
                  >
                    <span className="flex size-7 items-center justify-center rounded-full bg-primary/15">
                      <Plus className="size-4" aria-hidden />
                    </span>
                    <span className="truncate">{query.trim() && !exact ? `Criar "${query.trim()}"` : "Criar categoria"}</span>
                  </button>
                </div>
              </>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function OptionRow({
  label,
  color,
  icon,
  active,
  muted,
  onClick,
}: {
  label: string;
  color?: string;
  icon?: string;
  active: boolean;
  muted?: boolean;
  onClick: () => void;
}) {
  return (
    <li role="option" aria-selected={active}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
          active && "bg-muted font-medium",
          muted && "text-muted-foreground",
        )}
      >
        <CategoryIcon color={color ?? "#94a3b8"} icon={icon ?? "tag"} className="size-7 rounded-full [&_svg]:size-3.5" />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {active && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
      </button>
    </li>
  );
}
