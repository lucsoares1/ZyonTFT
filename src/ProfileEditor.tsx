import { useId, useRef, useState, type FormEvent } from "react";
import { Camera, Check, Trash2 } from "lucide-react";
import { ProfileAvatar } from "./ProfileAvatar";

type Profile = { display_name: string; handle: string; avatarUrl?: string | null };
const jpegPrefix = "data:image/jpeg;base64,";

async function preparePhoto(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error("Escolha uma imagem JPG, PNG ou WebP de até 8 MB.");
  }
  const photo = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Não foi possível preparar a foto.");
    const size = Math.min(photo.width, photo.height);
    context.fillStyle = "#21191e";
    context.fillRect(0, 0, 256, 256);
    context.drawImage(photo, (photo.width - size) / 2, (photo.height - size) / 2, size, size, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", .84);
  } finally {
    photo.close();
  }
}

export function ProfileEditor({ profile, onSaved, onCancel }: { profile: Profile; onSaved: () => void; onCancel: () => void }) {
  const photoInput = useRef<HTMLInputElement>(null);
  const title = useId();
  const [name, setName] = useState(profile.display_name);
  const [handle, setHandle] = useState(profile.handle);
  const [photo, setPhoto] = useState<string | null>();
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const busy = preparing || saving;

  async function choosePhoto(file?: File) {
    if (!file) return;
    setPreparing(true);
    setError("");
    try { setPhoto(await preparePhoto(file)); }
    catch (error) { setError(error instanceof Error && error.name === "Error" ? error.message : "Não foi possível abrir essa imagem."); }
    finally { setPreparing(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setSaving(true);
    setError("");
    try {
      const result = await window.zyon?.socialAction({
        type: "updateProfile", displayName: name.trim(), handle: handle.trim(),
        ...(photo !== undefined && { avatar: photo === null ? null : photo.slice(jpegPrefix.length) }),
      });
      if (!result?.ok) { setError(result?.error || "Não foi possível salvar seu perfil."); return; }
      onSaved();
    } catch { setError("Não foi possível salvar seu perfil. Tente novamente."); }
    finally { setSaving(false); }
  }

  const preview = photo === undefined ? profile.avatarUrl : photo;
  return <form className="profile-editor" onSubmit={submit} aria-labelledby={title}>
    <h3 id={title}>Editar perfil</h3>
    <div className="profile-photo-tools">
      <ProfileAvatar name={name} url={preview} />
      <div>
        <div className="profile-photo-actions">
          <input ref={photoInput} hidden type="file" accept="image/jpeg,image/png,image/webp"
            onChange={event => { void choosePhoto(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
          <button type="button" disabled={busy} onClick={() => photoInput.current?.click()}><Camera size={16} />{preparing ? "Preparando…" : "Escolher foto"}</button>
          {preview && <button type="button" disabled={busy} onClick={() => setPhoto(null)}><Trash2 size={15} />Remover foto</button>}
        </div>
        <small>JPG, PNG ou WebP · até 8 MB. A foto aparece nas Duplas Dinâmicas e pode ser vista por quem tiver o link.</small>
      </div>
    </div>
    <div className="profile-editor-fields">
      <label>Nome de exibição<input value={name} onChange={event => setName(event.target.value)} required minLength={2} maxLength={32} disabled={busy} autoComplete="nickname" /></label>
      <label>Nome de usuário<input value={handle} onChange={event => setHandle(event.target.value.toLowerCase())} required pattern="[a-z0-9_]{3,20}" minLength={3} maxLength={20} disabled={busy} autoComplete="username" aria-describedby={`${title}-handle`} /><small id={`${title}-handle`}>De 3 a 20 letras minúsculas, números ou _.</small></label>
    </div>
    {error && <p className="entry-error" role="alert">{error}</p>}
    <footer className="profile-editor-actions">
      <button type="button" onClick={onCancel} disabled={busy}>Cancelar</button>
      <button className="profile-save" disabled={busy}><Check size={16} />{saving ? "Salvando…" : "Salvar perfil"}</button>
    </footer>
  </form>;
}
