import { NextResponse, type NextRequest } from "next/server";

/**
 * "Compartilhar > Bufunfa": quem recebe o arquivo é o service worker (public/sw.js), que o
 * guarda só no aparelho. Esta rota só responde se ele ainda não estiver ativo: o arquivo
 * não é lido nem guardado aqui, e o Importar pede para escolher o arquivo à mão.
 */
export async function POST(request: NextRequest) {
  return NextResponse.redirect(new URL("/importar?compartilhado=erro", request.nextUrl.origin), 303);
}

export async function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/importar", request.nextUrl.origin), 303);
}
