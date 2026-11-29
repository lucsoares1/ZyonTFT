import { useState } from "react";

export function ProfileAvatar({ name, url, className = "" }: { name?: string; url?: string | null; className?: string }) {
  const [failed, setFailed] = useState<string>();
  const initials = (name?.trim().split(/\s+/).slice(0, 2).map(part => [...part][0]).join("") || "?").toLocaleUpperCase("pt-BR");
  return <span className={`duo-avatar profile-avatar ${className}`} aria-hidden="true">
    {url && url !== failed ? <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(url)} /> : initials}
  </span>;
}
