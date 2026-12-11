"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type PointerEvent } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, YAxis } from "recharts";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

export type MonthlyPoint = {
  month: string;
  label: string;
  cents: number;
  current: boolean;
  /** Para onde vai ao clicar na coluna (opcional). */
  href?: string;
};

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: MonthlyPoint }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="font-medium first-letter:uppercase">{p.label}</p>
      <p className="valor font-semibold">{formatBRL(p.cents)}</p>
      {p.href && !p.current && <p className="mt-0.5 text-muted-foreground">Clique para ver este mês</p>}
    </div>
  );
}

/**
 * Total por mês, dentro do bloco verde do Resumo: sem eixos nem grade, o mês escolhido em destaque
 * e os meses escritos embaixo. Com `href` nos pontos, clicar em qualquer parte da coluna abre aquele mês.
 */
export function MonthlyChart({ data }: { data: MonthlyPoint[] }) {
  const router = useRouter();
  const clickable = data.some((d) => d.href);
  // mês clicado fica verde na hora, enquanto o Resumo carrega
  const [picked, setPicked] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();
  // no toque a caixinha do valor ficava presa por cima das colunas: só aparece com mouse
  const [touch, setTouch] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  // durante a navegação vale o mês clicado; depois, o que veio do servidor
  const active = (loading && picked) || data.find((d) => d.current)?.month;

  function open(point: MonthlyPoint | undefined) {
    if (!point?.href) return;
    setPicked(point.month);
    // scroll: false mantém a página onde está (sem voltar para o topo)
    startLoading(() => router.push(point.href!, { scroll: false }));
  }

  // Descobre a coluna pela posição do clique/toque na área do gráfico. O índice do tooltip do
  // Recharts fica desatualizado no toque (abria o mês vizinho), e o Recharts segura o "click"
  // do toque, por isso o pointerup. Arrastar (rolar a página) não conta como toque.
  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    setTouch(e.pointerType === "touch");
    press.current = { x: e.clientX, y: e.clientY };
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    const start = press.current;
    press.current = null;
    if (!start || e.button > 0 || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
    const plot = box.current?.getBoundingClientRect();
    if (!plot || plot.width <= 0 || e.clientX < plot.left || e.clientX > plot.right) return;
    const index = Math.min(data.length - 1, Math.floor(((e.clientX - plot.left) / plot.width) * data.length));
    open(data[index]);
  }

  return (
    <div className="w-full">
      <div
        ref={box}
        onPointerDown={handlePointerDown}
        onPointerUp={clickable ? handlePointerUp : undefined}
        onPointerCancel={() => (press.current = null)}
        aria-busy={loading || undefined}
        className={cn("h-28 w-full transition-opacity md:h-32", loading && "opacity-70", clickable && "[&_.recharts-wrapper]:cursor-pointer! [&_.recharts-surface]:cursor-pointer")} role="img" aria-label={`Total por mês: ${data.map((d) => `${d.label} ${formatBRL(d.cents)}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 4, right: 0, bottom: 0, left: 0 }}
          barCategoryGap="22%"
        >
          <YAxis hide domain={[0, (max: number) => Math.max(max, 10000)]} />
          <Tooltip active={touch ? false : undefined} content={<ChartTooltip />} cursor={false} />
          <Bar dataKey="cents" radius={8} minPointSize={4}>
            {data.map((d) => (
              <Cell key={d.month} fill={d.month === active ? "var(--hero-bar-active)" : "var(--hero-bar)"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      </div>
      <div className="mt-2 grid text-center text-xs lowercase" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }} aria-hidden>
        {data.map((d) => (
          <span key={d.month} className={d.month === active ? "font-semibold text-hero-foreground" : "text-hero-muted"}>
            {d.label.split("/")[0]}
          </span>
        ))}
      </div>
      {/* Mesmos destinos em links, para teclado e leitor de tela */}
      {clickable && (
        <nav aria-label="Ver outro mês" className="sr-only">
          <ul>
            {data.map((d) =>
              d.href ? (
                <li key={d.month}>
                  <Link href={d.href} scroll={false}>
                    Ver {d.label}
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}
