import {contentIdentity,contentError} from '../../../../../lib/superbrain/content-review';
import {metaReadiness} from '../../../../../lib/superbrain/meta-readiness';
export const runtime='nodejs';
export async function GET(request:Request){try{await contentIdentity(request);return Response.json({data:await metaReadiness()},{headers:{'Cache-Control':'private, no-store'}});}catch(e){return contentError(e);}}
