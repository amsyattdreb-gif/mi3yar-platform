import React, { useEffect, useState } from "react";
import { supabase, isConfigured } from "./supabase";
import {
  BookOpen, LayoutDashboard, LogOut, Plus, Search, ShieldCheck,
  CircleHelp, FileText, Users, Settings, RefreshCw, X, CheckCircle2,
  AlertCircle, ExternalLink
} from "lucide-react";

const emptyQuestion = {
  question_text: "", option_a: "", option_b: "", option_c: "", option_d: "",
  correct_option: "A", explanation_correct: "",
  feedback_a: "", feedback_b: "", feedback_c: "", feedback_d: "",
  difficulty: "medium", status: "draft", source_page: "", source_excerpt: ""
};

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [questions, setQuestions] = useState([]);
  const [criteria, setCriteria] = useState([]);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [draft, setDraft] = useState(emptyQuestion);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState("dashboard");
  const [sources, setSources] = useState([]);
  const [users, setUsers] = useState([]);
  const [sourceModal, setSourceModal] = useState(false);
  const [sourceDraft, setSourceDraft] = useState({title:"",edition:"",publisher:"",file_name:"",public_url:"",notes:""});
  const [displayName, setDisplayName] = useState("");

  useEffect(() => {
    if (!isConfigured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user) loadWorkspace();
    else { setProfile(null); setQuestions([]); }
  }, [session]);

  async function loadWorkspace() {
    setError("");
    const { data: p, error: pe } = await supabase
      .from("profiles")
      .select("display_name,role")
      .eq("id", session.user.id)
      .maybeSingle();

    if (pe) {
      setError(pe.message);
      setProfile(null);
      setQuestions([]);
      setCriteria([]);
      return;
    }

    setProfile(p);
    setDisplayName(p?.display_name || "");
    const staff = ["owner", "admin", "editor"].includes(p?.role);
    if (!staff) {
      // Learner accounts must not fetch the administrative question bank.
      setQuestions([]);
      setCriteria([]);
      return;
    }

    const [{ data: q, error: qe }, { data: c, error: ce }] = await Promise.all([
      // Never send answer keys to the browser in the workspace list.
      supabase.from("questions").select("id,question_text,status,difficulty,created_at").order("created_at", { ascending: false }).limit(100),
      supabase.from("criteria").select("id,code,title").order("sort_order")
    ]);
    if (qe) setError(qe.message);
    if (ce) setError(ce.message);
    setQuestions(q || []);
    setCriteria(c || []);
  }

  async function loadSources() {
    const { data, error } = await supabase.from("sources").select("id,title,edition,publisher,file_name,public_url,notes,created_at").order("created_at", { ascending: false }).limit(200);
    if (error) setError(error.message); else setSources(data || []);
  }
  async function loadUsers() {
    const { data, error } = await supabase.from("profiles").select("id,display_name,role,created_at").order("created_at", { ascending: false }).limit(200);
    if (error) setError(error.message); else setUsers(data || []);
  }
  async function saveSource(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    const { error } = await supabase.from("sources").insert(sourceDraft);
    if (error) setError(error.message);
    else { setNotice("تم حفظ المصدر."); setSourceModal(false); setSourceDraft({title:"",edition:"",publisher:"",file_name:"",public_url:"",notes:""}); await loadSources(); }
    setBusy(false);
  }
  async function saveProfile(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    const { error } = await supabase.from("profiles").update({display_name:displayName}).eq("id",session.user.id);
    if (error) setError(error.message);
    else { setProfile({...profile,display_name:displayName}); setNotice("تم تحديث الاسم."); }
    setBusy(false);
  }
  async function signIn(e) {
    e.preventDefault(); setBusy(true); setError("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(error.message);
    setBusy(false);
  }

  async function signOut() { await supabase.auth.signOut(); }

  async function saveQuestion(e) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    const payload = { ...draft, created_by: session.user.id, updated_by: session.user.id };
    const { error } = await supabase.from("questions").insert(payload);
    if (error) setError(error.message);
    else { setNotice("تم حفظ السؤال كمسودة."); setModal(false); setDraft(emptyQuestion); await loadWorkspace(); }
    setBusy(false);
  }

  async function publishQuestion(id) {
    const { error } = await supabase.from("questions").update({ status: "published", updated_by: session.user.id }).eq("id", id);
    if (error) setError(error.message); else { setNotice("تم نشر السؤال."); await loadWorkspace(); }
  }

  async function deleteQuestion(id) {
    if (!window.confirm("هل تريد حذف هذا السؤال؟")) return;
    const { error } = await supabase.from("questions").delete().eq("id", id);
    if (error) setError(error.message); else { setNotice("تم حذف السؤال."); await loadWorkspace(); }
  }

  if (!isConfigured) return <Setup />;
  if (!session) return <Login {...{email,setEmail,password,setPassword,signIn,busy,error}} />;

  const isStaff = ["owner", "admin", "editor"].includes(profile?.role);
  const visibleQuestions = questions.filter(q => q.question_text?.includes(search));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">م</div><div><b>مِعيار</b><small>منصة الرخصة المهنية</small></div></div>
        <div className="side-label">مساحة الإدارة</div>
        <button type="button" className={`nav-item ${activeSection === "dashboard" ? "active" : ""}`} onClick={() => setActiveSection("dashboard")}><LayoutDashboard size={18}/> لوحة التحكم</button>
        <button type="button" className={`nav-item ${activeSection === "questions" ? "active" : ""}`} onClick={() => setActiveSection("questions")}><BookOpen size={18}/> بنك الأسئلة</button>
        <button type="button" className={`nav-item ${activeSection === "sources" ? "active" : ""}`} onClick={() => {setActiveSection("sources"); loadSources();}}><FileText size={18}/> المصادر والمراجع</button>
        <button type="button" className={`nav-item ${activeSection === "users" ? "active" : ""}`} onClick={() => {setActiveSection("users"); loadUsers();}}><Users size={18}/> المستخدمون</button>
        <button type="button" className={`nav-item ${activeSection === "settings" ? "active" : ""}`} onClick={() => setActiveSection("settings")}><Settings size={18}/> الإعدادات</button>
        <div className="sidebar-bottom">
          <div className="owner-chip"><ShieldCheck size={17}/><span>{profile?.role === "owner" ? "مالك المنصة" : profile?.role || "مستخدم"}</span></div>
          <button className="logout" onClick={signOut}><LogOut size={17}/> تسجيل الخروج</button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div><span className="eyebrow">مساحة العمل</span><h1>{({dashboard:"لوحة التحكم",questions:"بنك الأسئلة",sources:"المصادر والمراجع",users:"المستخدمون",settings:"الإعدادات"})[activeSection]}</h1></div>
          <div className="top-user"><span className="avatar">{(profile?.display_name || session.user.email || "م").slice(0,1)}</span><div><b>{profile?.display_name || "مستخدم مِعيار"}</b><small>{session.user.email}</small></div></div>
        </header>

        {(notice || error) && <div className={error ? "alert error" : "alert success"}>{error ? <AlertCircle size={18}/> : <CheckCircle2 size={18}/>} {error || notice}<button onClick={() => {setError("");setNotice("");}}><X size={16}/></button></div>}
        {activeSection === "dashboard" && (<>
        <section className="welcome">
          <div><span className="welcome-tag">أهلاً بك في مِعيار</span><h2>إدارة المحتوى التعليمي تبدأ من هنا</h2><p>أضف الأسئلة، راجع مصادرها، وتابع جاهزية بنك التربوي العام.</p></div>
          <div className="welcome-icon"><BookOpen size={42}/></div>
        </section>



        {!isStaff && <div className="alert error"><AlertCircle size={18}/> هذا الحساب لا يملك صلاحية الإدارة. راجع تعيين دور owner في جدول profiles.</div>}

        <section className="stats">
          <Stat icon={<CircleHelp/>} label="إجمالي الأسئلة المحمّلة" value={questions.length}/>
          <Stat icon={<CheckCircle2/>} label="أسئلة منشورة" value={questions.filter(q=>q.status==="published").length}/>
          <Stat icon={<FileText/>} label="معايير تربوية" value={criteria.length}/>
          <Stat icon={<BookOpen/>} label="مسودات للمراجعة" value={questions.filter(q=>q.status!=="published").length}/>
        </section>

        <section className="panel">
          <div className="panel-head"><div><h3>بنك الأسئلة</h3><p>إدارة الأسئلة ومراجعة حالتها قبل النشر</p></div><button className="primary" onClick={()=>setModal(true)} disabled={!isStaff}><Plus size={17}/> إضافة سؤال</button></div>
          <div className="toolbar"><div className="search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث في نص السؤال..."/></div><button className="icon-button" onClick={loadWorkspace} title="تحديث"><RefreshCw size={17}/></button></div>
          <div className="table-wrap"><table><thead><tr><th>السؤال</th><th>الصعوبة</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
            <tbody>{visibleQuestions.length ? visibleQuestions.map(q=><tr key={q.id}><td className="question-cell">{q.question_text}</td><td>{q.difficulty==="easy"?"سهل":q.difficulty==="hard"?"متقدم":"متوسط"}</td><td><span className={`status ${q.status}`}>{q.status==="published"?"منشور":q.status==="draft"?"مسودة":q.status}</span></td><td className="actions">{q.status!=="published" && <button className="text-action" onClick={()=>publishQuestion(q.id)} disabled={!isStaff}>نشر</button>}<button className="danger-action" onClick={()=>deleteQuestion(q.id)} disabled={!isStaff}>حذف</button></td></tr>) : <tr><td colSpan="4" className="empty">لا توجد أسئلة بعد. ابدأ بإضافة أول سؤال إلى البنك.</td></tr>}</tbody>
          </table></div>
        </section>
        </>)}
        {activeSection === "questions" && (<>
          <section className="panel">
            <div className="panel-head"><div><h3>بنك الأسئلة</h3><p>إدارة الأسئلة ومراجعة حالتها قبل النشر</p></div><button className="primary" onClick={()=>setModal(true)} disabled={!isStaff}><Plus size={17}/> إضافة سؤال</button></div>
            <div className="toolbar"><div className="search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث في نص السؤال..."/></div><button className="icon-button" onClick={loadWorkspace} title="تحديث"><RefreshCw size={17}/></button></div>
            <div className="table-wrap"><table><thead><tr><th>السؤال</th><th>الصعوبة</th><th>الحالة</th><th>الإجراءات</th></tr></thead><tbody>{visibleQuestions.length ? visibleQuestions.map(q=><tr key={q.id}><td className="question-cell">{q.question_text}</td><td>{q.difficulty==="easy"?"سهل":q.difficulty==="hard"?"متقدم":"متوسط"}</td><td><span className={`status ${q.status}`}>{q.status==="published"?"منشور":q.status==="draft"?"مسودة":q.status}</span></td><td className="actions">{q.status!=="published" && <button className="text-action" onClick={()=>publishQuestion(q.id)} disabled={!isStaff}>نشر</button>}<button className="danger-action" onClick={()=>deleteQuestion(q.id)} disabled={!isStaff}>حذف</button></td></tr>) : <tr><td colSpan="4" className="empty">لا توجد أسئلة بعد. ابدأ بإضافة أول سؤال إلى البنك.</td></tr>}</tbody></table></div>
          </section>
        </>)}
        {activeSection === "sources" && <section className="panel">
          <div className="panel-head"><div><h3>المصادر والمراجع</h3><p>إدارة المراجع المستخدمة في بناء الأسئلة.</p></div><button className="primary" onClick={()=>setSourceModal(true)} disabled={!isStaff}><Plus size={17}/> إضافة مصدر</button></div>
          <div className="toolbar"><button className="icon-button" onClick={loadSources} title="تحديث"><RefreshCw size={17}/></button></div>
          <div className="table-wrap"><table><thead><tr><th>عنوان المصدر</th><th>الطبعة</th><th>الناشر</th><th>اسم الملف</th><th>الرابط</th></tr></thead><tbody>
          {sources.length ? sources.map(x=><tr key={x.id}><td>{x.title}</td><td>{x.edition||"—"}</td><td>{x.publisher||"—"}</td><td>{x.file_name||"—"}</td><td>{x.public_url?<a href={x.public_url} target="_blank" rel="noreferrer">فتح المصدر</a>:"—"}</td></tr>) : <tr><td colSpan="5" className="empty">لا توجد مصادر مسجلة بعد. أضف أول مرجع.</td></tr>}
          </tbody></table></div>
        </section>}
        {activeSection === "users" && <section className="panel">
          <div className="panel-head"><div><h3>المستخدمون</h3><p>عرض الحسابات والأدوار. تغيير الأدوار غير متاح هنا.</p></div><button className="icon-button" onClick={loadUsers} title="تحديث"><RefreshCw size={17}/></button></div>
          <div className="table-wrap"><table><thead><tr><th>الاسم</th><th>الدور</th><th>تاريخ الإنشاء</th></tr></thead><tbody>
          {users.length ? users.map(x=><tr key={x.id}><td>{x.display_name||"—"}</td><td>{x.role||"—"}</td><td>{x.created_at?new Date(x.created_at).toLocaleDateString("ar-SA"):"—"}</td></tr>) : <tr><td colSpan="3" className="empty">لا توجد حسابات ظاهرة أو لا تملك صلاحية عرضها.</td></tr>}
          </tbody></table></div>
        </section>}
        {activeSection === "settings" && <section className="panel">
          <div className="panel-head"><div><h3>الإعدادات</h3><p>إعدادات الملف الشخصي للحساب الحالي.</p></div></div>
          <form onSubmit={saveProfile} className="settings-form"><label>الاسم المعروض<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required maxLength="80"/></label><label>البريد الإلكتروني<input value={session.user.email||""} readOnly/></label><label>الدور<input value={profile?.role||"user"} readOnly/></label><button className="primary" disabled={busy}>حفظ التغييرات</button></form>
        </section>}
        {sourceModal && <div className="modal-backdrop"><form className="modal" onSubmit={saveSource}>
          <div className="modal-head"><div><h3>إضافة مصدر جديد</h3><p>سجّل بيانات المرجع لربطه بالأسئلة.</p></div><button type="button" className="icon-button" onClick={()=>setSourceModal(false)}><X/></button></div>
          <label>عنوان المصدر<input required value={sourceDraft.title} onChange={e=>setSourceDraft({...sourceDraft,title:e.target.value})}/></label>
          <div className="field-grid"><label>الطبعة<input value={sourceDraft.edition} onChange={e=>setSourceDraft({...sourceDraft,edition:e.target.value})}/></label><label>الناشر<input value={sourceDraft.publisher} onChange={e=>setSourceDraft({...sourceDraft,publisher:e.target.value})}/></label></div>
          <label>اسم الملف<input value={sourceDraft.file_name} onChange={e=>setSourceDraft({...sourceDraft,file_name:e.target.value})}/></label>
          <label>الرابط العام<input type="url" value={sourceDraft.public_url} onChange={e=>setSourceDraft({...sourceDraft,public_url:e.target.value})}/></label>
          <label>ملاحظات<textarea value={sourceDraft.notes} onChange={e=>setSourceDraft({...sourceDraft,notes:e.target.value})}/></label>
          <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setSourceModal(false)}>إلغاء</button><button className="primary" disabled={busy}>{busy?"جارٍ الحفظ...":"حفظ المصدر"}</button></div>
        </form></div>}
        <footer>مِعيار © {new Date().getFullYear()} — منصة تعليمية للاستعداد للرخصة المهنية</footer>
      </main>

      {modal && <div className="modal-backdrop"><form className="modal" onSubmit={saveQuestion}>
        <div className="modal-head"><div><h3>إضافة سؤال جديد</h3><p>أدخل السؤال والاختيارات والتغذية الراجعة لكل اختيار.</p></div><button type="button" className="icon-button" onClick={()=>setModal(false)}><X/></button></div>
        <label>نص السؤال<textarea required value={draft.question_text} onChange={e=>setDraft({...draft,question_text:e.target.value})}/></label>
        {["a","b","c","d"].map((k,i)=><div className="field-grid" key={k}><label>الخيار {["أ","ب","ج","د"][i]}<input required value={draft[`option_${k}`]} onChange={e=>setDraft({...draft,[`option_${k}`]:e.target.value})}/></label><label>شرح هذا الخيار<textarea required value={draft[`feedback_${k}`]} onChange={e=>setDraft({...draft,[`feedback_${k}`]:e.target.value})}/></label></div>)}
        <div className="field-grid"><label>الإجابة الصحيحة<select value={draft.correct_option} onChange={e=>setDraft({...draft,correct_option:e.target.value})}><option value="A">أ</option><option value="B">ب</option><option value="C">ج</option><option value="D">د</option></select></label><label>مستوى الصعوبة<select value={draft.difficulty} onChange={e=>setDraft({...draft,difficulty:e.target.value})}><option value="easy">سهل</option><option value="medium">متوسط</option><option value="hard">متقدم</option></select></label></div>
        <label>التفسير العام للإجابة الصحيحة<textarea required value={draft.explanation_correct} onChange={e=>setDraft({...draft,explanation_correct:e.target.value})}/></label>
        <div className="field-grid"><label>رقم الصفحة في المصدر<input value={draft.source_page} onChange={e=>setDraft({...draft,source_page:e.target.value})}/></label><label>النص المرجعي<textarea value={draft.source_excerpt} onChange={e=>setDraft({...draft,source_excerpt:e.target.value})}/></label></div>
        <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal(false)}>إلغاء</button><button className="primary" disabled={busy}>{busy?"جارٍ الحفظ...":"حفظ كمسودة"}</button></div>
      </form></div>}
    </div>
  );
}

