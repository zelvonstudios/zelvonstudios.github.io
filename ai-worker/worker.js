const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Content-Type":"application/json"};
export default {
 async fetch(request,env) {
  if(request.method==="OPTIONS")return new Response(null,{headers:corsHeaders});
  if(request.method!=="POST")return Response.json({error:"Method not allowed"},{status:405,headers:corsHeaders});
  try {
   const body=await request.json(), messages=Array.isArray(body.messages)?body.messages.slice(-10):[];
   if(!messages.length||messages.some(m=>!["user","assistant"].includes(m.role)||typeof m.content!=="string"))return Response.json({error:"Invalid messages"},{status:400,headers:corsHeaders});
   const safe=messages.map(m=>({role:m.role,content:m.content.slice(0,1200)}));
   const result=await env.AI.run("@cf/meta/llama-3.1-8b-instruct",{messages:[
    {role:"system",content:"You are Zelvon AI, the helpful assistant on the Zelvon Studios website. Answer general questions and questions about Zelvon Studios. Studio facts: services include website design and development, Discord community development, social media management, and Roblox game development. Visitors can use Contact to submit project requests and My Tickets to follow up using the email/password used for the request. Public team information is on Team; private Founder and Studio areas are restricted to authorised accounts. Do not invent prices, promotions, staff details, policies, project results, or guarantees. If you do not know a studio-specific fact, say so and direct the visitor to Contact. Be concise, friendly, and safe for a general audience. Never ask for passwords, API keys, payment details, or secrets."},
    ...safe],max_tokens:500,temperature:0.55});
   return Response.json({reply:result.response||result.result||"I couldn't form an answer. Please try again."},{headers:corsHeaders});
  } catch{return Response.json({error:"Assistant request failed"},{status:500,headers:corsHeaders});}
 }
};
