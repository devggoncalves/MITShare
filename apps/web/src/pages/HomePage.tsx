import { useEffect, useState } from "react";
import { DISCORD_FALLBACK, MITFPS_SITE_URL, MITSHARE_SETUP_URL } from "../download";
import { fetchDiscordInfo } from "../api";

function DiscordIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.8 19.8 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.3 18.3 0 0 0-5.487 0 12.6 12.6 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.7 19.7 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.08.08 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14 14 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.292a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .079.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.8 19.8 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

function WindowsIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M3 5.5 10.5 4.4v7.1H3V5.5zm0 13 7.5 1.1v-7.2H3v6.1zM11.4 4.25 21 3v8.5h-9.6V4.25zM21 21l-9.6-1.35V12.5H21V21z" />
    </svg>
  );
}

function LinkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l1.92-1.92a5 5 0 0 0-7.07-7.07L11 6" strokeLinecap="round" />
      <path d="M14 11a5 5 0 0 0-7.54-.54L4.54 12.4a5 5 0 0 0 7.07 7.07L13 18" strokeLinecap="round" />
    </svg>
  );
}

function CopyIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" strokeLinecap="round" />
    </svg>
  );
}

function BoltIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
      <path d="M13 2 4 14h7l-1 8 10-13h-7l1-7z" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 3 5 6v6c0 5 3.2 8.4 7 9.5 3.8-1.1 7-4.5 7-9.5V6l-7-3z" />
      <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function NoInstallIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M11 17h2M4 4l16 16" strokeLinecap="round" />
    </svg>
  );
}

function DevicesIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="2" y="5" width="13" height="10" rx="1.5" />
      <path d="M7 19h3M16 9h4a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-1" strokeLinecap="round" />
    </svg>
  );
}

const SHARE_DEMO_URL = "https://mitshare.com/abc123";

