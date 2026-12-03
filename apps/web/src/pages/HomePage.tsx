import { MITSHARE_SETUP_URL } from "../download";

export default function HomePage() {
  return (
    <main className="shell home">
      <div className="home-hero">
        <div className="brand-lockup">
          <img className="brand-mark" src="/logo.jpg" alt="MIT Share" />
          <p className="brand">
            <span className="mit">MIT</span>
            <span className="share">SHARE</span>
          </p>
        </div>
        <p className="tagline">Compartilhe a tela · assista só com o link</p>
        <h1>Transmita do desktop.<br />Assista em qualquer lugar.</h1>
        <p className="lede">
          Instale o app no Windows, gere um link curto e envie. Quem receber
          assiste no navegador — sem instalar nada.
        </p>
        <div className="home-actions">
          <a className="btn" href={MITSHARE_SETUP_URL}>
            Instalar MIT Share
          </a>
          <a className="btn btn-ghost" href="https://mitfps.com.br" target="_blank" rel="noreferrer">
            Conhecer MITFPS
          </a>
        </div>
        <p className="lede" style={{ marginTop: 18, fontSize: "0.92rem" }}>
          Windows 10/11 · x64
        </p>
      </div>
    </main>
  );
}
