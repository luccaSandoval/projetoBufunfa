"use client";

/**
 * Último recurso: erro no layout raiz. Substitui a página inteira, então não usa os estilos do app
 * (por isso o CSS vai junto aqui).
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: "24px 16px",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          textAlign: "center",
          colorScheme: "light dark",
        }}
      >
        <title>Algo deu errado · Bufunfa</title>
        <main style={{ maxWidth: "22rem" }}>
          <h1 style={{ fontSize: "1.375rem", margin: "0 0 8px" }}>Algo deu errado</h1>
          <p style={{ margin: "0 0 24px", opacity: 0.7, lineHeight: 1.5 }}>
            O Bufunfa teve um problema para abrir. Seus dados estão salvos; tente de novo.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              height: 44,
              padding: "0 24px",
              border: 0,
              borderRadius: 999,
              background: "#059669",
              color: "#fff",
              font: "inherit",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Tentar de novo
          </button>
        </main>
      </body>
    </html>
  );
}
