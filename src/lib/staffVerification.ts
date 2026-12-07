import {supabase} from './supabase'

export async function verifyStaffFactor(code:string) {
 const level=await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
 if(level.error)throw Error('Could not verify session assurance.')
 if(level.data.currentLevel==='aal2')return
 const factors=await supabase.auth.mfa.listFactors()
 const factor=factors.data?.totp.find(f=>f.status==='verified')
 if(!factor)throw Error('A previously enrolled authenticator is required.')
 const verified=await supabase.auth.mfa.challengeAndVerify({factorId:factor.id,code})
 if(verified.error)throw Error('Authenticator verification failed.')
}
