const fs=require('node:fs');
const path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {createClient}=require('@supabase/supabase-js');
const config=require('./cloud-config.json');
const {pendingSocialNotices}=require('./social-notices.cjs');
const {DuoLifecycle}=require('./duo-lifecycle.cjs');
const empty=()=>({profile:null,friends:[],friendRequests:[],invites:[],session:null,partner:null,partnerPlan:null,myPlan:null});
function message(error){
 const m=String(error?.message||'Não foi possível conectar.');
 if(/Invalid login credentials/i.test(m))return 'E-mail ou senha incorretos.';
 if(/Email not confirmed/i.test(m))return 'Confirme seu e-mail antes de entrar.';
 if(/rate limit/i.test(m))return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
 if(/email.*(not authorized|not allowed)|sending.*email|error sending confirmation/i.test(m))return 'O servidor não conseguiu enviar a confirmação. O envio de e-mails do projeto precisa ser configurado.';
 if(/saving new user|duplicate key/i.test(m))return 'Não foi possível criar a conta. Tente outro nome de usuário.';
 if(/fetch|network|timeout|abort|ENOTFOUND/i.test(m))return 'Sem conexão com o servidor. Seus planos locais continuam disponíveis.';
 return m.slice(0,250);
}
class SocialService {
 constructor({directory,safeStorage,onChange,getLocal,normalizePlan,bootId=null}){
  this.onChange=onChange;this.getLocal=getLocal;this.normalizePlan=normalizePlan;this.epoch=0;
  this.lifecycle=new DuoLifecycle({directory,bootId});this.validatedSession=null;
  this.presenceId=randomUUID();this.presenceRetryAt=0;
  this.state={configured:Boolean(config.url&&config.publishableKey),status:'connecting',user:null,error:null,...empty()};
  const file=path.join(directory,'online-session.enc'),scope=createHash('sha256').update(config.url).digest('hex').slice(0,12);
  const storage={
   getItem:key=>{try{if(!safeStorage.isEncryptionAvailable())return null;const d=JSON.parse(fs.readFileSync(file,'utf8'));return d.key===scope+key?safeStorage.decryptString(Buffer.from(d.value,'base64')):null;}catch{return null;}},
   setItem:(key,value)=>{if(!safeStorage.isEncryptionAvailable())return;fs.mkdirSync(directory,{recursive:true});fs.writeFileSync(file,JSON.stringify({key:scope+key,value:safeStorage.encryptString(value).toString('base64')}),{mode:0o600});},
   removeItem:()=>{try{fs.unlinkSync(file);}catch{}}
  };
  if(!this.state.configured){this.state.status='unconfigured';return;}
  this.client=createClient(config.url,config.publishableKey,{auth:{persistSession:safeStorage.isEncryptionAvailable(),storage,autoRefreshToken:true,detectSessionInUrl:false},global:{fetch:(url,init={})=>fetch(url,{...init,signal:AbortSignal.any([AbortSignal.timeout(15000),...(init.signal?[init.signal]:[])])})}});
  this.client.auth.onAuthStateChange((event,session)=>{
   if(this.closed)return;
   const prior=this.state.user?.id,next=session?.user;
   if(prior!==next?.id){this.epoch++;this.lastSignature=null;this.validatedSession=null;this.state={...this.state,...empty()};}
   this.state.user=next?{id:next.id,email:next.email}:null;
   if(!next){this.state.status='signed-out';this.client.removeAllChannels();this.channel=null;this.emit();}
   else {this.state.status='connecting';this.emit();queueMicrotask(()=>this.refresh());}
  });
  this.client.auth.getSession().then(({data,error})=>{if(this.closed)return;if(error){this.state.status='error';this.state.error=message(error);this.emit();}else if(!data.session){this.state.status='signed-out';this.emit();}});
  this.timer=setInterval(()=>{if(this.state.user){this.forceNextPublish=true;void this.refresh();}},15000);this.timer.unref();
 }
 snapshot(){return {...this.state,notices:pendingSocialNotices(this.state)};}
 profileWithAvatar(profile){
  if(!profile)return profile;
  const avatarUrl=profile.avatar_path
    ? this.client.storage.from('zyon-avatars').getPublicUrl(profile.avatar_path).data.publicUrl
    : null;
  return {...profile,avatarUrl};
 }
 emit(){if(!this.closed)this.onChange(this.snapshot());}
 async readSnapshot(){
  if(this.presenceId&&Date.now()>=this.presenceRetryAt&&!this.signingOut){
   const pending=this.client.rpc('zyon_social_presence',{p_client_id:this.presenceId,p_active:true}).then(result=>result);
   this.presencePending=pending;
   try{
    const result=await pending;
    if(result.error?.code!=='PGRST202')return result;
    this.presenceRetryAt=Date.now()+60000;
   }finally{this.presencePending=null;}
  }
  return this.client.rpc('zyon_social_snapshot');
 }
 async stopPresence(){
  if(!this.presenceId||Date.now()<this.presenceRetryAt)return;
  try{
   await this.presencePending;
   await this.client.rpc('zyon_social_presence',{p_client_id:this.presenceId,p_active:false}).abortSignal(AbortSignal.timeout(1500));
  }catch{/* The server expires the last heartbeat. */}
 }
 async refresh(){
  if(!this.state.user||this.closed||this.sessionEnding)return;
  if(this.refreshing){this.refreshAgain=true;return;}
  this.refreshing=true;this.validatedSession=null;const epoch=this.epoch,userId=this.state.user.id;
  try{
   let {data,error}=await this.readSnapshot();if(error)throw error;
   if(epoch!==this.epoch||this.closed||this.sessionEnding)return;
   if(this.lifecycle.reason(userId,data)){
    const sessionId=data.session.id;
    // Persist before the network call: a failed request must never revive it.
    this.lifecycle.markDisconnect(userId,sessionId);
    this.state={...this.state,session:null,partner:null,partnerPlan:null,myPlan:null};this.emit();
    const ended=await this.client.rpc('zyon_duo_leave',{session_id:sessionId});
    if(epoch!==this.epoch||this.closed||this.sessionEnding)return;
    // A partner may have ended it simultaneously. Confirm with a fresh snapshot
    // rather than retrying a non-idempotent leave RPC forever.
    const refreshed=await this.readSnapshot();
    if(refreshed.error)throw refreshed.error;
    if(refreshed.data.session?.id===sessionId)throw ended.error||new Error('Não foi possível encerrar a dupla. Tentando novamente.');
    data=refreshed.data;
   }
   if(epoch!==this.epoch||this.closed||this.sessionEnding)return;
   this.lifecycle.observe(userId,data);
   this.validatedSession=data.session?.id||null;
   if(data.partnerPlan)data.partnerPlan.payload=this.normalizePlan(data.partnerPlan.payload);
   const withAvatars=(entries=[])=>entries.map(entry=>({...entry,profile:this.profileWithAvatar(entry.profile)}));
   this.state={...this.state,...data,
    profile:data.profile===undefined?this.state.profile:this.profileWithAvatar(data.profile),
    partner:data.partner===undefined?this.state.partner:this.profileWithAvatar(data.partner),
    friends:withAvatars(data.friends??this.state.friends),
    friendRequests:withAvatars(data.friendRequests??this.state.friendRequests),invites:withAvatars(data.invites??this.state.invites),
    status:'online',error:null,refreshedAt:Date.now()};this.emit();
   if(!this.channel){
    this.channel=this.client.channel('zyon-social-'+this.state.user.id);
    for(const table of ['zyon_friendships','zyon_duo_invites','zyon_duo_sessions','zyon_duo_plans'])this.channel.on('postgres_changes',{event:'*',schema:'public',table},()=>{clearTimeout(this.refreshDelay);this.refreshDelay=setTimeout(()=>this.refresh(),80);});
    const channelEpoch=this.epoch;
    this.channel.subscribe(status=>{if(this.closed||!this.state.user||this.epoch!==channelEpoch)return;if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){this.state.status='reconnecting';this.emit();}else if(status==='SUBSCRIBED')this.refresh();});
   }
   const force=this.forceNextPublish;this.forceNextPublish=false;void this.publish(force);
  }catch(error){if(epoch===this.epoch&&!this.closed){this.state.status='reconnecting';this.state.error=message(error);this.emit();}}
  finally{this.refreshing=false;if(this.refreshAgain){this.refreshAgain=false;queueMicrotask(()=>this.refresh());}}
 }
 schedulePublish(){clearTimeout(this.publishDelay);this.publishDelay=setTimeout(()=>this.publish(),200);}
 async publish(force=false){
  const session=this.state.session;if(!session||this.validatedSession!==session.id||!this.state.user||this.closed||this.sessionEnding||this.publishing)return;
  const plan=this.getLocal(),signature=session.id+JSON.stringify(plan);
  if(!force&&signature===this.lastSignature)return;
  this.publishing=true;const epoch=this.epoch;let success=false;
  try{const {error}=await this.client.rpc('zyon_publish_plan',{duo_id:session.id,plan});if(error)throw error;if(epoch===this.epoch){this.lastSignature=signature;success=true;}}
  catch(error){if(epoch===this.epoch&&!this.closed){this.state.status='reconnecting';this.state.error=message(error);this.emit();}}
  finally{this.publishing=false;if(success&&!this.closed&&!this.sessionEnding&&this.state.session?.id===session.id&&signature!==session.id+JSON.stringify(this.getLocal()))this.schedulePublish();}
 }
 async action(a){
  if(!this.client)return {error:'O serviço online ainda não está configurado.'};
  if(this.sessionEnding)return {error:'O Windows está encerrando esta sessão.'};
  try{
   if(a.type==='login'||a.type==='signup'){
    const email=String(a.email||'').trim().slice(0,254),password=String(a.password||'');
    if(!/^\S+@\S+\.\S+$/.test(email)||password.length<8||password.length>128)throw new Error('Use um e-mail válido e uma senha entre 8 e 128 caracteres.');
    let result;
    if(a.type==='signup'){
     const handle=String(a.handle||'').trim().toLowerCase(),display_name=String(a.displayName||'').trim();
     if(!/^[a-z0-9_]{3,20}$/.test(handle)||display_name.length<2||display_name.length>32)throw new Error('Use um nome de 2 a 32 caracteres e um usuário de 3 a 20 letras, números ou _.');
     result=await this.client.auth.signUp({email,password,options:{data:{handle,display_name}}});
    }else result=await this.client.auth.signInWithPassword({email,password});
    if(result.error)throw result.error;
    if(!result.data.session)return {ok:true,confirmation:true,message:'Confirme seu e-mail pelo link recebido. Depois volte e entre com sua senha.'};
    await this.refresh();return {ok:true};
   }
   if(a.type==='logout'){
    this.signingOut=true;
    try{
     if(this.state.session)await this.client.rpc('zyon_publish_plan',{duo_id:this.state.session.id,plan:{...this.getLocal(),playing:false}});
     await this.stopPresence();
     const {error}=await this.client.auth.signOut({scope:'local'});if(error)throw error;return {ok:true};
    }finally{this.signingOut=false;}
   }
   if(!this.state.user)throw new Error('Entre na sua conta primeiro.');
   if(a.type==='updateProfile'){
    if(this.profileSaving)throw new Error('Aguarde o salvamento do perfil.');
    this.profileSaving=true;
    try{return await this.updateProfile(a);}finally{this.profileSaving=false;}
   }
   const actions={friendRequest:['zyon_friend_request',{code:String(a.code||'').replace(/[^a-z0-9]/gi,'').slice(0,12)}],friendAccept:['zyon_friend_respond',{friendship_id:a.id,accept:true}],friendDecline:['zyon_friend_respond',{friendship_id:a.id,accept:false}],friendRemove:['zyon_friend_remove',{friendship_id:a.id}],invite:['zyon_duo_invite',{friend_id:a.id}],acceptInvite:['zyon_duo_respond',{invite_id:a.id,accept:true}],declineInvite:['zyon_duo_respond',{invite_id:a.id,accept:false}],leave:['zyon_duo_leave',{session_id:this.state.session?.id}]};
   if(a.type==='refresh'){await this.refresh();return {ok:true};}
   const chosen=actions[a.type];if(!chosen)throw new Error('Ação indisponível.');
   const {error}=await this.client.rpc(chosen[0],chosen[1]);if(error)throw error;this.lastSignature=null;await this.refresh();return {ok:true};
  }catch(error){return {error:message(error)};}
 }
 async updateProfile(action){
  const displayName=typeof action.displayName==='string'?action.displayName.trim():'';
  const handle=typeof action.handle==='string'?action.handle.trim().toLowerCase():'';
  if([...displayName].length<2||[...displayName].length>32||!(/^[a-z0-9_]{3,20}$/).test(handle))
   throw new Error('Use um nome de 2 a 32 caracteres e um usuário de 3 a 20 letras, números ou _.');
  const epoch=this.epoch;
  const bucket=this.client.storage.from('zyon-avatars');
  let avatarPath=null;
  if(action.avatar!==undefined&&action.avatar!==null){
   const encoded=action.avatar;
   if(typeof encoded!=='string'||encoded.length>262144||!/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(encoded))throw new Error('Escolha uma foto válida.');
   avatarPath=`${this.state.user.id}/${randomUUID()}.jpg`;
   const {error}=await bucket.upload(avatarPath,Buffer.from(encoded,'base64'),{contentType:'image/jpeg',cacheControl:'3600'});
   if(error?.message==='Bucket not found')throw new Error('A edição de perfil ainda não está ativada no servidor.');
   if(error)throw error;
  }
  if(epoch!==this.epoch||this.closed)throw new Error('Sua sessão mudou. Abra o perfil novamente.');
  const {data,error}=await this.client.rpc('zyon_update_profile',{
   next_name:displayName,next_handle:handle,replace_avatar:action.avatar!==undefined,next_avatar:avatarPath,
  });
  if(error){
   if(avatarPath&&['P0001','23514','PGRST202'].includes(error.code))await bucket.remove([avatarPath]);
   if(error.code==='PGRST202')throw new Error('A edição de perfil ainda não está ativada no servidor.');
   throw error;
  }
  if(epoch!==this.epoch||this.closed)return {ok:true};
  const profile=this.profileWithAvatar(data.profile);
  this.state={...this.state,profile};this.emit();
  if(action.avatar!==undefined&&data.previous_avatar&&data.previous_avatar!==avatarPath)
   void bucket.remove([data.previous_avatar]).catch(()=>{});
  void this.refresh();
  return {ok:true,profile};
 }
 async shutdown(){
  if(this.sessionEnding)return;this.sessionEnding=true;this.validatedSession=null;
  clearInterval(this.timer);clearTimeout(this.publishDelay);clearTimeout(this.refreshDelay);
  const userId=this.state.user?.id,sessionId=this.state.session?.id||this.lifecycle.records[userId]?.sessionId;
  if(!userId||!sessionId)return;
  // This synchronous marker survives even if Windows terminates the process
  // before the best-effort request completes. Auth and friendships are retained.
  try{this.lifecycle.markDisconnect(userId,sessionId);}catch{/* Boot ID and offline expiry remain as fallbacks. */}
  try{await this.client.rpc('zyon_duo_leave',{session_id:sessionId});}catch{/* Retried on the next authenticated refresh. */}
 }
 close(){this.closed=true;clearInterval(this.timer);clearTimeout(this.refreshDelay);clearTimeout(this.publishDelay);this.client?.auth.stopAutoRefresh();void this.client?.removeAllChannels();}
}
module.exports={SocialService};
