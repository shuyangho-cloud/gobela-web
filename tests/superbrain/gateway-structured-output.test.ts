import {it,expect,vi} from 'vitest';
import {createGateway,generateText,Output,jsonSchema} from 'ai';
import {founderBrief} from '../../lib/superbrain/founder-brain';
import {founderOutputSchema,reasoningInput} from '../../lib/superbrain/founder-reasoning';
it('sends an enforced campaign schema through the real SDK without a network call or retry',async()=>{
 let body:any;const fixture=vi.fn(async(_url:RequestInfo|URL,init?:RequestInit)=>{body=JSON.parse(String(init?.body));return new Response(JSON.stringify({error:{message:'LOCAL_FIXTURE_DENIAL'}}),{status:403,headers:{'Content-Type':'application/json'}});});
 const gateway=createGateway({apiKey:'local-fixture-only',fetch:fixture as typeof fetch});
 const schema=founderOutputSchema(reasoningInput(founderBrief({})).priorities);
 await expect(generateText({model:gateway('openai/gpt-4.1-mini'),prompt:'Local fixture',maxRetries:0,output:Output.object({schema:jsonSchema(schema)})})).rejects.toThrow('LOCAL_FIXTURE_DENIAL');
 expect(fixture).toHaveBeenCalledTimes(1);expect(body.responseFormat.type).toBe('json');expect(body.responseFormat.schema.properties.campaign.type).toBe('object');expect(body.responseFormat.schema.properties.draft.type).toBe('null');
});
