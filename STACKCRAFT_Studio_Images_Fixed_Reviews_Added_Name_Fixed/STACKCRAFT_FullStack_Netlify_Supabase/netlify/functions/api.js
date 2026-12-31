import { createClient } from "@supabase/supabase-js";

const headers = {"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const json = (data,status=200,extra={}) => new Response(JSON.stringify(data),{status,headers:{...headers,...extra}});
const env = k => process.env[k];
const supabaseUrl=env("SUPABASE_URL"), anonKey=env("SUPABASE_ANON_KEY"), secretKey=env("SUPABASE_SERVICE_ROLE_KEY");
const publicDb=()=>createClient(supabaseUrl,anonKey,{auth:{persistSession:false,autoRefreshToken:false}});
const db=()=>createClient(supabaseUrl,secretKey,{auth:{persistSession:false,autoRefreshToken:false}});
const cookieName="sc_admin";
const setCookie=t=>`${cookieName}=${encodeURIComponent(t)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800`;
const clearCookie=`${cookieName}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
const getToken=req=>{const s=req.headers.get("cookie")||"";const x=s.split(";").map(v=>v.trim()).find(v=>v.startsWith(cookieName+"="));return x?decodeURIComponent(x.slice(cookieName.length+1)):null;};
const textOk=(v,max=3000)=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
const moneyOk=v=>Number.isFinite(Number(v))&&Number(v)>0;
const idOk=v=>/^[0-9a-f-]{36}$/i.test(v||"");
const fail=(e,where)=>{console.error("STACKCRAFT",where,e);return json({error:"The request could not be completed. Check the data and database configuration."},500);};
async function admin(req){const token=getToken(req);if(!token)return null;const {data,error}=await publicDb().auth.getUser(token);return !error&&data.user?.app_metadata?.role==="stackcraft_admin"?data.user:null;}
async function requireAdmin(req){return admin(req);}
async function projectRows(database){
 const {data,error}=await database.from("projects").select("*,client:clients(*),milestones(*),payments(*)").order("created_at",{ascending:false});
 if(error)throw error;
 return (data||[]).map(p=>({...p,projectNumber:p.project_number,client:p.client||{},milestones:(p.milestones||[]).sort((a,b)=>a.sort_order-b.sort_order),payments:(p.payments||[]).map(x=>({...x,paymentNumber:x.payment_number,receivedOn:x.received_on}))}));
}
export default async req=>{
 try{
  if(!supabaseUrl||!anonKey||!secretKey)return json({error:"Backend not configured. Add the three Supabase environment variables in Netlify."},503);
  const u=new URL(req.url),p=u.pathname.replace(/^\/api/,"")||"/",m=req.method.toUpperCase(),database=db();
  if(p==="/health"&&m==="GET"){const {error}=await database.from("inquiries").select("id",{head:true,count:"exact"});return json({ok:!error,service:"STACKCRAFT API",database:error?"unavailable":"connected"},error?503:200);}
  if(p==="/inquiries"&&m==="POST"){
   const d=await req.json();
   if(!["company","contactName","email","service","description"].every(k=>textOk(d[k],k==="description"?10000:180))||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)|| (d.budget&&!Number.isFinite(Number(d.budget))))return json({error:"Please complete all required fields with valid details."},400);
   const inquiryNumber=`SC-INQ-${new Date().getFullYear()}-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
   const {error}=await database.from("inquiries").insert({inquiry_number:inquiryNumber,company:d.company.trim(),contact_name:d.contactName.trim(),email:d.email.trim().toLowerCase(),phone:(d.phone||"").trim()||null,service:d.service.trim(),budget:d.budget?Number(d.budget):null,description:d.description.trim(),status:"NEW",source:"website"});
   if(error)return fail(error,"inquiry insert");
   return json({message:"Inquiry received.",inquiryNumber},201);
  }
  if(p==="/auth/login"&&m==="POST"){
   const d=await req.json();if(!textOk(d.email,180)||!textOk(d.password,500))return json({error:"Email and password are required."},400);
   const {data,error}=await publicDb().auth.signInWithPassword({email:d.email.trim(),password:d.password});
   if(error||!data.user||data.user.app_metadata?.role!=="stackcraft_admin")return json({error:"Invalid credentials or admin role not assigned."},401);
   return json({admin:{id:data.user.id,email:data.user.email,name:data.user.user_metadata?.name||"STACKCRAFT Admin"}},200,{"Set-Cookie":setCookie(data.session.access_token)});
  }
  if(p==="/auth/logout"&&m==="POST")return json({ok:true},200,{"Set-Cookie":clearCookie});
  if(p==="/auth/me"&&m==="GET"){const a=await admin(req);return a?json({admin:{id:a.id,email:a.email,name:a.user_metadata?.name||"STACKCRAFT Admin"}}):json({error:"Authentication required."},401);}
  if(p==="/reviews"&&m==="GET"){
   const {data,error}=await database.from("reviews").select("id,name,company,rating,message,created_at").eq("status","APPROVED").order("created_at",{ascending:false}).limit(60);
   if(error)return fail(error,"public reviews");
   return json((data||[]).map(x=>({...x,createdAt:x.created_at})));
  }
  if(p==="/reviews"&&m==="POST"){
   const d=await req.json();
   if(!textOk(d.name,80)||!textOk(d.message,1500)||d.message.trim().length<15||!Number.isInteger(Number(d.rating))||Number(d.rating)<1||Number(d.rating)>5|| (d.company&&!textOk(d.company,120)))return json({error:"Please provide a name, a review of at least 15 characters, and a rating from 1 to 5."},400);
   const {error}=await database.from("reviews").insert({name:d.name.trim(),company:(d.company||"").trim()||null,rating:Number(d.rating),message:d.message.trim(),status:"PENDING"});
   if(error)return fail(error,"submit review");
   return json({message:"Review submitted for moderation."},201);
  }
  if(!p.startsWith("/admin/"))return json({error:"Not found."},404);
  if(!await requireAdmin(req))return json({error:"Authentication required."},401);

  if(p==="/admin/overview"&&m==="GET"){
   const [iq,pr,pa]=await Promise.all([database.from("inquiries").select("id",{count:"exact",head:true}),database.from("projects").select("id,status,total"),database.from("payments").select("amount,status")]);
   if(iq.error||pr.error||pa.error)return fail(iq.error||pr.error||pa.error,"overview");
   const received=(pa.data||[]).filter(x=>x.status==="VERIFIED").reduce((s,x)=>s+Number(x.amount),0);
   const contractTotal=(pr.data||[]).filter(x=>x.status!=="CANCELLED").reduce((s,x)=>s+Number(x.total),0);
   return json({inquiries:iq.count||0,projects:(pr.data||[]).length,activeProjects:(pr.data||[]).filter(x=>x.status==="ACTIVE").length,pendingPayments:(pa.data||[]).filter(x=>x.status==="PENDING_VERIFICATION").length,received,outstanding:Math.max(0,contractTotal-received)});
  }
  if(p==="/admin/inquiries"&&m==="GET"){
   const [{data,error},{data:projects,error:pe}]=await Promise.all([database.from("inquiries").select("*").order("created_at",{ascending:false}),database.from("projects").select("inquiry_id")]);
   if(error||pe)return fail(error||pe,"list inquiries");const converted=new Set((projects||[]).map(x=>x.inquiry_id).filter(Boolean));
   return json((data||[]).map(x=>({id:x.id,inquiryNumber:x.inquiry_number,company:x.company,contactName:x.contact_name,email:x.email,phone:x.phone,service:x.service,budget:x.budget,description:x.description,status:x.status,adminNotes:x.admin_notes,createdAt:x.created_at,project:converted.has(x.id)?{id:true}:null})));
  }
  let match=p.match(/^\/admin\/inquiries\/([0-9a-f-]+)$/i);
  if(match&&m==="PATCH"){
   const d=await req.json(),patch={updated_at:new Date().toISOString()};
   if(d.status)patch.status=d.status;if(d.adminNotes!==undefined)patch.admin_notes=String(d.adminNotes).slice(0,5000);
   const {data,error}=await database.from("inquiries").update(patch).eq("id",match[1]).select("*").single();if(error)return fail(error,"update inquiry");return json(data);
  }
  match=p.match(/^\/admin\/inquiries\/([0-9a-f-]+)\/convert$/i);
  if(match&&m==="POST"){
   const d=await req.json();if(!textOk(d.name,180)||!textOk(d.scope,10000)||!moneyOk(d.total))return json({error:"Project name, scope and positive total are required."},400);
   const {data:inq,error:ie}=await database.from("inquiries").select("*").eq("id",match[1]).single();if(ie||!inq)return json({error:"Inquiry not found."},404);
   const {data:existing}=await database.from("projects").select("id").eq("inquiry_id",inq.id).maybeSingle();if(existing)return json({error:"This inquiry has already been converted."},409);
   const {data:client,error:ce}=await database.from("clients").insert({company:inq.company,contact_name:inq.contact_name,email:inq.email,phone:inq.phone,source_inquiry_id:inq.id}).select("*").single();if(ce)return fail(ce,"create client");
   const projectNumber=`SC-PRJ-${new Date().getFullYear()}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
   const {data:project,error:pe}=await database.from("projects").insert({project_number:projectNumber,client_id:client.id,inquiry_id:inq.id,name:d.name.trim(),scope:d.scope.trim(),total:Number(d.total),status:"ACTIVE"}).select("*").single();
   if(pe)return fail(pe,"create project");
   const milestones=[["Advance",40,1],["Development milestone",30,2],["Final delivery",30,3]].map(([title,percentage,sort_order])=>({project_id:project.id,title,percentage,amount:Number(d.total)*percentage/100,status:"PENDING",sort_order}));
   const {error:me}=await database.from("milestones").insert(milestones);if(me)return fail(me,"create milestones");
   await database.from("inquiries").update({status:"CONVERTED",updated_at:new Date().toISOString()}).eq("id",inq.id);
   return json({client,project},201);
  }
  if(p==="/admin/clients"&&m==="GET"){const {data,error}=await database.from("clients").select("*").order("created_at",{ascending:false});if(error)return fail(error,"clients");return json(data||[]);}
  if(p==="/admin/clients"&&m==="POST"){
   const d=await req.json();if(!textOk(d.company,180)||!textOk(d.contactName,180)||!textOk(d.email,180)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email))return json({error:"Valid company, contact name and email are required."},400);
   const {data,error}=await database.from("clients").insert({company:d.company.trim(),contact_name:d.contactName.trim(),email:d.email.trim().toLowerCase(),phone:d.phone||null,notes:d.notes||null}).select("*").single();if(error)return fail(error,"create client");return json(data,201);
  }
  if(p==="/admin/projects"&&m==="GET"){return json(await projectRows(database));}
  if(p==="/admin/projects"&&m==="POST"){
   const d=await req.json();if(!idOk(d.clientId)||!textOk(d.name,180)||!textOk(d.scope,10000)||!moneyOk(d.total))return json({error:"Valid client, project name, scope and positive total are required."},400);
   const projectNumber=`SC-PRJ-${new Date().getFullYear()}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
   const {data,error}=await database.from("projects").insert({project_number:projectNumber,client_id:d.clientId,name:d.name.trim(),scope:d.scope.trim(),total:Number(d.total),status:d.status||"ACTIVE",start_date:d.startDate||null,due_date:d.dueDate||null}).select("*").single();if(error)return fail(error,"create project");return json(project,201);
  }
  match=p.match(/^\/admin\/projects\/([0-9a-f-]+)$/i);
  if(match&&m==="PATCH"){const d=await req.json(),patch={updated_at:new Date().toISOString()};for(const k of ["name","scope","status","start_date","due_date"])if(d[k]!==undefined)patch[k]=d[k];const {data,error}=await database.from("projects").update(patch).eq("id",match[1]).select("*").single();if(error)return fail(error,"update project");return json(data);}
  match=p.match(/^\/admin\/projects\/([0-9a-f-]+)\/payments$/i);
  if(match&&m==="POST"){
   const d=await req.json();if(!moneyOk(d.amount)||!textOk(d.method,80))return json({error:"A positive amount and payment method are required."},400);
   const paymentNumber=`SC-PAY-${new Date().getFullYear()}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
   const {data,error}=await database.from("payments").insert({payment_number:paymentNumber,project_id:match[1],amount:Number(d.amount),method:d.method,reference:d.reference||null,received_on:d.receivedOn||new Date().toISOString(),status:"PENDING_VERIFICATION"}).select("*").single();if(error)return fail(error,"record payment");return json(payment,201);
  }
  if(p==="/admin/payments"&&m==="GET"){
   const {data,error}=await database.from("payments").select("*,project:projects(name,project_number,client:clients(company))").order("received_on",{ascending:false});if(error)return fail(error,"payments");
   return json((data||[]).map(x=>({...x,paymentNumber:x.payment_number,receivedOn:x.received_on,project:{name:x.project?.name,projectNumber:x.project?.project_number,client:x.project?.client}})));
  }
  match=p.match(/^\/admin\/payments\/([0-9a-f-]+)\/(verify|reject)$/i);
  if(match&&m==="POST"){
   const status=match[2].toLowerCase()==="verify"?"VERIFIED":"REJECTED";
   const {data,error}=await database.from("payments").update({status,verified_at:status==="VERIFIED"?new Date().toISOString():null}).eq("id",match[1]).select("*").single();if(error)return fail(error,"verify payment");return json(data);
  }
  if(p==="/admin/quotations"&&m==="GET"){
   const {data,error}=await database.from("quotations").select("*,client:clients(company),inquiry:inquiries(company)").order("created_at",{ascending:false});
   if(error)return fail(error,"quotations");
   return json((data||[]).map(x=>({...x,quotationNumber:x.quotation_number,validUntil:x.valid_until,createdAt:x.created_at})));
  }
  if(p==="/admin/quotations"&&m==="POST"){
   const d=await req.json();
   if(!textOk(d.title,180)||!textOk(d.description,10000)||!moneyOk(d.amount))return json({error:"Quotation title, description and positive amount are required."},400);
   const quotationNumber=`SC-QUO-${new Date().getFullYear()}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
   const {data,error}=await database.from("quotations").insert({quotation_number:quotationNumber,inquiry_id:d.inquiryId||null,client_id:d.clientId||null,project_id:d.projectId||null,title:d.title.trim(),description:d.description.trim(),amount:Number(d.amount),valid_until:d.validUntil||null,status:"DRAFT"}).select("*").single();
   if(error)return fail(error,"create quotation");return json(data,201);
  }
  match=p.match(/^\/admin\/quotations\/([0-9a-f-]+)$/i);
  if(match&&m==="PATCH"){const d=await req.json();if(!["DRAFT","SENT","ACCEPTED","REJECTED","EXPIRED"].includes(d.status))return json({error:"Invalid quotation status."},400);const {data,error}=await database.from("quotations").update({status:d.status,updated_at:new Date().toISOString()}).eq("id",match[1]).select("*").single();if(error)return fail(error,"update quotation");return json(data);}
  if(p==="/admin/contracts"&&m==="GET"){
   const {data,error}=await database.from("contracts").select("*,project:projects(name,project_number,client:clients(company))").order("created_at",{ascending:false});if(error)return fail(error,"contracts");
   return json((data||[]).map(x=>({...x,contractNumber:x.contract_number,createdAt:x.created_at,project:x.project})));
  }
  if(p==="/admin/contracts"&&m==="POST"){
   const d=await req.json();if(!idOk(d.projectId)||!textOk(d.title,180)||!textOk(d.terms,20000))return json({error:"Project, title and contract terms are required."},400);
   const contractNumber=`SC-CON-${new Date().getFullYear()}-${crypto.randomUUID().slice(0,6).toUpperCase()}`;
   const {data,error}=await database.from("contracts").insert({contract_number:contractNumber,project_id:d.projectId,title:d.title.trim(),terms:d.terms.trim(),status:"DRAFT"}).select("*").single();if(error)return fail(error,"create contract");return json(data,201);
  }
  match=p.match(/^\/admin\/contracts\/([0-9a-f-]+)$/i);
  if(match&&m==="PATCH"){const d=await req.json();const {data,error}=await database.from("contracts").update({status:d.status}).eq("id",match[1]).select("*").single();if(error)return fail(error,"update contract");return json(data);}
  return json({error:"Route not found."},404);
 }catch(e){return fail(e,"unhandled");}
};
export const config={path:"/api/*"};
