import type { ReactNode } from "react";

export const metadata = {
  title: "Igreja Batista Filadélfia Internacional de Corrente",
  description: "Site da Filadélfia Corrente.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, background: "#121216", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
