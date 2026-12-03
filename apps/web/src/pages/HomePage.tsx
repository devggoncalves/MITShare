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
          A mesma identidade MITFPS: rápido, escuro e direto. Abra o app Desktop para
          gerar o link e quem receber assiste no navegador — sem instalar nada.
        </p>
        <div className="home-actions">
          <a className="btn" href="https://mitfps.com.br" target="_blank" rel="noreferrer">
            Conhecer MITFPS
          </a>
          <span className="btn btn-ghost">Viewer web pronto · use /s/CODIGO</span>
        </div>
      </div>
    </main>
  );
}
