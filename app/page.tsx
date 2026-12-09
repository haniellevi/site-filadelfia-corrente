// Página inicial provisória: o site novo ainda vai ser construído.
export default function Home() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
      <div>
        <p style={{ color: "#B6B6C6", margin: 0 }}>Filadélfia Corrente</p>
        <h1 style={{ fontSize: "2.4rem", margin: "8px 0 20px" }}>Site novo em construção</h1>
        <a
          href="/acamp/inscricao"
          style={{ display: "inline-block", padding: "14px 22px", borderRadius: 12, fontWeight: 800, color: "#09090C",
            background: "linear-gradient(90deg,#00C8FF,#FF006E)", textDecoration: "none" }}
        >
          Inscrição ACAMP 2027
        </a>
      </div>
    </main>
  );
}