function Stat({icon,label,value}) { return <div className="stat"><div className="stat-icon">{icon}</div><div><strong>{value}</strong><span>{label}</span></div></div>; }

function Login({email,setEmail,password,setPassword,signIn,busy,error}) {
  return <div className="login-page"><div className="login-card"><div className="brand login-brand"><div className="brand-mark">م</div><div><b>مِعيار</b><small>منصة الرخصة المهنية</small></div></div><span className="welcome-tag">مرحباً بعودتك</span><h1>تسجيل الدخول</h1><p>ادخل إلى مساحة إدارة المنصة.</p><form onSubmit={signIn}><label>البريد الإلكتروني<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com"/></label><label>كلمة المرور<input type="password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••"/></label>{error&&<div className="alert error">{error}</div>}<button className="primary full" disabled={busy}>{busy?"جارٍ الدخول...":"دخول إلى المنصة"}</button></form><small className="secure-note"><ShieldCheck size={14}/> اتصال آمن عبر Supabase Authentication</small></div></div>;
}

function Setup() {
  return <div className="setup-page"><div className="login-card"><div className="brand"><div className="brand-mark">م</div><b>مِعيار</b></div><h1>إعداد الاتصال بقاعدة البيانات</h1><p>أنشئ ملف <code>.env</code> في جذر المشروع، ثم أضف رابط مشروع Supabase ومفتاح النشر (anon/publishable key).</p><pre>VITE_SUPABASE_URL=...{"\n"}VITE_SUPABASE_ANON_KEY=...</pre><p className="warning">لا تضع مفتاح service_role في الواجهة أو في GitHub.</p></div></div>;
}