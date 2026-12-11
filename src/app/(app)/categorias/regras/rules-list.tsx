"use client";

import { useState } from "react";
import { ArrowRight, Pencil, Plus, Search, Sparkles, X } from "lucide-react";
import type { MerchantRule } from "@/lib/import/categorize";
import { normalize } from "@/lib/import/text";
import type { Category } from "@/lib/types";
import { CategoryBadge } from "@/components/bufunfa/category-badge";
import { EmptyState } from "@/components/bufunfa/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RuleForm } from "./rule-form";

const MATCH_LABELS = { contains: "Quando contém", starts_with: "Quando começa com", exact: "Quando é exatamente" } as const;

/** Busca, botão "Nova" e os cards das regras (o lápis abre a edição ali mesmo). */
export function RulesList({ rules, categories }: { rules: MerchantRule[]; categories: Category[] }) {
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const q = normalize(query);
  const shown = q ? rules.filter((r) => normalize(`${r.pattern} ${r.display_name ?? ""}`).includes(q)) : rules;

  return (
    <div className="grid gap-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar regra" className="pl-12" aria-label="Buscar regra" />
        </div>
        <Button size="lg" className="h-13" onClick={() => setCreating((c) => !c)} aria-expanded={creating}>
          {creating ? <X aria-hidden /> : <Plus aria-hidden />}
          {creating ? "Fechar" : "Nova"}
        </Button>
      </div>

      {creating && (
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="mb-4 text-lg font-semibold">Nova regra</h2>
          <RuleForm categories={categories} />
        </section>
      )}

      {rules.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Nenhuma regra ainda"
          description="Na revisão da importação, renomeie uma loja ou troque a categoria: a gente lembra para as próximas faturas."
        />
      ) : (
        <>
          <p className="px-1 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">
            {shown.length} {shown.length === 1 ? "regra" : "regras"}
          </p>
          <ul className="grid gap-3">
            {shown.map((rule) => {
              const category = rule.category_id ? byId.get(rule.category_id) : undefined;
              const open = editing === rule.id;
              return (
                <li key={rule.id} className="rounded-2xl border bg-card p-4">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{MATCH_LABELS[rule.match_type]}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <code className="max-w-full truncate rounded-md bg-muted px-2 py-1 font-mono text-[13px]">{rule.pattern}</code>
                        <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-label="vira" />
                        <span className="min-w-0 truncate text-[15px] font-semibold">{rule.display_name ?? "Mesmo nome"}</span>
                      </div>
                      <div className="mt-2">
                        {category ? (
                          <CategoryBadge name={category.name} color={category.color} icon={category.icon} />
                        ) : (
                          <span className="text-[13px] text-muted-foreground">Não muda a categoria</span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setEditing(open ? null : rule.id)}
                      aria-label={open ? "Fechar edição" : `Editar regra ${rule.pattern}`}
                      aria-expanded={open}
                    >
                      {open ? <X aria-hidden /> : <Pencil aria-hidden />}
                    </Button>
                  </div>
                  {open && (
                    <div className="mt-4 border-t pt-4">
                      <RuleForm rule={rule} categories={categories} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
