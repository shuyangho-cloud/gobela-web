import {contentIdentity,contentError,contentMediaResponse} from '../../../../../lib/superbrain/content-review';
export const runtime='nodejs';
export async function GET(request:Request){try{const {db}=await contentIdentity(request);return await contentMediaResponse(db,new URL(request.url).searchParams.get('id')??'');}catch(e){return contentError(e);}}
