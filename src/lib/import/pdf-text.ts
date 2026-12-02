/**
 * Extrai o texto de um PDF NO NAVEGADOR (o arquivo nunca sai do aparelho
 * nem é salvo). Remonta as linhas pela posição de cada pedaço de texto,
 * porque o PDF guarda o texto em fragmentos soltos.
 */

export class PdfPasswordError extends Error {
  readonly incorrect: boolean;
  constructor(incorrect: boolean) {
    super(incorrect ? "Senha incorreta." : "Este PDF tem senha.");
    this.incorrect = incorrect;
    this.name = "PdfPasswordError";
  }
}

type TextItem = { str: string; transform: number[]; width: number; height: number };

function buildLines(items: TextItem[]): string[] {
  const rows: { y: number; parts: { x: number; end: number; str: string; h: number }[] }[] = [];
  for (const it of items) {
    if (!it.str) continue;
    const x = it.transform[4];
    const y = it.transform[5];
    const h = Math.abs(it.transform[3]) || it.height || 10;
    // mesma linha se a altura for quase igual (tolerância de ~40% da fonte)
    let row = rows.find((r) => Math.abs(r.y - y) <= h * 0.4);
    if (!row) {
      row = { y, parts: [] };
      rows.push(row);
    }
    row.parts.push({ x, end: x + it.width, str: it.str, h });
  }

  rows.sort((a, b) => b.y - a.y);
  return rows.map((row) => {
    row.parts.sort((a, b) => a.x - b.x);
    let line = "";
    let lastEnd: number | null = null;
    for (const p of row.parts) {
      if (lastEnd !== null) {
        const gap = p.x - lastEnd;
        // espaço grande vira separador de coluna, espaço pequeno vira um espaço
        if (gap > p.h * 1.5) line += "   ";
        else if (gap > p.h * 0.15 && !line.endsWith(" ") && !p.str.startsWith(" ")) line += " ";
      }
      line += p.str;
      lastEnd = p.end;
    }
    return line.trim();
  });
}

export async function extractPdfText(data: ArrayBuffer, password?: string): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  }

  const task = pdfjs.getDocument({ data: new Uint8Array(data), password: password || undefined });
  let doc;
  try {
    doc = await task.promise;
  } catch (err) {
    await task.destroy();
    if (err && typeof err === "object" && "name" in err && err.name === "PasswordException") {
      const code = (err as { code?: number }).code;
      throw new PdfPasswordError(code === pdfjs.PasswordResponses.INCORRECT_PASSWORD);
    }
    throw err;
  }

  const pages: string[] = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const items = content.items.filter((it): it is TextItem & typeof it => "str" in it) as unknown as TextItem[];
      pages.push(buildLines(items).join("\n"));
    }
  } finally {
    await task.destroy();
  }
  return pages.join("\n");
}
