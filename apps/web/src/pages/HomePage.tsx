import { MITSHARE_SETUP_URL } from "../download";

export default function HomePage() {
  return (
    <main className="shell home">
      <div className="home-hero">
        <p className="brand">
          <span className="mit">MIT</span>
          <span className="share">SHARE</span>
        </p>
        <p className="tagline">Jogue sem limites · compartilhe a tela</p>
        <h1>Transmita do Desktop.<br />Assista só com o link.</h1>
        <p className="lede">
          A mesma identidade MITFPS: rápido, escuro e direto. Instale o app para
          compartilhar a tela e envie o link — quem receber assiste no navegador,
          sem instalar nada.
        </p>
        <div className="home-actions">
          <a className="btn" href={MITSHARE_SETUP_URL}>
            Instalar MIT Share (Windows)
          </a>
          <a className="btn btn-ghost" href="https://mitfps.com.br" target="_blank" rel="noreferrer">
            Conhecer MITFPS
          </a>
        </div>
        <p className="lede" style={{ marginTop: 18, fontSize: "0.92rem" }}>
          Download do instalador · Windows 10/11 x64
        </p>
      </div>
    </main>
  );
}
