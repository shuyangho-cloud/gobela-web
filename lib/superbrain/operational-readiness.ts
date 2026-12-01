type Fact={id:string;title:string;content:string};
/** Configuration visibility only. Never implies vendor acceptance or reads secrets into responses. */
export function operationalFacts(env:Record<string,string|undefined>,now=Date.now()):Fact[]{
 const enabled=(key:string)=>env[key]==='true';
 const expiry=Date.parse(env.SUPERBRAIN_META_TOKEN_EXPIRES_AT??'');
 const credential=!env.SUPERBRAIN_META_PAGE_TOKEN?'Missing — connect and verify the GoBela Page credential.':!Number.isFinite(expiry)?'Lifetime unverified — check the vendor receipt before unattended operation.':expiry<=now?'Expired — refresh and verify before publication.':expiry-now<=86400000?'Expires within 24 hours — refresh before further publication.':`Recorded expiry ${new Date(expiry).toISOString()}; this does not prove current permissions or account linkage.`;
 return [
  {id:'channel-readiness',title:'Channel execution',content:`Server execution ${enabled('SUPERBRAIN_EXECUTION_ENABLED')?'enabled':'disabled'}; Meta ${enabled('SUPERBRAIN_META_ENABLED')?'enabled':'disabled'}; Instagram adapter ${enabled('SUPERBRAIN_INSTAGRAM_ADAPTER_ENABLED')?'enabled':'disabled'}. Database pause, exact approval, verified account and budget gates still apply. Configuration alone is not a successful connection.`},
  {id:'meta-credential',title:'Meta credential',content:credential},
  {id:'weekly-allocation',title:'Weekly spending rules',content:'Approved allocation: S$70 per Singapore Monday–Sunday week — S$50 ads, S$10 AI and S$10 held reserve. Atomic reservations and unresolved billing holds count against limits. No automatic transfers or carry-over. This panel shows rules, not a live balance or reconciled external spend.'},
  {id:'payment-readiness',title:'Payment review',content:enabled('SUPERBRAIN_PAYMENTS_READ_ENABLED')?'Open Payments for a fresh read of payment status and source errors. Stale awaiting-payment-method attempts are not confirmed declines. Automatic payment alerts are not enabled.':'Payment monitoring is disabled. Connect the restricted read credential and verify the account before relying on payment status.'},
  {id:'ai-readiness',title:'AI operation',content:`Paid AI ${enabled('SUPERBRAIN_AI_ENABLED')?'configured on':'configured off'}. A valid pricing/privacy contract, atomic reservation and verified billing receipt are still required; unknown costs remain held.`}
 ];
}
