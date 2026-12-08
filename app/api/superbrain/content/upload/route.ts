import {contentIdentity,contentError,uploadContentImage} from '../../../../../lib/superbrain/content-review';
import {Problem} from '../../../../../lib/superbrain/domain';
export const runtime='nodejs';
export async function POST(request:Request){try{const {db}=await contentIdentity(request);
 if(Number(request.headers.get('content-length')??0)>2200000)throw new Problem(413,'Upload at most one 2 MB image');
 const reader=request.body?.getReader();if(!reader)throw new Problem(400,'Image bytes required');const chunks:Uint8Array[]=[];let size=0;
 for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>2097152){await reader.cancel();throw new Problem(413,'Image must be at most 2 MB');}chunks.push(value);}
 return Response.json({data:await uploadContentImage(db,Buffer.concat(chunks))},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return contentError(e);}}
