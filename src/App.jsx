import React, { useEffect, useMemo, useState } from "react";
import { supabase, isConfigured } from "./supabase";
import { extractSourceText } from "./extractSourceText";
import {
  BookOpen, LayoutDashboard, LogOut, Plus, Search, ShieldCheck, CircleHelp,
  FileText, Users, Settings, RefreshCw, X, CheckCircle2, AlertCircle, Layers,
  Upload, Library, Eye, Trash2, ExternalLink, GraduationCap, ChevronLeft, BookMarked, PlusCircle, ChartNoAxesCombined, Download, Sparkles, ClipboardCopy, ClipboardCheck, ClipboardList, School, Bell, CreditCard, ReceiptText, Award, Menu} from "lucide-react";

const emptyQuestion = {
  question_text:"", option_a:"", option_b:"", option_c:"", option_d:"",
  correct_option:"A", explanation_correct:"", feedback_a:"", feedback_b:"",
  feedback_c:"", feedback_d:"", difficulty:"medium", status:"draft",
  source_page:"", source_excerpt:"", criterion_id:"", source_id:""
};
const emptySource = { title:"", edition:"", publisher:"", notes:"" };
const nav = [
  ["dashboard","لوحة التحكم",LayoutDashboard],
  ["learner","الاختبارات",GraduationCap],
  ["myProgress","ملفي الأكاديمي",ChartNoAxesCombined],
  ["certificates","الشهادات والإنجازات",Award],
  ["questions","بنك الأسئلة",CircleHelp],
  ["questionFactory","مصنع الأسئلة بالذكاء الاصطناعي",Sparkles],
  ["review","مراجعة واعتماد الأسئلة",ClipboardCheck],
  ["programs","التخصصات والمعايير",BookMarked],
  ["coverage","تغطية المعايير وجودة البنك",ChartNoAxesCombined],
  ["courses","المقررات والوحدات",Layers],
  ["exams","بناء الاختبارات",ClipboardList],
  ["analytics","التقارير والتحليلات",ChartNoAxesCombined],
  ["teacherDashboard","لوحة المعلم",Users],
  ["classrooms","الفصول والمجموعات",School],
  ["notifications","الإشعارات",Bell],
  ["subscriptions","الاشتراكات والباقات",CreditCard],
  ["payments","المدفوعات والسجل المالي",ReceiptText],
  ["invoices","الفواتير والإيصالات",FileText],
  ["sources","المصادر والملفات",Library],
  ["users","المستخدمون",Users],
  ["settings","الإعدادات",Settings]
];

