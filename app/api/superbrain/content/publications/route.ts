import {contentIdentity,contentBody,contentError} from '../../../../../lib/superbrain/content-review';
import {publicationInput} from '../../../../../lib/superbrain/content-publication';
import {Problem} from '../../../../../lib/superbrain/domain';
export const runtime='nodejs';
export async function POST(request:Request){try{
 const {db}=await contentIdentity(request),args=publicationInput(await contentBody(request));
 const {data,error}=await db.rpc('gb_content_record_publication',{args}).abortSignal(AbortSignal.timeout(10000));
 if(error){const messages=['Prior exact approval required','Exact reviewed version required','External post already linked to another version','Actual past observation time required'];throw new Problem(409,messages.find(m=>error.message.includes(m))??'Publication evidence could not be saved. Refresh before retrying.');}
 return Response.json({data},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){return contentError(error);}}
