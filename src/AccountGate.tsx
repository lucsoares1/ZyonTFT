import { Fragment, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, AtSign, Check, Eye, EyeOff, LoaderCircle, LockKeyhole, LogOut, Mail, Minus, Pencil, RefreshCw, UserRound, Users, X } from "lucide-react";
import { BrandMark } from "./Brand";
import { useSocial } from "./SocialPanel";
import { ProfileAvatar } from "./ProfileAvatar";
import { ProfileEditor } from "./ProfileEditor";
import { version } from "../package.json";

function WindowControls() {
  return (
    <div className="entry-window-controls">
      <span>Zyon {version}</span>
      <button aria-label="Minimizar" onClick={() => window.zyon?.minimize()}><Minus size={17} /></button>
      <button aria-label="Fechar" onClick={() => window.zyon?.close()}><X size={17} /></button>
    </div>
  );
}

export function AccountGate({ children }: { children: ReactNode }) {
  const social = useSocial();
  if (social?.user && social.profile) return <Fragment key={social.user.id}>{children}</Fragment>;
  return <AccountEntry social={social} />;
}

function AccountEntry({ social }: { social: ReturnType<typeof useSocial> }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const signup = mode === "signup";
  const restoring = social?.status === "connecting" || Boolean(social?.user && !social.profile);

  function changeMode(value: typeof mode) {
    if (value === mode) return;
    setMode(value);
    setError("");
    setNotice("");
    setPassword("");
    setVisible(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (!window.zyon) throw Error("Abra o aplicativo Zyon para entrar na sua conta.");
      const result = await window.zyon.socialAction({ type: mode, email, password, handle, displayName: name });
      setPassword("");
      if (result?.error) setError(result.error);
      else if (result?.message) setNotice(result.message);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Não foi possível conectar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="entry-screen">
      <header className="entry-topbar">
        <div className="entry-brand"><BrandMark /><span>Zyon TFT</span></div>
        <WindowControls />
      </header>
      <section className="entry-world" aria-labelledby="entry-world-title">
        <div className="entry-art" aria-hidden="true">
          <img src="./assets/brand/login-sett.webp" alt="" fetchPriority="high" draggable={false} />
        </div>
        <div className="entry-art-edge" aria-hidden="true" />
        <div className="entry-world-copy">
          <h1 id="entry-world-title">Seu próximo <em>tabuleiro.</em></h1>
          <p>Planeje sua comp e leve a estratégia para dentro da partida.</p>
        </div>
      </section>
      <section className="entry-access" aria-labelledby="entry-heading">
        <div className="entry-access-content">
          <header className="entry-access-heading">
            <h2 id="entry-heading">{restoring ? "Preparando seu Zyon…" : signup ? "Crie sua conta Zyon" : "Bom ter você por aqui."}</h2>
            <p>{restoring ? "Conectando sua conta." : signup ? "Salve suas comps e combine o próximo jogo com sua dupla." : "Entre para continuar com suas comps."}</p>
          </header>
          {restoring ? (
            <div className="entry-restoring" role="status">
              <LoaderCircle className="entry-spinner" size={23} aria-hidden="true" />
              <strong>Verificando sua sessão</strong>
              {social.error && <>
                <p role="alert">{social.error}</p>
                <button onClick={() => window.zyon?.socialAction({ type: "refresh" })}><RefreshCw size={15} /> Tentar novamente</button>
                <button onClick={() => window.zyon?.socialAction({ type: "logout" })}>Usar outra conta</button>
              </>}
            </div>
          ) : (
            <form className="entry-form" onSubmit={submit}>
              <div className="entry-mode" role="group" aria-label="Acesso à conta" data-mode={mode}>
                <button type="button" aria-pressed={!signup} disabled={busy} onClick={() => changeMode("login")}>Entrar</button>
                <button type="button" aria-pressed={signup} disabled={busy} onClick={() => changeMode("signup")}>Criar conta</button>
              </div>
              <div className="entry-fields" key={mode}>
                {signup && <div className="entry-name-fields">
                  <div className="entry-field">
                    <label htmlFor="entry-name">Seu nome</label>
                    <div className="entry-field-control">
                      <UserRound size={17} aria-hidden="true" />
                      <input id="entry-name" aria-label="Seu nome no Zyon" autoComplete="nickname" placeholder="Nome de exibição" value={name}
                        onChange={event => setName(event.target.value)} minLength={2} maxLength={32} required disabled={busy} />
                    </div>
                  </div>
                  <div className="entry-field">
                    <label htmlFor="entry-handle">Nome de usuário</label>
                    <div className="entry-field-control">
                      <AtSign size={17} aria-hidden="true" />
                      <input id="entry-handle" aria-label="Nome de usuário Zyon" autoComplete="username" placeholder="seu_usuario" value={handle}
                        onChange={event => setHandle(event.target.value.toLowerCase())} pattern="[a-z0-9_]{3,20}" minLength={3} maxLength={20}
                        title="De 3 a 20 letras minúsculas, números ou _" required disabled={busy} />
                    </div>
                  </div>
                </div>}
                <div className="entry-field">
                  <label htmlFor="entry-email">E-mail</label>
                  <div className="entry-field-control">
                    <Mail size={17} aria-hidden="true" />
                    <input id="entry-email" aria-label="E-mail da conta Zyon" autoComplete={signup ? "email" : "username"} type="email"
                      placeholder="voce@email.com" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} required disabled={busy} />
                  </div>
                </div>
                <div className="entry-field">
                  <label htmlFor="entry-password">Senha</label>
                  <div className="entry-field-control">
                    <LockKeyhole size={17} aria-hidden="true" />
                    <input id="entry-password" aria-label="Senha da conta Zyon" autoComplete={signup ? "new-password" : "current-password"}
                      type={visible ? "text" : "password"} placeholder={signup ? "Pelo menos 8 caracteres" : "Digite sua senha"} value={password}
                      onChange={event => setPassword(event.target.value)} minLength={8} maxLength={128} required disabled={busy} />
                    <button type="button" className="entry-password-toggle" aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                      aria-pressed={visible} onClick={() => setVisible(!visible)} disabled={busy}>
                      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              </div>
              {error && <p role="alert" className="entry-feedback" data-state="error">{error}</p>}
              {notice && <p role="status" className="entry-feedback" data-state="notice">{notice}</p>}
              <button className="entry-primary" type="submit" disabled={busy || social?.status === "unconfigured"}>
                {busy ? <><LoaderCircle size={18} className="entry-spinner" /> Conectando…</>
                  : <>{signup ? "Criar minha conta" : "Entrar no Zyon"}<ArrowRight size={19} aria-hidden="true" /></>}
              </button>
            </form>
          )}
          <footer className="entry-footer">Zyon não é afiliado à Riot Games.</footer>
        </div>
      </section>
    </main>
  );
}

