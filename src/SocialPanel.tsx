import {useEffect,useState} from 'react';
import {Users,UserPlus,ArrowUpRight,Check,X,Copy,RefreshCw,Send,WifiOff,Monitor,Mail,Search,MoreHorizontal,Trash2,Clock3,Pencil,ChevronDown,LogOut,Gamepad2} from 'lucide-react';
import {byId,portrait,traitIcon,type Comp} from './data';
import {BrandMark} from './Brand';
import {DuoRequests} from './DuoRequests';
import {ProfileAvatar} from './ProfileAvatar';
export function useSocial(){
 const [state,setState]=useState<any>({status:'connecting',configured:true,user:null});
 useEffect(()=>{let alive=true;window.zyon?.getSocial().then(s=>{if(alive)setState(s);});const off=window.zyon?.onSocial(setState);return()=>{alive=false;off?.();};},[]);
 return state;
}
function Team({comp}:{comp:any}){return <div className="duo-team-roster">{(comp?.champions||[]).filter((id:string)=>byId[id]).map((id:string)=><span key={id} title={byId[id].name}><img className={`cost-${byId[id].cost}`} src={portrait(id)} alt={byId[id].name}/></span>)}</div>;}
function OverlayDuoComp({comp,owner,label,empty,partner=false}:{
 comp?:Comp;owner:string;label:string;empty:string;partner?:boolean;
}){
 const heading=<div className="duo-roster-heading"><small>{owner}</small><strong>{comp?.name||empty}</strong></div>;
 return (
  <article className="duo-roster-row" data-partner={partner}>
   {comp?.champions?.length ? <details className="duo-roster-details">
    <summary aria-label={label}>
     {heading}
     <Team comp={comp}/>
     <span className="duo-roster-toggle"><ChevronDown size={15}/></span>
    </summary>
    <ul>{comp.champions.filter(id=>byId[id]).map(id=><li key={id}>{byId[id].name}</li>)}</ul>
   </details> : heading}
  </article>
 );
}
export function SocialPanel({native=false,gameState,comp,planEdit,onEditProfile}:{native?:boolean;gameState?:any;comp?:Comp;planEdit?:any;onEditProfile?:()=>void}){
 const remote=useSocial(),social=gameState?.social||remote;
 const [localState,setLocalState]=useState<any>(null);
 useEffect(()=>{
  if(gameState)return;
  let alive=true;
  const accept=(state:any)=>{if(alive)setLocalState(state);};
  window.zyon?.getState().then(accept);const off=window.zyon?.onState(accept);
  return()=>{alive=false;off?.();};
 },[Boolean(gameState)]);
 const [mode,setMode]=useState<'login'|'signup'>('login'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[handle,setHandle]=useState(''),[displayName,setDisplayName]=useState('');
 const [code,setCode]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[clock,setClock]=useState(Date.now());
 const [addingFriend,setAddingFriend]=useState(false),[friendQuery,setFriendQuery]=useState('');
 const [friendsView,setFriendsView]=useState(false);
 const [showAllWishes,setShowAllWishes]=useState(false);
 useEffect(()=>{setError('');setNotice('');setFriendsView(false);setShowAllWishes(false);},[social?.session?.id]);
 useEffect(()=>{const t=setInterval(()=>setClock(Date.now()),5000);return()=>clearInterval(t);},[]);
 async function act(action:any){setBusy(true);setError('');setNotice('');try{const r=await window.zyon?.socialAction(action);if(r?.error)setError(r.error);else if(r?.message)setNotice(r.message);return r;}catch{setError('Não foi possível conectar. Tente novamente.');}finally{setBusy(false);}}
 async function auth(e:React.FormEvent){e.preventDefault();const r=await act({type:mode,email,password,handle,displayName});setPassword('');if(r?.confirmation)setMode('login');}
 const profile=social?.profile,partner=social?.partner,partnerPlan=social?.partnerPlan?.payload;
 const partnerFresh=Boolean(social?.partnerPlan&&clock-Date.parse(social.partnerPlan.updated_at)<45000);
 const mine=comp||gameState?.guideComp||social?.myPlan?.payload?.comp;
 const partnerWishes=[...(partnerPlan?.shopping||partnerPlan?.wishes||[])].filter((wish:any)=>byId[wish.id]);
 const friends=social?.friends||[],friendRequests=social?.friendRequests||[],incomingInvites=(social?.invites||[]).filter((i:any)=>i.incoming);
 const pendingWishes=partnerWishes.filter((wish:any)=>wish.goal>wish.owned);
 const showDuoNavigation=native&&Boolean(social?.session);
 const visibleWishes=native&&!showAllWishes?pendingWishes.slice(0,4):pendingWishes;
 const partnerStatus=partnerFresh
   ? partnerPlan?.ended?'Partida encerrada · pedidos de compra pausados':partnerPlan?.playing?'Acompanhando a partida':'Preparando a próxima partida'
   : 'Parceiro sem atualização recente · avisos de envio pausados';
 const friendSearch=friendQuery.trim().toLocaleLowerCase('pt-BR');
 const shownFriends=friends.filter((f:any)=>`${f.profile.display_name} ${f.profile.handle}`.toLocaleLowerCase('pt-BR').includes(friendSearch));
 const requests=<DuoRequests catalogView={native} compId={gameState?.pinned||localState?.pinned||mine?.id} edit={gameState?.overlayPlans?.[gameState.pinned]||planEdit} targets={(gameState||localState)?.shopTargets} copies={(gameState||localState)?.gameSession?.context?.copies||{}}/>;
 const wishlist=<div className="duo-wishlist"><h3><Send size={15}/>O que seu parceiro procura{native&&pendingWishes.length>0&&<span aria-label={`${pendingWishes.length} campeões pendentes`}>{pendingWishes.length}</span>}</h3>{!native&&<p>A comp, as sinergias e os pedidos avulsos do seu parceiro aparecem aqui.</p>}<div className="duo-wish-list">{visibleWishes.map((w:any)=><div key={w.id} className="duo-wish"><img className={`cost-${byId[w.id]?.cost}`} src={portrait(w.id)} alt=""/><span><strong title={byId[w.id]?.name}>{byId[w.id]?.name}</strong><small>{w.reason==='request'?'Pedido avulso · ':w.reason==='trait'?'Sinergia · ':w.reason==='transition'?'Transição · ':''}faltam {w.goal-w.owned} {w.goal-w.owned===1?'cópia':'cópias'}</small></span><b>{w.owned}/{w.goal}</b></div>)}</div>{native&&pendingWishes.length>4&&<button type="button" className="duo-more-wishes" aria-expanded={showAllWishes} onClick={()=>setShowAllWishes(!showAllWishes)}>{showAllWishes?'Ver menos':`Ver mais ${pendingWishes.length-4}`}<ChevronDown size={14}/></button>}{!pendingWishes.length&&<p className="duo-empty">Nenhum pedido pendente. A lista muda quando seu parceiro ajustar o plano.</p>}</div>;
 return <section className={`social-panel ${native?'social-native':'duo-hub'}`} data-connected={Boolean(social?.session)} data-duo-view={showDuoNavigation?(friendsView?"friends":"match"):undefined} aria-label="Duplas Dinâmicas">
  <header className="social-heading"><span className="social-emblem"><Users size={23}/></span><div><h2>{social?.session?'Sua dupla, conectada':'Escolha sua dupla'}</h2>{(!native||!social?.session)&&<p>Convide um amigo. Compartilhem as comps e os pedidos durante a partida.</p>}</div>{social?.user&&<button className="duo-icon-action duo-action" aria-label="Atualizar dupla" title="Atualizar dupla" onClick={()=>act({type:'refresh'})} disabled={busy}><RefreshCw size={15}/></button>}</header>
  {showDuoNavigation&&<nav className="duo-view-switch" aria-label="Seções da dupla">
    <button type="button" aria-pressed={!friendsView} onClick={()=>setFriendsView(false)}><Gamepad2 size={16}/>Partida</button>
    <button type="button" aria-pressed={friendsView} onClick={()=>setFriendsView(true)}><Users size={16}/>Amigos{incomingInvites.length+friendRequests.length>0&&<span aria-label="Notificações pendentes">{incomingInvites.length+friendRequests.length}</span>}</button>
  </nav>}
  {error&&<p className="duo-error" role="alert">{error}</p>}
  {notice&&<p className="duo-notice" role="status"><Mail size={14}/><span>{notice}</span><button className="duo-icon-action" aria-label="Dispensar aviso" onClick={()=>setNotice('')}><X size={14}/></button></p>}
  {social?.error&&social.user&&<p className="duo-connection"><WifiOff size={14}/>{social.error}</p>}
  {!social?.user ? native ? <div className="duo-empty"><BrandMark/><h3>Leve sua dupla para o Zyon</h3><p>Entre na sua conta e convide um amigo pela janela principal.</p><button className="duo-primary" onClick={()=>act({type:'open'})}><Monitor size={15}/>Abrir contas e amigos</button></div> : <div className="duo-auth-layout">
   <div className="duo-auth-intro"><BrandMark/><h3>Seu parceiro vê o que você procura.</h3><p>Escolha sua comp, ajuste as peças e compartilhe o plano. Quando um campeão do parceiro aparecer na sua loja, o aviso será de envio.</p><div><Check size={14}/>Compras continuam sendo acompanhadas pelo OCR.</div><div><Check size={14}/>Sua conta conecta os planos da dupla.</div></div>
   <form className="duo-auth" onSubmit={auth}><div className="duo-auth-tabs"><button type="button" aria-pressed={mode==='login'} onClick={()=>setMode('login')}>Entrar</button><button type="button" aria-pressed={mode==='signup'} onClick={()=>setMode('signup')}>Criar conta</button></div>
    {mode==='signup'&&<><label>Como você quer aparecer<input aria-label="Seu nome no Zyon" value={displayName} onChange={e=>setDisplayName(e.target.value)} minLength={2} maxLength={32} required autoComplete="nickname" placeholder="Seu nome"/></label><label>Nome de usuário<input aria-label="Nome de usuário Zyon" value={handle} onChange={e=>setHandle(e.target.value.toLowerCase())} pattern="[a-z0-9_]{3,20}" minLength={3} maxLength={20} required autoComplete="username" placeholder="letras, números e _"/></label></>}
    <label>E-mail<input aria-label="E-mail da conta Zyon" type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email" maxLength={254} placeholder="voce@email.com"/></label>
    <label>Senha<input aria-label="Senha da conta Zyon" type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} maxLength={128} autoComplete={mode==='signup'?'new-password':'current-password'} placeholder="Pelo menos 8 caracteres"/></label>
    <button className="duo-primary" disabled={busy||social?.status==='unconfigured'}>{busy?'Conectando…':mode==='login'?'Entrar no Zyon':'Criar minha conta'}<ArrowUpRight size={15}/></button>
    <p>Entre na sua conta Zyon para continuar.</p>
   </form>
  </div> : <>
   <div className="duo-identity"><section className="duo-account"><ProfileAvatar name={profile?.display_name} url={profile?.avatarUrl}/><div><strong>{profile?.display_name||'Carregando sua conta…'}</strong><small>@{profile?.handle||'…'}</small></div><span className={`duo-online ${social.status==='online'?'connected':''}`}>{social.status==='online'?'Conta conectada':'Reconectando'}</span>{onEditProfile&&<button className="duo-profile-link duo-action" onClick={onEditProfile}><Pencil size={15}/>Editar perfil</button>}</section>
   {profile&&<div className="duo-friend-code"><div><small>Seu código de amigo</small><strong>{profile.friend_code}</strong></div><button className="duo-action" aria-label="Copiar meu código de amigo" onClick={()=>{navigator.clipboard.writeText(profile.friend_code).then(()=>setNotice('Código copiado. Envie para seu amigo.')).catch(()=>setNotice(`Seu código: ${profile.friend_code}`));}}><Copy size={13}/>Copiar código</button></div>}</div>
   {social.session ? <section className="duo-live-plan" aria-label="Planos da dupla"><div className="duo-live-heading"><ProfileAvatar name={partner?.display_name} url={partner?.avatarUrl}/><div><h3>{partner?.display_name||'Seu parceiro'} está com você</h3>{native
      ? <p className="duo-live-status" data-live={partnerFresh&&partnerPlan?.playing&&!partnerPlan?.ended}>{partnerStatus}</p>
      : <span className="duo-online connected">Dupla formada</span>}</div><button onClick={()=>act({type:'leave'})} disabled={busy}>{native&&<LogOut size={14}/>}Encerrar dupla</button></div>
    {native&&wishlist}
    {native&&requests}
    {native ? <section className="duo-rosters" aria-label="Comps da dupla">
     <h3>Comps da dupla</h3>
     <OverlayDuoComp comp={mine} owner="Você" label="Ver sua comp" empty="Nenhuma comp escolhida"/>
     <OverlayDuoComp comp={partnerPlan?.comp} owner={partner?.display_name||'Parceiro'} label="Ver comp do parceiro" empty="Aguardando a escolha da comp" partner/>
    </section> : <div className="duo-plan-pair"><article><small>Seu plano</small><h3 title={mine?.name}>{mine?.name||'Nenhuma comp escolhida'}</h3>{mine?.champions?.length?<details className="duo-shared-comp"><summary>Ver sua comp</summary><Team comp={mine}/><p>{mine.champions.filter((id:string)=>byId[id]).map((id:string)=>byId[id].name).join(' · ')}</p></details>:<p>Você pode pedir campeões mesmo sem escolher uma comp.</p>}</article><article><small>Plano de {partner?.display_name||'seu parceiro'}</small><h3 title={partnerPlan?.comp?.name}>{partnerPlan?.comp?.name||'Aguardando a escolha da comp'}</h3>{!!partnerPlan?.comp?.champions?.length&&<details className="duo-shared-comp"><summary>Ver comp do parceiro</summary><Team comp={partnerPlan.comp}/><p>{partnerPlan.comp.champions.filter((id:string)=>byId[id]).map((id:string)=>byId[id].name).join(' · ')}</p></details>}<p className={partnerFresh?'':'duo-offline'}>{partnerStatus}</p></article></div>}
    {!!partnerPlan?.traits?.length&&<div className="duo-trait-targets" aria-label="Sinergias procuradas pelo parceiro">{partnerPlan.traits.map((name:string)=><span key={name}><img src={traitIcon(name)} alt=""/>{name}</span>)}</div>}
    {!native&&requests}
    {!native&&wishlist}
    <p className="duo-footnote">{native
      ? 'Depois de usar o Canhão no TFT, ajuste as cópias em Leitura e partida.'
      : 'Envie pelo Canhão no TFT. O OCR acompanha compras na loja; após enviar ou receber pelo Canhão, ajuste as cópias na aba Partida do overlay para atualizar os pedidos da dupla.'}</p>
   </section> : null}
   <div className="duo-lobby-grid">
   {(incomingInvites.length>0||friendRequests.length>0)&&<aside className="duo-inbox">
   {!!incomingInvites.length&&<section className="duo-invites" aria-label="Convites para jogar"><h3><Send size={16}/>Convites para jogar <span>{incomingInvites.length}</span></h3>{incomingInvites.map((i:any)=><div className="duo-person" key={i.id}><ProfileAvatar name={i.profile.display_name} url={i.profile.avatarUrl}/><span><strong>{i.profile.display_name}</strong><small>Quer formar uma dupla com você</small></span><div className="duo-response-actions"><button className="duo-primary" aria-label={`Aceitar convite de ${i.profile.display_name}`} disabled={busy||Boolean(social.session)} onClick={()=>act({type:'acceptInvite',id:i.id})}><Check size={15}/>Jogar junto</button><button aria-label={`Recusar convite de ${i.profile.display_name}`} disabled={busy} onClick={()=>act({type:'declineInvite',id:i.id})}>Recusar</button></div></div>)}</section>}
   {!!friendRequests.length&&<section className="duo-friend-requests" aria-label="Solicitações de amizade"><h3><UserPlus size={16}/>Solicitações de amizade <span>{friendRequests.length}</span></h3>{friendRequests.map((f:any)=><div className="duo-person" key={f.id}><ProfileAvatar name={f.profile.display_name} url={f.profile.avatarUrl}/><span><strong>{f.profile.display_name}</strong><small>{f.incoming?'Quer adicionar você como amigo':'Solicitação enviada · aguardando resposta'}</small></span><div className="duo-response-actions">{f.incoming?<><button aria-label={`Aceitar amizade de ${f.profile.display_name}`} disabled={busy} onClick={()=>act({type:'friendAccept',id:f.id})}><Check size={15}/>Aceitar amizade</button><button aria-label={`Recusar amizade de ${f.profile.display_name}`} disabled={busy} onClick={()=>act({type:'friendDecline',id:f.id})}>Recusar</button></>:<button disabled={busy} onClick={()=>act({type:'friendRemove',id:f.id})}>Cancelar pedido</button>}</div></div>)}</section>}
   </aside>}
   <section className="duo-friends" aria-label="Seus amigos"><header className="duo-friends-heading"><div><h3>Amigos para jogar <span>{friends.length}</span></h3><p>{social.session?'Sua dupla está formada. Seus outros amigos continuam aqui.':'Escolha uma pessoa e envie um convite para dupla.'}</p></div><button className="duo-add-toggle duo-action" aria-label={addingFriend?'Fechar formulário de amizade':'Adicionar amigo'} aria-expanded={addingFriend} aria-controls="duo-add-form" onClick={()=>setAddingFriend(!addingFriend)}>{addingFriend?<X size={15}/>:<UserPlus size={15}/>}{addingFriend?'Fechar':'Adicionar amigo'}</button></header>
    {addingFriend&&<form id="duo-add-form" className="duo-add-friend" onSubmit={async e=>{e.preventDefault();const r=await act({type:'friendRequest',code});if(r?.ok){setCode('');setNotice('Pedido de amizade enviado. Quando ele aceitar, aparecerá na sua lista de amigos.');}}}><label>Adicionar pelo código<input autoFocus aria-label="Código de amigo" placeholder="Cole o código do seu amigo" value={code} maxLength={12} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))} required/></label><button className="duo-primary" disabled={busy}>Enviar pedido</button><p>Seu amigo recebe uma solicitação de amizade. Depois de aceitar, vocês podem se convidar para jogar.</p></form>}
    {!!friends.length&&<label className="duo-friend-search"><Search size={16}/><input aria-label="Buscar amigo" placeholder="Buscar por nome ou usuário" value={friendQuery} onChange={e=>setFriendQuery(e.target.value)}/></label>}
    <div className="duo-friend-grid">{shownFriends.map((f:any)=>{const invite=social.invites?.find((i:any)=>i.profile.user_id===f.profile.user_id),isPartner=Boolean(social.session&&partner?.user_id===f.profile.user_id),pending=invite&&!invite.incoming;const presence=social.status!=='online'||typeof f.online!=='boolean'?'unknown':f.online?'online':'offline';return <article className="duo-friend-card" key={f.id} aria-label={`Amigo ${f.profile.display_name}`} data-presence={presence} data-invite={isPartner?'connected':pending?'pending':invite?'incoming':'ready'}><div className="duo-friend-card-heading"><ProfileAvatar name={f.profile.display_name} url={f.profile.avatarUrl}/><div><h4>{f.profile.display_name}</h4><small>@{f.profile.handle}</small><span className="duo-friend-presence" data-presence={presence}>{presence==='online'?'Online':presence==='offline'?'Offline':'Status indisponível'}</span></div><details className="duo-friend-menu" name="friend-options"><summary aria-label={`Opções de ${f.profile.display_name}`} title={`Opções de ${f.profile.display_name}`}><MoreHorizontal size={18}/></summary><button aria-label={`Remover amigo ${f.profile.display_name}`} disabled={busy} onClick={e=>{e.currentTarget.closest('details')?.removeAttribute('open');act({type:'friendRemove',id:f.id});}}><Trash2 size={14}/>Remover amizade</button></details></div><p className="duo-friend-state">{isPartner?<><Users size={13}/>Na sua dupla</>:pending?<><Clock3 size={13}/>Convite enviado</>:invite?<><Send size={13}/>Convidou você para jogar</>:<><Check size={13}/>Amizade confirmada</>}</p><button className="duo-invite-button" aria-label={isPartner?`Dupla formada com ${f.profile.display_name}`:pending?`Aguardando resposta de ${f.profile.display_name}`:invite?`Aceitar convite de ${f.profile.display_name}`:`Convidar ${f.profile.display_name} para dupla`} disabled={busy||Boolean(social.session)||Boolean(pending)} onClick={()=>act(invite?{type:'acceptInvite',id:invite.id}:{type:'invite',id:f.profile.user_id})}>{isPartner?<><Check size={15}/>Dupla formada</>:pending?<><Clock3 size={15}/>Aguardando resposta</>:social.session?'Dupla em andamento':invite?<><Check size={15}/>Aceitar convite</>:<><Send size={15}/>Convidar para dupla</>}</button></article>;})}</div>
    {!!friends.length&&!shownFriends.length&&<div className="duo-friends-empty"><Search size={24}/><h4>Nenhum amigo encontrado</h4><p>Tente outro nome ou usuário.</p><button onClick={()=>setFriendQuery('')}>Limpar busca</button></div>}
    {!friends.length&&<div className="duo-friends-empty"><Users size={28}/><h4>Sua primeira dupla começa aqui</h4><p>Adicione um amigo pelo código ou envie o seu para ele.</p>{!addingFriend&&<button className="duo-primary" onClick={()=>setAddingFriend(true)}><UserPlus size={15}/>Adicionar meu primeiro amigo</button>}</div>}
   </section>
   </div>
  </>}
 </section>;
}
