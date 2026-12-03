import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

export default function OpenAppPage() {
  const [params] = useSearchParams();
  const code = (params.get("code") || "").toUpperCase();
  const secret = params.get("secret") || "";
  const [tried, setTried] = useState(false);

  const deepLink = useMemo(() => {
    if (!code || !secret) return null;
    return `mitshare://host?code=${encodeURIComponent(code)}&secret=${encodeURIComponent(secret)}`;
  }, [code, secret]);

  useEffect(() => {
    if (!deepLink) return;
    window.location.href = deepLink;
    setTried(true);
  }, [deepLink]);

  return (
    <main className="shell home">
      <div className="home-hero">
        <p className="brand">
          <span className="mit">MIT</span>
          <span className="share">SHARE</span>
        </p>
        <h1>Abrir no desktop</h1>
        {!deepLink ? (
          <p className="lede">Link inválido. Peça um novo `/mitshare` no Discord.</p>
        ) : (
          <>
            <p className="lede">
              {tried
                ? "Se o app não abriu, clique abaixo ou instale o MIT Share."
                : "Abrindo o MIT Share…"}
            </p>
            <div className="home-actions">
              <a className="btn" href={deepLink}>
                Abrir MIT Share
              </a>
              <Link className="btn btn-ghost" to="/">
                Site / instalar
              </Link>
            </div>
            <p className="lede" style={{ marginTop: 18, fontSize: "0.9rem" }}>
              Sala <code>{code}</code>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
