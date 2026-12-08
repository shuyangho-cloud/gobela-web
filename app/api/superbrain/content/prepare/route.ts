import {contentIdentity,contentError} from '../../../../../lib/superbrain/content-review';
import {prepareDailyContent} from '../../../../../lib/superbrain/content-graphics';
export const runtime='nodejs';
export const maxDuration=90;
export async function POST(request:Request){try{const {db}=await contentIdentity(request);return Response.json({data:await prepareDailyContent(db)},{headers:{'Cache-Control':'private, no-store'}});}catch(e){return contentError(e);}}