export default function App() {
  const [session,setSession]=useState(null), [profile,setProfile]=useState(null);
  const [email,setEmail]=useState(""), [password,setPassword]=useState("");
  const [page,setPage]=useState("dashboard"), [questions,setQuestions]=useState([]), [mobileSidebarOpen,setMobileSidebarOpen]=useState(false);
  const [criteria,setCriteria]=useState([]), [sources,setSources]=useState([]), [users,setUsers]=useState([]), [programs,setPrograms]=useState([]), [courses,setCourses]=useState([]), [units,setUnits]=useState([]), [attempts,setAttempts]=useState([]), [exams,setExams]=useState([]), [examLinks,setExamLinks]=useState([]), [timedAttempts,setTimedAttempts]=useState([]), [classrooms,setClassrooms]=useState([]), [classroomMembers,setClassroomMembers]=useState([]), [classroomAssignments,setClassroomAssignments]=useState([]), [myClassAssignments,setMyClassAssignments]=useState([]), [notifications,setNotifications]=useState([]), [subscriptionPlans,setSubscriptionPlans]=useState([]), [subscriptionRequests,setSubscriptionRequests]=useState([]), [mySubscription,setMySubscription]=useState(null), [paymentTransactions,setPaymentTransactions]=useState([]), [refundRequests,setRefundRequests]=useState([]), [refundDraft,setRefundDraft]=useState({transaction_id:"",reason:""}), [invoices,setInvoices]=useState([]), [invoiceSettings,setInvoiceSettings]=useState(null), [certificates,setCertificates]=useState([]), [certificateMinScore,setCertificateMinScore]=useState(80), [verifyCode,setVerifyCode]=useState(""), [verifyResult,setVerifyResult]=useState(null), [certificateBusy,setCertificateBusy]=useState(false);
  const [search,setSearch]=useState(""), [modal,setModal]=useState("");
  const [draft,setDraft]=useState(emptyQuestion), [sourceDraft,setSourceDraft]=useState(emptySource);
  const [file,setFile]=useState(null), [busy,setBusy]=useState(false), [extractingId,setExtractingId]=useState(null), [extractProgress,setExtractProgress]=useState("");
  const [notice,setNotice]=useState(""), [error,setError]=useState("");
  const [quizItems,setQuizItems]=useState([]), [quizIndex,setQuizIndex]=useState(0);
  const [quizChoice,setQuizChoice]=useState(""), [quizFeedback,setQuizFeedback]=useState(null);
  const [quizDone,setQuizDone]=useState(false), [quizLoading,setQuizLoading]=useState(false);
  const [quizScore,setQuizScore]=useState(0);
  const [remedialLoading,setRemedialLoading]=useState(false);
  const [liveExam,setLiveExam]=useState(null), [liveExamQuestions,setLiveExamQuestions]=useState([]);
  const [liveExamAttemptId,setLiveExamAttemptId]=useState(null), [liveExamIndex,setLiveExamIndex]=useState(0);
  const [liveExamChoice,setLiveExamChoice]=useState(""), [liveExamSaved,setLiveExamSaved]=useState({}), [liveExamTimeLeft,setLiveExamTimeLeft]=useState(0);
  const [liveExamResult,setLiveExamResult]=useState(null), [liveExamBusy,setLiveExamBusy]=useState(false);
  const [criterionDraft,setCriterionDraft]=useState({code:"",title:"",description:"",sort_order:0,is_active:true});
  const [programDraft,setProgramDraft]=useState({name:"",code:"",description:""});
  const [courseDraft,setCourseDraft]=useState({title:"",code:"",description:"",specialty_id:"",access_level:"free",is_published:false});
  const [unitDraft,setUnitDraft]=useState({course_id:"",title:"",sort_order:1,is_published:false});
  const [classroomDraft,setClassroomDraft]=useState({name:"",description:""});
  const [memberDraft,setMemberDraft]=useState({classroom_id:"",user_id:""});
  const [assignmentDraft,setAssignmentDraft]=useState({classroom_id:"",exam_set_id:"",starts_at:"",ends_at:""});
  const [classroomFilter,setClassroomFilter]=useState("");
  const [planDraft,setPlanDraft]=useState({name:"",description:"",price_sar:"",duration_days:"30",is_active:true});
  const [subscriptionRequestDraft,setSubscriptionRequestDraft]=useState({plan_id:"",payment_reference:"",notes:""});
  const [examDraft,setExamDraft]=useState({title:"",description:"",course_id:"",duration_minutes:60,question_count:20,is_published:false});
  const [balancedConfig,setBalancedConfig]=useState({easy:5,medium:10,hard:5,criterion_id:""});
  const [activeExamId,setActiveExamId]=useState("");
  const [factorySource,setFactorySource]=useState(null), [aiJson,setAiJson]=useState(""), [factoryPrompt,setFactoryPrompt]=useState(""), [factoryQuality,setFactoryQuality]=useState([]);
  const [questionDrafts,setQuestionDrafts]=useState([]), [editingDraft,setEditingDraft]=useState(null), [reviewNotes,setReviewNotes]=useState("");

  useEffect(()=>{
    if(!isConfigured) return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{ if(session?.user) loadWorkspace(); else {setProfile(null);setQuestions([]);setSources([]);} },[session]);
  async function loadWorkspace(){
    setError("");
    const [p,q,c,s,u,pr,co,un,at,qd,ex,el,ta,cl,cm,ca,mca,nt,sp,sr,ms,pt,rr,iv,ivs,cert]=await Promise.all([
      supabase.from("profiles").select("display_name,role").eq("id",session.user.id).maybeSingle(),
      supabase.from("questions").select("id,question_text,status,difficulty,created_at,source_id,criterion_id").order("created_at",{ascending:false}).limit(500),
      supabase.from("criteria").select("id,code,title").order("sort_order"),
      supabase.from("sources").select("id,title,edition,publisher,file_name,notes,created_at,extraction_status,extraction_method,extraction_error,file_size_bytes,extracted_text").order("created_at",{ascending:false}),
      supabase.from("profiles").select("id,display_name,role,created_at").order("created_at",{ascending:false}).limit(200),
      supabase.from("specialties").select("id,name,code,description,is_active,created_at").order("name"),
      supabase.from("courses").select("id,title,code,description,specialty_id,access_level,is_published,created_at").order("created_at",{ascending:false}),
      supabase.from("course_units").select("id,course_id,title,sort_order,is_published,created_at").order("sort_order"),
      supabase.from("attempts").select("id,user_id,question_id,selected_option,is_correct,created_at").order("created_at",{ascending:false}).limit(10000),
      supabase.from("question_drafts").select("id,source_id,created_by,question_text,option_a,option_b,option_c,option_d,correct_option,explanation_correct,feedback_a,feedback_b,feedback_c,feedback_d,source_page,source_excerpt,criterion_id,subcriterion_id,difficulty,review_status,reviewer_id,reviewed_at,review_notes,created_at").order("created_at",{ascending:false}).limit(1000),
      supabase.from("exam_sets").select("id,title,description,course_id,duration_minutes,question_count,is_published,created_at").order("created_at",{ascending:false}),
      supabase.from("exam_set_questions").select("id,exam_set_id,question_id,sort_order").order("sort_order"),
      supabase.from("exam_attempts").select("id,user_id,exam_set_id,started_at,submitted_at,status,score,total_questions").order("started_at",{ascending:false}).limit(10000),
      supabase.from("classrooms").select("id,name,description,created_at,created_by").order("created_at",{ascending:false}),
      supabase.from("classroom_members").select("id,classroom_id,user_id,joined_at").order("joined_at",{ascending:false}),
      supabase.from("classroom_exam_assignments").select("id,classroom_id,exam_set_id,starts_at,ends_at,created_at").order("created_at",{ascending:false}),
      supabase.from("classroom_exam_assignments").select("id,classroom_id,exam_set_id,starts_at,ends_at,created_at").order("starts_at",{ascending:true}),
      supabase.from("notifications").select("id,type,title,body,entity_id,created_at,read_at").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(100),
      supabase.from("subscription_plans").select("id,name,description,price_sar,duration_days,is_active").order("price_sar"),
      supabase.from("subscription_requests").select("id,user_id,plan_id,status,payment_reference,notes,created_at,reviewed_at,review_notes").order("created_at",{ascending:false}).limit(500),
      supabase.from("user_subscriptions").select("id,plan_id,status,starts_at,ends_at,created_at").eq("user_id",session.user.id).order("ends_at",{ascending:false}).limit(1).maybeSingle(),
      supabase.from("payment_transactions").select("id,user_id,subscription_request_id,amount_sar,currency,status,provider,provider_reference,created_at,paid_at,failure_reason").order("created_at",{ascending:false}).limit(500),
      supabase.from("refund_requests").select("id,user_id,payment_transaction_id,reason,status,created_at,reviewed_at,review_notes,processed_at").order("created_at",{ascending:false}).limit(500),
      supabase.from("invoices").select("id,invoice_number,payment_transaction_id,user_id,buyer_email,seller_legal_name,seller_tax_number,subtotal_sar,vat_rate,vat_amount_sar,total_sar,currency,issued_at,status").order("issued_at",{ascending:false}).limit(500),
      supabase.from("invoice_settings").select("id,seller_legal_name,seller_tax_number,seller_address,seller_email,vat_rate,currency").limit(1).maybeSingle(),
      supabase.from("certificates").select("id,certificate_code,user_id,exam_attempt_id,exam_set_id,score,total_questions,score_percent,issued_at,status,revoked_at").order("issued_at",{ascending:false}).limit(1000)
    ]);
    if(p.error) setError(p.error.message);
    if(q.error) setError(q.error.message);
    if(s.error) setError(s.error.message);
    if(u.error) setError(u.error.message);
    if(pr.error) setError(pr.error.message);
    if(co.error) setError(co.error.message);
    if(un.error) setError(un.error.message);
    if(at.error && at.error.code!=="42501") setError(at.error.message);
    if(qd.error && qd.error.code!=="42P01") setError(qd.error.message);
    if(ex.error && ex.error.code!=="42P01") setError(ex.error.message);
    if(el.error && el.error.code!=="42P01") setError(el.error.message);
    if(ta.error && ta.error.code!=="42P01") setError(ta.error.message);
    if(cl.error && cl.error.code!=="42P01") setError(cl.error.message);
    if(cm.error && cm.error.code!=="42P01") setError(cm.error.message);
    if(ca.error && ca.error.code!=="42P01") setError(ca.error.message);
    if(mca.error && mca.error.code!=="42P01") setError(mca.error.message);
    if(nt.error && nt.error.code!=="42P01") setError(nt.error.message);
    if(sp.error && sp.error.code!=="42P01") setError(sp.error.message);
    if(sr.error && sr.error.code!=="42P01") setError(sr.error.message);
    if(ms.error && ms.error.code!=="42P01") setError(ms.error.message);
    if(pt.error && pt.error.code!=="42P01") setError(pt.error.message);
    if(rr.error && rr.error.code!=="42P01") setError(rr.error.message);
    if(iv.error && iv.error.code!=="42P01") setError(iv.error.message);
    if(ivs.error && ivs.error.code!=="42P01") setError(ivs.error.message);
    if(cert.error && cert.error.code!=="42P01") setError(cert.error.message);
    setProfile(p.data); setQuestions(q.data||[]); setCriteria(c.data||[]); setSources(s.data||[]); setUsers(u.data||[]); setPrograms(pr.data||[]); setCourses(co.data||[]); setUnits(un.data||[]); setAttempts(at.data||[]); setQuestionDrafts(qd.data||[]); setExams(ex.data||[]); setExamLinks(el.data||[]); setTimedAttempts(ta.data||[]); setClassrooms(cl.data||[]); setClassroomMembers(cm.data||[]); setClassroomAssignments(ca.data||[]); setMyClassAssignments(mca.data||[]); setNotifications(nt.data||[]); setSubscriptionPlans(sp.data||[]); setSubscriptionRequests(sr.data||[]); setMySubscription(ms.data||null); setPaymentTransactions(pt.data||[]); setRefundRequests(rr.data||[]); setInvoices(iv.data||[]); setInvoiceSettings(ivs.data||null); setCertificates(cert.data||[]);
  }
  useEffect(()=>{
    if(!liveExamAttemptId||liveExamResult||liveExamTimeLeft<=0)return;
    const timer=setInterval(()=>setLiveExamTimeLeft(t=>Math.max(0,t-1)),1000);
    return ()=>clearInterval(timer);
  },[liveExamAttemptId,liveExamResult,liveExamTimeLeft>0]);
  useEffect(()=>{
    if(liveExamAttemptId&&!liveExamResult&&liveExamTimeLeft===0) finishLiveExam(true);
  },[liveExamTimeLeft,liveExamAttemptId,liveExamResult]);

  function formatClock(seconds){
    const m=Math.floor(Math.max(0,seconds)/60),s=Math.max(0,seconds)%60;
    return `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
  }
  async function startLiveExam(exam){
    if(!session?.user){setError("سجّل الدخول أولاً لبدء الاختبار.");return;}
    setLiveExamBusy(true);setError("");setNotice("");
    const {data,error}=await supabase.rpc("start_exam_attempt",{p_exam_set_id:exam.id});
    if(error){
      const msg=error.message||"تعذر بدء الاختبار.";
      setError(msg.includes("not a member")?"هذا الاختبار مخصص لأعضاء فصل محدد، وحسابك ليس ضمن أعضائه.":msg.includes("not yet open")?"لم يبدأ موعد الاختبار بعد.":msg.includes("assignment has expired")?"انتهت فترة إتاحة هذا الاختبار.":msg);
      setLiveExamBusy(false);return;
    }
    const payload=typeof data==="string"?JSON.parse(data):data;
    if(!payload?.attempt_id||!Array.isArray(payload.questions)||!payload.questions.length){
      setError("تعذر تحميل أسئلة الاختبار. تأكد من نشر الاختبار واحتوائه على أسئلة منشورة.");
      setLiveExamBusy(false);return;
    }
    setLiveExam(exam);setLiveExamAttemptId(payload.attempt_id);
    setLiveExamQuestions(payload.questions);setLiveExamIndex(0);setLiveExamChoice("");setLiveExamSaved({});
    setLiveExamTimeLeft(Math.max(0,Math.floor((new Date(payload.ends_at).getTime()-Date.now())/1000)));
    setLiveExamResult(null);setLiveExamBusy(false);setPage("learner");
  }
  async function persistLiveExamChoice(){
    const q=liveExamQuestions[liveExamIndex];
    if(!q||!liveExamChoice||!liveExamAttemptId)return false;
    const {error}=await supabase.rpc("submit_exam_answer",{p_attempt_id:liveExamAttemptId,p_question_id:q.id,p_selected_option:liveExamChoice});
    if(error){setError(error.message);return false;}
    setLiveExamSaved(prev=>({...prev,[q.id]:liveExamChoice}));
    return true;
  }
  async function saveLiveExamAnswer(){
    if(liveExamBusy)return;
    setLiveExamBusy(true);setError("");
    const saved=await persistLiveExamChoice();
    if(!saved){setLiveExamBusy(false);return;}
    if(liveExamIndex+1<liveExamQuestions.length){
      const next=liveExamQuestions[liveExamIndex+1];
      setLiveExamIndex(v=>v+1);setLiveExamChoice(liveExamSaved[next.id]||"");
      setLiveExamBusy(false);
    }else{
      setLiveExamBusy(false);
      await finishLiveExam(true);
    }
  }
  async function goLiveExamQuestion(index){
    if(index<0||index>=liveExamQuestions.length||index===liveExamIndex||liveExamBusy)return;
    setLiveExamBusy(true);setError("");
    if(liveExamChoice){
      const saved=await persistLiveExamChoice();
      if(!saved){setLiveExamBusy(false);return;}
    }
    const next=liveExamQuestions[index];
    setLiveExamIndex(index);setLiveExamChoice(liveExamSaved[next.id]||"");
    setLiveExamBusy(false);
  }

  async function finishLiveExam(){
    if(!liveExamAttemptId||liveExamResult||liveExamBusy)return;
    setLiveExamBusy(true);
    const {data,error}=await supabase.rpc("finish_exam_attempt",{p_attempt_id:liveExamAttemptId});
    if(error){setError(error.message);setLiveExamBusy(false);return;}
    const result=typeof data==="string"?JSON.parse(data):data;
    setLiveExamResult(result);setLiveExamBusy(false);setLiveExamTimeLeft(0);
    setNotice("تم تسليم الاختبار وحفظ النتيجة.");
  }

  async function signIn(e){e.preventDefault();setBusy(true);setError("");const {error}=await supabase.auth.signInWithPassword({email,password});if(error)setError(error.message);setBusy(false);}
  async function signOut(){await supabase.auth.signOut();}
  const isStaff=["owner","admin","editor"].includes(profile?.role);
  const isOwner=profile?.role==="owner";
  const visibleQuestions=useMemo(()=>questions.filter(q=>(q.question_text||"").includes(search)),[questions,search]);
  const visibleSources=useMemo(()=>sources.filter(s=>(s.title||"").includes(search)),[sources,search]);

  async function saveQuestion(e){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    const payload={...draft,criterion_id:draft.criterion_id||null,source_id:draft.source_id||null,source_page:draft.source_page||null,source_excerpt:draft.source_excerpt||null,created_by:session.user.id,updated_by:session.user.id};
    const {error}=await supabase.from("questions").insert(payload);
    if(error)setError(error.message);else{setNotice("تم حفظ السؤال كمسودة.");setModal("");setDraft(emptyQuestion);await loadWorkspace();}
    setBusy(false);
  }
  async function assignQuestionCriterion(questionId,criterionId){
    if(!isStaff)return;
    const {error}=await supabase.from("questions").update({
      criterion_id:criterionId||null,updated_by:session.user.id
    }).eq("id",questionId);
    if(error)setError(error.message);
    else{setNotice("تم تحديث ربط السؤال بالمعيار.");await loadWorkspace();}
  }
  async function publishQuestion(id){
    const {error}=await supabase.from("questions").update({status:"published",updated_by:session.user.id}).eq("id",id);
    if(error)setError(error.message);else{setNotice("تم نشر السؤال.");await loadWorkspace();}
  }
  async function deleteQuestion(id){
    if(!window.confirm("هل تريد حذف هذا السؤال؟"))return;
    const {error}=await supabase.from("questions").delete().eq("id",id);
    if(error)setError(error.message);else{setNotice("تم حذف السؤال.");await loadWorkspace();}
  }
  async function uploadSource(e){
    e.preventDefault();
    if(!file){setError("اختر ملفاً أولاً.");return;}
    if(file.size>50*1024*1024){setError("حجم الملف يتجاوز الحد الحالي 50 MB.");return;}
    setBusy(true);setError("");setNotice("");
    const safeName=file.name.replace(/[^\p{L}\p{N}._-]+/gu,"_");
    const path=`${session.user.id}/${crypto.randomUUID()}-${safeName}`;
    const {error:uploadError}=await supabase.storage.from("mi3yar-documents").upload(path,file,{upsert:false,contentType:file.type||"application/octet-stream"});
    if(uploadError){setError(uploadError.message);setBusy(false);return;}
    const {error:dbError}=await supabase.from("sources").insert({
      ...sourceDraft, title:sourceDraft.title||file.name, file_name:path, file_mime_type:file.type||null, file_size_bytes:file.size, extraction_status:"pending", notes:sourceDraft.notes||"تم الرفع؛ ينتظر استخراج المحتوى ومراجعته."
    });
    if(dbError){
      await supabase.storage.from("mi3yar-documents").remove([path]);
      setError(`رُفع الملف لكن تعذّر تسجيله في المصادر، وتمت محاولة إزالته: ${dbError.message}`);
    }else{
      setNotice("تم رفع الملف وحفظ بياناته. لم يُستخرج النص تلقائياً بعد؛ الملف جاهز لمرحلة المعالجة.");
      setModal("");setFile(null);setSourceDraft(emptySource);await loadWorkspace();
    }
    setBusy(false);
  }
  async function extractSource(s){
    if(!isOwner){setError("استخراج الملفات متاح للمالك فقط حالياً.");return;}
    if(!s.file_name){setError("لا يوجد ملف مرتبط بهذا المصدر.");return;}
    setExtractingId(s.id);setExtractProgress("جارٍ تنزيل الملف...");
    setError("");setNotice("");
    try{
      const {data:blob,error:downloadError}=await supabase.storage.from("mi3yar-documents").download(s.file_name);
      if(downloadError) throw downloadError;
      const file=new File([blob],s.title||"source-file",{type:s.file_mime_type||blob.type});
      const {error:updateStartError}=await supabase.from("sources").update({extraction_status:"processing",extraction_error:null}).eq("id",s.id);
      if(updateStartError) throw updateStartError;
      const result=await extractSourceText(file,p=>setExtractProgress(p.total?`استخراج الصفحة ${p.page} من ${p.total}`:`استخراج النص ${p.percent||0}%`));
      const cleaned=(result.text||"").trim();
      if(!cleaned) throw new Error("لم يُعثر على نص قابل للاستخراج. قد يكون PDF ممسوحاً ضوئياً أو الصورة غير واضحة.");
      const {error:saveError}=await supabase.from("sources").update({
        extracted_text:cleaned,
        extraction_status:"needs_review",
        extraction_method:result.method,
        extraction_error:null,
        notes:[s.notes||"",`استخراج أولي: ${new Date().toISOString()} — ${result.method} — ${cleaned.length} حرف`].filter(Boolean).join("\n")
      }).eq("id",s.id);
      if(saveError) throw saveError;
      setNotice(`اكتمل استخراج النص (${cleaned.length.toLocaleString()} حرف). يحتاج إلى مراجعة قبل إنشاء الأسئلة.`);
      await loadWorkspace();
    }catch(err){
      await supabase.from("sources").update({extraction_status:"failed",extraction_error:String(err.message||err)}).eq("id",s.id);
      setError(err.message||"تعذر استخراج النص.");
      await loadWorkspace();
    }finally{setExtractingId(null);setExtractProgress("");}
  }

  const teacherAnalytics = useMemo(()=>{
    const completed=timedAttempts.filter(a=>a.submitted_at);
    const activeUsers=new Set(completed.map(a=>a.user_id));
    const totalScore=completed.reduce((n,a)=>n+(a.score||0),0);
    const totalQuestions=completed.reduce((n,a)=>n+(a.total_questions||0),0);
    const byUser=new Map();
    completed.forEach(a=>{
      const v=byUser.get(a.user_id)||{count:0,score:0,total:0,last:a.submitted_at};
      v.count++;v.score+=a.score||0;v.total+=a.total_questions||0;
      if(new Date(a.submitted_at)>new Date(v.last))v.last=a.submitted_at;
      byUser.set(a.user_id,v);
    });
    const learners=[...byUser.entries()].map(([id,v])=>{
      const u=users.find(x=>x.id===id);
      return {id,name:u?.display_name||"متعلم",email:u?.email||"",count:v.count,score:v.score,total:v.total,rate:v.total?Math.round(v.score/v.total*100):0,last:v.last};
    }).sort((a,b)=>new Date(b.last)-new Date(a.last));
    const byExam=new Map();
    completed.forEach(a=>{
      const v=byExam.get(a.exam_set_id)||{count:0,score:0,total:0};
      v.count++;v.score+=a.score||0;v.total+=a.total_questions||0;byExam.set(a.exam_set_id,v);
    });
    const examsSummary=[...byExam.entries()].map(([id,v])=>({
      id,title:exams.find(e=>e.id===id)?.title||"اختبار",
      count:v.count,rate:v.total?Math.round(v.score/v.total*100):0
    })).sort((a,b)=>b.count-a.count);
    return {completed:completed.length,activeUsers:activeUsers.size,average:totalQuestions?Math.round(totalScore/totalQuestions*100):0,learners,examsSummary};
  },[timedAttempts,users,exams]);
  function exportTeacherReport(){
    const rows=[["المتعلم","البريد","عدد الاختبارات المكتملة","الصحيحة","إجمالي الأسئلة","نسبة الأداء %","آخر إكمال"],
      ...teacherAnalytics.learners.map(x=>[x.name,x.email,x.count,x.score,x.total,x.rate,x.last])];
    const csv="\\uFEFF"+rows.map(row=>row.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\\r\\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
    const a=document.createElement("a");a.href=url;a.download="mi3yar-teacher-report.csv";a.click();URL.revokeObjectURL(url);
  }

  const analytics = useMemo(()=>{
    const total=attempts.length, correct=attempts.filter(a=>a.is_correct).length;
    const usersCount=new Set(attempts.map(a=>a.user_id)).size;
    const byQuestion=new Map();
    attempts.forEach(a=>{const v=byQuestion.get(a.question_id)||{total:0,correct:0};v.total++;if(a.is_correct)v.correct++;byQuestion.set(a.question_id,v);});
    const questionRows=[...byQuestion.entries()].map(([id,v])=>({id,question:questions.find(q=>q.id===id)?.question_text||"سؤال غير متاح",total:v.total,correct:v.correct,rate:v.total?Math.round(v.correct/v.total*100):0})).sort((a,b)=>a.rate-b.rate);
    const byDay=new Map();
    attempts.forEach(a=>{const day=(a.created_at||"").slice(0,10);if(!day)return;const v=byDay.get(day)||{total:0,correct:0};v.total++;if(a.is_correct)v.correct++;byDay.set(day,v);});
    const daily=[...byDay.entries()].sort((a,b)=>a[0].localeCompare(b[0])).slice(-14);
    const byDifficulty={easy:{total:0,correct:0},medium:{total:0,correct:0},hard:{total:0,correct:0}};
    const byLearner=new Map(),byCriterion=new Map();
    attempts.forEach(a=>{
      const d=questions.find(q=>q.id===a.question_id)?.difficulty||"medium";const k=byDifficulty[d]?d:"medium";byDifficulty[k].total++;if(a.is_correct)byDifficulty[k].correct++;
      const learner=byLearner.get(a.user_id)||{user_id:a.user_id,total:0,correct:0};
      learner.total++;if(a.is_correct)learner.correct++;byLearner.set(a.user_id,learner);
      const q=questions.find(x=>x.id===a.question_id);const criterionId=q?.criterion_id;
      if(criterionId){const cv=byCriterion.get(criterionId)||{total:0,correct:0};cv.total++;if(a.is_correct)cv.correct++;byCriterion.set(criterionId,cv);}
    });
    const learnerRows=[...byLearner.values()].map(v=>({...v,name:users.find(u=>u.id===v.user_id)?.display_name||"متعلم",rate:Math.round(v.correct/v.total*100)})).sort((a,b)=>a.rate-b.rate);
    const criterionRows=[...byCriterion.entries()].map(([id,v])=>({...v,id,criterion:criteria.find(c=>c.id===id)})).sort((a,b)=>(a.total?a.correct/a.total:0)-(b.total?b.correct/b.total:0));
    return {total,correct,wrong:total-correct,rate:total?Math.round(correct/total*100):0,usersCount,questionRows,daily,byDifficulty,learnerRows,criterionRows};
  },[attempts,questions]);
  function exportAnalytics(){
    const rows=[["المؤشر","القيمة"],["إجمالي المحاولات",analytics.total],["الإجابات الصحيحة",analytics.correct],["الإجابات الخاطئة",analytics.wrong],["نسبة الصحة %",analytics.rate],["المتعلمون النشطون",analytics.usersCount],[],["السؤال","المحاولات","الإجابات الصحيحة","نسبة الصحة %"],...analytics.questionRows.map(r=>[r.question,r.total,r.correct,r.rate])];
    const csv="\\uFEFF"+rows.map(row=>row.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\\r\\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
    const a=document.createElement("a");a.href=url;a.download="mi3yar-analytics.csv";a.click();URL.revokeObjectURL(url);
  }

  function printInvoice(invoice){
    const win=window.open("","_blank","noopener,noreferrer,width=900,height=700");
    if(!win){setError("تعذر فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة ثم أعد المحاولة.");return;}
    const seller=invoice.seller_legal_name||"بيانات البائع غير مكتملة";
    const esc=(v)=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    win.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>فاتورة ${esc(invoice.invoice_number)}</title><style>body{font-family:Arial,sans-serif;margin:40px;color:#17251d}h1{font-size:26px}table{width:100%;border-collapse:collapse;margin-top:28px}td,th{padding:12px;border:1px solid #d8e1db;text-align:right}.muted{color:#68776e}.total{font-size:20px;font-weight:bold}.foot{margin-top:38px;font-size:12px;color:#68776e}@media print{button{display:none}}</style></head><body><h1>فاتورة ضريبية / إيصال</h1><p><b>رقم الفاتورة:</b> ${esc(invoice.invoice_number)}</p><p><b>تاريخ الإصدار:</b> ${esc(new Date(invoice.issued_at).toLocaleString("ar"))}</p><hr><h3>البائع</h3><p>${esc(seller)}</p><p>الرقم الضريبي: ${esc(invoice.seller_tax_number||"غير مسجل")}</p><h3>المشتري</h3><p>${esc(invoice.buyer_email||"—")}</p><table><thead><tr><th>البيان</th><th>المبلغ</th></tr></thead><tbody><tr><td>اشتراك مِعيار</td><td>${Number(invoice.subtotal_sar).toFixed(2)} ر.س</td></tr><tr><td>ضريبة القيمة المضافة (${Number(invoice.vat_rate).toFixed(2)}%)</td><td>${Number(invoice.vat_amount_sar).toFixed(2)} ر.س</td></tr><tr><td class="total">الإجمالي</td><td class="total">${Number(invoice.total_sar).toFixed(2)} ر.س</td></tr></tbody></table><p class="foot">هذه وثيقة أولية مولدة من منصة مِعيار. يجب استكمال بيانات المنشأة والتحقق من متطلبات الفوترة الإلكترونية قبل اعتمادها كفاتورة نظامية.</p><script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  }
  async function saveInvoiceSettings(e){
    e.preventDefault();if(!isStaff||!invoiceSettings)return;
    const rate=Number(invoiceSettings.vat_rate);
    if(!Number.isFinite(rate)||rate<0||rate>100){setError("تحقق من نسبة الضريبة.");return;}
    const {error}=await supabase.from("invoice_settings").update({
      seller_legal_name:invoiceSettings.seller_legal_name,
      seller_tax_number:invoiceSettings.seller_tax_number,
      seller_address:invoiceSettings.seller_address,
      seller_email:invoiceSettings.seller_email,
      vat_rate:rate
    }).eq("id",invoiceSettings.id);
    if(error)setError(error.message);else{setNotice("تم حفظ بيانات الفواتير.");await loadWorkspace();}
  }

  async function submitRefundRequest(e){
    e.preventDefault();
    const tx=paymentTransactions.find(t=>t.id===refundDraft.transaction_id);
    if(!tx||tx.user_id!==session.user.id||tx.status!=="paid"){setError("اختر عملية مدفوعة تخص حسابك.");return;}
    if(refundRequests.some(r=>r.payment_transaction_id===tx.id&&["requested","approved"].includes(r.status))){setError("يوجد طلب استرداد مفتوح لهذه العملية.");return;}
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("refund_requests").insert({
      user_id:session.user.id,payment_transaction_id:tx.id,reason:refundDraft.reason.trim()
    });
    if(error)setError(error.message);else{setNotice("تم إرسال طلب الاسترداد للمراجعة. لم يتم رد المبلغ بعد.");setRefundDraft({transaction_id:"",reason:""});await loadWorkspace();}
    setBusy(false);
  }
  async function reviewRefundRequest(request,status){
    if(!isStaff)return;
    const notes=window.prompt(status==="approved"?"ملاحظة الموافقة (لا تعني تنفيذ رد المبلغ):":"سبب الرفض (اختياري):")||"";
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.rpc("review_refund_request",{p_request_id:request.id,p_status:status,p_review_notes:notes});
    if(error)setError(error.message);else{setNotice(status==="approved"?"تمت الموافقة الإدارية على طلب الاسترداد، ويلزم تنفيذه عبر مزود الدفع.":"تم رفض طلب الاسترداد.");await loadWorkspace();}
    setBusy(false);
  }
  function exportFinanceCsv(){
    if(!isStaff)return;
    const rows=[["التاريخ","معرف العملية","المستخدم","المبلغ","العملة","الحالة","المزود","مرجع المزود"],
      ...paymentTransactions.map(t=>[t.created_at,t.id,t.user_id,t.amount_sar,t.currency,t.status,t.provider,t.provider_reference])];
    const csv="\\uFEFF"+rows.map(row=>row.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\\r\\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
    const a=document.createElement("a");a.href=url;a.download="mi3yar-finance-ledger.csv";a.click();URL.revokeObjectURL(url);
  }

  async function createSubscriptionPlan(e){
    e.preventDefault();if(!isStaff)return;
    const price=Number(planDraft.price_sar),days=Number(planDraft.duration_days);
    if(!Number.isFinite(price)||price<0||!Number.isInteger(days)||days<1){setError("تحقق من السعر ومدة الاشتراك.");return;}
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("subscription_plans").insert({
      name:planDraft.name.trim(),description:planDraft.description.trim()||null,
      price_sar:price,duration_days:days,is_active:planDraft.is_active
    });
    if(error)setError(error.message);else{setNotice("تم إنشاء الباقة.");setPlanDraft({name:"",description:"",price_sar:"",duration_days:"30",is_active:true});await loadWorkspace();}
    setBusy(false);
  }
  async function submitSubscriptionRequest(e){
    e.preventDefault();
    if(!subscriptionRequestDraft.plan_id){setError("اختر الباقة المطلوبة.");return;}
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("subscription_requests").insert({
      user_id:session.user.id,plan_id:subscriptionRequestDraft.plan_id,
      payment_reference:subscriptionRequestDraft.payment_reference.trim()||null,
      notes:subscriptionRequestDraft.notes.trim()||null
    });
    if(error)setError(error.message);else{setNotice("تم إرسال طلب الاشتراك للمراجعة. لم يتم تفعيل الاشتراك بعد.");setSubscriptionRequestDraft({plan_id:"",payment_reference:"",notes:""});await loadWorkspace();}
    setBusy(false);
  }
  async function reviewSubscriptionRequest(request,status){
    if(!isStaff)return;
    const notes=window.prompt(status==="approved"?"ملاحظة اعتماد الطلب (اختياري):":"سبب رفض الطلب (اختياري):")||"";
    setBusy(true);setError("");setNotice("");
    const {data,error}=await supabase.rpc("review_subscription_request",{p_request_id:request.id,p_status:status,p_review_notes:notes});
    if(error)setError(error.message);else{setNotice(status==="approved"?"تم اعتماد الطلب وتفعيل الاشتراك.":"تم رفض الطلب.");await loadWorkspace();}
    setBusy(false);
  }
  async function toggleSubscriptionPlan(plan){
    if(!isStaff)return;
    const {error}=await supabase.from("subscription_plans").update({is_active:!plan.is_active}).eq("id",plan.id);
    if(error)setError(error.message);else{setNotice("تم تحديث حالة الباقة.");await loadWorkspace();}
  }

  async function markNotificationRead(id){
    const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).eq("id",id);
    if(error)setError(error.message);
    else setNotifications(prev=>prev.map(n=>n.id===id?{...n,read_at:new Date().toISOString()}:n));
  }
  async function markAllNotificationsRead(){
    const ids=notifications.filter(n=>!n.read_at).map(n=>n.id);
    if(!ids.length)return;
    const {error}=await supabase.from("notifications").update({read_at:new Date().toISOString()}).in("id",ids);
    if(error)setError(error.message);
    else setNotifications(prev=>prev.map(n=>({...n,read_at:n.read_at||new Date().toISOString()})));
  }
  const unreadNotifications=notifications.filter(n=>!n.read_at).length;
  const upcomingClassReminders=myClassAssignments.filter(a=>{
    if(!a.starts_at)return false;
    const delta=new Date(a.starts_at).getTime()-Date.now();
    return delta>0&&delta<=24*60*60*1000;
  });

  async function createClassroom(e){
    e.preventDefault();if(!isStaff)return;
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("classrooms").insert({name:classroomDraft.name.trim(),description:classroomDraft.description.trim()||null,created_by:session.user.id});
    if(error)setError(error.message);else{setNotice("تم إنشاء الفصل.");setClassroomDraft({name:"",description:""});await loadWorkspace();}
    setBusy(false);
  }
  async function addClassroomMember(e){
    e.preventDefault();if(!isStaff)return;
    if(!memberDraft.classroom_id||!memberDraft.user_id){setError("اختر الفصل والمتعلم.");return;}
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("classroom_members").insert({classroom_id:memberDraft.classroom_id,user_id:memberDraft.user_id,added_by:session.user.id});
    if(error)setError(error.code==="23505"?"المتعلم موجود بالفعل في هذا الفصل.":error.message);
    else{setNotice("تمت إضافة المتعلم إلى الفصل.");setMemberDraft({...memberDraft,user_id:""});await loadWorkspace();}
    setBusy(false);
  }
  async function removeClassroomMember(id){
    if(!isStaff||!window.confirm("إزالة المتعلم من هذا الفصل؟"))return;
    const {error}=await supabase.from("classroom_members").delete().eq("id",id);
    if(error)setError(error.message);else{setNotice("تمت إزالة المتعلم.");await loadWorkspace();}
  }
  async function assignExamToClassroom(e){
    e.preventDefault();if(!isStaff)return;
    if(!assignmentDraft.classroom_id||!assignmentDraft.exam_set_id){setError("اختر الفصل والاختبار.");return;}
    if(assignmentDraft.starts_at&&assignmentDraft.ends_at&&new Date(assignmentDraft.ends_at)<=new Date(assignmentDraft.starts_at)){setError("موعد النهاية يجب أن يكون بعد موعد البداية.");return;}
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("classroom_exam_assignments").insert({
      classroom_id:assignmentDraft.classroom_id,exam_set_id:assignmentDraft.exam_set_id,
      starts_at:assignmentDraft.starts_at?new Date(assignmentDraft.starts_at).toISOString():null,
      ends_at:assignmentDraft.ends_at?new Date(assignmentDraft.ends_at).toISOString():null,
      assigned_by:session.user.id
    });
    if(error)setError(error.code==="23505"?"هذا الاختبار موزع مسبقاً على الفصل.":error.message);
    else{setNotice("تم تسجيل توزيع الاختبار ومواعيده.");setAssignmentDraft({...assignmentDraft,exam_set_id:"",starts_at:"",ends_at:""});await loadWorkspace();}
    setBusy(false);
  }
  async function removeClassroomAssignment(id){
    if(!isStaff||!window.confirm("إلغاء توزيع الاختبار على هذا الفصل؟"))return;
    const {error}=await supabase.from("classroom_exam_assignments").delete().eq("id",id);
    if(error)setError(error.message);else{setNotice("تم إلغاء التوزيع.");await loadWorkspace();}
  }

  async function createBalancedExam(){
    if(!isStaff)return;
    const counts={easy:Number(balancedConfig.easy)||0,medium:Number(balancedConfig.medium)||0,hard:Number(balancedConfig.hard)||0};
    const target=counts.easy+counts.medium+counts.hard;
    if(target<1||target>200){setError("حدد من 1 إلى 200 سؤالاً في مجموع المستويات.");return;}
    if(Object.values(counts).some(n=>n<0||!Number.isInteger(n))){setError("أعداد الأسئلة يجب أن تكون أعداداً صحيحة غير سالبة.");return;}
    const eligible=questions.filter(q=>q.status==="published"&&(!balancedConfig.criterion_id||q.criterion_id===balancedConfig.criterion_id));
    const picked=[];
    const shortages=[];
    for(const level of ["easy","medium","hard"]){
      const pool=eligible.filter(q=>q.difficulty===level&&!picked.some(p=>p.id===q.id));
      for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
      const take=pool.slice(0,counts[level]);picked.push(...take);
      if(take.length<counts[level])shortages.push(`${level==="easy"?"سهل":level==="medium"?"متوسط":"متقدم"}: المطلوب ${counts[level]} والمتاح ${take.length}`);
    }
    if(shortages.length){setError("لا يمكن بناء الاختبار بالتوزيع المطلوب. "+shortages.join("؛ "));return;}
    // Shuffle the final selection so difficulty blocks are not predictable.
    for(let i=picked.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[picked[i],picked[j]]=[picked[j],picked[i]];}
    setBusy(true);setError("");setNotice("");
    const payload={...examDraft,course_id:examDraft.course_id||null,duration_minutes:Number(examDraft.duration_minutes),question_count:target,is_published:false,created_by:session.user.id};
    const {data,error}=await supabase.from("exam_sets").insert(payload).select("id").single();
    if(error){setError(error.message);setBusy(false);return;}
    const links=picked.map((q,i)=>({exam_set_id:data.id,question_id:q.id,sort_order:i+1}));
    const {error:linkError}=await supabase.from("exam_set_questions").insert(links);
    if(linkError){
      await supabase.from("exam_sets").delete().eq("id",data.id);
      setError("تعذر إضافة الأسئلة؛ تمت محاولة حذف الاختبار غير المكتمل. "+linkError.message);
    }else{
      setNotice(`تم إنشاء اختبار متوازن من ${picked.length} سؤالاً كمسودة غير منشورة، بترتيب عشوائي.`);
      setActiveExamId(data.id);
      setExamDraft({title:"",description:"",course_id:"",duration_minutes:60,question_count:20,is_published:false});
      await loadWorkspace();
    }
    setBusy(false);
  }

  async function createExam(e){
    e.preventDefault();if(!isStaff)return;
    setBusy(true);setError("");setNotice("");
    const payload={...examDraft,course_id:examDraft.course_id||null,duration_minutes:Number(examDraft.duration_minutes),question_count:Number(examDraft.question_count),is_published:false,created_by:session.user.id};
    const {data,error}=await supabase.from("exam_sets").insert(payload).select("id").single();
    if(error)setError(error.message);else{setNotice("تم إنشاء الاختبار كمسودة. أضف الأسئلة قبل نشره.");setActiveExamId(data.id);setExamDraft({title:"",description:"",course_id:"",duration_minutes:60,question_count:20,is_published:false});await loadWorkspace();}
    setBusy(false);
  }
  async function addQuestionToExam(questionId){
    if(!activeExamId||!isStaff)return;
    const exists=examLinks.some(x=>x.exam_set_id===activeExamId&&x.question_id===questionId);
    if(exists){setError("السؤال موجود بالفعل في هذا الاختبار.");return;}
    const nextOrder=examLinks.filter(x=>x.exam_set_id===activeExamId).length+1;
    const {error}=await supabase.from("exam_set_questions").insert({exam_set_id:activeExamId,question_id:questionId,sort_order:nextOrder});
    if(error)setError(error.message);else{setNotice("تمت إضافة السؤال إلى الاختبار.");await loadWorkspace();}
  }
  async function removeQuestionFromExam(linkId){
    if(!isStaff)return;
    const {error}=await supabase.from("exam_set_questions").delete().eq("id",linkId);
    if(error)setError(error.message);else{setNotice("تم حذف السؤال من الاختبار.");await loadWorkspace();}
  }
  async function toggleExam(exam){
    if(!isStaff)return;
    const count=examLinks.filter(x=>x.exam_set_id===exam.id).length;
    if(!exam.is_published&&count===0){setError("أضف سؤالاً واحداً على الأقل قبل النشر.");return;}
    const {error}=await supabase.from("exam_sets").update({is_published:!exam.is_published}).eq("id",exam.id);
    if(error)setError(error.message);else{setNotice("تم تحديث حالة الاختبار.");await loadWorkspace();}
  }

  async function saveCourse(e){
    e.preventDefault(); if(!isStaff)return;
    setBusy(true);setError("");setNotice("");
    const payload={...courseDraft,specialty_id:courseDraft.specialty_id||null};
    const {error}=await supabase.from("courses").insert(payload);
    if(error)setError(error.message);else{setNotice("تم إنشاء المقرر.");setCourseDraft({title:"",code:"",description:"",specialty_id:"",access_level:"free",is_published:false});await loadWorkspace();}
    setBusy(false);
  }
  async function saveUnit(e){
    e.preventDefault(); if(!isStaff)return;
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("course_units").insert({...unitDraft,sort_order:Number(unitDraft.sort_order)||1});
    if(error)setError(error.message);else{setNotice("تمت إضافة الوحدة.");setUnitDraft({course_id:"",title:"",sort_order:1,is_published:false});await loadWorkspace();}
    setBusy(false);
  }
  async function toggleCourse(c){
    if(!isStaff)return;
    const {error}=await supabase.from("courses").update({is_published:!c.is_published}).eq("id",c.id);
    if(error)setError(error.message);else{setNotice("تم تحديث نشر المقرر.");await loadWorkspace();}
  }

  async function saveCriterion(e){
    e.preventDefault(); if(!isStaff)return;
    setBusy(true);setError("");setNotice("");
    const payload={...criterionDraft,sort_order:Number(criterionDraft.sort_order)||0};
    const {error}=await supabase.from("criteria").insert(payload);
    if(error)setError(error.message);else{setNotice("تمت إضافة المعيار.");setCriterionDraft({code:"",title:"",description:"",sort_order:0,is_active:true});await loadWorkspace();}
    setBusy(false);
  }
  async function toggleCriterion(c){
    if(!isStaff)return;
    const {error}=await supabase.from("criteria").update({is_active:!c.is_active}).eq("id",c.id);
    if(error)setError(error.message);else{setNotice("تم تحديث حالة المعيار.");await loadWorkspace();}
  }
  async function saveProgram(e){
    e.preventDefault(); if(!isOwner)return;
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("specialties").insert(programDraft);
    if(error)setError(error.message);else{setNotice("تمت إضافة التخصص.");setProgramDraft({name:"",code:"",description:""});await loadWorkspace();}
    setBusy(false);
  }

  const myCriterionPerformance=useMemo(()=>{
    if(!session?.user?.id)return [];
    const mine=attempts.filter(a=>a.user_id===session.user.id);
    const grouped=new Map();
    mine.forEach(a=>{
      const q=questions.find(x=>x.id===a.question_id);
      if(!q?.criterion_id)return;
      const v=grouped.get(q.criterion_id)||{total:0,correct:0};
      v.total++;if(a.is_correct)v.correct++;grouped.set(q.criterion_id,v);
    });
    return [...grouped.entries()].map(([id,v])=>({
      id,criterion:criteria.find(c=>c.id===id),
      total:v.total,correct:v.correct,rate:Math.round(v.correct/v.total*100)
    })).filter(x=>x.criterion).sort((a,b)=>a.rate-b.rate);
  },[attempts,questions,criteria,session?.user?.id]);

  const myAcademicProfile=useMemo(()=>{
    const mine=attempts.filter(a=>a.user_id===session?.user?.id);
    const correct=mine.filter(a=>a.is_correct).length;
    const byCriterion=new Map();
    mine.forEach(a=>{
      const q=questions.find(x=>x.id===a.question_id);
      if(!q?.criterion_id)return;
      const v=byCriterion.get(q.criterion_id)||{total:0,correct:0};
      v.total++;if(a.is_correct)v.correct++;byCriterion.set(q.criterion_id,v);
    });
    const criteriaRows=[...byCriterion.entries()].map(([id,v])=>({
      id,criterion:criteria.find(c=>c.id===id),total:v.total,correct:v.correct,
      rate:Math.round(v.correct/v.total*100)
    })).filter(x=>x.criterion).sort((a,b)=>a.rate-b.rate);
    const daily=new Map();
    mine.forEach(a=>{
      const day=(a.created_at||"").slice(0,10);if(!day)return;
      const v=daily.get(day)||{total:0,correct:0};v.total++;if(a.is_correct)v.correct++;daily.set(day,v);
    });
    const history=[...daily.entries()].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,10);
    return {total:mine.length,correct,wrong:mine.length-correct,rate:mine.length?Math.round(correct/mine.length*100):0,criteriaRows,history};
  },[attempts,questions,criteria,session?.user?.id]);

  async function issueCertificate(attemptId){
    if(!isStaff)return;
    setCertificateBusy(true);setError("");setNotice("");
    const {data,error}=await supabase.rpc("issue_exam_certificate",{p_attempt_id:attemptId,p_min_score_percent:Number(certificateMinScore)});
    if(error)setError(error.message);
    else{setNotice("تم إصدار الشهادة بنجاح.");await loadWorkspace();}
    setCertificateBusy(false);
  }
  async function revokeCertificate(certificateId){
    if(!isStaff||!window.confirm("تأكيد إلغاء هذه الشهادة؟"))return;
    setCertificateBusy(true);setError("");setNotice("");
    const reason=window.prompt("سبب الإلغاء:")||"إلغاء إداري";
    const {error}=await supabase.rpc("revoke_exam_certificate",{p_certificate_id:certificateId,p_reason:reason});
    if(error)setError(error.message);else{setNotice("تم إلغاء الشهادة.");await loadWorkspace();}
    setCertificateBusy(false);
  }
  async function verifyCertificate(e){
    e.preventDefault();setCertificateBusy(true);setError("");setVerifyResult(null);
    const {data,error}=await supabase.rpc("verify_exam_certificate",{p_certificate_code:verifyCode.trim()});
    if(error)setError(error.message);else setVerifyResult(typeof data==="string"?JSON.parse(data):data);
    setCertificateBusy(false);
  }
  function printCertificate(c){
    const esc=v=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    const win=window.open("","_blank","width=1000,height=750");
    if(!win){setError("تعذر فتح نافذة الشهادة. اسمح بالنوافذ المنبثقة ثم أعد المحاولة.");return;}
    const learner=users.find(u=>u.id===c.user_id)?.display_name||profile?.display_name||"المتعلم";
    const exam=exams.find(x=>x.id===c.exam_set_id)?.title||"اختبار مِعيار";
    win.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>شهادة ${esc(c.certificate_code)}</title><style>@page{size:A4 landscape;margin:12mm}body{font-family:Arial,sans-serif;background:#f5f8f5;color:#20372c;margin:0}.certificate{border:9px double #6d9b7e;padding:42px 55px;text-align:center;min-height:470px;background:white}.brand{font-size:18px;letter-spacing:2px;color:#527a63}.title{font-size:42px;margin:28px 0 12px;color:#315b46}.name{font-size:34px;font-weight:bold;margin:28px}.desc{font-size:19px;line-height:2}.score{font-size:18px;margin:20px}.code{font-size:13px;color:#62766a;margin-top:30px}.seal{margin:26px auto;border-top:1px solid #b9c9bd;width:260px;padding-top:12px;color:#62766a}</style></head><body><main class="certificate"><div class="brand">مِعيار · MI3YAR</div><h1 class="title">شهادة اجتياز</h1><p class="desc">تشهد منصة مِعيار بأن</p><div class="name">${esc(learner)}</div><p class="desc">قد اجتاز اختبار <b>${esc(exam)}</b> بنجاح</p><div class="score">النتيجة: ${Number(c.score)}/${Number(c.total_questions)} · النسبة: ${Number(c.score_percent)}%</div><div class="seal">تاريخ الإصدار: ${new Date(c.issued_at).toLocaleDateString("ar-SA")}</div><div class="code">رقم الشهادة: ${esc(c.certificate_code)} · للتحقق: أدخل الرقم في صفحة الشهادات بمنصة مِعيار</div></main><script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  }

  function printMyAcademicReport(){
    const p=myAcademicProfile;
    const esc=v=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
    const win=window.open("","_blank","width=900,height=750");
    if(!win){setError("تعذر فتح نافذة التقرير. اسمح بالنوافذ المنبثقة ثم أعد المحاولة.");return;}
    const rows=p.criteriaRows.map(r=>`<tr><td>${esc(r.criterion.code)} — ${esc(r.criterion.title)}</td><td>${r.total}</td><td>${r.correct}</td><td>${r.rate}%</td><td>${r.rate<50?"أولوية مراجعة":r.rate<75?"تدريب إضافي":"استمرار ومراجعة دورية"}</td></tr>`).join("");
    const days=p.history.map(([day,v])=>`<tr><td>${esc(day)}</td><td>${v.total}</td><td>${v.correct}</td><td>${v.total?Math.round(v.correct/v.total*100):0}%</td></tr>`).join("");
    win.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>الملف الأكاديمي - مِعيار</title><style>body{font-family:Arial,sans-serif;margin:36px;color:#1e3026}h1{font-size:24px}h2{font-size:17px;margin-top:28px}.stats{display:flex;gap:12px;flex-wrap:wrap}.stats div{padding:12px;border:1px solid #d9e4dc;border-radius:8px;min-width:120px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #dce4de;padding:9px;text-align:right;font-size:13px}.note{margin-top:28px;color:#64736a;font-size:12px}@media print{button{display:none}}</style></head><body><h1>الملف الأكاديمي للمتعلم – مِعيار</h1><p>المتعلم: ${esc(profile?.display_name||session?.user?.email||"المتعلم")}</p><p>تاريخ التقرير: ${new Date().toLocaleDateString("ar-SA")}</p><div class="stats"><div>إجمالي المحاولات<br><b>${p.total}</b></div><div>إجابات صحيحة<br><b>${p.correct}</b></div><div>إجابات خاطئة<br><b>${p.wrong}</b></div><div>نسبة الصحة<br><b>${p.rate}%</b></div></div><h2>مستوى الأداء حسب المعيار</h2><table><thead><tr><th>المعيار</th><th>المحاولات</th><th>الصحيحة</th><th>النسبة</th><th>مؤشر المتابعة</th></tr></thead><tbody>${rows||'<tr><td colspan="5">لا توجد بيانات معيارية بعد.</td></tr>'}</tbody></table><h2>النشاط الأخير</h2><table><thead><tr><th>التاريخ</th><th>المحاولات</th><th>الصحيحة</th><th>النسبة</th></tr></thead><tbody>${days||'<tr><td colspan="4">لا توجد محاولات مسجلة.</td></tr>'}</tbody></table><p class="note">هذا تقرير متابعة تدريبي مبني على المحاولات المسجلة في مِعيار، وليس شهادة أكاديمية رسمية أو حكماً نهائياً على مستوى المتعلم.</p><script>window.onload=()=>window.print()</script></body></html>`);
    win.document.close();
  }

  async function startRemedialQuiz(criterionId){
    return startQuiz(criterionId);
  }

  async function startQuiz(criterionId = null){
    if(!session?.user?.id){setError("سجّل الدخول أولاً لبدء التدريب.");return;}
    setQuizLoading(true);setError("");setNotice("");
    const {data,error}=await supabase.rpc("start_practice_quiz",{
      p_criterion_id:criterionId,
      p_limit:10
    });
    if(error){
      setError(error.message.includes("function")?
        "تحديث التدريب الآمن غير مطبق على قاعدة البيانات بعد. يلزم تطبيق ترحيل المرحلة 33 أولاً.":
        error.message);
      setQuizLoading(false);return;
    }
    const payload=typeof data==="string"?JSON.parse(data):data;
    const items=payload?.questions;
    if(!Array.isArray(items)||!items.length){
      setError("لا توجد أسئلة منشورة متاحة لهذا التدريب حالياً.");
      setQuizLoading(false);return;
    }
    setQuizItems(items);setQuizIndex(0);setQuizChoice("");setQuizFeedback(null);
    setQuizDone(false);setQuizScore(0);
    if(criterionId){
      setNotice(`بدأ التدريب العلاجي في معيار ${criteria.find(c=>c.id===criterionId)?.title||""}.`);
    }
    setQuizLoading(false);
  }

  async function submitQuizAnswer(){
    const q=quizItems[quizIndex];
    if(!q||!quizChoice||quizFeedback||!session?.user?.id)return;
    setQuizLoading(true);setError("");
    const {data,error}=await supabase.rpc("submit_practice_answer",{
      p_question_id:q.id,
      p_selected_option:quizChoice
    });
    if(error){
      setError(error.message);
      setQuizLoading(false);return;
    }
    const result=typeof data==="string"?JSON.parse(data):data;
    if(!result||typeof result.is_correct!=="boolean"){
      setError("لم تصل نتيجة تصحيح صالحة من الخادم. لم يتم اعتماد الإجابة محلياً.");
      setQuizLoading(false);return;
    }
    setQuizItems(items=>items.map((item,index)=>index===quizIndex
      ? {...item,correct_option:result.correct_option}
      : item));
    setQuizFeedback({
      correct:result.is_correct,
      explanation:result.explanation_correct,
      feedback:result.selected_feedback,
      correct_option:result.correct_option
    });
    if(result.is_correct)setQuizScore(v=>v+1);
    setQuizLoading(false);
  }

  function nextQuizQuestion(){
    if(quizIndex+1>=quizItems.length){setQuizDone(true);return;}
    setQuizIndex(v=>v+1);setQuizChoice("");setQuizFeedback(null);
  }

  async function saveDraftEdits(e){
    e.preventDefault(); if(!editingDraft||!isStaff)return;
    setBusy(true);setError("");setNotice("");
    const payload={...editingDraft,correct_option:String(editingDraft.correct_option).toUpperCase()};
    delete payload.id;delete payload.source_id;delete payload.created_by;delete payload.review_status;
    delete payload.reviewer_id;delete payload.reviewed_at;delete payload.review_notes;delete payload.created_at;
    const {error}=await supabase.from("question_drafts").update(payload).eq("id",editingDraft.id).eq("review_status","pending");
    if(error)setError(error.message);else{setNotice("تم حفظ تعديلات المسودة.");setEditingDraft(null);await loadWorkspace();}
    setBusy(false);
  }
  async function approveDraft(id){
    if(!isStaff)return;
    if(!window.confirm("اعتماد هذه المسودة ونقلها إلى بنك الأسئلة كمسودة غير منشورة؟"))return;
    setBusy(true);setError("");setNotice("");
    const {data,error}=await supabase.rpc("approve_question_draft",{p_draft_id:id,p_review_notes:reviewNotes||null});
    if(error)setError(error.message);else{setNotice("تم اعتماد السؤال ونقله إلى بنك الأسئلة كمسودة غير منشورة. يمكنك نشره لاحقاً من بنك الأسئلة.");setReviewNotes("");await loadWorkspace();}
    setBusy(false);
  }
  async function rejectDraft(id){
    if(!isStaff)return;
    const note=reviewNotes.trim();
    if(!note){setError("اكتب سبب الرفض قبل رفض المسودة.");return;}
    setBusy(true);setError("");setNotice("");
    const {error}=await supabase.from("question_drafts").update({review_status:"rejected",reviewer_id:session.user.id,reviewed_at:new Date().toISOString(),review_notes:note}).eq("id",id).eq("review_status","pending");
    if(error)setError(error.message);else{setNotice("تم رفض المسودة وتسجيل السبب.");setReviewNotes("");await loadWorkspace();}
    setBusy(false);
  }

  async function openQuestionFactory(source){
    if(!isStaff){setError("هذه الخاصية لفريق الإدارة.");return;}
    if(!source.extracted_text){setError("استخرج نص المصدر أولاً ثم راجعه.");return;}
    setFactorySource(source);setAiJson("");setFactoryQuality([]);
    const excerpt=source.extracted_text.slice(0,18000);
    const prompt=`أنت مساعد إعداد أسئلة للرخصة المهنية. أنشئ أسئلة اختيار من متعدد اعتماداً على النص التالي فقط. لا تخترع حقائق أو أرقام صفحات. لكل سؤال أربعة خيارات A-D وإجابة واحدة صحيحة، تفسير للإجابة الصحيحة، وتعليل لكل خيار. لا تكرر الأفكار. إذا كان الدليل غير كافٍ فلا تنشئ السؤال. أخرج JSON صالحاً فقط بالشكل التالي: {"questions":[{"question_text":"","option_a":"","option_b":"","option_c":"","option_d":"","correct_option":"A","explanation_correct":"","feedback_a":"","feedback_b":"","feedback_c":"","feedback_d":"","source_page":"","source_excerpt":"","difficulty":"medium"}]}. اجعل review_status دائماً pending. اسم المصدر: ${source.title}. النص المستخرج (قد يكون مقتطعاً عند 18000 حرف):\n\n${excerpt}`;
    setFactoryPrompt(prompt);setPage("questionFactory");
  }
  async function copyFactoryPrompt(){
    try{await navigator.clipboard.writeText(factoryPrompt);setNotice("تم نسخ تعليمات التوليد والنص المصدر. الصقها في أداة الذكاء الاصطناعي التي تختارها.");}
    catch{setError("تعذر النسخ التلقائي. حدد نص التعليمات وانسخه يدوياً.");}
  }
  function validateGeneratedDrafts(){
    if(!factorySource||!isStaff)return;
    let parsed;
    try{parsed=JSON.parse(aiJson);}catch{setError("صيغة JSON غير صحيحة. اطلب من أداة الذكاء الاصطناعي إخراج JSON صالحاً فقط.");return;}
    const items=Array.isArray(parsed)?parsed:parsed.questions;
    if(!Array.isArray(items)||!items.length){setError("لم نعثر على قائمة questions في JSON.");return;}
    if(items.length>100){setError("الحد الأقصى 100 سؤال في الدفعة الواحدة.");return;}
    const required=["question_text","option_a","option_b","option_c","option_d","correct_option","explanation_correct","feedback_a","feedback_b","feedback_c","feedback_d","source_excerpt"];
    const sourceText=normalizeQuestionText(factorySource.extracted_text||"");
    const seen=new Set();
    const existing=new Set([...questions,...questionDrafts].map(q=>normalizeQuestionText(q.question_text)));
    const report=items.map((q,i)=>{
      const errors=[],warnings=[];
      required.forEach(k=>{if(!String(q?.[k]??"").trim())errors.push(`الحقل ${k} مفقود`);});
      const correct=String(q?.correct_option||"").toUpperCase();
      if(!["A","B","C","D"].includes(correct))errors.push("الإجابة الصحيحة ليست A/B/C/D");
      if(!["easy","medium","hard"].includes(q?.difficulty||"medium"))errors.push("مستوى الصعوبة غير صالح");
      const opts=["a","b","c","d"].map(k=>normalizeQuestionText(q?.[`option_${k}`]));
      if(opts.some(x=>!x))errors.push("يوجد خيار فارغ");
      if(new Set(opts).size!==opts.length)errors.push("يوجد خياران متطابقان");
      const key=normalizeQuestionText(q?.question_text);
      if(seen.has(key))errors.push("السؤال مكرر داخل دفعة التوليد");
      if(existing.has(key))errors.push("السؤال موجود مسبقاً في البنك أو المسودات المحملة");
      seen.add(key);
      const evidence=normalizeQuestionText(q?.source_excerpt);
      if(evidence&&sourceText&&!sourceText.includes(evidence))warnings.push("المقتطف المرجعي لا يطابق النص المستخرج حرفياً؛ يلزم التحقق البشري من الصفحة والمصدر قبل الاعتماد");
      if(!q?.source_page)warnings.push("رقم الصفحة غير محدد؛ تحقّق منه يدوياً");
      if(q?.source_excerpt&&evidence.length<20)warnings.push("المقتطف المرجعي قصير وقد لا يكفي لإثبات الإجابة");
      if(!q?.explanation_correct)errors.push("شرح الإجابة مفقود");
      return {number:i+1,question_text:String(q?.question_text||""),errors,warnings};
    });
    setFactoryQuality(report);
    const invalid=report.filter(r=>r.errors.length).length;
    setNotice(`اكتمل فحص ${report.length} سؤالاً: ${report.length-invalid} صالح، و${invalid} يحتاج تصحيحاً. التحذيرات تتطلب مراجعة بشرية.`);
    setError("");
  }
  async function importGeneratedDrafts(){
    if(!factorySource||!isStaff)return;
    if(!factoryQuality.length){setError("نفّذ فحص الجودة أولاً قبل الاستيراد.");return;}
    const bad=factoryQuality.filter(r=>r.errors.length);
    if(bad.length){setError(`لا يمكن الاستيراد: يوجد ${bad.length} سؤالاً به أخطاء. صحح JSON ثم أعد الفحص.`);return;}
    let parsed;
    try{parsed=JSON.parse(aiJson);}catch{setError("صيغة JSON غير صحيحة.");return;}
    const items=Array.isArray(parsed)?parsed:parsed.questions;
    setBusy(true);setError("");setNotice("");
    const rows=items.map(q=>({
      source_id:factorySource.id,created_by:session.user.id,
      question_text:String(q.question_text).trim(),
      option_a:String(q.option_a).trim(),option_b:String(q.option_b).trim(),
      option_c:String(q.option_c).trim(),option_d:String(q.option_d).trim(),
      correct_option:String(q.correct_option).toUpperCase(),
      explanation_correct:String(q.explanation_correct).trim(),
      feedback_a:String(q.feedback_a).trim(),feedback_b:String(q.feedback_b).trim(),
      feedback_c:String(q.feedback_c).trim(),feedback_d:String(q.feedback_d).trim(),
      source_page:q.source_page?String(q.source_page):null,
      source_excerpt:String(q.source_excerpt).slice(0,1000),
      difficulty:q.difficulty||"medium",review_status:"pending"
    }));
    const {error}=await supabase.from("question_drafts").insert(rows);
    if(error)setError(error.message);
    else{setNotice(`تم استيراد ${rows.length} مسودة بعد فحص الجودة. لم يتم نشر أي سؤال.`);setAiJson("");setFactoryQuality([]);await loadWorkspace();}
    setBusy(false);
  }

  async function deleteSource(s){
    if(!window.confirm("سيُحذف سجل المصدر والملف المرتبط به. هل تريد المتابعة؟"))return;
    if(s.file_name){
      const {error}=await supabase.storage.from("mi3yar-documents").remove([s.file_name]);
      if(error){setError(error.message);return;}
    }
    const {error}=await supabase.from("sources").delete().eq("id",s.id);
    if(error)setError(error.message);else{setNotice("تم حذف المصدر.");await loadWorkspace();}
  }
  async function openSource(s){
    if(!s.file_name){setError("لا يوجد ملف مرتبط بهذا المصدر.");return;}
    const {data,error}=await supabase.storage.from("mi3yar-documents").createSignedUrl(s.file_name,120);
    if(error)setError(error.message);else window.open(data.signedUrl,"_blank","noopener,noreferrer");
  }

  if(!isConfigured)return <Setup/>;
  if(!session)return <Login {...{email,setEmail,password,setPassword,signIn,busy,error}}/>;
  const title=nav.find(n=>n[0]===page)?.[1]||"لوحة التحكم";
  const learnerNavIds=["dashboard","learner","myProgress","certificates","notifications","subscriptions"];
  const visibleNav=nav.filter(([id])=>isStaff||learnerNavIds.includes(id));
  return <div className={`app-shell ${mobileSidebarOpen?"mobile-sidebar-open":""}`}>
    {mobileSidebarOpen&&<button className="sidebar-backdrop" aria-label="إغلاق القائمة" onClick={()=>setMobileSidebarOpen(false)}/>}
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">م</div><div><b>مِعيار</b><small>منصة الرخصة المهنية</small></div></div>
      <div className="side-label">مساحة الإدارة</div>
      {visibleNav.map(([id,label,Icon])=><button key={id} className={`nav-item ${page===id?"active":""}`} onClick={()=>{setPage(id);setSearch("");setMobileSidebarOpen(false);}}><Icon size={18}/>{label}{id==="notifications"&&unreadNotifications>0?<b className="nav-unread-count">{unreadNotifications}</b>:null}</button>)}
      <div className="sidebar-bottom"><div className="owner-chip"><ShieldCheck size={17}/><span>{profile?.role==="owner"?"مالك المنصة":profile?.role||"مستخدم"}</span></div><button className="logout" onClick={signOut}><LogOut size={17}/> تسجيل الخروج</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="topbar-heading"><button className="mobile-menu-toggle" aria-label="فتح القائمة" onClick={()=>setMobileSidebarOpen(true)}><Menu size={20}/></button><div><span className="eyebrow">{isStaff?"مساحة الإدارة":"مساحة المتعلم"}</span><h1>{title}</h1></div></div><div className="top-user"><span className="avatar">{(profile?.display_name||session.user.email||"م").slice(0,1)}</span><div><b>{profile?.display_name||"مستخدم مِعيار"}</b><small>{session.user.email}</small></div></div></header>
      {(notice||error)&&<div className={`alert ${error?"error":"success"}`}>{error?<AlertCircle size={18}/>:<CheckCircle2 size={18}/>} {error||notice}<button onClick={()=>{setError("");setNotice("");}}><X size={16}/></button></div>}
      {!isStaff&&<div className="alert error"><AlertCircle size={18}/> هذا الحساب لا يملك صلاحية الإدارة.</div>}
      {page==="dashboard"&&(isStaff?<><section className="welcome"><div><span className="welcome-tag">أهلاً بك في مِعيار</span><h2>إدارة المحتوى التعليمي تبدأ من هنا</h2><p>أضف الأسئلة، ارفع المصادر، وراجع جاهزية بنك التربوي العام.</p></div><div className="welcome-icon"><BookOpen size={42}/></div></section><section className="stats"><Stat icon={<CircleHelp/>} label="إجمالي الأسئلة" value={questions.length}/><Stat icon={<CheckCircle2/>} label="أسئلة منشورة" value={questions.filter(q=>q.status==="published").length}/><Stat icon={<FileText/>} label="المصادر" value={sources.length}/><Stat icon={<BookOpen/>} label="مسودات للمراجعة" value={questions.filter(q=>q.status!=="published").length}/></section><section className="panel"><div className="panel-head"><div><h3>آخر الأسئلة</h3><p>مراجعة حالة بنك الأسئلة</p></div><button className="primary" onClick={()=>setPage("questions")}>فتح بنك الأسئلة</button></div><p className="muted">لم يتم إضافة أسئلة تلقائياً. أضف الأسئلة بعد مراجعة مصادرها واعتمادها.</p></section></>:<><section className="welcome learner-welcome"><div><span className="welcome-tag">مرحباً بك في مِعيار</span><h2>رحلتك المهنية تبدأ بخطوة تعلم</h2><p>تدرّب، تابع تقدمك، وراجع إنجازاتك من مكان واحد.</p><div className="learner-home-actions"><button className="primary" onClick={()=>setPage("learner")}>ابدأ التعلم والاختبارات</button><button className="secondary" onClick={()=>setPage("myProgress")}>عرض تقدمي</button></div></div><div className="welcome-icon"><GraduationCap size={44}/></div></section><section className="stats"><Stat icon={<ClipboardList/>} label="محاولاتك" value={myAcademicProfile.total}/><Stat icon={<CheckCircle2/>} label="إجابات صحيحة" value={myAcademicProfile.correct}/><Stat icon={<ChartNoAxesCombined/>} label="نسبة الصحة" value={`${myAcademicProfile.rate}%`}/><Stat icon={<Award/>} label="شهاداتك" value={certificates.filter(c=>c.user_id===session.user.id&&c.status==="issued").length}/></section><section className="panel"><div className="panel-head"><div><h3>اختصاراتك</h3><p>تابع رحلتك التعليمية بسرعة.</p></div></div><div className="learner-shortcuts"><button onClick={()=>setPage("learner")}><GraduationCap/><b>الاختبارات والتدريب</b><span>تدرب على الأسئلة وتلقّ التغذية الراجعة</span></button><button onClick={()=>setPage("myProgress")}><ChartNoAxesCombined/><b>ملفي الأكاديمي</b><span>راجع تقدمك وأداءك حسب المعايير</span></button><button onClick={()=>setPage("certificates")}><Award/><b>الشهادات والإنجازات</b><span>اعرض شهادات الاجتياز وتحقق منها</span></button><button onClick={()=>setPage("notifications")}><Bell/><b>الإشعارات</b><span>{unreadNotifications} إشعار غير مقروء</span></button></div></section></>)}
      {page==="certificates"&&<section className="panel"><div className="panel-head"><div><h3>الشهادات والإنجازات</h3><p>شهادات اجتياز الاختبارات، مع رقم تحقق مستقل وإمكانية الطباعة.</p></div><button className="secondary" onClick={loadWorkspace}>تحديث</button></div>
        {isStaff&&<section className="inline-admin-form"><h4>إصدار شهادة اجتياز</h4><p className="muted">اختر محاولة مكتملة، وحدد الحد الأدنى لنسبة النجاح. يجب أن تكون النتيجة مستوفية للحد المحدد.</p><label>الحد الأدنى للنجاح %<input type="number" min="1" max="100" value={certificateMinScore} onChange={e=>setCertificateMinScore(e.target.value)}/></label><div className="table-wrap"><table><thead><tr><th>المتعلم</th><th>الاختبار</th><th>النتيجة</th><th>النسبة</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{timedAttempts.filter(a=>a.submitted_at&&Number(a.total_questions)>0).slice(0,100).map(a=>{const pct=Math.round(Number(a.score)/Number(a.total_questions)*100);const existing=certificates.find(c=>c.exam_attempt_id===a.id);return <tr key={a.id}><td>{users.find(u=>u.id===a.user_id)?.display_name||"متعلم"}</td><td>{exams.find(x=>x.id===a.exam_set_id)?.title||"اختبار"}</td><td>{a.score}/{a.total_questions}</td><td>{pct}%</td><td>{existing?(existing.status==="issued"?"صدرت شهادة":"ملغاة"):pct>=Number(certificateMinScore)?"مؤهل":"لم يجتز الحد"}</td><td>{existing?existing.status==="issued"?<button className="text-action" onClick={()=>printCertificate(existing)}>طباعة</button>:"—":pct>=Number(certificateMinScore)?<button className="text-action" disabled={certificateBusy} onClick={()=>issueCertificate(a.id)}>إصدار الشهادة</button>:"—"}</td></tr>})}{!timedAttempts.some(a=>a.submitted_at)&&<tr><td colSpan="6" className="empty">لا توجد محاولات مكتملة لإصدار الشهادات.</td></tr>}</tbody></table></div></section>}
        <h4>{isStaff?"سجل الشهادات":"شهاداتي"}</h4><div className="certificate-grid">{certificates.filter(c=>isStaff||c.user_id===session.user.id).map(c=><article className="certificate-card" key={c.id}><div className="certificate-mark"><Award size={28}/></div><b>{exams.find(x=>x.id===c.exam_set_id)?.title||"شهادة اجتياز"}</b><p>رقم الشهادة: {c.certificate_code}</p><p>{Number(c.score_percent)}% · {new Date(c.issued_at).toLocaleDateString("ar-SA")}</p><span className={c.status==="issued"?"certificate-valid":"certificate-revoked"}>{c.status==="issued"?"سارية":"ملغاة"}</span><div className="actions">{c.status==="issued"&&<button className="secondary" onClick={()=>printCertificate(c)}>طباعة / حفظ PDF</button>}{isStaff&&c.status==="issued"&&<button className="text-action" disabled={certificateBusy} onClick={()=>revokeCertificate(c.id)}>إلغاء</button>}</div></article>)}{!certificates.some(c=>isStaff||c.user_id===session.user.id)&&<p className="empty">لا توجد شهادات صادرة حتى الآن.</p>}</div>
        <section className="inline-admin-form certificate-verify"><h4>التحقق من شهادة</h4><p className="muted">أدخل رقم الشهادة للتحقق من صحتها وحالتها.</p><form onSubmit={verifyCertificate}><label>رقم الشهادة<input required value={verifyCode} onChange={e=>setVerifyCode(e.target.value)} placeholder="MYR-2027-0000001"/></label><button className="primary" disabled={certificateBusy||!verifyCode.trim()}>تحقق</button></form>
          {verifyResult&&<div className="alert info">{verifyResult.valid?`الشهادة صحيحة وسارية · ${verifyResult.learner_name||"المتعلم"} · ${verifyResult.exam_title||"اختبار"} · ${verifyResult.score_percent}%`:`لم يتم العثور على شهادة سارية بهذا الرقم.`}</div>}
        </section>
      </section>}
      {page==="myProgress"&&<section className="panel"><div className="panel-head"><div><h3>ملفي الأكاديمي</h3><p>ملخص محاولاتك وتقدمك في المعايير التعليمية والتدريبات.</p></div><button className="primary" onClick={printMyAcademicReport}><FileText size={16}/> طباعة / حفظ PDF</button></div>
        <div className="stats analytics-stats"><Stat icon={<ClipboardList/>} label="إجمالي المحاولات" value={myAcademicProfile.total}/><Stat icon={<CheckCircle2/>} label="إجابات صحيحة" value={myAcademicProfile.correct}/><Stat icon={<AlertCircle/>} label="إجابات تحتاج مراجعة" value={myAcademicProfile.wrong}/><Stat icon={<ChartNoAxesCombined/>} label="نسبة الصحة" value={`${myAcademicProfile.rate}%`}/></div>
        <h4>مستوى الإتقان حسب المعيار</h4><div className="table-wrap"><table><thead><tr><th>المعيار</th><th>المحاولات</th><th>الصحيحة</th><th>نسبة الصحة</th><th>المتابعة المقترحة</th></tr></thead><tbody>{myAcademicProfile.criteriaRows.map(r=><tr key={r.id}><td>{r.criterion.code} — {r.criterion.title}</td><td>{r.total}</td><td>{r.correct}</td><td>{r.rate}%</td><td>{r.rate<50?"مراجعة مركزة":r.rate<75?"تدريب إضافي":"استمرار ومراجعة دورية"}</td></tr>)}{!myAcademicProfile.criteriaRows.length&&<tr><td colSpan="5" className="empty">لم تسجل محاولات على أسئلة مرتبطة بمعايير بعد.</td></tr>}</tbody></table></div>
        <h4>النشاط الأخير</h4><div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>المحاولات</th><th>الصحيحة</th><th>النسبة</th></tr></thead><tbody>{myAcademicProfile.history.map(([day,v])=><tr key={day}><td>{day}</td><td>{v.total}</td><td>{v.correct}</td><td>{Math.round(v.correct/v.total*100)}%</td></tr>)}{!myAcademicProfile.history.length&&<tr><td colSpan="4" className="empty">لا يوجد نشاط مسجل حتى الآن.</td></tr>}</tbody></table></div>
        <div className="alert info">هذا الملف تقرير متابعة تدريبي مبني على محاولاتك المسجلة فقط، ولا يمثل شهادة أكاديمية رسمية. قد لا تظهر المحاولات القديمة إذا تجاوزت حدود تحميل البيانات.</div>
      </section>}
      {page==="learner"&&<section className="panel learner-panel">
        {liveExamAttemptId&&!liveExamResult&&<div className="live-exam">
          <div className="live-exam-head"><div><h3>{liveExam?.title||"اختبار"}</h3><p>السؤال {liveExamIndex+1} من {liveExamQuestions.length}</p></div><div className={`exam-clock ${liveExamTimeLeft<60?"urgent":""}`}>⏱ {formatClock(liveExamTimeLeft)}</div></div>
          <div className="progress-track"><span style={{width:`${((liveExamIndex+1)/Math.max(1,liveExamQuestions.length))*100}%`}}/></div>
          <div className="exam-question-nav">{liveExamQuestions.map((q,i)=><button key={q.id} className={`${i===liveExamIndex?"current":""} ${liveExamSaved[q.id]?"answered":""}`} onClick={()=>goLiveExamQuestion(i)} disabled={liveExamBusy}>{i+1}</button>)}</div>
          {liveExamQuestions[liveExamIndex]&&<><h3 className="quiz-question">{liveExamQuestions[liveExamIndex].question_text}</h3><div className="quiz-options">{["A","B","C","D"].map(k=><button key={k} className={`quiz-option ${liveExamChoice===k?"chosen":""}`} onClick={()=>setLiveExamChoice(k)}><b>{k}</b><span>{liveExamQuestions[liveExamIndex][`option_${k.toLowerCase()}`]}</span></button>)}</div>
          <div className="live-exam-actions"><span>المحفوظ: {Object.keys(liveExamSaved).length} من {liveExamQuestions.length}. لن تظهر الإجابات الصحيحة إلا بعد التسليم.</span><div className="exam-nav-actions"><button className="secondary" disabled={liveExamIndex===0||liveExamBusy} onClick={()=>goLiveExamQuestion(liveExamIndex-1)}>السابق</button><button className="primary" disabled={!liveExamChoice||liveExamBusy} onClick={saveLiveExamAnswer}>{liveExamBusy?"جارٍ الحفظ...":liveExamIndex+1===liveExamQuestions.length?"حفظ وتسليم الاختبار":"حفظ والانتقال للسؤال التالي"}</button></div></div></>}
        </div>}
        {liveExamResult&&<div className="quiz-result"><CheckCircle2 size={42}/><h3>نتيجة الاختبار: {liveExam?.title}</h3><strong>{liveExamResult.score} / {liveExamResult.total}</strong><p>النسبة: {liveExamResult.percentage}%</p><div className="exam-result-review">{(liveExamResult.answers||[]).map((a,i)=><div key={a.question_id}><b>السؤال {i+1}: {a.is_correct?"صحيح":"غير صحيح أو لم تتم الإجابة"}</b><p>{a.question_text}</p><p>الإجابة الصحيحة: {a.correct_option}</p><small>{a.explanation_correct}</small></div>)}</div><button className="primary" onClick={()=>{setLiveExam(null);setLiveExamQuestions([]);setLiveExamAttemptId(null);setLiveExamResult(null);setLiveExamIndex(0);setLiveExamSaved({});}}>العودة للاختبارات</button></div>}
        {!liveExamAttemptId&&!liveExamResult&&<div className="published-exams"><h3>اختبارات الفصول المخصصة لك</h3>
          {myClassAssignments.map(a=>{
            const ex=exams.find(e=>e.id===a.exam_set_id);
            const now=Date.now(),starts=a.starts_at?new Date(a.starts_at).getTime():null,ends=a.ends_at?new Date(a.ends_at).getTime():null;
            const unavailable=(starts&&now<starts)||(ends&&now>ends);
            return ex?<article className="published-exam-card" key={a.id}><div><b>{ex.title}</b><p>{classrooms.find(c=>c.id===a.classroom_id)?.name||"فصل"} · {ex.duration_minutes} دقيقة</p><small>{starts?`يبدأ: ${new Date(starts).toLocaleString("ar")}`:"متاح دون موعد بداية"} · {ends?`ينتهي: ${new Date(ends).toLocaleString("ar")}`:"دون موعد نهاية"}</small></div><button className="primary" disabled={!ex.is_published||unavailable||liveExamBusy} onClick={()=>startLiveExam(ex)}>{!ex.is_published?"غير منشور":starts&&now<starts?"لم يبدأ بعد":ends&&now>ends?"انتهى الموعد":"ابدأ الاختبار"}</button></article>:null;
          })}
          {!myClassAssignments.length&&<p className="muted">لا توجد اختبارات موزعة على فصولك حالياً.</p>}
        </div>}
        {!liveExamAttemptId&&!liveExamResult&&<div className="published-exams"><h3>الاختبارات المتاحة</h3>{exams.filter(e=>e.is_published).map(e=><article className="published-exam-card" key={e.id}><div><b>{e.title}</b><p>{e.description||"اختبار تدريبي"} · {e.duration_minutes} دقيقة · {examLinks.filter(x=>x.exam_set_id===e.id).length} سؤال</p></div><button className="primary" disabled={liveExamBusy} onClick={()=>startLiveExam(e)}>{liveExamBusy?"جارٍ التحضير...":"ابدأ الاختبار"}</button></article>)}{!exams.some(e=>e.is_published)&&<p className="muted">لا توجد اختبارات منشورة حالياً.</p>}</div>}
        {!liveExamAttemptId&&!liveExamResult&&<section className="remedial-panel"><div className="panel-head"><div><h3>خطة المراجعة الشخصية</h3><p>اقتراحات تدريبية مبنية على محاولاتك السابقة في المعايير التي أُسندت إليها الأسئلة.</p></div></div>
          {myCriterionPerformance.length? <div className="remedial-list">{myCriterionPerformance.map(item=><article className="remedial-card" key={item.id}><div><b>{item.criterion.code} — {item.criterion.title}</b><p>{item.total} محاولة · {item.rate}% إجابات صحيحة</p><span className="muted">{item.rate<50?"أولوية مراجعة مرتفعة":item.rate<75?"يُنصح بتدريب إضافي":"استمر في تثبيت المعلومات"}</span></div><button className="secondary" disabled={remedialLoading} onClick={()=>startRemedialQuiz(item.id)}>{remedialLoading?"جارٍ التحضير...":"ابدأ تدريباً علاجياً"}</button></article>)}</div>:<p className="muted">ستظهر توصيات المراجعة بعد تسجيل محاولات على أسئلة مرتبطة بمعايير تعليمية.</p>}
        </section>}
        {!liveExamAttemptId&&!liveExamResult&&<div className="learner-divider">اختبار سريع من بنك الأسئلة</div>}

        <div className="panel-head"><div><h3>اختبارات مِعيار</h3><p>اختبر معرفتك بالأسئلة المنشورة واحصل على تغذية راجعة فورية.</p></div>{!quizItems.length&&<button className="primary" onClick={startQuiz} disabled={quizLoading}>{quizLoading?"جارٍ التحميل...":"ابدأ اختباراً من 10 أسئلة"}</button>}</div>
        {!quizItems.length&&<div className="learner-intro"><GraduationCap size={42}/><h3>ابدأ رحلة التقييم</h3><p>سيختار النظام حتى 10 أسئلة منشورة. تُحفظ محاولاتك في حسابك لتمكين متابعة تقدمك.</p></div>}
        {quizItems.length>0&&!quizDone&&(()=>{const q=quizItems[quizIndex];const options=["A","B","C","D"];return <div className="quiz-card">
          <div className="quiz-progress"><span>السؤال {quizIndex+1} من {quizItems.length}</span><span>الصحيح حتى الآن: {quizScore}</span></div>
          <div className="progress-track"><span style={{width:`${((quizIndex+1)/quizItems.length)*100}%`}}/></div>
          <h3 className="quiz-question">{q.question_text}</h3>
          <div className="quiz-options">{options.map(k=><button key={k} disabled={!!quizFeedback} className={`quiz-option ${quizChoice===k?"chosen":""} ${quizFeedback&&q.correct_option===k?"right":""} ${quizFeedback&&quizChoice===k&&!quizFeedback.correct?"wrong":""}`} onClick={()=>setQuizChoice(k)}><b>{k}</b><span>{q[`option_${k.toLowerCase()}`]}</span></button>)}</div>
          {!quizFeedback?<button className="primary" disabled={!quizChoice||quizLoading} onClick={submitQuizAnswer}>{quizLoading?"جارٍ التصحيح...":"تأكيد الإجابة"}</button>:<div className={`quiz-feedback ${quizFeedback.correct?"good":"bad"}`}><b>{quizFeedback.correct?"إجابة صحيحة":"إجابة غير صحيحة"}</b><p>{quizFeedback.explanation}</p>{quizFeedback.feedback&&<small>توضيح اختيارك: {quizFeedback.feedback}</small>}<button className="primary" onClick={nextQuizQuestion}>{quizIndex+1===quizItems.length?"عرض النتيجة":"السؤال التالي"}</button></div>}
        </div>})()}
        {quizDone&&<div className="quiz-result"><CheckCircle2 size={44}/><h3>انتهى الاختبار</h3><strong>{quizScore} / {quizItems.length}</strong><p>هذه نتيجة محاولتك الحالية. راجع التفسيرات وتابع التعلم.</p><button className="primary" onClick={startQuiz}>إعادة الاختبار</button></div>}
      </section>}
      {page==="questions"&&<section className="panel"><div className="panel-head"><div><h3>بنك الأسئلة</h3><p>إدارة الأسئلة ومراجعة حالتها قبل النشر</p></div><button className="primary" disabled={!isStaff} onClick={()=>setModal("question")}><Plus size={17}/> إضافة سؤال</button></div><Toolbar {...{search,setSearch,loadWorkspace}} placeholder="ابحث في نص السؤال..."/><div className="table-wrap"><table><thead><tr><th>السؤال</th><th>الصعوبة</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{visibleQuestions.length?visibleQuestions.map(q=><tr key={q.id}><td className="question-cell">{q.question_text}</td><td>{q.difficulty==="easy"?"سهل":q.difficulty==="hard"?"متقدم":"متوسط"}</td><td><span className={`status ${q.status}`}>{q.status==="published"?"منشور":"مسودة"}</span></td><td className="actions">{q.status!=="published"&&<button className="text-action" disabled={!isStaff} onClick={()=>publishQuestion(q.id)}>نشر</button>}<button className="danger-action" disabled={!isStaff} onClick={()=>deleteQuestion(q.id)}>حذف</button></td></tr>):<tr><td colSpan="4" className="empty">لا توجد أسئلة مطابقة.</td></tr>}</tbody></table></div></section>}
      {page==="sources"&&<section className="panel"><div className="panel-head"><div><h3>المصادر والملفات</h3><p>ملفات خاصة محفوظة في Supabase Storage</p></div><button className="primary" disabled={!isOwner} onClick={()=>setModal("source")}><Upload size={17}/> رفع مصدر</button></div><Toolbar {...{search,setSearch,loadWorkspace}} placeholder="ابحث عن مصدر..."/><div className="table-wrap"><table><thead><tr><th>اسم المصدر</th><th>الطبعة</th><th>الناشر</th><th>الملف</th><th>حالة الاستخراج</th><th>الإجراءات</th></tr></thead><tbody>{visibleSources.length?visibleSources.map(s=><tr key={s.id}><td>{s.title}</td><td>{s.edition||"—"}</td><td>{s.publisher||"—"}</td><td>{s.file_name?"مرفق":"بدون ملف"}</td><td>{({pending:"بانتظار الاستخراج",processing:"قيد الاستخراج",completed:"مكتمل",needs_review:"بانتظار المراجعة",failed:"فشل"})[s.extraction_status||"pending"]}</td><td className="actions">{s.file_name&&<><button className="text-action" onClick={()=>openSource(s)}><Eye size={15}/> عرض</button><button className="text-action" disabled={!isOwner||extractingId===s.id} onClick={()=>extractSource(s)}>{extractingId===s.id?extractProgress:"استخراج النص"}</button><button className="text-action" disabled={!isStaff||!s.extracted_text} onClick={()=>openQuestionFactory(s)}>إنشاء أسئلة</button></>}<button className="danger-action" disabled={!isOwner} onClick={()=>deleteSource(s)}><Trash2 size={15}/> حذف</button></td></tr>):<tr><td colSpan="6" className="empty">لا توجد مصادر بعد. ارفع أول ملف مرجعي.</td></tr>}</tbody></table></div><p className="muted">يدعم الرفع ملفات PDF وWord والصور والملفات النصية حتى 50 MB وفق إعداد المخزن الحالي. يمكن استخراج النص من PDF وDOCX والصور (OCR عربي/إنجليزي) بعد تطبيق ترحيل 04. استخراج النص لا ينشئ أسئلة تلقائياً؛ يجب مراجعته أولاً.</p></section>}
      {page==="review"&&<section className="panel"><div className="panel-head"><div><h3>مراجعة واعتماد الأسئلة</h3><p>راجع المحتوى والإجابة والمصدر قبل نقل السؤال إلى بنك الأسئلة.</p></div><span className="status pending">{questionDrafts.filter(d=>d.review_status==="pending").length} بانتظار المراجعة</span></div>
        {!isStaff?<div className="alert error">هذه الصفحة متاحة لفريق الإدارة فقط.</div>:<>
        {editingDraft?<form className="inline-admin-form" onSubmit={saveDraftEdits}><h4>تعديل المسودة</h4>
          <label>نص السؤال<textarea required value={editingDraft.question_text} onChange={e=>setEditingDraft({...editingDraft,question_text:e.target.value})}/></label>
          {["a","b","c","d"].map(k=><label key={k}>الخيار {k.toUpperCase()}<input required value={editingDraft[`option_${k}`]} onChange={e=>setEditingDraft({...editingDraft,[`option_${k}`]:e.target.value})}/></label>)}
          <label>الإجابة الصحيحة<select value={editingDraft.correct_option} onChange={e=>setEditingDraft({...editingDraft,correct_option:e.target.value})}>{["A","B","C","D"].map(v=><option key={v}>{v}</option>)}</select></label>
          <label>تفسير الإجابة الصحيحة<textarea required value={editingDraft.explanation_correct} onChange={e=>setEditingDraft({...editingDraft,explanation_correct:e.target.value})}/></label>
          {["a","b","c","d"].map(k=><label key={`f${k}`}>تفسير الخيار {k.toUpperCase()}<textarea required value={editingDraft[`feedback_${k}`]} onChange={e=>setEditingDraft({...editingDraft,[`feedback_${k}`]:e.target.value})}/></label>)}
          <div className="field-grid"><label>رقم الصفحة<input value={editingDraft.source_page||""} onChange={e=>setEditingDraft({...editingDraft,source_page:e.target.value})}/></label><label>الصعوبة<select value={editingDraft.difficulty} onChange={e=>setEditingDraft({...editingDraft,difficulty:e.target.value})}><option value="easy">سهل</option><option value="medium">متوسط</option><option value="hard">متقدم</option></select></label></div>
          <label>المقتطف المرجعي<textarea value={editingDraft.source_excerpt||""} onChange={e=>setEditingDraft({...editingDraft,source_excerpt:e.target.value})}/></label>
          <button className="primary" disabled={busy}>حفظ التعديلات</button><button type="button" className="secondary" onClick={()=>setEditingDraft(null)}>إلغاء</button>
        </form>:null}
        <div className="review-list">{questionDrafts.filter(d=>d.review_status==="pending").map(d=><article className="review-card" key={d.id}>
          <div className="review-card-head"><span className="status pending">بانتظار المراجعة</span><small>{sources.find(s=>s.id===d.source_id)?.title||"مصدر غير معروف"}</small></div>
          <h4>{d.question_text}</h4>
          <div className="review-options">{["a","b","c","d"].map(k=><div key={k} className={d.correct_option===k.toUpperCase()?"review-correct":""}><b>{k.toUpperCase()}</b> {d[`option_${k}`]}</div>)}</div>
          <p><b>الإجابة الصحيحة:</b> {d.correct_option}</p><p><b>التفسير:</b> {d.explanation_correct}</p>
          <p><b>الصفحة:</b> {d.source_page||"غير محددة"} · <b>الصعوبة:</b> {d.difficulty}</p>
          {d.source_excerpt&&<blockquote>{d.source_excerpt}</blockquote>}
          <label>ملاحظة المراجع<textarea rows="2" value={reviewNotes} onChange={e=>setReviewNotes(e.target.value)} placeholder="سبب الرفض أو ملاحظة الاعتماد..."/></label>
          <div className="review-actions"><button className="secondary" onClick={()=>{setEditingDraft(d);setReviewNotes("");}}>تعديل</button><button className="secondary" disabled={busy} onClick={()=>rejectDraft(d.id)}>رفض</button><button className="primary" disabled={busy} onClick={()=>approveDraft(d.id)}>اعتماد ونقل للبنك</button></div>
        </article>)}
        {!questionDrafts.some(d=>d.review_status==="pending")&&<div className="empty">لا توجد مسودات تنتظر المراجعة حالياً.</div>}</div>
        <div className="table-wrap"><h4>سجل المسودات السابقة</h4><table><thead><tr><th>السؤال</th><th>الحالة</th><th>تاريخ المراجعة</th><th>ملاحظة</th></tr></thead><tbody>{questionDrafts.filter(d=>d.review_status!=="pending").map(d=><tr key={d.id}><td>{d.question_text}</td><td>{d.review_status==="approved"?"معتمد":"مرفوض"}</td><td>{d.reviewed_at?new Date(d.reviewed_at).toLocaleDateString("ar"):"—"}</td><td>{d.review_notes||"—"}</td></tr>)}</tbody></table></div>
        </>}
      </section>}
      {page==="questionFactory"&&<section className="panel"><div className="panel-head"><div><h3>مصنع الأسئلة</h3><p>استخدم أي مزود ذكاء اصطناعي، ثم استورد المسودات للمراجعة.</p></div><button className="secondary" onClick={()=>setPage("sources")}>العودة للمصادر</button></div>
        {!factorySource?<div className="alert">اختر مصدراً يحتوي على نص مستخرج من صفحة المصادر.</div>:<>
          <div className="factory-source"><b>المصدر:</b> {factorySource.title}<span>{factorySource.extracted_text?.length?.toLocaleString("ar")} حرف مستخرج</span></div>
          <div className="alert">المنصة لا ترسل ملفاتك تلقائياً إلى مزود خارجي. انسخ النص والتعليمات بنفسك إلى أداة الذكاء الاصطناعي التي تختارها. راجع سياسات الخصوصية وحقوق استخدام المصدر.</div>
          <label className="factory-label">تعليمات التوليد والنص المصدر<textarea rows="10" readOnly value={factoryPrompt}/></label>
          <button className="primary" onClick={copyFactoryPrompt}><ClipboardCopy size={16}/> نسخ التعليمات والنص</button>
          <label className="factory-label">الصق استجابة الذكاء الاصطناعي بصيغة JSON<textarea rows="12" value={aiJson} onChange={e=>{setAiJson(e.target.value);setFactoryQuality([]);}} placeholder='{"questions":[...]}'/></label>
          <div className="actions"><button className="secondary" disabled={busy||!aiJson.trim()} onClick={validateGeneratedDrafts}>فحص الجودة والاستناد للمصدر</button><button className="primary" disabled={busy||!factoryQuality.length||factoryQuality.some(r=>r.errors.length)} onClick={importGeneratedDrafts}>{busy?"جارٍ الاستيراد...":"استيراد المسودات المقبولة"}</button></div>
          {factoryQuality.length>0&&<div className="factory-quality"><h4>تقرير فحص الجودة</h4><div className="quality-summary"><span>عدد الأسئلة: {factoryQuality.length}</span><span>صالحة: {factoryQuality.filter(r=>!r.errors.length).length}</span><span>أخطاء: {factoryQuality.filter(r=>r.errors.length).length}</span><span>تحذيرات: {factoryQuality.filter(r=>r.warnings.length).length}</span></div><div className="table-wrap"><table><thead><tr><th>#</th><th>السؤال</th><th>نتيجة الفحص</th></tr></thead><tbody>{factoryQuality.map(r=><tr key={r.number}><td>{r.number}</td><td>{r.question_text}</td><td>{[...r.errors,...r.warnings].map((m,i)=><div key={i} className={i<r.errors.length?"quality-error":"quality-warning"}>{i<r.errors.length?"خطأ: ":"تنبيه: "}{m}</div>)}{!r.errors.length&&!r.warnings.length?"مستوفٍ للفحوص الآلية":null}</td></tr>)}</tbody></table></div></div>}
          <p className="muted">سيتم التحقق من الحقول الأساسية والإجابة الصحيحة ومستوى الصعوبة. جميع الأسئلة تحفظ كمسودات pending ولا تُنشر تلقائياً.</p>
        </>}
      </section>}
      {page==="invoices"&&<section className="panel"><div className="panel-head"><div><h3>الفواتير والإيصالات</h3><p>فواتير العمليات المؤكدة فقط. يمكنك عرضها وطباعتها أو حفظها PDF من نافذة الطباعة.</p></div><button className="secondary" onClick={loadWorkspace}>تحديث</button></div>
        {isStaff&&invoiceSettings&&<form className="inline-admin-form invoice-settings-form" onSubmit={saveInvoiceSettings}><h4>بيانات البائع وإعدادات الفاتورة</h4><div className="field-grid"><label>الاسم القانوني للمنشأة<input required value={invoiceSettings.seller_legal_name||""} onChange={e=>setInvoiceSettings({...invoiceSettings,seller_legal_name:e.target.value})}/></label><label>الرقم الضريبي<input value={invoiceSettings.seller_tax_number||""} onChange={e=>setInvoiceSettings({...invoiceSettings,seller_tax_number:e.target.value})}/></label><label>البريد الإلكتروني<input value={invoiceSettings.seller_email||""} onChange={e=>setInvoiceSettings({...invoiceSettings,seller_email:e.target.value})}/></label><label>نسبة ضريبة القيمة المضافة %<input type="number" min="0" max="100" step="0.01" value={invoiceSettings.vat_rate} onChange={e=>setInvoiceSettings({...invoiceSettings,vat_rate:e.target.value})}/></label></div><label>العنوان<input value={invoiceSettings.seller_address||""} onChange={e=>setInvoiceSettings({...invoiceSettings,seller_address:e.target.value})}/></label><button className="primary">حفظ الإعدادات</button><p className="muted">أدخل البيانات القانونية الصحيحة بعد التحقق منها. لا تضع نسبة ضريبة افتراضية دون التأكد من انطباقها على نشاط المنشأة.</p></form>}
        <div className="table-wrap"><table><thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{invoices.filter(i=>isStaff||i.user_id===session.user.id).map(i=><tr key={i.id}><td>{i.invoice_number}</td><td>{new Date(i.issued_at).toLocaleDateString("ar")}</td><td>{Number(i.total_sar).toFixed(2)} ر.س</td><td>{i.status==="issued"?"صادرة":"ملغاة"}</td><td><button className="text-action" onClick={()=>printInvoice(i)}>عرض / طباعة PDF</button></td></tr>)}{!invoices.some(i=>isStaff||i.user_id===session.user.id)&&<tr><td colSpan="5" className="empty">لا توجد فواتير صادرة حتى الآن.</td></tr>}</tbody></table></div>
        <div className="alert info">هذه المرحلة تنشئ مستند فاتورة أولياً للطباعة. لا تعتبر المنصة متوافقة تلقائياً مع منظومة الفوترة الإلكترونية (فاتورة) أو متطلبات الربط/التكامل؛ يلزم تقييم محاسبي وتقني مستقل قبل الاستخدام الرسمي.</div>
      </section>}
      {page==="payments"&&<section className="panel"><div className="panel-head"><div><h3>المدفوعات والسجل المالي</h3><p>متابعة المدفوعات وطلبات الاسترداد. الموافقة الإدارية لا تعني أن المبلغ أُعيد فعلياً.</p></div><div className="row-actions"><button className="secondary" onClick={loadWorkspace}>تحديث</button>{isStaff&&<button className="secondary" onClick={exportFinanceCsv}>تصدير CSV</button>}</div></div>
        <div className="alert info">لا يوجد ربط فعلي بمزود الدفع حتى الآن. لا تدخل بيانات البطاقة هنا. تنفيذ الاسترداد المالي الفعلي يتطلب مزود دفع مفعلاً وتأكيداً خادمياً.</div>
        {!isStaff&&<form className="inline-admin-form refund-request-form" onSubmit={submitRefundRequest}><h4>طلب استرداد</h4><label>عملية مدفوعة<select required value={refundDraft.transaction_id} onChange={e=>setRefundDraft({...refundDraft,transaction_id:e.target.value})}><option value="">اختر العملية</option>{paymentTransactions.filter(t=>t.user_id===session.user.id&&t.status==="paid").map(t=><option key={t.id} value={t.id}>{Number(t.amount_sar).toFixed(2)} ر.س · {new Date(t.paid_at||t.created_at).toLocaleDateString("ar")}</option>)}</select></label><label>سبب الطلب<textarea required maxLength={1000} value={refundDraft.reason} onChange={e=>setRefundDraft({...refundDraft,reason:e.target.value})} placeholder="اكتب سبب طلب الاسترداد"/></label><button className="primary" disabled={busy||!refundDraft.transaction_id}>إرسال طلب الاسترداد</button><p className="muted">إرسال الطلب لا يضمن الموافقة ولا يعني رد المبلغ تلقائياً.</p></form>}
        <div className="table-wrap"><h4>سجل المدفوعات</h4><table><thead><tr><th>التاريخ</th><th>المبلغ</th><th>الحالة</th><th>المزود</th><th>مرجع العملية</th><th>ملاحظة</th></tr></thead><tbody>{paymentTransactions.filter(t=>isStaff||t.user_id===session.user.id).map(t=><tr key={t.id}><td>{new Date(t.created_at).toLocaleString("ar")}</td><td>{Number(t.amount_sar).toFixed(2)} {t.currency||"SAR"}</td><td>{t.status==="paid"?"مدفوعة":t.status==="pending"?"قيد الانتظار":t.status==="failed"?"فاشلة":t.status==="refunded"?"مستردة":"ملغاة"}</td><td>{t.provider||"—"}</td><td>{t.provider_reference||"—"}</td><td>{t.failure_reason||"—"}</td></tr>)}{!paymentTransactions.some(t=>isStaff||t.user_id===session.user.id)&&<tr><td colSpan="6" className="empty">لا توجد عمليات دفع مسجلة.</td></tr>}</tbody></table></div>
        <div className="table-wrap"><h4>{isStaff?"طلبات الاسترداد":"طلباتي للاسترداد"}</h4><table><thead><tr><th>التاريخ</th><th>المبلغ</th><th>السبب</th><th>الحالة</th><th>ملاحظات</th>{isStaff&&<th>مراجعة</th>}</tr></thead><tbody>{refundRequests.filter(r=>isStaff||r.user_id===session.user.id).map(r=>{const tx=paymentTransactions.find(t=>t.id===r.payment_transaction_id);return <tr key={r.id}><td>{new Date(r.created_at).toLocaleDateString("ar")}</td><td>{tx?`${Number(tx.amount_sar).toFixed(2)} ر.س`:"—"}</td><td>{r.reason}</td><td>{r.status==="requested"?"جديد":r.status==="approved"?"موافق عليه - بانتظار التنفيذ":r.status==="rejected"?"مرفوض":"تم التنفيذ"}</td><td>{r.review_notes||"—"}</td>{isStaff&&<td>{r.status==="requested"?<><button className="text-action" disabled={busy} onClick={()=>reviewRefundRequest(r,"approved")}>موافقة</button> · <button className="text-action" disabled={busy} onClick={()=>reviewRefundRequest(r,"rejected")}>رفض</button></>:"—"}</td>}</tr>})}{!refundRequests.some(r=>isStaff||r.user_id===session.user.id)&&<tr><td colSpan={isStaff?6:5} className="empty">لا توجد طلبات استرداد.</td></tr>}</tbody></table></div>
        {isStaff&&<section className="payment-admin-note"><h4>ضوابط التشغيل المالي</h4><ul><li>حالة الاسترداد المعتمدة إدارياً ليست دليلاً على رد المبلغ.</li><li>لا يسمح بتغيير حالة المعاملة المالية من واجهة المتصفح.</li><li>يجب تنفيذ الاسترداد لدى مزود الدفع ثم تأكيده بخادم موثوق.</li><li>لا تحفظ بيانات البطاقات أو رمز CVV أو أسرار البوابة في قاعدة البيانات.</li></ul></section>}
      </section>}
      {page==="subscriptions"&&<section className="panel"><div className="panel-head"><div><h3>الاشتراكات والباقات</h3><p>استعرض الباقات وقدم طلب اشتراك، أو أدر الطلبات بصلاحيات الإدارة.</p></div><button className="secondary" onClick={loadWorkspace}>تحديث</button></div>
        <section className="subscription-status"><h4>اشتراكك الحالي</h4>{mySubscription&&mySubscription.status==="active"&&new Date(mySubscription.ends_at)>new Date()?<><b>{subscriptionPlans.find(p=>p.id===mySubscription.plan_id)?.name||"باقة مميزة"}</b><p>ينتهي في: {new Date(mySubscription.ends_at).toLocaleDateString("ar")}</p></>:<p>لا يوجد اشتراك مميز نشط حالياً. يمكنك الاطلاع على الباقات أدناه.</p>}</section>
        <h4>الباقات المتاحة</h4><div className="subscription-plan-grid">{subscriptionPlans.filter(p=>p.is_active).map(p=><article className="subscription-plan-card" key={p.id}><h4>{p.name}</h4><p>{p.description||"اشتراك في خدمات مِعيار المميزة."}</p><div className="subscription-price">{Number(p.price_sar).toFixed(2)} <small>ر.س</small></div><small>المدة: {p.duration_days} يوم</small><button className="primary" onClick={()=>setSubscriptionRequestDraft({...subscriptionRequestDraft,plan_id:p.id})}>اختيار الباقة</button></article>)}{!subscriptionPlans.some(p=>p.is_active)&&<p className="muted">لا توجد باقات منشورة حالياً.</p>}</div>
        <form className="inline-admin-form subscription-request-form" onSubmit={submitSubscriptionRequest}><h4>طلب اشتراك</h4><label>الباقة<select required value={subscriptionRequestDraft.plan_id} onChange={e=>setSubscriptionRequestDraft({...subscriptionRequestDraft,plan_id:e.target.value})}><option value="">اختر الباقة</option>{subscriptionPlans.filter(p=>p.is_active).map(p=><option key={p.id} value={p.id}>{p.name} — {Number(p.price_sar).toFixed(2)} ر.س</option>)}</select></label><label>مرجع الدفع (اختياري)<input value={subscriptionRequestDraft.payment_reference} onChange={e=>setSubscriptionRequestDraft({...subscriptionRequestDraft,payment_reference:e.target.value})} placeholder="رقم العملية أو المرجع"/></label><label>ملاحظات (اختياري)<textarea value={subscriptionRequestDraft.notes} onChange={e=>setSubscriptionRequestDraft({...subscriptionRequestDraft,notes:e.target.value})}/></label><button className="primary" disabled={busy||!subscriptionRequestDraft.plan_id}>إرسال طلب الاشتراك</button><p className="muted">إرسال الطلب لا يعني إتمام الدفع أو تفعيل الباقة. تتم المراجعة يدوياً في هذه المرحلة.</p></form>
        <div className="table-wrap"><h4>طلباتي السابقة</h4><table><thead><tr><th>الباقة</th><th>التاريخ</th><th>الحالة</th><th>ملاحظات المراجعة</th></tr></thead><tbody>{subscriptionRequests.filter(r=>r.user_id===session.user.id).map(r=><tr key={r.id}><td>{subscriptionPlans.find(p=>p.id===r.plan_id)?.name||"باقة"}</td><td>{new Date(r.created_at).toLocaleDateString("ar")}</td><td>{r.status==="pending"?"قيد المراجعة":r.status==="approved"?"مقبول":"مرفوض"}</td><td>{r.review_notes||"—"}</td></tr>)}{!subscriptionRequests.some(r=>r.user_id===session.user.id)&&<tr><td colSpan="4" className="empty">لا توجد طلبات سابقة.</td></tr>}</tbody></table></div>
        {isStaff&&<><div className="subscription-admin"><h4>إدارة الباقات</h4><form className="inline-admin-form" onSubmit={createSubscriptionPlan}><div className="field-grid"><label>اسم الباقة<input required maxLength="100" value={planDraft.name} onChange={e=>setPlanDraft({...planDraft,name:e.target.value})}/></label><label>السعر بالريال<input required type="number" min="0" step="0.01" value={planDraft.price_sar} onChange={e=>setPlanDraft({...planDraft,price_sar:e.target.value})}/></label><label>المدة بالأيام<input required type="number" min="1" step="1" value={planDraft.duration_days} onChange={e=>setPlanDraft({...planDraft,duration_days:e.target.value})}/></label></div><label>الوصف<textarea value={planDraft.description} onChange={e=>setPlanDraft({...planDraft,description:e.target.value})}/></label><button className="primary" disabled={busy}>إنشاء باقة</button></form>
          <div className="table-wrap"><table><thead><tr><th>الباقة</th><th>السعر</th><th>المدة</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{subscriptionPlans.map(p=><tr key={p.id}><td>{p.name}</td><td>{Number(p.price_sar).toFixed(2)} ر.س</td><td>{p.duration_days} يوم</td><td>{p.is_active?"نشطة":"متوقفة"}</td><td><button className="text-action" onClick={()=>toggleSubscriptionPlan(p)}>{p.is_active?"إيقاف":"تفعيل"}</button></td></tr>)}</tbody></table></div>
          <div className="table-wrap"><h4>طلبات الاشتراك للمراجعة</h4><table><thead><tr><th>المستخدم</th><th>الباقة</th><th>مرجع الدفع</th><th>التاريخ</th><th>الإجراء</th></tr></thead><tbody>{subscriptionRequests.filter(r=>r.status==="pending").map(r=><tr key={r.id}><td>{users.find(u=>u.id===r.user_id)?.display_name||r.user_id}</td><td>{subscriptionPlans.find(p=>p.id===r.plan_id)?.name||"باقة"}</td><td>{r.payment_reference||"—"}</td><td>{new Date(r.created_at).toLocaleDateString("ar")}</td><td><button className="text-action" disabled={busy} onClick={()=>reviewSubscriptionRequest(r,"approved")}>اعتماد</button> · <button className="text-action" disabled={busy} onClick={()=>reviewSubscriptionRequest(r,"rejected")}>رفض</button></td></tr>)}{!subscriptionRequests.some(r=>r.status==="pending")&&<tr><td colSpan="5" className="empty">لا توجد طلبات معلقة.</td></tr>}</tbody></table></div>
        </div></>}
      </section>}
      {page==="notifications"&&<section className="panel"><div className="panel-head"><div><h3>مركز الإشعارات</h3><p>تابع التكليفات والنتائج والتنبيهات المتعلقة بحسابك.</p></div><button className="secondary" onClick={markAllNotificationsRead} disabled={!unreadNotifications}>تحديد الكل كمقروء</button></div>
        <div className="notification-summary"><b>{unreadNotifications}</b> إشعار غير مقروء <span>·</span> {notifications.length} إجمالي الإشعارات</div>
        {upcomingClassReminders.length>0&&<div className="upcoming-reminders"><h4>تذكيرات قادمة</h4>{upcomingClassReminders.map(a=><div className="notification-item reminder" key={a.id}><Bell size={18}/><div><b>{exams.find(e=>e.id===a.exam_set_id)?.title||"اختبار فصل"}</b><p>يبدأ خلال 24 ساعة · {new Date(a.starts_at).toLocaleString("ar")}</p></div></div>)}</div>}
        <div className="notification-list">{notifications.map(n=><article key={n.id} className={`notification-item ${n.read_at?"read":"unread"}`}><div className="notification-icon"><Bell size={18}/></div><div className="notification-content"><div className="notification-title"><b>{n.title}</b>{!n.read_at&&<span className="unread-dot"/>}</div><p>{n.body}</p><small>{new Date(n.created_at).toLocaleString("ar")}</small></div>{!n.read_at&&<button className="text-action" onClick={()=>markNotificationRead(n.id)}>تحديد كمقروء</button>}</article>)}
        {!notifications.length&&<div className="empty">لا توجد إشعارات حتى الآن. ستظهر هنا تنبيهات الاختبارات والنتائج.</div>}</div>
      </section>}
      {page==="classrooms"&&<section className="panel"><div className="panel-head"><div><h3>الفصول والمجموعات التعليمية</h3><p>أنشئ الفصول، أضف المتعلمين، وسجّل توزيع الاختبارات ومواعيدها.</p></div><button className="secondary" onClick={loadWorkspace}>تحديث</button></div>
        {!isStaff?<div className="alert error">هذه الصفحة متاحة للمعلمين وفريق الإدارة فقط.</div>:<>
        <div className="analytics-grid">
          <form className="inline-admin-form" onSubmit={createClassroom}><h4>إنشاء فصل جديد</h4><label>اسم الفصل<input required maxLength="120" value={classroomDraft.name} onChange={e=>setClassroomDraft({...classroomDraft,name:e.target.value})} placeholder="مثال: التربوي العام - المجموعة أ"/></label><label>الوصف<textarea value={classroomDraft.description} onChange={e=>setClassroomDraft({...classroomDraft,description:e.target.value})} placeholder="وصف اختياري للفصل"/></label><button className="primary" disabled={busy}>إنشاء الفصل</button></form>
          <form className="inline-admin-form" onSubmit={addClassroomMember}><h4>إضافة متعلم إلى فصل</h4><label>الفصل<select required value={memberDraft.classroom_id} onChange={e=>setMemberDraft({...memberDraft,classroom_id:e.target.value})}><option value="">اختر الفصل</option>{classrooms.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>المتعلم<select required value={memberDraft.user_id} onChange={e=>setMemberDraft({...memberDraft,user_id:e.target.value})}><option value="">اختر المتعلم</option>{users.filter(u=>!["owner","admin","editor"].includes(u.role)).map(u=><option key={u.id} value={u.id}>{u.display_name||u.id}</option>)}</select></label><button className="primary" disabled={busy||!classrooms.length}>إضافة المتعلم</button></form>
        </div>
        <form className="inline-admin-form" onSubmit={assignExamToClassroom}><h4>توزيع اختبار على فصل</h4><div className="field-grid"><label>الفصل<select required value={assignmentDraft.classroom_id} onChange={e=>setAssignmentDraft({...assignmentDraft,classroom_id:e.target.value})}><option value="">اختر الفصل</option>{classrooms.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>الاختبار<select required value={assignmentDraft.exam_set_id} onChange={e=>setAssignmentDraft({...assignmentDraft,exam_set_id:e.target.value})}><option value="">اختر الاختبار</option>{exams.map(x=><option key={x.id} value={x.id}>{x.title}{x.is_published?"":" (مسودة)"}</option>)}</select></label></div><div className="field-grid"><label>موعد البداية (اختياري)<input type="datetime-local" value={assignmentDraft.starts_at} onChange={e=>setAssignmentDraft({...assignmentDraft,starts_at:e.target.value})}/></label><label>موعد النهاية (اختياري)<input type="datetime-local" value={assignmentDraft.ends_at} onChange={e=>setAssignmentDraft({...assignmentDraft,ends_at:e.target.value})}/></label></div><button className="primary" disabled={busy||!classrooms.length||!exams.length}>حفظ توزيع الاختبار</button><p className="muted">تُسجّل المواعيد في سجل التوزيع؛ تطبيق قيود الإتاحة تلقائياً على دخول المتعلم سيكون في خطوة لاحقة.</p></form>
        <div className="table-wrap"><h4>الفصول المسجلة</h4><table><thead><tr><th>الفصل</th><th>عدد المتعلمين</th><th>تاريخ الإنشاء</th><th>الأعضاء</th></tr></thead><tbody>{classrooms.map(c=><tr key={c.id}><td><b>{c.name}</b><br/><small>{c.description||""}</small></td><td>{classroomMembers.filter(m=>m.classroom_id===c.id).length}</td><td>{new Date(c.created_at).toLocaleDateString("ar")}</td><td><button className="text-action" onClick={()=>setClassroomFilter(classroomFilter===c.id?"":c.id)}>{classroomFilter===c.id?"إخفاء":"عرض الأعضاء"}</button></td></tr>)}{!classrooms.length&&<tr><td colSpan="4" className="empty">لم تُنشأ فصول بعد.</td></tr>}</tbody></table></div>
        {classroomFilter&&<div className="table-wrap"><h4>أعضاء الفصل: {classrooms.find(c=>c.id===classroomFilter)?.name}</h4><table><thead><tr><th>المتعلم</th><th>تاريخ الإضافة</th><th>إجراء</th></tr></thead><tbody>{classroomMembers.filter(m=>m.classroom_id===classroomFilter).map(m=><tr key={m.id}><td>{users.find(u=>u.id===m.user_id)?.display_name||m.user_id}</td><td>{new Date(m.joined_at).toLocaleDateString("ar")}</td><td><button className="text-action" onClick={()=>removeClassroomMember(m.id)}>إزالة</button></td></tr>)}{!classroomMembers.some(m=>m.classroom_id===classroomFilter)&&<tr><td colSpan="3" className="empty">لا يوجد أعضاء في هذا الفصل.</td></tr>}</tbody></table></div>}
        <div className="table-wrap"><h4>توزيعات الاختبارات</h4><table><thead><tr><th>الفصل</th><th>الاختبار</th><th>البداية</th><th>النهاية</th><th>إجراء</th></tr></thead><tbody>{classroomAssignments.map(a=><tr key={a.id}><td>{classrooms.find(c=>c.id===a.classroom_id)?.name||"فصل"}</td><td>{exams.find(x=>x.id===a.exam_set_id)?.title||"اختبار"}</td><td>{a.starts_at?new Date(a.starts_at).toLocaleString("ar"):"غير محدد"}</td><td>{a.ends_at?new Date(a.ends_at).toLocaleString("ar"):"غير محدد"}</td><td><button className="text-action" onClick={()=>removeClassroomAssignment(a.id)}>إلغاء التوزيع</button></td></tr>)}{!classroomAssignments.length&&<tr><td colSpan="5" className="empty">لا توجد توزيعات بعد.</td></tr>}</tbody></table></div>
        </>}
      </section>}
      {page==="teacherDashboard"&&<section className="panel"><div className="panel-head"><div><h3>لوحة المعلم</h3><p>متابعة أداء المتعلمين والاختبارات المكتملة.</p></div><button className="primary" onClick={exportTeacherReport} disabled={!isStaff||!teacherAnalytics.learners.length}><Download size={16}/> تصدير تقرير المتعلمين</button></div>
        {!isStaff?<div className="alert error">هذه اللوحة متاحة للمعلمين وفريق الإدارة فقط.</div>:<>
        <div className="stats analytics-stats"><Stat icon={<Users/>} label="المتعلمون النشطون" value={teacherAnalytics.activeUsers}/><Stat icon={<ClipboardList/>} label="الاختبارات المكتملة" value={teacherAnalytics.completed}/><Stat icon={<ChartNoAxesCombined/>} label="متوسط الأداء" value={`${teacherAnalytics.average}%`}/><Stat icon={<BookOpen/>} label="الاختبارات المستخدمة" value={teacherAnalytics.examsSummary.length}/></div>
        <div className="analytics-grid">
          <section className="analytics-card"><h4>أداء الاختبارات</h4>{teacherAnalytics.examsSummary.length?teacherAnalytics.examsSummary.map(e=><div className="difficulty-row" key={e.id}><span>{e.title}</span><b>{e.rate}%</b><small>{e.count} إكمال</small><div className="progress-track"><span style={{width:`${e.rate}%`}}/></div></div>):<p className="muted">لا توجد اختبارات مكتملة بعد.</p>}</section>
          <section className="analytics-card"><h4>ملاحظات قراءة البيانات</h4><p className="muted">تعرض اللوحة المحاولات الموقّتة المكتملة فقط. متوسط الأداء محسوب من مجموع الإجابات الصحيحة إلى مجموع الأسئلة، وليس متوسط النسب الفردية.</p><p className="muted">تُعرض حتى آخر 10,000 محاولة متاحة في الاستعلام.</p></section>
        </div>
        <div className="table-wrap"><h4>أداء المتعلمين</h4><table><thead><tr><th>المتعلم</th><th>الاختبارات المكتملة</th><th>الإجابات الصحيحة</th><th>نسبة الأداء</th><th>آخر إكمال</th></tr></thead><tbody>{teacherAnalytics.learners.map(x=><tr key={x.id}><td>{x.name}</td><td>{x.count}</td><td>{x.score}/{x.total}</td><td>{x.rate}%</td><td>{new Date(x.last).toLocaleDateString("ar")}</td></tr>)}{!teacherAnalytics.learners.length&&<tr><td colSpan="5" className="empty">لا توجد بيانات متعلمين مكتملة لعرضها.</td></tr>}</tbody></table></div>
        </>}
      </section>}
      {page==="analytics"&&<section className="panel"><div className="panel-head"><div><h3>التقارير والتحليلات</h3><p>ملخص محاولات الاختبارات المسجلة في قاعدة البيانات.</p></div><button className="primary" onClick={exportAnalytics} disabled={!isStaff||!attempts.length}><Download size={16}/> تصدير CSV</button></div>
        {!isStaff?<div className="alert error">هذه التقارير متاحة لفريق الإدارة فقط.</div>:<>
        <div className="stats analytics-stats"><Stat icon={<FileText/>} label="إجمالي المحاولات" value={analytics.total}/><Stat icon={<CheckCircle2/>} label="إجابات صحيحة" value={analytics.correct}/><Stat icon={<AlertCircle/>} label="إجابات خاطئة" value={analytics.wrong}/><Stat icon={<Users/>} label="متعلمين نشطين" value={analytics.usersCount}/></div>
        <div className="analytics-summary"><div><span>نسبة الإجابات الصحيحة</span><strong>{analytics.rate}%</strong><div className="progress-track"><span style={{width:`${analytics.rate}%`}}/></div></div><p>تُحسب النسبة من جميع المحاولات المتاحة في آخر 10,000 سجل.</p></div>
        <div className="analytics-grid"><section className="analytics-card"><h4>الأداء حسب مستوى الصعوبة</h4>{["easy","medium","hard"].map(d=>{const v=analytics.byDifficulty[d];const pct=v.total?Math.round(v.correct/v.total*100):0;return <div className="difficulty-row" key={d}><span>{d==="easy"?"سهل":d==="medium"?"متوسط":"متقدم"}</span><b>{pct}%</b><small>{v.correct}/{v.total}</small><div className="progress-track"><span style={{width:`${pct}%`}}/></div></div>})}</section>
        <section className="analytics-card"><h4>المحاولات خلال آخر 14 يوماً (حسب الأيام المتاحة)</h4>{analytics.daily.length?analytics.daily.map(([day,v])=><div className="daily-row" key={day}><span>{day}</span><span>{v.total} محاولة</span><b>{v.total?Math.round(v.correct/v.total*100):0}%</b></div>):<p className="muted">لا توجد محاولات مسجلة بعد.</p>}</section></div>
        <div className="table-wrap"><h4>الأسئلة الأكثر صعوبة حسب نسبة الإجابة الصحيحة</h4><table><thead><tr><th>السؤال</th><th>المحاولات</th><th>الصحيحة</th><th>نسبة الصحة</th></tr></thead><tbody>{analytics.questionRows.slice(0,20).map(r=><tr key={r.id}><td className="question-cell">{r.question}</td><td>{r.total}</td><td>{r.correct}</td><td>{r.rate}%</td></tr>)}{!analytics.questionRows.length&&<tr><td colSpan="4" className="empty">لا توجد بيانات كافية لعرض التحليل.</td></tr>}</tbody></table></div>
        <div className="table-wrap"><h4>أداء المتعلمين ومواطن الحاجة إلى المراجعة</h4><table><thead><tr><th>المتعلم</th><th>المحاولات</th><th>الصحيحة</th><th>نسبة الصحة</th><th>المؤشر</th></tr></thead><tbody>{analytics.learnerRows.map(r=><tr key={r.user_id}><td>{r.name}</td><td>{r.total}</td><td>{r.correct}</td><td>{r.rate}%</td><td>{r.rate<50?"يحتاج إلى دعم":r.rate<75?"يحتاج إلى مراجعة":"أداء جيد"}</td></tr>)}{!analytics.learnerRows.length&&<tr><td colSpan="5" className="empty">لا توجد محاولات كافية.</td></tr>}</tbody></table></div>
        <div className="table-wrap"><h4>الأداء حسب المعيار التعليمي</h4><table><thead><tr><th>المعيار</th><th>المحاولات</th><th>الصحيحة</th><th>نسبة الصحة</th><th>التوصية</th></tr></thead><tbody>{analytics.criterionRows.map(r=><tr key={r.id}><td>{r.criterion?`${r.criterion.code} — ${r.criterion.title}`:"معيار غير معروف"}</td><td>{r.total}</td><td>{r.correct}</td><td>{Math.round(r.correct/r.total*100)}%</td><td>{r.correct/r.total<0.5?"إعداد مراجعة علاجية":r.correct/r.total<0.75?"تدريب إضافي":"تعزيز وإثراء"}</td></tr>)}{!analytics.criterionRows.length&&<tr><td colSpan="5" className="empty">لا توجد محاولات مرتبطة بمعايير.</td></tr>}</tbody></table></div>
        </>}</section>}
      {page==="exams"&&<section className="panel"><div className="panel-head"><div><h3>بناء الاختبارات</h3><p>أنشئ اختباراً، اختر المقرر، ثم أضف الأسئلة المنشورة يدوياً.</p></div></div>
        {!isStaff?<div className="alert error">هذه الصفحة متاحة لفريق الإدارة فقط.</div>:<>
        <form className="inline-admin-form" onSubmit={createExam}><h4>إنشاء اختبار جديد</h4><div className="field-grid"><label>عنوان الاختبار<input required value={examDraft.title} onChange={e=>setExamDraft({...examDraft,title:e.target.value})}/></label><label>المقرر<select value={examDraft.course_id} onChange={e=>setExamDraft({...examDraft,course_id:e.target.value})}><option value="">اختبار عام</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label></div><div className="field-grid"><label>المدة بالدقائق<input type="number" min="1" max="300" value={examDraft.duration_minutes} onChange={e=>setExamDraft({...examDraft,duration_minutes:e.target.value})}/></label><label>عدد الأسئلة المستهدف<input type="number" min="1" max="200" value={examDraft.question_count} onChange={e=>setExamDraft({...examDraft,question_count:e.target.value})}/></label></div><label>الوصف<textarea value={examDraft.description} onChange={e=>setExamDraft({...examDraft,description:e.target.value})}/></label><button className="primary" disabled={busy}>{busy?"جارٍ الإنشاء...":"إنشاء كمسودة"}</button></form>
        <form className="inline-admin-form balanced-exam-builder" onSubmit={e=>{e.preventDefault();createBalancedExam();}}><h4>إنشاء اختبار متوازن تلقائياً</h4><p className="muted">يسحب النظام عشوائياً من الأسئلة المنشورة فقط، مع ضمان عدم تكرار السؤال داخل الاختبار.</p><div className="field-grid"><label>عدد الأسئلة السهلة<input type="number" min="0" max="200" value={balancedConfig.easy} onChange={e=>setBalancedConfig({...balancedConfig,easy:e.target.value})}/></label><label>عدد الأسئلة المتوسطة<input type="number" min="0" max="200" value={balancedConfig.medium} onChange={e=>setBalancedConfig({...balancedConfig,medium:e.target.value})}/></label><label>عدد الأسئلة المتقدمة<input type="number" min="0" max="200" value={balancedConfig.hard} onChange={e=>setBalancedConfig({...balancedConfig,hard:e.target.value})}/></label><label>تقييد بمعيار (اختياري)<select value={balancedConfig.criterion_id} onChange={e=>setBalancedConfig({...balancedConfig,criterion_id:e.target.value})}><option value="">جميع المعايير</option>{criteria.map(c=><option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}</select></label></div><div className="muted">المتاح حالياً: {["easy","medium","hard"].map(l=>`${l==="easy"?"سهل":l==="medium"?"متوسط":"متقدم"} ${questions.filter(q=>q.status==="published"&&q.difficulty===l&&(!balancedConfig.criterion_id||q.criterion_id===balancedConfig.criterion_id)).length}`).join(" · ")}</div><button className="primary" disabled={busy}>{busy?"جارٍ بناء الاختبار...":"إنشاء اختبار متوازن كمسودة"}</button></form>
        <div className="table-wrap"><table><thead><tr><th>الاختبار</th><th>المقرر</th><th>الأسئلة المضافة</th><th>المدة</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{exams.map(ex=><tr key={ex.id}><td>{ex.title}</td><td>{courses.find(c=>c.id===ex.course_id)?.title||"عام"}</td><td>{examLinks.filter(x=>x.exam_set_id===ex.id).length} / {ex.question_count}</td><td>{ex.duration_minutes} دقيقة</td><td>{ex.is_published?"منشور":"مسودة"}</td><td><button className="text-action" onClick={()=>setActiveExamId(ex.id)}>إدارة الأسئلة</button><button className="text-action" onClick={()=>toggleExam(ex)}>{ex.is_published?"إلغاء النشر":"نشر"}</button></td></tr>)}</tbody></table></div>
        {activeExamId&&<div className="inline-admin-form"><h4>إدارة أسئلة: {exams.find(x=>x.id===activeExamId)?.title||""}</h4><p>اختر من بنك الأسئلة المنشورة فقط.</p><div className="table-wrap"><table><thead><tr><th>السؤال</th><th>الصعوبة</th><th>إجراء</th></tr></thead><tbody>{questions.filter(q=>q.status==="published").map(q=><tr key={q.id}><td>{q.question_text}</td><td>{q.difficulty}</td><td><button className="text-action" onClick={()=>addQuestionToExam(q.id)} disabled={examLinks.some(x=>x.exam_set_id===activeExamId&&x.question_id===q.id)}>إضافة</button></td></tr>)}</tbody></table></div><h4>الأسئلة المختارة</h4>{examLinks.filter(x=>x.exam_set_id===activeExamId).map(link=><div className="daily-row" key={link.id}><span>{questions.find(q=>q.id===link.question_id)?.question_text||"سؤال"}</span><button className="text-action" onClick={()=>removeQuestionFromExam(link.id)}>إزالة</button></div>)}</div>}
        </>}
      </section>}
      {page==="courses"&&<section className="panel"><div className="panel-head"><div><h3>المقررات والوحدات</h3><p>أنشئ المقررات واربطها بالتخصصات وحدد مستوى الوصول.</p></div></div>
        <form className="inline-admin-form" onSubmit={saveCourse}><h4>إنشاء مقرر</h4><div className="field-grid"><label>اسم المقرر<input required value={courseDraft.title} onChange={e=>setCourseDraft({...courseDraft,title:e.target.value})}/></label><label>رمز المقرر<input required value={courseDraft.code} onChange={e=>setCourseDraft({...courseDraft,code:e.target.value})}/></label></div><div className="field-grid"><label>التخصص<select value={courseDraft.specialty_id} onChange={e=>setCourseDraft({...courseDraft,specialty_id:e.target.value})}><option value="">غير محدد</option>{programs.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>مستوى الوصول<select value={courseDraft.access_level} onChange={e=>setCourseDraft({...courseDraft,access_level:e.target.value})}><option value="free">مجاني</option><option value="premium">مميز</option></select></label></div><label>الوصف<textarea value={courseDraft.description} onChange={e=>setCourseDraft({...courseDraft,description:e.target.value})}/></label><button className="primary" disabled={!isStaff||busy}>{busy?"جارٍ الحفظ...":"إنشاء المقرر كمسودة"}</button></form>
        <div className="table-wrap"><table><thead><tr><th>المقرر</th><th>الرمز</th><th>الوصول</th><th>الوحدات</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>{courses.map(c=><tr key={c.id}><td>{c.title}</td><td>{c.code}</td><td>{c.access_level==="premium"?"مميز":"مجاني"}</td><td>{units.filter(u=>u.course_id===c.id).length}</td><td>{c.is_published?"منشور":"مسودة"}</td><td><button className="text-action" disabled={!isStaff} onClick={()=>toggleCourse(c)}>{c.is_published?"إلغاء النشر":"نشر"}</button></td></tr>)}{!courses.length&&<tr><td colSpan="6" className="empty">لم تتم إضافة مقررات بعد.</td></tr>}</tbody></table></div>
        <form className="inline-admin-form" onSubmit={saveUnit}><h4>إضافة وحدة إلى مقرر</h4><div className="field-grid"><label>المقرر<select required value={unitDraft.course_id} onChange={e=>setUnitDraft({...unitDraft,course_id:e.target.value})}><option value="">اختر المقرر</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label>اسم الوحدة<input required value={unitDraft.title} onChange={e=>setUnitDraft({...unitDraft,title:e.target.value})}/></label></div><div className="field-grid"><label>الترتيب<input type="number" min="1" value={unitDraft.sort_order} onChange={e=>setUnitDraft({...unitDraft,sort_order:e.target.value})}/></label></div><button className="primary" disabled={!isStaff||busy||!courses.length}>{busy?"جارٍ الحفظ...":"إضافة الوحدة كمسودة"}</button></form>
        <div className="table-wrap"><table><thead><tr><th>الوحدة</th><th>المقرر</th><th>الترتيب</th><th>الحالة</th></tr></thead><tbody>{units.map(u=><tr key={u.id}><td>{u.title}</td><td>{courses.find(c=>c.id===u.course_id)?.title||"—"}</td><td>{u.sort_order}</td><td>{u.is_published?"منشورة":"مسودة"}</td></tr>)}</tbody></table></div>
      </section>}
      {page==="users"&&<section className="panel"><div className="panel-head"><div><h3>المستخدمون والصلاحيات</h3><p>عرض حسابات المنصة وأدوارها؛ تغيير الأدوار غير متاح من المتصفح لحماية المالك.</p></div><span className="status published">{users.length} حساب</span></div><div className="table-wrap"><table><thead><tr><th>معرّف المستخدم</th><th>الاسم</th><th>الدور</th><th>تاريخ الإنشاء</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td><code>{u.id.slice(0,8)}…</code></td><td>{u.display_name||"—"}</td><td>{({owner:"مالك",admin:"مدير",editor:"محرر",learner:"متعلم"})[u.role]||u.role}</td><td>{u.created_at?new Date(u.created_at).toLocaleDateString("ar"): "—"}</td></tr>)}</tbody></table></div><p className="muted">لأسباب أمنية، لا تعرض هذه الصفحة البريد الإلكتروني ولا تتيح ترقية الحسابات. تغيير الأدوار يتطلب وظيفة خادمية محمية.</p></section>}
      {page==="coverage"&&<section className="panel"><div className="panel-head"><div><h3>تغطية المعايير وجودة بنك الأسئلة</h3><p>تحليل توزيع الأسئلة المنشورة والمسودات على المعايير، وتحديد الفجوات التي تحتاج إلى محتوى.</p></div><button className="secondary" onClick={loadWorkspace}>تحديث البيانات</button></div>
        <div className="stats analytics-stats">
          <div className="stat-card"><b>{questions.length}</b><span>إجمالي الأسئلة المحملة</span></div>
          <div className="stat-card"><b>{questions.filter(q=>q.status==="published").length}</b><span>أسئلة منشورة</span></div>
          <div className="stat-card"><b>{questions.filter(q=>!q.criterion_id).length}</b><span>بلا معيار</span></div>
          <div className="stat-card"><b>{criteria.filter(c=>c.is_active!==false).filter(c=>!questions.some(q=>q.criterion_id===c.id&&q.status==="published")).length}</b><span>معايير بلا أسئلة منشورة</span></div>
        </div>
        <h4>تغطية كل معيار</h4>
        <div className="table-wrap"><table><thead><tr><th>المعيار</th><th>منشور</th><th>مسودات</th><th>المجموع</th><th>التغطية</th><th>الحالة</th></tr></thead><tbody>{criteria.map(c=>{const linked=questions.filter(q=>q.criterion_id===c.id),published=linked.filter(q=>q.status==="published").length,drafts=linked.length-published;const max=Math.max(questions.length,1);const pct=Math.round(published/max*100);return <tr key={c.id}><td><b>{c.code}</b><div className="muted">{c.title}</div></td><td>{published}</td><td>{drafts}</td><td>{linked.length}</td><td><div className="coverage-track"><span style={{width:`${pct}%`}}/></div><small>{pct}% من البنك المنشور</small></td><td>{published===0?"فجوة محتوى":published<3?"تغطية محدودة":"له محتوى منشور"}</td></tr>})}{!criteria.length&&<tr><td colSpan="6" className="empty">أضف المعايير أولاً لعرض التغطية.</td></tr>}</tbody></table></div>
        <h4>توزيع الأسئلة المنشورة حسب الصعوبة</h4><div className="difficulty-breakdown">{["easy","medium","hard"].map(level=>{const count=questions.filter(q=>q.status==="published"&&q.difficulty===level).length;return <div className="difficulty-row" key={level}><span>{level==="easy"?"سهل":level==="medium"?"متوسط":"متقدم"}</span><b>{count}</b><div className="coverage-track"><span style={{width:`${questions.filter(q=>q.status==="published").length?count/questions.filter(q=>q.status==="published").length*100:0}%`}}/></div></div>})}</div>
        <h4>أسئلة تحتاج إلى تصنيف</h4><p className="muted">اربط الأسئلة غير المصنفة بالمعيار المناسب. هذا التعديل لا يغيّر محتوى السؤال أو حالة نشره.</p>
        <div className="table-wrap"><table><thead><tr><th>السؤال</th><th>الحالة</th><th>المعيار الحالي</th><th>تعيين المعيار</th></tr></thead><tbody>{questions.filter(q=>!q.criterion_id).slice(0,100).map(q=><tr key={q.id}><td>{q.question_text}</td><td>{q.status==="published"?"منشور":"مسودة"}</td><td>غير محدد</td><td><select disabled={!isStaff} defaultValue="" onChange={e=>assignQuestionCriterion(q.id,e.target.value)}><option value="">اختر معياراً</option>{criteria.filter(c=>c.is_active!==false).map(c=><option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}</select></td></tr>)}{!questions.some(q=>!q.criterion_id)&&<tr><td colSpan="4" className="empty">جميع الأسئلة المحملة مرتبطة بمعيار.</td></tr>}</tbody></table></div>
        <div className="alert info">هذه التقارير مبنية على الأسئلة التي جلبتها مساحة العمل (حتى حد الاستعلام الحالي)، ولا تعني أن التغطية مطابقة رسمياً لجدول مواصفات اختبار جهة اعتماد. يلزم إدخال الأوزان والأهداف الرسمية لكل معيار قبل اعتبارها تحليلاً معيارياً كاملاً.</div>
      </section>}
      {page==="programs"&&<section className="panel"><div className="panel-head"><div><h3>التخصصات والمعايير</h3><p>إدارة التخصصات والمعايير العامة المرتبطة ببنك الأسئلة.</p></div></div>
        <form className="inline-admin-form" onSubmit={saveProgram}><h4>إضافة تخصص</h4><div className="field-grid"><label>اسم التخصص<input required value={programDraft.name} onChange={e=>setProgramDraft({...programDraft,name:e.target.value})}/></label><label>رمز التخصص<input required value={programDraft.code} onChange={e=>setProgramDraft({...programDraft,code:e.target.value})}/></label></div><label>وصف مختصر<textarea value={programDraft.description} onChange={e=>setProgramDraft({...programDraft,description:e.target.value})}/></label><button className="primary" disabled={!isOwner||busy}>{busy?"جارٍ الحفظ...":"إضافة التخصص"}</button></form>
        <div className="table-wrap"><table><thead><tr><th>التخصص</th><th>الرمز</th><th>الوصف</th><th>الحالة</th></tr></thead><tbody>{programs.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.code}</td><td>{p.description||"—"}</td><td>{p.is_active?"نشط":"غير نشط"}</td></tr>)}{!programs.length&&<tr><td colSpan="4" className="empty">لا توجد تخصصات بعد.</td></tr>}</tbody></table></div>
        <form className="inline-admin-form" onSubmit={saveCriterion}><h4>إضافة معيار تربوي</h4><div className="field-grid"><label>رمز المعيار<input required value={criterionDraft.code} onChange={e=>setCriterionDraft({...criterionDraft,code:e.target.value})}/></label><label>عنوان المعيار<input required value={criterionDraft.title} onChange={e=>setCriterionDraft({...criterionDraft,title:e.target.value})}/></label></div><label>الوصف<textarea value={criterionDraft.description} onChange={e=>setCriterionDraft({...criterionDraft,description:e.target.value})}/></label><button className="primary" disabled={!isStaff||busy}>{busy?"جارٍ الحفظ...":"إضافة المعيار"}</button></form>
        <div className="table-wrap"><table><thead><tr><th>الرمز</th><th>المعيار</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{criteria.map(c=><tr key={c.id}><td>{c.code}</td><td>{c.title}</td><td>{c.is_active?"نشط":"غير نشط"}</td><td><button className="text-action" onClick={()=>toggleCriterion(c)} disabled={!isStaff}>{c.is_active?"تعطيل":"تفعيل"}</button></td></tr>)}</tbody></table></div>
      </section>}{page==="settings"&&<section className="panel"><h3>إعدادات المنصة</h3><p className="muted">معلومات الاتصال: {isConfigured?"Supabase متصل بإعدادات البيئة":"غير مضبوط"}</p><p className="muted">مخزن الملفات: <code>mi3yar-documents</code> — خاص.</p><p className="muted">لا تضع مفاتيح service_role في الواجهة أو مستودع GitHub.</p></section>}
      <footer>مِعيار © {new Date().getFullYear()} — منصة تعليمية للاستعداد للرخصة المهنية</footer>
    </main>
    {modal==="question"&&<div className="modal-backdrop"><form className="modal" onSubmit={saveQuestion}><ModalHead title="إضافة سؤال جديد" close={()=>setModal("")}/><label>نص السؤال<textarea required value={draft.question_text} onChange={e=>setDraft({...draft,question_text:e.target.value})}/></label><div className="field-grid"><label>المعيار<select value={draft.criterion_id} onChange={e=>setDraft({...draft,criterion_id:e.target.value})}><option value="">غير محدد</option>{criteria.map(c=><option key={c.id} value={c.id}>{c.code} — {c.title}</option>)}</select></label><label>المصدر<select value={draft.source_id} onChange={e=>setDraft({...draft,source_id:e.target.value})}><option value="">غير محدد</option>{sources.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label></div>{["a","b","c","d"].map((k,i)=><div className="field-grid" key={k}><label>الخيار {["أ","ب","ج","د"][i]}<input required value={draft[`option_${k}`]} onChange={e=>setDraft({...draft,[`option_${k}`]:e.target.value})}/></label><label>شرح الخيار<textarea required value={draft[`feedback_${k}`]} onChange={e=>setDraft({...draft,[`feedback_${k}`]:e.target.value})}/></label></div>)}<div className="field-grid"><label>الإجابة الصحيحة<select value={draft.correct_option} onChange={e=>setDraft({...draft,correct_option:e.target.value})}>{["A","B","C","D"].map(x=><option key={x}>{x}</option>)}</select></label><label>الصعوبة<select value={draft.difficulty} onChange={e=>setDraft({...draft,difficulty:e.target.value})}><option value="easy">سهل</option><option value="medium">متوسط</option><option value="hard">متقدم</option></select></label></div><label>التفسير العام<textarea required value={draft.explanation_correct} onChange={e=>setDraft({...draft,explanation_correct:e.target.value})}/></label><div className="field-grid"><label>رقم الصفحة<input value={draft.source_page} onChange={e=>setDraft({...draft,source_page:e.target.value})}/></label><label>النص المرجعي<textarea value={draft.source_excerpt} onChange={e=>setDraft({...draft,source_excerpt:e.target.value})}/></label></div><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal("")}>إلغاء</button><button className="primary" disabled={busy}>{busy?"جارٍ الحفظ...":"حفظ كمسودة"}</button></div></form></div>}
    {modal==="source"&&<div className="modal-backdrop"><form className="modal" onSubmit={uploadSource}><ModalHead title="رفع مصدر جديد" close={()=>setModal("")}/><label>اسم المصدر<input value={sourceDraft.title} onChange={e=>setSourceDraft({...sourceDraft,title:e.target.value})} placeholder="يُستخدم اسم الملف إذا تركته فارغاً"/></label><div className="field-grid"><label>الطبعة<input value={sourceDraft.edition} onChange={e=>setSourceDraft({...sourceDraft,edition:e.target.value})}/></label><label>الناشر<input value={sourceDraft.publisher} onChange={e=>setSourceDraft({...sourceDraft,publisher:e.target.value})}/></label></div><label>ملاحظات<textarea value={sourceDraft.notes} onChange={e=>setSourceDraft({...sourceDraft,notes:e.target.value})}/></label><label className="file-drop"><Upload size={22}/><b>{file?.name||"اختر PDF أو Word أو صورة"}</b><input type="file" accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt" required onChange={e=>setFile(e.target.files?.[0]||null)}/><small>الحد الأقصى 50 MB. الملف سيبقى خاصاً.</small></label><div className="alert">تنبيه: الرفع لا يستخرج النص أو ينشئ أسئلة تلقائياً بعد. هذه خطوة تالية منفصلة.</div><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal("")}>إلغاء</button><button className="primary" disabled={busy||!file}>{busy?"جارٍ الرفع...":"رفع وحفظ المصدر"}</button></div></form></div>}
  </div>;
}
function Toolbar({search,setSearch,loadWorkspace,placeholder}){return <div className="toolbar"><div className="search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={placeholder}/></div><button className="icon-button" onClick={loadWorkspace} title="تحديث"><RefreshCw size={17}/></button></div>}
function ModalHead({title,close}){return <div className="modal-head"><div><h3>{title}</h3><p>أدخل البيانات المطلوبة ثم احفظ.</p></div><button type="button" className="icon-button" onClick={close}><X/></button></div>}
function Stat({icon,label,value}){return <div className="stat"><div className="stat-icon">{icon}</div><div><strong>{value}</strong><span>{label}{key==="notifications"&&unreadNotifications>0?<b className="nav-unread-count">{unreadNotifications}</b>:null}</span></div></div>}
function Login({email,setEmail,password,setPassword,signIn,busy,error}){return <div className="login-page"><div className="login-card"><div className="brand login-brand"><div className="brand-mark">م</div><div><b>مِعيار</b><small>منصة الرخصة المهنية</small></div></div><span className="welcome-tag">مرحباً بعودتك</span><h1>تسجيل الدخول</h1><p>ادخل إلى مساحة إدارة المنصة.</p><form onSubmit={signIn}><label>البريد الإلكتروني<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label><label>كلمة المرور<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••"/></label>{error&&<div className="alert error">{error}</div>}<button className="primary full" disabled={busy}>{busy?"جارٍ الدخول...":"دخول إلى المنصة"}</button></form><small className="secure-note"><ShieldCheck size={14}/> اتصال آمن عبر Supabase Authentication</small></div></div>}
function Setup(){return <div className="setup-page"><div className="login-card"><div className="brand"><div className="brand-mark">م</div><b>مِعيار</b></div><h1>إعداد الاتصال بقاعدة البيانات</h1><p>أنشئ ملف <code>.env</code> في جذر المشروع، ثم أضف رابط مشروع Supabase ومفتاح النشر (anon/publishable key).</p><pre>VITE_SUPABASE_URL=...{"\n"}VITE_SUPABASE_ANON_KEY=...</pre><p className="warning">لا تضع مفتاح service_role في الواجهة أو في GitHub.</p></div></div>}