export function AccountProfile({onDuo,editOnOpen=false}:{onDuo:()=>void;editOnOpen?:boolean}){
 const s=useSocial(),[busy,setBusy]=useState(false),[error,setError]=useState(''),[copied,setCopied]=useState(false);
 const [editing,setEditing]=useState(editOnOpen),[saved,setSaved]=useState(false);
 async function logout(){setBusy(true);setError('');try{const r=await window.zyon?.socialAction({type:'logout'});if(r?.error)setError(r.error);}catch{setError('Não foi possível sair. Tente novamente.');}finally{setBusy(false);}}
 if(!s?.profile)return <main className="account-profile-page"><p role="status">Carregando perfil…</p></main>;
 const profile=s.profile;
 return <main className="account-profile-page">
   <section className="account-profile-card">
     <header className="account-profile-identity">
       <ProfileAvatar name={profile.display_name} url={profile.avatarUrl} />
       <div><h2>{profile.display_name}</h2><p>@{profile.handle}</p></div>
       {!editing && <button className="profile-edit-button" onClick={()=>{setSaved(false);setEditing(true);}}><Pencil size={15}/>Editar perfil</button>}
     </header>
     {editing && <ProfileEditor key={profile.user_id} profile={profile} onCancel={()=>setEditing(false)} onSaved={()=>{setEditing(false);setSaved(true);}} />}
     {saved&&<p className="profile-saved" role="status"><Check size={14}/>Perfil atualizado</p>}
     <dl>
       <div><dt>E-mail da conta</dt><dd>{s.user?.email}</dd></div>
       <div><dt>Código de amigo</dt><dd>{profile.friend_code}<button onClick={()=>navigator.clipboard.writeText(profile.friend_code).then(()=>setCopied(true)).catch(()=>setError('Não foi possível copiar o código.'))}>{copied?'Copiado':'Copiar'}</button></dd></div>
     </dl>
     <button className="account-duo-action" onClick={onDuo}><Users size={17}/>Abrir amigos e duplas<ArrowRight size={16}/></button>
     <div className="account-signout"><span>Ao sair, o app e o overlay serão bloqueados até o próximo login.</span><button onClick={logout} disabled={busy}><LogOut size={15}/>{busy?'Saindo…':'Sair da conta'}</button></div>
     {error&&<p role="alert" className="entry-error">{error}</p>}
   </section>
 </main>;
}