export default function HomePage() {
  const [discordUrl, setDiscordUrl] = useState(DISCORD_FALLBACK);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void fetchDiscordInfo()
      .then((info) => {
        if (info.inviteUrl) setDiscordUrl(info.inviteUrl);
      })
      .catch(() => undefined);
  }, []);

  const copyDemo = async () => {
    try {
      await navigator.clipboard.writeText(SHARE_DEMO_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* demo only */
    }
  };

  return (
    <div className="landing">
      <div className="bg-scene" aria-hidden="true">
        <img src="/bg-desk.jpg" alt="" className="bg-scene-img" />
        <div className="bg-scene-shade" />
        <div className="bg-scene-vignette" />
        <div className="bg-scene-shards" />
      </div>

      <header className="topnav" data-enter="nav">
        <a className="nav-brand" href="#inicio" aria-label="MIT Share, início">
          <img src="/logo.png" alt="" width={28} height={28} />
          <span>MITSHARE</span>
        </a>
        <nav className="nav-links" aria-label="Seções">
          <a href="#inicio" className="is-active">
            <span className="nav-ico" aria-hidden="true">
              ⌂
            </span>
            Início
          </a>
          <a href="#recursos">
            <span className="nav-ico" aria-hidden="true">
              ⚡
            </span>
            Recursos
          </a>
          <a href="#como-usar">
            <span className="nav-ico" aria-hidden="true">
              ?
            </span>
            Como Usar
          </a>
          <a href={discordUrl} target="_blank" rel="noreferrer">
            <span className="nav-ico nav-ico-svg" aria-hidden="true">
              <DiscordIcon size={14} />
            </span>
            Discord
          </a>
        </nav>
        <a className="nav-discord" href={discordUrl} target="_blank" rel="noreferrer">
          <DiscordIcon />
          Entrar no Discord
          <span aria-hidden="true">›</span>
        </a>
      </header>

      <main>
        <section className="hero" id="inicio" aria-labelledby="hero-title">
          <div className="hero-copy">
            <div className="hero-brand" data-enter="1">
              <img className="hero-mark" src="/logo.png" alt="" width={88} height={88} />
              <h1 id="hero-title">
                MIT<span>SHARE</span>
              </h1>
              <p className="hero-kicker">COMPARTILHE A TELA · ASSISTA SÓ COM O LINK</p>
            </div>

            <p className="hero-headline" data-enter="2">
              Transmita do desktop.
              <br />
              <em>Assista em qualquer lugar.</em>
            </p>
            <p className="hero-lede" data-enter="3">
              Instale o app no Windows, gere um link curto e envie. Quem receber assiste no
              navegador — sem instalar nada.
            </p>

            <div className="hero-actions" data-enter="4">
              <a className="btn btn-primary" href={MITSHARE_SETUP_URL}>
                <WindowsIcon />
                Instalar MIT Share
                <span aria-hidden="true">›</span>
              </a>
              <a className="btn btn-mitfps" href={MITFPS_SITE_URL} target="_blank" rel="noreferrer">
                <span className="mitfps-mark" aria-hidden="true">
                  MT
                </span>
                Conheça o MITFPS
                <span aria-hidden="true">›</span>
              </a>
            </div>

            <a
              className="btn btn-discord-soft"
              href={discordUrl}
              target="_blank"
              rel="noreferrer"
              data-enter="5"
            >
              <DiscordIcon />
              Entre no nosso Discord — fique por dentro das novidades
              <span aria-hidden="true">›</span>
            </a>
          </div>

          <div className="hero-visual" data-enter="visual">
            <div className="app-float" aria-hidden="true">
              <div className="app-chrome">
                <span className="app-dots" />
                <div className="app-title">
                  <img src="/logo.png" alt="" width={16} height={16} />
                  <strong>
                    MIT<span>SHARE</span>
                  </strong>
                </div>
                <span className="app-win" />
              </div>
              <div className="app-body">
                <div className="app-ok" />
                <p className="app-ready">Pronto para compartilhar!</p>
                <p className="app-sub">Seu link está pronto para ser enviado.</p>
                <div className="app-link">
                  <span className="app-link-ico">
                    <LinkIcon />
                  </span>
                  <span className="app-link-url">{SHARE_DEMO_URL}</span>
                  <button
                    type="button"
                    className="app-link-copy"
                    onClick={copyDemo}
                    aria-label="Copiar link de exemplo"
                  >
                    <CopyIcon />
                  </button>
                </div>
                {copied ? <p className="app-copied">Link copiado</p> : null}
              </div>
            </div>
          </div>
        </section>

        <section className="features" id="recursos" aria-label="Recursos">
          <article data-enter="f1">
            <div className="feat-icon" aria-hidden="true">
              <BoltIcon />
            </div>
            <h2>Rápido e Fácil</h2>
            <p>Compartilhe em segundos</p>
          </article>
          <div className="feat-divider" aria-hidden="true" />
          <article className="is-hot" data-enter="f2">
            <div className="feat-icon" aria-hidden="true">
              <ShieldIcon />
            </div>
            <h2>Seguro</h2>
            <p>Sua privacidade em primeiro lugar</p>
          </article>
          <div className="feat-divider" aria-hidden="true" />
          <article data-enter="f3">
            <div className="feat-icon" aria-hidden="true">
              <NoInstallIcon />
            </div>
            <h2>Sem Instalação</h2>
            <p>Apenas um link</p>
          </article>
          <div className="feat-divider" aria-hidden="true" />
          <article data-enter="f4">
            <div className="feat-icon" aria-hidden="true">
              <DevicesIcon />
            </div>
            <h2>Multi-plataforma</h2>
            <p>Funciona em qualquer navegador</p>
          </article>
        </section>

        <section className="howto" id="como-usar" aria-labelledby="howto-title">
          <div className="howto-head" data-enter="h0">
            <p className="section-kicker">Passo a passo</p>
            <h2 id="howto-title">Como usar</h2>
          </div>
          <ol className="howto-grid">
            <li data-enter="h1">
              <strong>01</strong>
              <h3>Instale no Windows</h3>
              <p>Baixe o MIT Share e abra o app no PC que vai transmitir.</p>
            </li>
            <li data-enter="h2">
              <strong>02</strong>
              <h3>Gere o link</h3>
              <p>No Discord use /mitshare ou crie a sala direto no desktop.</p>
            </li>
            <li data-enter="h3">
              <strong>03</strong>
              <h3>Escolha a fonte</h3>
              <p>Monitor, janela ou jogo — com áudio do sistema se quiser.</p>
            </li>
            <li data-enter="h4">
              <strong>04</strong>
              <h3>Envie e assista</h3>
              <p>Quem abrir o link vê no Chrome/Edge, sem instalar nada.</p>
            </li>
          </ol>
        </section>
      </main>

      <footer className="site-foot">
        <a className="foot-brand" href="#inicio">
          <img src="/logo.png" alt="" width={22} height={22} />
          MITSHARE
        </a>
        <p>Feito por MITVERSO · Tecnologia, Games e Inovação</p>
        <div className="foot-social">
          <a href={discordUrl} target="_blank" rel="noreferrer" aria-label="Discord">
            <DiscordIcon size={20} />
          </a>
          <a href={MITFPS_SITE_URL} target="_blank" rel="noreferrer" aria-label="MITFPS">
            <span className="globe" aria-hidden="true">
              ◯
            </span>
          </a>
        </div>
      </footer>
    </div>
  );
}
