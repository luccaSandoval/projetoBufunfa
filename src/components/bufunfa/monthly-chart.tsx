"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: MonthlyPoint }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-medium first-letter:uppercase">{p.label}</p>
      <p className="tabular-nums">{formatBRL(p.cents)}</p>
      {p.href && !p.current && <p className="mt-0.5 text-muted-foreground">Clique para ver este mês</p>}
    </div>
  );
}

/**
 * Total por mês (uma série só: sem legenda, o título diz o que é). O mês escolhido fica em destaque.
 * Com `href` nos pontos, clicar em qualquer parte da coluna abre aquele mês.
 */
export function MonthlyChart({ data }: { data: MonthlyPoint[] }) {
  const router = useRouter();
  const clickable = data.some((d) => d.href);

  return (
    <div className="w-full">
      <div className={cn("h-56 w-full", clickable && "[&_.recharts-wrapper]:cursor-pointer! [&_.recharts-surface]:cursor-pointer")} role="img" aria-label={`Total por mês: ${data.map((d) => `${d.label} ${formatBRL(d.cents)}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
          barCategoryGap="28%"
          // clique na faixa inteira da coluna (não só na barra), bom para meses com valor pequeno
          onClick={(state) => {
            const index = Number(state?.activeTooltipIndex);
            const href = Number.isInteger(index) ? data[index]?.href : undefined;
            if (href) router.push(href);
          }}
        >
          <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
          <XAxis dataKey="label" interval={0} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
          <YAxis
            width={44}
            domain={[0, (max: number) => Math.max(max, 10000)]}
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickFormatter={(v: number) => compact.format(v / 100)}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)", opacity: 0.6 }} />
          <Bar dataKey="cents" radius={[4, 4, 0, 0]} maxBarSize={44}>
            {data.map((d) => (
              <Cell key={d.month} fill="var(--primary)" fillOpacity={d.current ? 1 : 0.35} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      </div>
      {/* Mesmos destinos em links, para teclado e leitor de tela */}
      {clickable && (
        <nav aria-label="Ver outro mês" className="sr-only">
          <ul>
            {data.map((d) =>
              d.href ? (
                <li key={d.month}>
                  <Link href={d.href}>Ver {d.label}</Link>
                </li>
              ) : null,
            )}
          </ul>
        </nav>
      )}
    </div>
  );
}
