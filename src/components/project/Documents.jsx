import React, { Fragment } from "react";
import { getToken, downloadCSV, rebalancePrintTableWidths, api } from "../../utils/helpers";
import { downloadStyledXlsx } from "../../utils/templateExport";
import { RA_FONT, RA_LS, RA_LS_HDR, RA_GREY, CT_FONT, CT_LS, CT_LS_HDR, CS_HL_BG, cycleHighlight, CSHighlightDot, CSNameField, CSHeadshot } from "../ui/DocHelpers";
import { RISK_ASSESSMENT_INIT } from "../../data/riskAssessmentInit";
import { CONTRACT_DOC_TYPES, CONTRACT_TYPE_LABELS, GENERAL_TERMS_DOC } from "../agents/ContractCody";

export default function Documents({
  T, isMobile, p, projectHydrated,
  vendors, setVendors,
  documentsSubSection, setDocumentsSubSection,
  callSheetStore, setCallSheetStore, activeCSVersion, setActiveCSVersion,
  riskAssessmentStore, setRiskAssessmentStore, activeRAVersion, setActiveRAVersion,
  contractDocStore, setContractDocStore, activeContractVersion, setActiveContractVersion,
  dietaryStore, setDietaryStore, activeDietaryVersion, setActiveDietaryVersion,
  dietaryTab, setDietaryTab,
  ctSignShareUrl, setCtSignShareUrl, ctSignShareLoading, setCtSignShareLoading,
  ctTypeModalOpen, setCtTypeModalOpen,
  permitsSubSection, setPermitsSubSection,
  csCreateMenuDocs, setCsCreateMenuDocs, setCsDuplicateModal, setCsDuplicateSearch,
  setRaDuplicateModal, setRaDuplicateSearch,
  createMenuOpen, setCreateMenuOpen, setDuplicateModal, setDuplicateSearch,
  pushUndo, archiveItem, pushNav, showAlert,
  getProjectFiles, addProjectFiles, buildPath,
  projectInfoRef, setProjectInfo, syncProjectInfoToDocs, CALLSHEET_INIT, DIETARY_INIT,
  CSLogoSlot, CSAddBtn, CSEditField, CSEditTextarea, CSResizableImage, CSXbtn,
  BtnExport, UploadZone, DietaryTagSelect, DietaryMultiTagSelect, SignaturePad, TICell,
  CS_FONT, CS_LS, PRINT_CLEANUP_CSS,
}) {
  // Documents sub-navigation — Call Sheet, Risk Assessment, Contracts, Permits
  const DOC_CARDS = [
    {key:"callsheet",  emoji:"📋", label:"Call Sheet"},
    {key:"risk",       emoji:"⚠️", label:"Risk Assessment"},
    {key:"contracts",  emoji:"📝", label:"Contracts"},
    {key:"dietaries",  emoji:"🍽️", label:"Dietaries"},
    {key:"permits",    emoji:"📄", label:"Permits"},
  ];

  if (!documentsSubSection) return (
    <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:14}}>
      {DOC_CARDS.map(c=>(
        <a key={c.key} href={buildPath("Projects",p.id,"Documents",c.key)} onClick={(e)=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();setDocumentsSubSection(c.key);pushNav("Projects",p,"Documents",c.key);}} className="proj-card" style={{borderRadius:16,padding:"22px 20px",background:T.surface,border:`1px solid ${T.border}`,cursor:"pointer",display:"flex",alignItems:"center",gap:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",transition:"border-color 0.15s",textDecoration:"none",color:"inherit"}}>
          <span style={{fontSize:28}}>{c.emoji}</span>
          <div>
            <div style={{fontSize:14,fontWeight:700,color:T.text}}>{c.label}</div>
            <div style={{fontSize:12,color:T.muted,marginTop:2}}>Open {c.label.toLowerCase()}</div>
          </div>
        </a>
      ))}
    </div>
  );

  // Back button for all document sub-sections
  const docBack = <button onClick={()=>window.history.back()} style={{background:"none",border:"none",color:T.link,fontSize:13,cursor:"pointer",fontFamily:"inherit",padding:0,marginBottom:16,display:"flex",alignItems:"center",gap:4}}>‹ Back to Documents</button>;

  // A logo uploaded on any document is remembered at the project level so newly
  // created documents inherit it automatically instead of needing a re-upload —
  // mirrors the existing shootName/shootDate pre-fill pattern below.
  const fillSharedLogos = (target) => {
    const info = (projectInfoRef.current||{})[p.id];
    if (!info) return;
    if (info.clientLogo && !target.clientLogo) target.clientLogo = info.clientLogo;
    if (info.agencyLogo && !target.agencyLogo) target.agencyLogo = info.agencyLogo;
    if (info.productionLogo && !target.productionLogo) target.productionLogo = info.productionLogo;
  };

  if (documentsSubSection==="callsheet") {
    const csVersions = callSheetStore[p.id] || [];
    const addCSNew = () => {
      pushUndo("add call sheet");
      const newId = Date.now();
      const newCS = {id:newId,label:`${p.name} Call Sheet V${csVersions.length+1}`,...JSON.parse(JSON.stringify(CALLSHEET_INIT))};
      newCS.shootName=`${p.client||""} | ${p.name}`.replace(/^TEMPLATE \| /,"");
      const _pi2=(projectInfoRef.current||{})[p.id];
      if(_pi2){if(_pi2.shootName)newCS.shootName=_pi2.shootName;if(_pi2.shootDate)newCS.date=_pi2.shootDate;if(_pi2.shootLocation&&newCS.venueRows){const lr=newCS.venueRows.find(r=>r.label==="LOCATIONS");if(lr)lr.value=_pi2.shootLocation;}}
      fillSharedLogos(newCS);
      setCallSheetStore(prev=>{const store=JSON.parse(JSON.stringify(prev));if(!store[p.id])store[p.id]=[];store[p.id].push(newCS);return store;});
      setActiveCSVersion(csVersions.length);
      const logoImg=new Image();logoImg.crossOrigin="anonymous";logoImg.onload=()=>{try{const cv=document.createElement("canvas");cv.width=logoImg.naturalWidth;cv.height=logoImg.naturalHeight;cv.getContext("2d").drawImage(logoImg,0,0);const dataUrl=cv.toDataURL("image/png");setCallSheetStore(prev=>{const s=JSON.parse(JSON.stringify(prev));const arr=s[p.id]||[];const idx=arr.findIndex(e=>e.id===newId);if(idx>=0&&!arr[idx].productionLogo){arr[idx].productionLogo=dataUrl;}return s;});}catch{}};logoImg.src="/onna-default-logo.png";
    };
    const deleteCS = (idx) => { if(!confirm("Delete this call sheet? This will be moved to Deleted."))return; pushUndo("delete call sheet"); const csData=JSON.parse(JSON.stringify((callSheetStore[p.id]||[])[idx])); if(csData)archiveItem('callSheets',{projectId:p.id,callSheet:csData}); setCallSheetStore(prev => { const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; arr.splice(idx, 1); store[p.id] = arr; return store; }); setActiveCSVersion(null); };

    // ── List view: no call sheet selected ──
    if (activeCSVersion === null || csVersions.length === 0) {
      // Don't claim "no call sheets yet" with confidence until this project
      // has actually synced with the server this session — the cache this
      // renders from first can be behind (another tab/device added one
      // since this browser last saved), and a confidently-empty list that
      // then silently grows a moment later reads exactly like data loss.
      if (!projectHydrated && csVersions.length === 0) {
        return (
          <div>
            {docBack}
            <div style={{padding:44,textAlign:"center"}}><div style={{fontSize:13,color:T.muted}}>Syncing call sheets…</div></div>
          </div>
        );
      }
      return (
        <div>
          {docBack}
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
            <div style={{fontSize:16,fontWeight:700,color:T.text}}>Call Sheets</div>
            <div style={{position:"relative"}}>
              <button onClick={()=>setCsCreateMenuDocs(prev=>!prev)} style={{padding:"7px 16px",borderRadius:9,background:T.accent,color:"#fff",border:"none",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>+ New Call Sheet ▾</button>
              {csCreateMenuDocs&&<div onClick={()=>setCsCreateMenuDocs(false)} style={{position:"fixed",inset:0,zIndex:9998}} />}
              {csCreateMenuDocs&&(
                <div style={{position:"absolute",top:36,right:0,zIndex:9999,background:"#fff",border:"1px solid #e0e0e0",borderRadius:10,boxShadow:"0 4px 16px rgba(0,0,0,0.12)",minWidth:180,overflow:"hidden"}}>
                  <div onClick={()=>{setCsCreateMenuDocs(false);addCSNew();}} style={{padding:"10px 16px",fontSize:12,fontWeight:600,cursor:"pointer",color:"#1d1d1f",fontFamily:"inherit",borderBottom:"1px solid #f0f0f0"}} onMouseEnter={e=>e.currentTarget.style.background="#f5f5f7"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>+ New Blank</div>
                  <div onClick={()=>{setCsCreateMenuDocs(false);setCsDuplicateModal({origin:"docs"});setCsDuplicateSearch("");}} style={{padding:"10px 16px",fontSize:12,fontWeight:600,cursor:"pointer",color:"#1d1d1f",fontFamily:"inherit"}} onMouseEnter={e=>e.currentTarget.style.background="#f5f5f7"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>Duplicate Existing</div>
                </div>
              )}
            </div>
          </div>
          {csVersions.length===0 && <div style={{borderRadius:14,background:"#fafafa",border:`1.5px dashed ${T.border}`,padding:44,textAlign:"center"}}><div style={{fontSize:13,color:T.muted}}>No call sheets yet. Click "+ New Call Sheet" to get started.</div></div>}
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {csVersions.map((cs,i)=>{
              const deptCount=(cs.departments||[]).length;
              const crewCount=(cs.departments||[]).reduce((sum,d)=>(d.crew||[]).length+sum,0);
              return(
                <div key={cs.id} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const d=e.dataTransfer.getData("text/plain");if(d.startsWith("cs:")){const from=+d.split(":")[1];if(from!==i){pushUndo("reorder call sheets");setCallSheetStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const[m]=arr.splice(from,1);arr.splice(i,0,m);store[p.id]=arr;return store;});}}}} style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:12,padding:"16px 20px",display:"flex",alignItems:"center",gap:14,cursor:"pointer",transition:"border-color 0.15s"}} onClick={()=>setActiveCSVersion(i)} onMouseEnter={e=>e.currentTarget.style.borderColor=T.accent} onMouseLeave={e=>e.currentTarget.style.borderColor=T.border}>
                  <span draggable onDragStart={e=>{e.stopPropagation();e.dataTransfer.setData("text/plain","cs:"+i);}} style={{color:T.muted,fontSize:14,cursor:"grab",userSelect:"none"}} onClick={e=>e.stopPropagation()}>☰</span>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <span style={{fontSize:8,fontWeight:700,letterSpacing:1,textTransform:"uppercase",background:"#eee",padding:"2px 8px",borderRadius:4,color:"#555"}}>CS</span>
                      <span style={{fontSize:8,fontWeight:600,letterSpacing:0.5,background:crewCount>0?"#e8f5e9":"#f5f5f5",color:crewCount>0?"#2e7d32":"#999",padding:"2px 8px",borderRadius:4}}>{deptCount} dept{deptCount!==1?"s":""} · {crewCount} crew</span>
                    </div>
                    <div style={{fontSize:13,fontWeight:600,color:T.text}}>{cs.label||"Untitled"}</div>
                    <div style={{fontSize:11,color:T.muted,marginTop:2}}>{cs.date||"No date set"}</div>
                  </div>
                  <div style={{display:"flex",gap:6}} onClick={e=>e.stopPropagation()}>
                    <button onClick={()=>deleteCS(i)} style={{padding:"4px 10px",borderRadius:7,background:"#fff5f5",color:"#c0392b",border:"1px solid #f5c6cb",fontSize:10,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Delete</button>
                  </div>
                </div>
              ); })}
          </div>
        </div>
      );
    }

    // Same reasoning as the list view above, but for the editor itself: a
    // stale cached copy of THIS call sheet rendered — and made immediately
    // editable — before the real sync lands is exactly how content "goes
    // missing": any edit made against the wrong baseline starts from data
    // that's about to be replaced. Wait for a confirmed sync before opening
    // the editor at all, rather than letting the "weird lag" show briefly.
    if (!projectHydrated) {
      return (
        <div>
          {docBack}
          <div style={{padding:44,textAlign:"center"}}><div style={{fontSize:13,color:T.muted}}>Syncing latest call sheet…</div></div>
        </div>
      );
    }

    // ── Detail view: editing a specific call sheet ──
    const csIdx = Math.min(activeCSVersion, csVersions.length - 1);
    const csData = csVersions[csIdx] || csVersions[0];
    if(!csData) { setActiveCSVersion(null); return null; }

    const csU = (path, val) => {
      if (pushUndo) pushUndo("edit call sheet");
      setCallSheetStore(prev => {
        const store = JSON.parse(JSON.stringify(prev));
        const arr = store[p.id] || [];
        const idx = Math.min(csIdx, arr.length - 1);
        const d = arr[idx];
        const k = path.split("."); let o = d;
        for (let i = 0; i < k.length - 1; i++) o = o[k[i]];
        o[k[k.length - 1]] = val;
        arr[idx] = d; store[p.id] = arr; return store;
      });
    };
    // Logos uploaded on the Call Sheet are remembered at the project level, so
    // the same logo automatically fills in on Dietary/Travel/Risk Assessment
    // docs for this project instead of having to be re-uploaded everywhere.
    // Only fills documents that don't already have their own logo set.
    const csSetLogo = (key, val) => {
      csU(key, val);
      if (val) {
        const info = { ...((projectInfoRef.current||{})[p.id]||{}), [key]: val };
        // Go through setProjectInfo (not just the ref) so this actually
        // persists — its own effect mirrors to the ref, localStorage, and the
        // server. Mutating the ref directly is invisible to a fresh page load
        // and gets clobbered the next time setProjectInfo fires from anywhere.
        if (setProjectInfo) setProjectInfo(prev=>({...prev,[p.id]:info}));
        else projectInfoRef.current = { ...(projectInfoRef.current||{}), [p.id]: info };
        if (syncProjectInfoToDocs) syncProjectInfoToDocs(p.id, info);
      }
    };
    const csSet = (fn) => {
      if (pushUndo) pushUndo("edit call sheet");
      setCallSheetStore(prev => {
        const store = JSON.parse(JSON.stringify(prev));
        const arr = store[p.id] || [];
        if(arr.length===0)return store;
        const idx = Math.min(csIdx, arr.length - 1);
        arr[idx] = fn(arr[idx]);
        store[p.id] = arr; return store;
      });
    };
    const csSetTempC = (cKey, fKey, val) => csSet(d => { const n = parseFloat(val); return { ...d, [cKey]: val, [fKey]: val === "" ? "" : (isNaN(n) ? d[fKey] : String(Math.round(n * 9 / 5 + 32))) }; });
    const csSetTempF = (cKey, fKey, val) => csSet(d => { const n = parseFloat(val); return { ...d, [fKey]: val, [cKey]: val === "" ? "" : (isNaN(n) ? d[cKey] : String(Math.round((n - 32) * 5 / 9))) }; });
    // Weather's small time stats (Sunrise/Sunset/Blue Hour) used to be three
    // fixed, un-renamable fields. Normalized into a free-form array so each
    // one can be relabeled (e.g. "Blue Hour" -> "Golden Hour"), removed, or
    // added to — call sheets saved before this change had no weatherStats
    // array at all, so derive one from the legacy fields the first time.
    const csWeatherStats = (cs) => Array.isArray(cs.weatherStats) ? cs.weatherStats : [
      {id:1,label:"SUNRISE",value:cs.weatherSunrise||""},
      {id:2,label:"SUNSET",value:cs.weatherSunset||""},
      {id:3,label:"BLUE HOUR",value:cs.weatherBlueHour||""},
    ];
    const setWeatherStat = (i, patch) => csSet(d => ({...d, weatherStats: csWeatherStats(d).map((s,j)=>j===i?{...s,...patch}:s)}));
    const addWeatherStat = () => csSet(d => ({...d, weatherStats: [...csWeatherStats(d), {id:Date.now()+Math.random(), label:"", value:""}]}));
    const rmWeatherStat = (i) => csSet(d => ({...d, weatherStats: csWeatherStats(d).filter((_,j)=>j!==i)}));
    const addScheduleRow = () => csSet(d => ({...d, schedule:[...d.schedule,{time:"",activity:"",notes:""}]}));
    const rmScheduleRow = i => { if(!confirm("Remove this schedule row?"))return; csSet(d => ({...d, schedule:d.schedule.filter((_,j)=>j!==i)})); };
    const moveScheduleRow = (i,dir) => csSet(d => { const a=[...d.schedule]; const j=i+dir; if(j<0||j>=a.length)return d; [a[i],a[j]]=[a[j],a[i]]; return {...d, schedule:a}; });
    const moveContactLine = (i,dir) => csSet(d => { const a=[...(d.productionContactsExtra||[])]; const j=i+dir; if(j<0||j>=a.length)return d; [a[i],a[j]]=[a[j],a[i]]; return {...d, productionContactsExtra:a}; });
    // MAP used to support only one link/image; migrate that legacy shape (plus
    // any extraMapImages) into a list of locations the first time it's read,
    // so multiple map links each with their own image/note are supported.
    const csMapLocations = () => {
      if (Array.isArray(csData.mapLocations)) return csData.mapLocations;
      const legacy = [{id:1, link:csData.mapLink||"", image:csData.mapImage||null}];
      (csData.extraMapImages||[]).forEach((img,i)=>legacy.push({id:2+i, link:"", image:img}));
      return legacy;
    };
    const csUpdateMapLoc = (i, patch) => csSet(d => { const locs=csMapLocations().map((l,j)=>j===i?{...l,...patch}:l); return {...d, mapLocations:locs}; });
    const csAddMapLoc = () => csSet(d => ({...d, mapLocations:[...csMapLocations(), {id:Date.now(), link:"", image:null}]}));
    const csRmMapLoc = (i) => csSet(d => ({...d, mapLocations:csMapLocations().filter((_,j)=>j!==i)}));
    const addSchedule = () => csSet(d => ({...d, extraSchedules:[...(d.extraSchedules||[]),{title:"ADDITIONAL SCHEDULE",rows:[{time:"",activity:"",notes:""}]}]}));
    const rmSchedule = si => { if(!confirm("Remove this whole schedule block?"))return; csSet(d => ({...d, extraSchedules:(d.extraSchedules||[]).filter((_,j)=>j!==si)})); };
    const moveSchedule = (from,to) => csSet(d => { const a=[...(d.extraSchedules||[])]; if(to<0||to>=a.length)return d; const[m]=a.splice(from,1); a.splice(to,0,m); return {...d, extraSchedules:a}; });
    const addExtraScheduleRow = si => csSet(d => {d.extraSchedules[si].rows.push({time:"",activity:"",notes:""}); return d;});
    const rmExtraScheduleRow = (si,i) => { if(!confirm("Remove this schedule row?"))return; csSet(d => {d.extraSchedules[si].rows.splice(i,1); return d;}); };
    const moveExtraScheduleRow = (si,i,dir) => csSet(d => { const rows=[...d.extraSchedules[si].rows]; const j=i+dir; if(j<0||j>=rows.length)return d; [rows[i],rows[j]]=[rows[j],rows[i]]; const xs=[...d.extraSchedules]; xs[si]={...xs[si],rows}; return {...d, extraSchedules:xs}; });
    const addVenueRow = () => csSet(d => ({...d, venueRows:[...d.venueRows,{label:"",value:""}]}));
    const rmVenueRow = i => { if(!confirm("Remove this row?"))return; csSet(d => ({...d, venueRows:d.venueRows.filter((_,j)=>j!==i)})); };
    const addCrew = di => csSet(d => {d.departments[di].crew.push({role:"",name:"",mobile:"",email:"",callTime:""}); return d;});
    // Keeps a running contact book of everyone ever entered on a call sheet.
    // Fires on blur (not every keystroke) once a crew row has a name plus a
    // mobile or email: matches an existing vendor by name (case-insensitive)
    // and only fills in whatever that vendor is missing — never overwrites a
    // vendor's existing details — or creates a brand-new one, categorized by
    // their call sheet role, so it's useful as a real vendor directory and
    // immediately available for the autofill dropdown next time.
    const saveCrewToVendors = (cr) => {
      if (!setVendors || !cr.name || !cr.name.trim() || !((cr.mobile||"").trim() || (cr.email||"").trim())) return;
      const name = cr.name.trim();
      const existing = (vendors||[]).find(v => v.name && v.name.trim().toLowerCase() === name.toLowerCase());
      if (existing) {
        const patch = {};
        const newMobile = (cr.mobile||"").trim(), newEmail = (cr.email||"").trim();
        if (!existing.phone && newMobile) patch.phone = newMobile;
        else if (newMobile && existing.phone && existing.phone.trim() !== newMobile && confirm(`Update ${name}'s mobile on file from "${existing.phone}" to "${newMobile}"?`)) patch.phone = newMobile;
        if (!existing.email && newEmail) patch.email = newEmail;
        else if (newEmail && existing.email && existing.email.trim().toLowerCase() !== newEmail.toLowerCase() && confirm(`Update ${name}'s email on file from "${existing.email}" to "${newEmail}"?`)) patch.email = newEmail;
        if (Object.keys(patch).length) {
          setVendors(prev => prev.map(v => v.id===existing.id ? {...v, ...patch} : v));
          api.put(`/api/vendors/${existing.id}`, patch).catch(()=>{});
        }
        return;
      }
      const payload = { name, category: cr.role||"", email: (cr.email||"").trim(), phone: (cr.mobile||"").trim(), website:"", location:"", notes:"", rateCard:"" };
      api.post("/api/vendors", payload).then(saved => { if (saved && saved.id) setVendors(prev => [saved, ...(prev||[])]); }).catch(()=>{});
    };
    const rmCrew = (di,ci) => { if(!confirm("Remove this crew member?"))return; csSet(d => {d.departments[di].crew.splice(ci,1); return d;}); };
    const moveCrew = (di,ci,dir) => csSet(d => { const crew=[...d.departments[di].crew]; const j=ci+dir; if(j<0||j>=crew.length)return d; [crew[ci],crew[j]]=[crew[j],crew[ci]]; const depts=[...d.departments]; depts[di]={...depts[di],crew}; return {...d, departments:depts}; });
    const addDept = () => csSet(d => ({...d, departments:[...d.departments,{name:"NEW DEPARTMENT",crew:[{role:"",name:"",mobile:"",email:"",callTime:""}]}]}));
    const moveDept = (di,dir) => csSet(d => { const depts=[...d.departments]; const j=di+dir; if(j<0||j>=depts.length)return d; [depts[di],depts[j]]=[depts[j],depts[di]]; return {...d, departments:depts}; });
    const rmDept = i => { if(!confirm("Remove this whole department, including everyone in it?"))return; csSet(d => ({...d, departments:d.departments.filter((_,j)=>j!==i)})); };
    const addAgentLine = (di,ci) => csSet(d => {
      const cr = d.departments[di].crew[ci];
      const existing = cr.agents || (cr.agent ? [cr.agent] : []);
      delete cr.agent;
      const nextRole = existing.some(a=>a.role==="AGENT") ? (existing.some(a=>a.role==="PRODUCER")?"":"PRODUCER") : "AGENT";
      cr.agents = [...existing,{role:nextRole,name:"",mobile:"",email:"",callTime:""}];
      return d;
    });
    const rmAgentLine = (di,ci,ai) => {
      if(!confirm("Remove this agent/producer line?"))return;
      csSet(d => {
        const cr = d.departments[di].crew[ci];
        const existing = cr.agents || (cr.agent ? [cr.agent] : []);
        delete cr.agent;
        existing.splice(ai,1);
        cr.agents = existing;
        return d;
      });
    };
    const setAgentField = (di,ci,ai,field,val) => csSet(d => {
      const cr = d.departments[di].crew[ci];
      if (!cr.agents) cr.agents = cr.agent ? [cr.agent] : [];
      delete cr.agent;
      cr.agents[ai] = {...cr.agents[ai], [field]:val};
      return d;
    });
    const exportContactsExcel = () => {
      const rows = [];
      csData.departments.forEach(dept => {
        (dept.crew||[]).forEach(cr => {
          rows.push({department:dept.name,role:cr.role,name:cr.name,mobile:cr.mobile,email:cr.email,callTime:cr.callTime});
          (cr.agents || (cr.agent ? [cr.agent] : [])).forEach(ag => rows.push({department:dept.name,role:ag.role,name:ag.name,mobile:ag.mobile,email:ag.email,callTime:ag.callTime}));
        });
      });
      downloadCSV(rows, [
        {key:"department",label:"Department"},{key:"role",label:"Role"},{key:"name",label:"Name"},
        {key:"mobile",label:"Mobile"},{key:"email",label:"Email"},{key:"callTime",label:"Call Time"},
      ], `${csData.label||"Call Sheet"} Contacts.csv`);
    };
    const addEmergencyNum = () => csSet(d => ({...d, emergencyNumbers:[...d.emergencyNumbers,{label:"",number:""}]}));
    const rmEmergencyNum = i => { if(!confirm("Remove this emergency number?"))return; csSet(d => ({...d, emergencyNumbers:d.emergencyNumbers.filter((_,j)=>j!==i)})); };

    const csLbl = {fontSize:9,fontWeight:700,color:"#888",textTransform:"uppercase",letterSpacing:CS_LS};
    const csDeptBg = "#F4F4F4";
    const csSecTitle = {fontSize:10,fontWeight:800,letterSpacing:CS_LS,textTransform:"uppercase",borderBottom:"2px solid #000",paddingBottom:5,marginBottom:10};
    const csTh = {padding:"5px 4px",fontSize:9,fontWeight:800,letterSpacing:CS_LS,color:"#555",background:"#fff",textTransform:"uppercase",whiteSpace:"nowrap"};

    // ── Reorderable call sheet sections ──
    const _sec_shoot = (<>
{/* SHOOT */}
            <div style={{padding:"14px 32px 8px"}}>
              <div style={csSecTitle}>SHOOT</div>
              {csData.venueRows.map((row,i) => { const subnotes=row.subnotes||[]; const setSubnotes=(next)=>csU(`venueRows.${i}.subnotes`,next); return (
                <Fragment key={i}>
                <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const d=e.dataTransfer.getData("text/plain");if(d.startsWith("venueRow:")){const from=+d.split(":")[1];if(from!==i)csSet(dd=>{const a=[...dd.venueRows];const[m]=a.splice(from,1);a.splice(i,0,m);return{...dd,venueRows:a};});}}} style={{display:"flex",alignItems:"flex-start",marginBottom:subnotes.length?0:5,gap:8,background:CS_HL_BG[row.hl||""],borderRadius:3,padding:"2px 4px",breakInside:"avoid"}}>
                  <span data-noprint="1" draggable title="Drag to reorder" onDragStart={e=>{e.dataTransfer.setData("text/plain","venueRow:"+i);}} style={{color:"#999",fontSize:13,padding:"2px 2px",cursor:"grab",userSelect:"none",transition:"color 0.1s"}} onMouseEnter={e=>e.currentTarget.style.color="#555"} onMouseLeave={e=>e.currentTarget.style.color="#999"}>⠿</span>
                  <CSHighlightDot value={row.hl} onClick={()=>csU(`venueRows.${i}.hl`,cycleHighlight(row.hl))}/>
                  <div style={{width:100,flexShrink:0}}>
                    <CSEditField value={row.label} onChange={v=>csU(`venueRows.${i}.label`,v)} bold style={{fontSize:9,fontWeight:700,color:"#888",letterSpacing:CS_LS,textTransform:"uppercase"}} placeholder="LABEL"/>
                  </div>
                  <div style={{flex:1,minWidth:0,fontSize:11,overflowWrap:"anywhere"}}>
                    <CSEditField value={row.value} onChange={v=>csU(`venueRows.${i}.value`,v)} isPlaceholder style={{fontSize:11,overflowWrap:"anywhere"}} placeholder="Enter details..."/>
                  </div>
                  <CSXbtn onClick={()=>rmVenueRow(i)}/>
                </div>
                {subnotes.map((sn,si)=>(
                  <div key={sn.id} style={{display:"flex",alignItems:"center",gap:6,paddingLeft:26,marginBottom:si===subnotes.length-1?5:2}}>
                    <div style={{flex:1,fontStyle:"italic"}}>
                      <CSEditField value={sn.text||""} onChange={v=>setSubnotes(subnotes.map((x,j)=>j===si?{...x,text:v}:x))} isPlaceholder placeholder="Add a note..." style={{fontSize:10,fontStyle:"italic",color:sn.red?"#c0392b":"#1a1a1a"}}/>
                    </div>
                    <span data-noprint="1" onClick={()=>setSubnotes(subnotes.map((x,j)=>j===si?{...x,red:!x.red}:x))} title="Toggle red" style={{cursor:"pointer",width:8,height:8,borderRadius:"50%",background:sn.red?"#c0392b":"#ccc",border:"1px solid #fff",boxShadow:"0 0 0 1px #ddd",flexShrink:0}}/>
                    <CSXbtn onClick={()=>setSubnotes(subnotes.filter((_,j)=>j!==si))} size={12}/>
                  </div>
                ))}
                <div data-noprint="1" style={{paddingLeft:26,marginBottom:5}}>
                  <span onClick={()=>setSubnotes([...subnotes,{id:Date.now()+Math.random(),text:"",red:false}])} style={{cursor:"pointer",fontSize:9,color:"#ccc",fontStyle:"italic"}} onMouseEnter={e=>e.target.style.color="#999"} onMouseLeave={e=>e.target.style.color="#ccc"}>+ add subnote</span>
                </div>
                </Fragment>
              );})}
              <CSAddBtn onClick={addVenueRow} label="Add Row"/>
            </div>
    </>);
    const _sec_schedule = (<>
{/* SCHEDULE */}
            <div style={{padding:"10px 32px"}}>
              <div style={csSecTitle}><CSEditField value={csData.scheduleLabel!==undefined?csData.scheduleLabel:"SCHEDULE"} onChange={v=>csU("scheduleLabel",v)} bold isPlaceholder style={{fontSize:10,fontWeight:800,letterSpacing:CS_LS,textTransform:"uppercase"}} placeholder="SCHEDULE"/></div>
              <table style={{width:"100%",borderCollapse:"collapse",tableLayout:"fixed"}}>
                <thead><tr style={{background:csDeptBg}}>
                  <td data-noprint="1" style={{width:16,background:csDeptBg}}></td>
                  <td style={{...csTh,background:csDeptBg,width:"16%"}}>TIME</td>
                  <td style={{...csTh,background:csDeptBg,width:"16%"}}>ACTIVITY</td>
                  <td style={{...csTh,background:csDeptBg}}>NOTES</td>
                  <td style={{width:24,background:csDeptBg}}></td>
                </tr></thead>
                <tbody>
                  {csData.schedule.map((row,i) => (
                    <tr key={i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const d=e.dataTransfer.getData("text/plain");if(d.startsWith("sched:")){const from=+d.split(":")[1];if(from!==i)csSet(dd=>{const a=[...dd.schedule];const[m]=a.splice(from,1);a.splice(i,0,m);return{...dd,schedule:a};});}}} style={{borderBottom:"1px solid #f0f0f0",background:CS_HL_BG[row.hl||""]||"#fff",breakInside:"avoid"}}>
                      <td data-noprint="1" style={{padding:"4px 2px"}}><span draggable title="Drag to reorder" onDragStart={e=>{e.dataTransfer.setData("text/plain","sched:"+i);}} style={{color:"#999",fontSize:13,userSelect:"none",cursor:"grab",transition:"color 0.1s"}} onMouseEnter={e=>e.currentTarget.style.color="#555"} onMouseLeave={e=>e.currentTarget.style.color="#999"}>⠿</span></td>
                      <td style={{padding:"4px 4px 4px 0",fontSize:11,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                        <CSEditField value={row.time} onChange={v=>csU(`schedule.${i}.time`,v)} isPlaceholder autoFit placeholder="00:00" style={{fontSize:11,fontWeight:600}}/>
                      </td>
                      <td style={{padding:"4px 4px",fontSize:11,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                        <CSEditField value={row.activity} onChange={v=>csU(`schedule.${i}.activity`,v)} isPlaceholder autoFit placeholder="Activity" style={{fontSize:11,fontWeight:600}}/>
                      </td>
                      <td style={{padding:"4px 4px",fontSize:11,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                        <CSEditField value={row.notes} onChange={v=>csU(`schedule.${i}.notes`,v)} isPlaceholder placeholder="Notes" style={{fontSize:11}}/>
                      </td>
                      <td style={{padding:"4px 0"}}><div style={{display:"flex",alignItems:"center",gap:2}}><button data-noprint="1" onClick={()=>moveScheduleRow(i,-1)} disabled={i===0} title="Move up" style={{background:"none",border:"none",color:i===0?"#eee":"#bbb",cursor:i===0?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↑</button><button data-noprint="1" onClick={()=>moveScheduleRow(i,1)} disabled={i===csData.schedule.length-1} title="Move down" style={{background:"none",border:"none",color:i===csData.schedule.length-1?"#eee":"#bbb",cursor:i===csData.schedule.length-1?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↓</button><CSHighlightDot value={row.hl} onClick={()=>csU(`schedule.${i}.hl`,cycleHighlight(row.hl))}/><CSXbtn onClick={()=>rmScheduleRow(i)}/></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <CSAddBtn onClick={addScheduleRow} label="Add Row"/>
            </div>

            {(csData.extraSchedules||[]).map((sched,si) => (
              <div key={si} draggable onDragStart={e=>{e.dataTransfer.setData("text/plain","xsched:"+si);e.currentTarget.style.opacity=0.4;}} onDragEnd={e=>{e.currentTarget.style.opacity=1;}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const dt=e.dataTransfer.getData("text/plain");if(dt.startsWith("xsched:")){const from=+dt.split(":")[1];if(from!==si)moveSchedule(from,si);}}} style={{padding:"10px 32px"}}>
                <div style={{...csSecTitle,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <span data-noprint="1" draggable onDragStart={e=>{e.stopPropagation();e.dataTransfer.setData("text/plain","xsched:"+si);}} title="Drag to reorder" style={{cursor:"grab",color:"#ccc",fontSize:12,userSelect:"none"}}>☰</span>
                    <CSEditField value={sched.title} onChange={v=>csU(`extraSchedules.${si}.title`,v)} bold style={{fontSize:10,fontWeight:800,letterSpacing:CS_LS,textTransform:"uppercase"}}/>
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    <button data-noprint="1" onClick={()=>moveSchedule(si,si-1)} disabled={si===0} title="Move up" style={{background:"none",border:"1px solid #eee",borderRadius:4,color:si===0?"#eee":"#999",cursor:si===0?"default":"pointer",fontSize:11,padding:"1px 6px",lineHeight:1,fontFamily:"inherit"}}>↑</button>
                    <button data-noprint="1" onClick={()=>moveSchedule(si,si+1)} disabled={si===(csData.extraSchedules||[]).length-1} title="Move down" style={{background:"none",border:"1px solid #eee",borderRadius:4,color:si===(csData.extraSchedules||[]).length-1?"#eee":"#999",cursor:si===(csData.extraSchedules||[]).length-1?"default":"pointer",fontSize:11,padding:"1px 6px",lineHeight:1,fontFamily:"inherit"}}>↓</button>
                    <button data-noprint="1" onClick={()=>rmSchedule(si)} style={{background:"none",border:"none",color:"#ccc",cursor:"pointer",fontSize:12,padding:"0 3px",lineHeight:1}} onMouseEnter={e=>(e.target.style.color="#d32f2f")} onMouseLeave={e=>(e.target.style.color="#ccc")}>Remove ×</button>
                  </div>
                </div>
                <table style={{width:"100%",borderCollapse:"collapse",tableLayout:"fixed"}}>
                  <thead><tr style={{background:csDeptBg}}>
                    <td data-noprint="1" style={{width:16,background:csDeptBg}}></td>
                    <td style={{...csTh,background:csDeptBg,width:"16%"}}>TIME</td>
                    <td style={{...csTh,background:csDeptBg,width:"16%"}}>ACTIVITY</td>
                    <td style={{...csTh,background:csDeptBg}}>NOTES</td>
                    <td style={{width:24,background:csDeptBg}}></td>
                  </tr></thead>
                  <tbody>
                    {sched.rows.map((row,i) => (
                      <tr key={i} style={{borderBottom:"1px solid #f0f0f0",background:CS_HL_BG[row.hl||""]||"#fff",breakInside:"avoid"}}>
                        <td data-noprint="1" style={{padding:"4px 2px",color:"#ccc",fontSize:10}}><span style={{userSelect:"none"}}>☰</span></td>
                        <td style={{padding:"4px 4px 4px 0",fontSize:11,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                          <CSEditField value={row.time} onChange={v=>csU(`extraSchedules.${si}.rows.${i}.time`,v)} isPlaceholder autoFit placeholder="00:00" style={{fontSize:11,fontWeight:600}}/>
                        </td>
                        <td style={{padding:"4px 4px",fontSize:11,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                          <CSEditField value={row.activity} onChange={v=>csU(`extraSchedules.${si}.rows.${i}.activity`,v)} isPlaceholder autoFit placeholder="Activity" style={{fontSize:11,fontWeight:600}}/>
                        </td>
                        <td style={{padding:"4px 4px",fontSize:11,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                          <CSEditField value={row.notes} onChange={v=>csU(`extraSchedules.${si}.rows.${i}.notes`,v)} isPlaceholder placeholder="Notes" style={{fontSize:11}}/>
                        </td>
                        <td style={{padding:"4px 0"}}><div style={{display:"flex",alignItems:"center",gap:2}}><button data-noprint="1" onClick={()=>moveExtraScheduleRow(si,i,-1)} disabled={i===0} title="Move up" style={{background:"none",border:"none",color:i===0?"#eee":"#bbb",cursor:i===0?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↑</button><button data-noprint="1" onClick={()=>moveExtraScheduleRow(si,i,1)} disabled={i===sched.rows.length-1} title="Move down" style={{background:"none",border:"none",color:i===sched.rows.length-1?"#eee":"#bbb",cursor:i===sched.rows.length-1?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↓</button><CSHighlightDot value={row.hl} onClick={()=>csU(`extraSchedules.${si}.rows.${i}.hl`,cycleHighlight(row.hl))}/><CSXbtn onClick={()=>rmExtraScheduleRow(si,i)}/></div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <CSAddBtn onClick={()=>addExtraScheduleRow(si)} label="Add Row"/>
              </div>
            ))}
            <div style={{padding:"0 32px 10px"}}>
              <CSAddBtn onClick={addSchedule} label="+ Add Schedule"/>
            </div>
    </>);
    const _sec_contacts = (<>
{/* CONTACTS */}
            <div style={{padding:"10px 32px"}}>
              <div style={{...csSecTitle,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span>CONTACTS</span>
                <button data-noprint="1" onClick={exportContactsExcel} style={{background:"none",border:"1px solid #ddd",borderRadius:4,padding:"3px 10px",fontSize:9,color:"#666",cursor:"pointer",fontFamily:"inherit",textTransform:"none",letterSpacing:0}} onMouseEnter={e=>{e.currentTarget.style.borderColor="#999";e.currentTarget.style.color="#333";}} onMouseLeave={e=>{e.currentTarget.style.borderColor="#ddd";e.currentTarget.style.color="#666";}}>Export to Excel</button>
              </div>
              <table style={{width:"100%",borderCollapse:"collapse",tableLayout:"fixed"}}>
                <thead><tr>
                  <td data-noprint="1" style={{width:16}}></td>
                  <td style={{...csTh,width:"15%"}}>ROLE</td>
                  <td style={{...csTh,width:"13%"}}>NAME</td>
                  <td style={{...csTh,width:"14%"}}>MOBILE</td>
                  <td style={{...csTh,width:"26%"}}>EMAIL</td>
                  <td style={{...csTh,width:"9%",textAlign:"right",paddingRight:8}}>CALL TIME</td>
                  <td data-noprint="1" style={{...csTh,width:60}}></td>
                </tr></thead>
                <tbody>
                  {csData.departments.map((dept,di) => { const deptOpen = !dept.discrete || !dept.collapsed; return (
                    <Fragment key={di}>
                      <tr onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const d=e.dataTransfer.getData("text/plain");if(d.startsWith("dept:")){const from=+d.split(":")[1];if(from!==di)csSet(dd=>{const a=[...dd.departments];const[m]=a.splice(from,1);a.splice(di,0,m);return{...dd,departments:a};});}}}><td colSpan={7} style={{padding:0}}>
                        <div style={{background:dept.discrete?"#f2f2f2":"#1a1a1a",padding:"3px 8px",display:"flex",justifyContent:"space-between",alignItems:"center",breakInside:"avoid"}}>
                          <div style={{display:"flex",alignItems:"center",gap:6}}>
                            <span data-noprint="1" draggable onDragStart={e=>{e.dataTransfer.setData("text/plain","dept:"+di);}} style={{color:dept.discrete?"#aaa":"#666",fontSize:10,cursor:"grab",userSelect:"none"}}>☰</span>
                            <span data-noprint="1" style={{display:"flex",gap:1}}>
                              <button onClick={()=>moveDept(di,-1)} disabled={di===0} title="Move department up" style={{background:"none",border:"none",color:di===0?(dept.discrete?"#ddd":"#555"):(dept.discrete?"#aaa":"#bbb"),cursor:di===0?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↑</button>
                              <button onClick={()=>moveDept(di,1)} disabled={di===csData.departments.length-1} title="Move department down" style={{background:"none",border:"none",color:di===csData.departments.length-1?(dept.discrete?"#ddd":"#555"):(dept.discrete?"#aaa":"#bbb"),cursor:di===csData.departments.length-1?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↓</button>
                            </span>
                            {dept.discrete&&<span data-noprint="1" style={{fontSize:9,color:"#999",display:"inline-block",cursor:"pointer",transform:deptOpen?"rotate(0deg)":"rotate(-90deg)",transition:"transform 0.15s"}} onClick={()=>csU(`departments.${di}.collapsed`,!dept.collapsed)}>▾</span>}
                            <CSHighlightDot value={dept.hl} onClick={(e)=>{e.stopPropagation();csU(`departments.${di}.hl`,cycleHighlight(dept.hl));}}/>
                            <CSEditField value={dept.name} onChange={v=>csU(`departments.${di}.name`,v)} bold style={{fontSize:9,fontWeight:800,letterSpacing:CS_LS,color:dept.discrete?"#888":"#fff",fontStyle:dept.discrete?"italic":"normal"}}/>
                          </div>
                          <button onClick={()=>rmDept(di)} style={{background:"none",border:"none",color:dept.discrete?"#bbb":"#777",cursor:"pointer",fontSize:12,padding:"0 3px",lineHeight:1}} onMouseEnter={e=>(e.target.style.color="#ff6b6b")} onMouseLeave={e=>(e.target.style.color=dept.discrete?"#bbb":"#777")}>×</button>
                        </div>
                      </td></tr>
                      {deptOpen && dept.crew.map((cr,ci) => ([
                        <tr key={ci} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const d=e.dataTransfer.getData("text/plain");if(d.startsWith("crew:"+di+":")){const from=+d.split(":")[2];if(from!==ci)csSet(dd=>{const dept2={...dd.departments[di],crew:[...dd.departments[di].crew]};const[m]=dept2.crew.splice(from,1);dept2.crew.splice(ci,0,m);const depts=[...dd.departments];depts[di]=dept2;return{...dd,departments:depts};});}}} style={{background:CS_HL_BG[cr.hl||""]||"#fff",borderBottom:"1px solid #f5f5f5",breakInside:"avoid"}}>
                          <td data-noprint="1" style={{padding:"3px 2px",color:"#ddd",fontSize:10}}><span draggable onDragStart={e=>{e.dataTransfer.setData("text/plain","crew:"+di+":"+ci);}} style={{cursor:"grab"}}>☰</span></td>
                          <td style={{padding:"3px 4px",fontSize:9,color:dept.discrete?"#999":"#666",overflowWrap:"break-word",whiteSpace:"normal",maxWidth:0}}>
                            <CSEditField value={cr.role} onChange={v=>csU(`departments.${di}.crew.${ci}.role`,v)} style={{fontSize:9,color:dept.discrete?"#999":"#666",fontStyle:dept.discrete?"italic":"normal",whiteSpace:"pre-wrap"}} placeholder="Role"/>
                            {/model/i.test(dept.name) && <div style={{marginTop:4}}><CSHeadshot image={cr.photo} onUpload={v=>csU(`departments.${di}.crew.${ci}.photo`,v)} onRemove={()=>csU(`departments.${di}.crew.${ci}.photo`,"")} width={46} height={62}/></div>}
                          </td>
                          <td style={{padding:"3px 4px",fontSize:10,fontWeight:dept.discrete?400:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                            <CSNameField value={cr.name} options={vendors} onChange={v=>csU(`departments.${di}.crew.${ci}.name`,v)} onPick={vendor=>{csSet(d=>{const cr2=d.departments[di].crew[ci];cr2.name=vendor.name||"";if(vendor.phone&&!cr2.mobile)cr2.mobile=vendor.phone;if(vendor.email&&!cr2.email)cr2.email=vendor.email;return d;});}} style={{fontSize:10,fontStyle:dept.discrete?"italic":"normal",color:dept.discrete?"#777":undefined}} placeholder="Name"/>
                          </td>
                          <td style={{padding:"3px 4px",fontSize:10,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                            <CSEditField value={cr.mobile} onChange={v=>{csU(`departments.${di}.crew.${ci}.mobile`,v);if(!/model/i.test(dept.name))saveCrewToVendors({...cr,mobile:v});}} isPlaceholder autoFit style={{fontSize:10,fontStyle:dept.discrete?"italic":"normal",color:dept.discrete?"#777":undefined}} placeholder="Phone"/>
                          </td>
                          <td style={{padding:"3px 4px",fontSize:10,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                            <CSEditField value={cr.email} onChange={v=>{csU(`departments.${di}.crew.${ci}.email`,v);if(!/model/i.test(dept.name))saveCrewToVendors({...cr,email:v});}} isPlaceholder autoFit style={{fontSize:10,color:dept.discrete?"#777":"#1565C0",fontStyle:dept.discrete?"italic":"normal"}} placeholder="Email"/>
                          </td>
                          <td style={{padding:"3px 8px 3px 4px",fontSize:10,fontWeight:600,textAlign:"right",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                            <CSEditField value={cr.callTime} onChange={v=>csU(`departments.${di}.crew.${ci}.callTime`,v)} isPlaceholder autoFit style={{fontSize:10,fontWeight:600,fontStyle:dept.discrete?"italic":"normal"}} placeholder="Time"/>
                          </td>
                          <td data-noprint="1"><div style={{display:"flex",alignItems:"center",gap:2}}><button onClick={()=>moveCrew(di,ci,-1)} disabled={ci===0} title="Move up" style={{background:"none",border:"none",color:ci===0?"#eee":"#bbb",cursor:ci===0?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↑</button><button onClick={()=>moveCrew(di,ci,1)} disabled={ci===dept.crew.length-1} title="Move down" style={{background:"none",border:"none",color:ci===dept.crew.length-1?"#eee":"#bbb",cursor:ci===dept.crew.length-1?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↓</button><CSHighlightDot value={cr.hl} onClick={()=>csU(`departments.${di}.crew.${ci}.hl`,cycleHighlight(cr.hl))} size={6}/><CSXbtn onClick={()=>rmCrew(di,ci)}/></div></td>
                        </tr>,
                        ...(cr.agents || (cr.agent ? [cr.agent] : [])).map((ag,ai) => (
                          <tr key={ci+"-agent-"+ai} style={{background:CS_HL_BG[ag.hl||""]||"#fafafa",borderBottom:"1px solid #f5f5f5"}}>
                            <td data-noprint="1"></td>
                            <td style={{padding:"3px 4px",fontSize:9,color:"#999",fontStyle:"italic",overflowWrap:"break-word",whiteSpace:"normal",maxWidth:0}}>
                              <CSEditField value={ag.role} onChange={v=>setAgentField(di,ci,ai,"role",v)} style={{fontSize:9,color:"#999",fontStyle:"italic"}} placeholder="Agent/Producer"/>
                            </td>
                            <td style={{padding:"3px 4px",fontSize:10,color:"#999",fontStyle:"italic",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                              <CSEditField value={ag.name} onChange={v=>setAgentField(di,ci,ai,"name",v)} isPlaceholder style={{fontSize:10,color:"#999",fontStyle:"italic"}} placeholder="Name"/>
                            </td>
                            <td style={{padding:"3px 4px",fontSize:10,color:"#999",fontStyle:"italic",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                              <CSEditField value={ag.mobile} onChange={v=>{setAgentField(di,ci,ai,"mobile",v);saveCrewToVendors({...ag,mobile:v});}} isPlaceholder style={{fontSize:10,color:"#999",fontStyle:"italic"}} placeholder="Phone"/>
                            </td>
                            <td style={{padding:"3px 4px",fontSize:10,color:"#999",fontStyle:"italic",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                              <CSEditField value={ag.email} onChange={v=>{setAgentField(di,ci,ai,"email",v);saveCrewToVendors({...ag,email:v});}} isPlaceholder style={{fontSize:10,color:"#999",fontStyle:"italic"}} placeholder="Email"/>
                            </td>
                            <td style={{padding:"3px 8px 3px 4px",fontSize:10,color:"#999",fontStyle:"italic",fontWeight:600,textAlign:"right",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:0}}>
                              <CSEditField value={ag.callTime} onChange={v=>setAgentField(di,ci,ai,"callTime",v)} isPlaceholder style={{fontSize:10,color:"#999",fontStyle:"italic",fontWeight:600}} placeholder="Time"/>
                            </td>
                            <td data-noprint="1"><div style={{display:"flex",alignItems:"center",gap:3}}><CSHighlightDot value={ag.hl} onClick={()=>setAgentField(di,ci,ai,"hl",cycleHighlight(ag.hl))} size={6}/><CSXbtn onClick={()=>rmAgentLine(di,ci,ai)}/></div></td>
                          </tr>
                        )),
                        <tr key={ci+"-addagent"} style={{background:"#fff"}}>
                          <td colSpan={7} style={{padding:"1px 4px 3px 22px"}}>
                            <button data-noprint="1" onClick={()=>addAgentLine(di,ci)} style={{background:"none",border:"none",color:"#ccc",cursor:"pointer",fontSize:8,padding:0,fontFamily:"inherit",fontStyle:"italic"}} onMouseEnter={e=>e.currentTarget.style.color="#999"} onMouseLeave={e=>e.currentTarget.style.color="#ccc"}>+ Agent / Producer</button>
                          </td>
                        </tr>
                      ]))}
                      {deptOpen && <tr style={{background:"#fff"}}><td colSpan={7} style={{padding:"2px 4px"}}><CSAddBtn onClick={()=>addCrew(di)} label="Add Crew"/></td></tr>}
                    </Fragment>
                  );})}
                </tbody>
              </table>
              <CSAddBtn onClick={addDept} label="Add Department"/>
            </div>
    </>);
    const _sec_map = (<>
{/* MAP */}
            <div style={{padding:"14px 32px 10px"}}>
              <div style={csSecTitle}>MAP</div>
              {(() => { const locs=csMapLocations(); return locs.map((loc,li) => (
                <div key={loc.id} style={{marginBottom:16,paddingBottom:li<locs.length-1?14:0,borderBottom:li<locs.length-1?"1px dashed #eee":"none"}}>
                  {locs.length>1 && <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                    <div style={{flex:1}}><CSEditField value={loc.label!==undefined?loc.label:`LOCATION ${li+1}`} onChange={v=>csUpdateMapLoc(li,{label:v})} bold style={{fontSize:9,fontWeight:700,letterSpacing:CS_LS,color:"#888",textTransform:"uppercase"}}/></div>
                    <CSXbtn onClick={()=>csRmMapLoc(li)}/>
                  </div>}
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:8,fontSize:10,fontFamily:CS_FONT}}>
                    <span style={{fontSize:14}}>🔗</span>
                    <CSEditField value={loc.link||""} onChange={v=>csUpdateMapLoc(li,{link:v})} isPlaceholder style={{fontSize:10,color:"#1565C0",flex:1}} placeholder="Paste Google Maps link..."/>
                    {loc.link&&<a href={loc.link} target="_blank" rel="noreferrer" style={{fontSize:9,color:"#1565C0",textDecoration:"none",whiteSpace:"nowrap"}}>Open ↗</a>}
                  </div>
                  {loc.link&&!loc.image&&<button onClick={()=>{const link=loc.link;let q="";try{const u=new URL(link);q=u.pathname.replace("/maps/search/","").replace("/maps/place/","").split("/@")[0];if(!q)q=u.searchParams.get("q")||"";}catch{}if(!q)q=link.replace(/https?:\/\/[^/]+\//,"");q=decodeURIComponent(q).replace(/\+/g," ");const coords=link.match(/@(-?[\d.]+),(-?[\d.]+)/);let mapApiUrl;if(coords){mapApiUrl=`/api/map-image?lat=${coords[1]}&lon=${coords[2]}`;}else{mapApiUrl=`/api/map-image?q=${encodeURIComponent(q)}`;}fetch(mapApiUrl).then(r=>{if(!r.ok)throw new Error("Map service error");return r.blob();}).then(blob=>{const reader=new FileReader();reader.onload=e=>csUpdateMapLoc(li,{image:e.target.result});reader.readAsDataURL(blob);}).catch(()=>showAlert("Could not fetch map image. Try uploading a screenshot manually."));}} style={{background:"#1565C0",color:"#fff",border:"none",borderRadius:6,padding:"6px 14px",fontSize:10,fontWeight:600,cursor:"pointer",fontFamily:"inherit",marginBottom:8,display:"flex",alignItems:"center",gap:4}} onMouseEnter={e=>e.currentTarget.style.background="#0D47A1"} onMouseLeave={e=>e.currentTarget.style.background="#1565C0"}>Fetch Map Screenshot</button>}
                  <div style={{display:"flex",justifyContent:"center",marginBottom:8}}>
                    <CSResizableImage label="Map Image (JPEG)" image={loc.image} onUpload={v=>csUpdateMapLoc(li,{image:v})} onRemove={()=>csUpdateMapLoc(li,{image:null})} defaultHeight={300}/>
                  </div>
                  {loc.note!==undefined ? (
                    <div style={{display:"flex",alignItems:"center",gap:6}}>
                      <div style={{flex:1,fontStyle:"italic"}}><CSEditField value={loc.note} onChange={v=>csUpdateMapLoc(li,{note:v})} isPlaceholder style={{fontSize:10,fontStyle:"italic",color:"#666"}} placeholder="Add a note..."/></div>
                      <CSXbtn data-noprint="1" onClick={()=>csUpdateMapLoc(li,{note:undefined})} size={12}/>
                    </div>
                  ) : (
                    <div data-noprint="1"><span onClick={()=>csUpdateMapLoc(li,{note:""})} style={{cursor:"pointer",fontSize:9,color:"#ccc",fontStyle:"italic"}} onMouseEnter={e=>e.target.style.color="#999"} onMouseLeave={e=>e.target.style.color="#ccc"}>+ add note</span></div>
                  )}
                </div>
              ));})()}
              <button data-noprint="1" onClick={csAddMapLoc} style={{background:"none",border:"1px dashed #ddd",borderRadius:4,padding:"6px 14px",fontSize:10,color:"#999",cursor:"pointer",fontFamily:"inherit",marginTop:8,width:"100%"}} onMouseEnter={e=>{e.currentTarget.style.borderColor="#999";e.currentTarget.style.color="#666";}} onMouseLeave={e=>{e.currentTarget.style.borderColor="#ddd";e.currentTarget.style.color="#999";}}>+ Add Another Location</button>
            </div>
    </>);
    const _sec_weather = (<>
{/* WEATHER */}
            <div style={{padding:"10px 32px 14px",background:CS_HL_BG[csData.weatherHl||""],borderRadius:3}}>
              <div style={{...csSecTitle,display:"flex",alignItems:"center",gap:6}}>
                <CSHighlightDot value={csData.weatherHl} onClick={()=>csU("weatherHl",cycleHighlight(csData.weatherHl))}/>
                <span>WEATHER</span>
              </div>
              <div style={{marginBottom:6,fontSize:9,fontFamily:CS_FONT,fontStyle:"italic",letterSpacing:CS_LS}}><CSEditField value={csData.weatherSummary||""} onChange={v=>csU("weatherSummary",v)} isPlaceholder style={{fontSize:9,fontStyle:"italic",letterSpacing:CS_LS}} placeholder="e.g. Sunny, Clear Skies"/></div>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4,fontSize:10,fontFamily:CS_FONT}}>
                <div><span style={{fontWeight:700,letterSpacing:CS_LS,fontSize:9,color:"#888"}}>HIGH: </span><CSEditField value={csData.weatherHighC||""} onChange={v=>csSetTempC("weatherHighC","weatherHighF",v)} isPlaceholder style={{fontSize:10,minWidth:20}} placeholder="—"/>°C / <CSEditField value={csData.weatherHighF||""} onChange={v=>csSetTempF("weatherHighC","weatherHighF",v)} isPlaceholder style={{fontSize:10,minWidth:20}} placeholder="—"/>°F</div>
                <div><span style={{fontWeight:700,letterSpacing:CS_LS,fontSize:9,color:"#888"}}>LOW: </span><CSEditField value={csData.weatherLowC||""} onChange={v=>csSetTempC("weatherLowC","weatherLowF",v)} isPlaceholder style={{fontSize:10,minWidth:20}} placeholder="—"/>°C / <CSEditField value={csData.weatherLowF||""} onChange={v=>csSetTempF("weatherLowC","weatherLowF",v)} isPlaceholder style={{fontSize:10,minWidth:20}} placeholder="—"/>°F</div>
              </div>
              {csData.weatherShowRealFeel !== false ? (
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8,fontSize:10,fontFamily:CS_FONT}}>
                  <div><span style={{fontWeight:700,letterSpacing:CS_LS,fontSize:9,color:"#888"}}>REAL FEEL HIGH: </span><CSEditField value={csData.weatherRealFeelHighC||""} onChange={v=>csSetTempC("weatherRealFeelHighC","weatherRealFeelHighF",v)} isPlaceholder style={{fontSize:10,minWidth:20}} placeholder="—"/>°C / <CSEditField value={csData.weatherRealFeelHighF||""} onChange={v=>csSetTempF("weatherRealFeelHighC","weatherRealFeelHighF",v)} isPlaceholder style={{fontSize:10,minWidth:20}} placeholder="—"/>°F</div>
                  <div><span style={{fontWeight:700,letterSpacing:CS_LS,fontSize:9,color:"#888"}}>REAL FEEL LOW: </span><CSEditField value={csData.weatherRealFeelLowC||""} onChange={v=>csSetTempC("weatherRealFeelLowC","weatherRealFeelLowF",v)} isPlaceholder style={{fontSize:10,minWidth:20}} placeholder="—"/>°C / <CSEditField value={csData.weatherRealFeelLowF||""} onChange={v=>csSetTempF("weatherRealFeelLowC","weatherRealFeelLowF",v)} isPlaceholder style={{fontSize:10,minWidth:20}} placeholder="—"/>°F</div>
                  <button data-noprint="1" onClick={()=>csU("weatherShowRealFeel",false)} style={{background:"none",border:"1px solid #eee",borderRadius:4,fontSize:8,color:"#bbb",cursor:"pointer",padding:"2px 6px",whiteSpace:"nowrap",fontFamily:"inherit",marginLeft:8}} onMouseEnter={e=>{e.currentTarget.style.color="#d32f2f";e.currentTarget.style.borderColor="#f5c6cb";}} onMouseLeave={e=>{e.currentTarget.style.color="#bbb";e.currentTarget.style.borderColor="#eee";}}>Remove</button>
                </div>
              ) : (
                <button data-noprint="1" onClick={()=>csU("weatherShowRealFeel",true)} style={{background:"none",border:"1px dashed #ddd",borderRadius:4,fontSize:9,color:"#999",cursor:"pointer",padding:"3px 10px",marginBottom:8,fontFamily:"inherit"}}>+ Add Real Feel</button>
              )}
              {csData.weatherShowHourly === false ? (
                <button data-noprint="1" onClick={()=>csU("weatherShowHourly",true)} style={{background:"none",border:"1px dashed #ddd",borderRadius:4,fontSize:9,color:"#999",cursor:"pointer",padding:"3px 10px",marginBottom:8,fontFamily:"inherit"}}>+ Add Hourly Forecast</button>
              ) : <>
              <div data-noprint="1" style={{display:"flex",justifyContent:"flex-end",marginBottom:-4}}>
                <button data-noprint="1" onClick={()=>csU("weatherShowHourly",false)} style={{background:"none",border:"1px solid #eee",borderRadius:4,fontSize:8,color:"#bbb",cursor:"pointer",padding:"2px 6px",whiteSpace:"nowrap",fontFamily:"inherit"}} onMouseEnter={e=>{e.currentTarget.style.color="#d32f2f";e.currentTarget.style.borderColor="#f5c6cb";}} onMouseLeave={e=>{e.currentTarget.style.color="#bbb";e.currentTarget.style.borderColor="#eee";}}>Remove</button>
              </div>
              {csData.weatherImage ? (
                <div style={{marginBottom:10}}>
                  <div style={{fontWeight:700,letterSpacing:CS_LS,fontSize:9,color:"#888",marginBottom:4}}>HOURLY FORECAST</div>
                  <div style={{display:"flex",justifyContent:"center"}}>
                    <CSResizableImage label="Weather Forecast Screenshot (JPEG)" image={csData.weatherImage} onUpload={v=>csU("weatherImage",v)} onRemove={()=>csU("weatherImage",null)} defaultHeight={200}/>
                  </div>
                </div>
              ) : (csData.weatherHourly||[]).length>0 ? (
                <div style={{marginBottom:10}}>
                  <div style={{fontWeight:700,letterSpacing:CS_LS,fontSize:9,color:"#888",marginBottom:4}}>HOURLY FORECAST</div>
                  <div style={{display:"flex",gap:0,width:"100%"}}>
                    {csData.weatherHourly.map((h,i)=>(<div key={i} style={{flex:1,textAlign:"center",padding:"4px 2px",borderRight:i<csData.weatherHourly.length-1?"1px solid #eee":"none",fontSize:9,fontFamily:CS_FONT}}>
                      <div style={{fontWeight:700,color:"#555"}}>{h.time}</div>
                      <div style={{fontSize:13,margin:"2px 0"}}>{(h.condition||"").toLowerCase().includes("sun")||(h.condition||"").toLowerCase().includes("clear")?"☀️":(h.condition||"").toLowerCase().includes("cloud")?"⛅":(h.condition||"").toLowerCase().includes("rain")||(h.condition||"").toLowerCase().includes("shower")?"🌧️":(h.condition||"").toLowerCase().includes("storm")||(h.condition||"").toLowerCase().includes("thunder")?"⛈️":(h.condition||"").toLowerCase().includes("wind")?"💨":(h.condition||"").toLowerCase().includes("fog")||(h.condition||"").toLowerCase().includes("mist")?"🌫️":(h.condition||"").toLowerCase().includes("snow")?"❄️":"🌤️"}</div>
                      <div style={{fontSize:11,fontWeight:800,color:"#1a1a1a",margin:"1px 0"}}>{h.tempC}°</div>
                      <div style={{fontSize:8,color:"#888"}}>{h.tempF}°F</div>
                    </div>))}
                  </div>
                </div>
              ) : (
                <div style={{marginBottom:10,border:"1px dashed #ddd",borderRadius:6,padding:"14px 10px",textAlign:"center"}}>
                  <div style={{fontWeight:700,letterSpacing:CS_LS,fontSize:9,color:"#bbb",marginBottom:4}}>HOURLY FORECAST</div>
                  <div style={{fontSize:9,color:"#ccc",marginBottom:8}}>Ask Connie for weather details, or upload a screenshot below</div>
                  <CSResizableImage label="Weather Forecast Screenshot (JPEG)" image={csData.weatherImage} onUpload={v=>csU("weatherImage",v)} onRemove={()=>csU("weatherImage",null)} defaultHeight={160}/>
                </div>
              )}
              </>}
              <div style={{display:"flex",flexWrap:"wrap",gap:"4px 14px",marginBottom:4,fontSize:10,fontFamily:CS_FONT}}>
                {csWeatherStats(csData).map((s,i)=>(
                  <div key={s.id} style={{display:"flex",alignItems:"baseline",gap:3}}>
                    <span style={{fontWeight:700,letterSpacing:CS_LS,fontSize:9,color:"#888",whiteSpace:"nowrap"}}><CSEditField value={s.label} onChange={v=>setWeatherStat(i,{label:v.toUpperCase()})} isPlaceholder style={{fontSize:9,fontWeight:700,letterSpacing:CS_LS,color:"#888"}} placeholder="LABEL"/>: </span>
                    <CSEditField value={s.value} onChange={v=>setWeatherStat(i,{value:v})} isPlaceholder style={{fontSize:10}} placeholder="00:00"/>
                    <CSXbtn data-noprint="1" onClick={()=>rmWeatherStat(i)} size={11}/>
                  </div>
                ))}
              </div>
              <div data-noprint="1" style={{marginBottom:12}}><span onClick={addWeatherStat} style={{cursor:"pointer",fontSize:9,color:"#ccc",fontStyle:"italic"}} onMouseEnter={e=>e.target.style.color="#999"} onMouseLeave={e=>e.target.style.color="#ccc"}>+ add stat (e.g. Golden Hour)</span></div>
              </div>
    </>);
    const _sec_invoicing = (<>
{/* INVOICING */}
            {csData.hideInvoicing ? (
              <div style={{padding:"8px 32px"}}>
                <button data-noprint="1" onClick={()=>csU("hideInvoicing",false)} style={{background:"none",border:"1px dashed #ddd",borderRadius:4,fontSize:9,color:"#999",cursor:"pointer",padding:"3px 10px",fontFamily:"inherit"}}>+ Add Billing / Invoicing</button>
              </div>
            ) : (
            <div style={{padding:"14px 32px"}}>
              <div style={{...csSecTitle,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span>INVOICING</span>
                <button data-noprint="1" onClick={()=>csU("hideInvoicing",true)} style={{background:"none",border:"1px solid #eee",borderRadius:4,fontSize:8,color:"#bbb",cursor:"pointer",padding:"2px 6px",whiteSpace:"nowrap",fontFamily:"inherit",textTransform:"none",letterSpacing:0}} onMouseEnter={e=>{e.currentTarget.style.color="#d32f2f";e.currentTarget.style.borderColor="#f5c6cb";}} onMouseLeave={e=>{e.currentTarget.style.color="#bbb";e.currentTarget.style.borderColor="#eee";}}>Remove</button>
              </div>
              <div style={{fontSize:11,marginBottom:8}}>
                Please note that payment terms are <strong><CSEditField value={csData.invoicing.terms} onChange={v=>csU("invoicing.terms",v)} bold style={{fontSize:11}}/></strong> from the date of invoice.
              </div>
              <div style={{fontSize:11}}>
                <div style={{fontWeight:700,marginBottom:2}}><CSEditField value={csData.invoicing.crewLabel!==undefined?csData.invoicing.crewLabel:"FOR CREW:"} onChange={v=>csU("invoicing.crewLabel",v)} bold style={{fontSize:11,fontWeight:700,textTransform:"uppercase"}} placeholder="FOR CREW:"/></div>
                <div>PLEASE SEND INVOICES TO: <CSEditField value={csData.invoicing.email} onChange={v=>csU("invoicing.email",v)} style={{fontSize:11,color:"#1565C0"}}/></div>
                <div style={{fontWeight:700,marginTop:6}}>BILLING ADDRESS:</div>
                <CSEditTextarea value={csData.invoicing.address} onChange={v=>csU("invoicing.address",v)} style={{fontSize:11,lineHeight:1.6}}/>
                {csData.invoicing.showTrn !== false ? (
                  <div style={{marginTop:4,display:"flex",alignItems:"center",gap:6}}>
                    <strong>TRN:</strong> <CSEditField value={csData.invoicing.trn} onChange={v=>csU("invoicing.trn",v)} style={{fontSize:11}}/>
                    <button data-noprint="1" onClick={()=>csU("invoicing.showTrn",false)} style={{background:"none",border:"1px solid #eee",borderRadius:4,fontSize:8,color:"#bbb",cursor:"pointer",padding:"2px 6px",whiteSpace:"nowrap",fontFamily:"inherit"}} onMouseEnter={e=>{e.currentTarget.style.color="#d32f2f";e.currentTarget.style.borderColor="#f5c6cb";}} onMouseLeave={e=>{e.currentTarget.style.color="#bbb";e.currentTarget.style.borderColor="#eee";}}>Remove</button>
                  </div>
                ) : (
                  <button data-noprint="1" onClick={()=>csU("invoicing.showTrn",true)} style={{background:"none",border:"1px dashed #ddd",borderRadius:4,fontSize:9,color:"#999",cursor:"pointer",padding:"3px 10px",marginTop:4,fontFamily:"inherit"}}>+ Add TRN</button>
                )}
              </div>
            </div>
            )}
    </>);
    const _sec_protocol = (<>
{/* PROTOCOL */}
            <div style={{padding:"10px 32px"}}>
              <div style={{...csSecTitle,color:"#C62828",borderBottomColor:"#C62828"}}>PROTOCOL ON SET</div>
              <CSEditTextarea value={csData.protocol} onChange={v=>csU("protocol",v)} style={{fontSize:10,color:"#C62828",lineHeight:1.7}}/>
            </div>
    </>);
    const _sec_emergency = (<>
{/* EMERGENCY */}
            <div style={{padding:"10px 32px"}}>
              <div style={csSecTitle}>NEAREST EMERGENCY SERVICES</div>
              <div style={{marginBottom:8}}>
                <div style={{fontSize:11,fontWeight:700,letterSpacing:0.5,marginBottom:4}}><CSEditField value={csData.emergencyDialPrefix} onChange={v=>csU("emergencyDialPrefix",v)} bold alwaysYellow={csData.emergencyDialPrefix==="TBC"} style={{fontSize:11,fontWeight:700,letterSpacing:0.5}}/></div>
                {csData.emergencyNumbers.map((en,i) => (
                  <div key={i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const d=e.dataTransfer.getData("text/plain");if(d.startsWith("emg:")){const from=+d.split(":")[1];if(from!==i)csSet(dd=>{const a=[...dd.emergencyNumbers];const[m]=a.splice(from,1);a.splice(i,0,m);return{...dd,emergencyNumbers:a};});}}} style={{display:"flex",alignItems:"center",gap:6,marginBottom:2,background:CS_HL_BG[en.hl||""],borderRadius:3,padding:"1px 3px",breakInside:"avoid"}}>
                    <span data-noprint="1" draggable onDragStart={e=>{e.dataTransfer.setData("text/plain","emg:"+i);}} style={{color:"#ccc",fontSize:9,cursor:"grab",userSelect:"none"}}>☰</span>
                    <CSHighlightDot value={en.hl} onClick={()=>csU(`emergencyNumbers.${i}.hl`,cycleHighlight(en.hl))} size={6}/>
                    <span style={{color:"#C62828",fontWeight:800,fontSize:11,minWidth:30}}>
                      <CSEditField value={en.number} onChange={v=>csU(`emergencyNumbers.${i}.number`,v)} alwaysYellow={en.number==="TBC"} style={{color:"#C62828",fontWeight:800,fontSize:11}}/>
                    </span>
                    <span style={{fontWeight:600,fontSize:9,letterSpacing:0.3,color:"#888"}}>FOR</span>
                    <CSEditField value={en.label} onChange={v=>csU(`emergencyNumbers.${i}.label`,v)} bold alwaysYellow={en.label==="TBC"} style={{fontSize:11,fontWeight:700,letterSpacing:0.3}}/>
                    <CSXbtn onClick={()=>rmEmergencyNum(i)} size={10}/>
                  </div>
                ))}
                <CSAddBtn onClick={addEmergencyNum} label="Add"/>
              </div>
              <div style={{fontSize:11,marginBottom:4,background:(!csData.emergency.hospital||csData.emergency.hospital==="TBC")?"#FFFDE7":"transparent",padding:"3px 6px",borderRadius:2}}>
                <strong>NEAREST HOSPITAL: </strong><CSEditField value={csData.emergency.hospital} onChange={v=>csU("emergency.hospital",v)} style={{fontSize:11}}/>
              </div>
              <div style={{fontSize:11,background:(!csData.emergency.police||csData.emergency.police==="TBC")?"#FFFDE7":"transparent",padding:"3px 6px",borderRadius:2}}>
                <strong>NEAREST POLICE STATION: </strong><CSEditField value={csData.emergency.police} onChange={v=>csU("emergency.police",v)} style={{fontSize:11}}/>
              </div>
            </div>
    </>);
    // Extra lines used to be plain strings; normalize to {text,hl} so each line
    // can carry its own highlight color like every other row type in the app.
    const _pcLine = (line) => typeof line==="string" ? {text:line,hl:""} : (line||{text:"",hl:""});
    const _sec_productionContacts = (<>
{/* PRODUCTION CONTACTS */}
            <div style={{padding:"10px 32px",fontSize:11}}>
              <div style={{display:"flex",alignItems:"center",gap:6,background:CS_HL_BG[csData.productionContactsHl||""],borderRadius:3,padding:"1px 3px"}}>
                <CSHighlightDot value={csData.productionContactsHl} onClick={()=>csU("productionContactsHl",cycleHighlight(csData.productionContactsHl))}/>
                <span style={csLbl}>Production On Set: </span>
                <CSEditField value={csData.productionContacts} onChange={v=>csU("productionContacts",v)} isPlaceholder style={{fontSize:11,letterSpacing:CS_LS,flex:1}} placeholder="Name + Number / Name + Number"/>
              </div>
              {(csData.productionContactsExtra||[]).map((rawLine,i) => { const line=_pcLine(rawLine); return (
                <div key={i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const d=e.dataTransfer.getData("text/plain");if(d.startsWith("pcontact:")){const from=+d.split(":")[1];if(from!==i)csSet(dd=>{const a=[...dd.productionContactsExtra];const[m]=a.splice(from,1);a.splice(i,0,m);return{...dd,productionContactsExtra:a};});}}} style={{display:"flex",alignItems:"center",gap:6,marginTop:3,background:CS_HL_BG[line.hl||""],borderRadius:3,padding:"1px 3px"}}>
                  <span data-noprint="1" draggable title="Drag to reorder" onDragStart={e=>{e.dataTransfer.setData("text/plain","pcontact:"+i);}} style={{color:"#999",fontSize:13,cursor:"grab",userSelect:"none",transition:"color 0.1s"}} onMouseEnter={e=>e.currentTarget.style.color="#555"} onMouseLeave={e=>e.currentTarget.style.color="#999"}>⠿</span>
                  <CSHighlightDot value={line.hl} onClick={()=>csU(`productionContactsExtra.${i}`,{...line,hl:cycleHighlight(line.hl)})}/>
                  <span style={csLbl}>Production On Set: </span>
                  <CSEditField value={line.text} onChange={v=>csU(`productionContactsExtra.${i}`,{...line,text:v})} isPlaceholder style={{fontSize:11,letterSpacing:CS_LS,flex:1}} placeholder="Name + Number"/>
                  <button data-noprint="1" onClick={()=>moveContactLine(i,-1)} disabled={i===0} title="Move up" style={{background:"none",border:"none",color:i===0?"#eee":"#bbb",cursor:i===0?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↑</button>
                  <button data-noprint="1" onClick={()=>moveContactLine(i,1)} disabled={i===csData.productionContactsExtra.length-1} title="Move down" style={{background:"none",border:"none",color:i===csData.productionContactsExtra.length-1?"#eee":"#bbb",cursor:i===csData.productionContactsExtra.length-1?"default":"pointer",fontSize:10,padding:"0 1px",lineHeight:1}}>↓</button>
                  <CSXbtn onClick={()=>csSet(d=>({...d,productionContactsExtra:d.productionContactsExtra.filter((_,j)=>j!==i)}))}/>
                </div>
              );})}
              <button data-noprint="1" onClick={()=>csSet(d=>({...d,productionContactsExtra:[...(d.productionContactsExtra||[]),{text:"",hl:""}]}))} style={{background:"none",border:"none",color:"#aaa",cursor:"pointer",fontSize:10,padding:"3px 0 0",fontFamily:"inherit"}} onMouseEnter={e=>e.currentTarget.style.color="#666"} onMouseLeave={e=>e.currentTarget.style.color="#aaa"}>+ Add Line</button>
              <div style={{borderBottom:"1px solid #eee",marginTop:10}}/>
            </div>
    </>);
    const CS_SEC_MAP = { shoot: _sec_shoot, schedule: _sec_schedule, contacts: _sec_contacts, map: _sec_map, weather: _sec_weather, invoicing: _sec_invoicing, protocol: _sec_protocol, emergency: _sec_emergency, productionContacts: _sec_productionContacts };
    const CS_SEC_DEFAULT = ["productionContacts", "shoot", "schedule", "contacts", "map", "weather", "invoicing", "protocol", "emergency"];
    // Production On Set is pinned to the top always — it's the first thing
    // anyone glances at on set, and letting it drift into the reorderable list
    // meant it kept ending up at the bottom (its default position when the
    // reordering feature was added). Re-pinning on every normalize means even
    // an existing saved order from before this rule can't keep it elsewhere.
    const _normSecOrder = (o) => { const saved = Array.isArray(o) ? o.filter(k=>CS_SEC_DEFAULT.includes(k)) : []; const withDefaults = [...saved, ...CS_SEC_DEFAULT.filter(k=>!saved.includes(k))]; const rest = withDefaults.filter(k=>k!=="productionContacts"); return ["productionContacts", ...rest]; };
    const csSecOrder = _normSecOrder(csData.sectionOrder);
    const moveSection = (key, dir) => csSet(d => { const base = _normSecOrder(d.sectionOrder); const i = base.indexOf(key); const j = i + dir; if (i<0||j<0||j>=base.length) return d; const a=[...base]; [a[i],a[j]]=[a[j],a[i]]; return {...d, sectionOrder:a}; });
    const moveSectionTo = (fromKey, toKey) => csSet(d => { const base = _normSecOrder(d.sectionOrder); const from = base.indexOf(fromKey); const to = base.indexOf(toKey); if (from<0||to<0||from===to) return d; const a=[...base]; const [m]=a.splice(from,1); a.splice(to,0,m); return {...d, sectionOrder:a}; });
    const _secMoveBtnStyle = (disabled) => ({background:"#fff",border:"1px solid #ddd",borderRadius:4,color:disabled?"#ddd":"#666",cursor:disabled?"default":"pointer",fontSize:11,padding:"1px 7px",lineHeight:1.4,fontFamily:"inherit",boxShadow:"0 1px 2px rgba(0,0,0,0.08)"});

    const csSecToExcelBlocks = (key) => {
      const fv = [{key:"label",label:"Field"},{key:"value",label:"Value"}];
      if (key === "shoot") {
        const rows = [];
        (csData.venueRows||[]).forEach(r => {
          rows.push({label:r.label,value:r.value,hl:r.hl});
          (r.subnotes||[]).forEach(sn => { if (sn.text) rows.push({label:"", value:`— ${sn.text}`}); });
        });
        return [{ title:"SHOOT", columns:fv, rows }];
      }
      if (key === "schedule") {
        const schedCols = [{key:"time",label:"Time"},{key:"activity",label:"Activity"},{key:"notes",label:"Notes"}];
        const blocks = [{ title:csData.scheduleLabel||"SCHEDULE", columns:schedCols, rows:csData.schedule||[] }];
        (csData.extraSchedules||[]).forEach(sched => blocks.push({ title:sched.title||"ADDITIONAL SCHEDULE", columns:schedCols, rows:sched.rows||[] }));
        return blocks;
      }
      if (key === "contacts") {
        const rows = [];
        (csData.departments||[]).forEach(dept => {
          // Discrete departments collapsed on screen are also omitted from the PDF's
          // crew list — match that here instead of always listing every crew member.
          if (dept.discrete && dept.collapsed) return;
          (dept.crew||[]).forEach(cr => {
            rows.push({department:dept.name,role:cr.role,name:cr.name,mobile:cr.mobile,email:cr.email,callTime:cr.callTime,hl:cr.hl});
            (cr.agents || (cr.agent ? [cr.agent] : [])).forEach(ag => rows.push({department:dept.name,role:ag.role,name:ag.name,mobile:ag.mobile,email:ag.email,callTime:ag.callTime,hl:ag.hl}));
          });
        });
        return [{ title:"CONTACTS", columns:[{key:"department",label:"Department"},{key:"role",label:"Role"},{key:"name",label:"Name"},{key:"mobile",label:"Mobile"},{key:"email",label:"Email"},{key:"callTime",label:"Call Time",align:"right"}], rows }];
      }
      if (key === "map") {
        const locs = csMapLocations().filter(l=>l.link||l.note);
        if (!locs.length) return [];
        const multi = locs.length>1;
        const rows = [];
        locs.forEach((l,li)=>{
          const locLabel = l.label!==undefined?l.label:`Location ${li+1}`;
          rows.push({label:multi?`${locLabel} Link`:"Link",value:l.link||""});
          if (l.note) rows.push({label:multi?`${locLabel} Note`:"Note",value:l.note});
        });
        return [{ title:"MAP", columns:fv, rows }];
      }
      if (key === "weather") {
        const rows = [
          {label:"Summary",value:csData.weatherSummary||""},
          {label:"High",value:[csData.weatherHighC&&`${csData.weatherHighC}°C`,csData.weatherHighF&&`${csData.weatherHighF}°F`].filter(Boolean).join(" / ")},
          {label:"Low",value:[csData.weatherLowC&&`${csData.weatherLowC}°C`,csData.weatherLowF&&`${csData.weatherLowF}°F`].filter(Boolean).join(" / ")},
        ];
        if (csData.weatherShowRealFeel !== false) {
          rows.push({label:"Real Feel High",value:[csData.weatherRealFeelHighC&&`${csData.weatherRealFeelHighC}°C`,csData.weatherRealFeelHighF&&`${csData.weatherRealFeelHighF}°F`].filter(Boolean).join(" / ")});
          rows.push({label:"Real Feel Low",value:[csData.weatherRealFeelLowC&&`${csData.weatherRealFeelLowC}°C`,csData.weatherRealFeelLowF&&`${csData.weatherRealFeelLowF}°F`].filter(Boolean).join(" / ")});
        }
        csWeatherStats(csData).forEach(s => rows.push({label:s.label||"", value:s.value||""}));
        const blocks = [{ title:"WEATHER", columns:fv, rows }];
        if (csData.weatherShowHourly !== false && (csData.weatherHourly||[]).length) {
          blocks.push({ title:"HOURLY FORECAST", columns:[{key:"time",label:"Time"},{key:"condition",label:"Condition"},{key:"tempC",label:"°C"},{key:"tempF",label:"°F"}], rows:csData.weatherHourly });
        }
        return blocks;
      }
      if (key === "invoicing") {
        if (csData.hideInvoicing) return [];
        const rows = [
          {label:"Payment Terms",value:csData.invoicing?.terms||""},
          {label:csData.invoicing?.crewLabel||"For Crew",value:""},
          {label:"Send Invoices To",value:csData.invoicing?.email||""},
          {label:"Billing Address",value:csData.invoicing?.address||""},
        ];
        if (csData.invoicing?.showTrn !== false) rows.push({label:"TRN",value:csData.invoicing?.trn||""});
        return [{ title:"INVOICING", columns:fv, rows }];
      }
      if (key === "protocol") {
        if (!csData.protocol) return [];
        return [{ title:"PROTOCOL ON SET", headerColor:"#C62828", columns:[{key:"text",label:"Protocol"}], rows:[{text:csData.protocol}] }];
      }
      if (key === "emergency") {
        const rows = [{label:"Dial",value:csData.emergencyDialPrefix||""}];
        (csData.emergencyNumbers||[]).forEach(en => rows.push({label:en.label||"Emergency",value:en.number||"",hl:en.hl}));
        rows.push({label:"Nearest Hospital",value:csData.emergency?.hospital||""});
        rows.push({label:"Nearest Police Station",value:csData.emergency?.police||""});
        return [{ title:"NEAREST EMERGENCY SERVICES", columns:fv, rows }];
      }
      if (key === "productionContacts") {
        const lines = [csData.productionContacts, ...(csData.productionContactsExtra||[]).map(l=>typeof l==="string"?l:l?.text)].filter(Boolean);
        if (!lines.length) return [];
        return [{ title:"PRODUCTION ON SET", columns:[{key:"line",label:"Contact"}], rows:lines.map(line=>({line})) }];
      }
      return [];
    };
    const csExportExcel = () => {
      // Header fields (shoot name, date, day #, passport note) live outside the
      // reorderable sections — they weren't in the Excel output at all before.
      const headerRows = [
        {label:"Shoot Name",value:csData.shootName||""},
        {label:"Date",value:csData.date||""},
        {label:csData.dayLabel!==undefined?csData.dayLabel:"SHOOT DAY",value:csData.dayNumber||""},
      ];
      if (csData.passportNote) headerRows.push({label:"Note",value:csData.passportNote});
      const blocks = [{ title:"CALL SHEET", columns:[{key:"label",label:"Field"},{key:"value",label:"Value"}], rows:headerRows }, ...csSecOrder.flatMap(csSecToExcelBlocks)];
      downloadStyledXlsx(blocks, `${csData.label||"Call Sheet"}.xlsx`, { title:`${csData.label||"Call Sheet"} — ${csData.shootName||p.name||""}`, sheetName:"Call Sheet" });
    };

    return (
      <div>
        {docBack}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <button onClick={()=>setActiveCSVersion(null)} style={{padding:"5px 12px",borderRadius:8,fontSize:11,fontWeight:500,cursor:"pointer",border:`1px solid ${T.border}`,fontFamily:"inherit",background:"transparent",color:T.sub}}>‹ Back to Call Sheets</button>
            <div style={{fontSize:11,color:T.muted}}>Label: <input value={csData.label||""} onChange={e=>csU("label",e.target.value)} style={{padding:"4px 9px",borderRadius:7,border:`1px solid ${T.border}`,fontSize:12,fontFamily:"inherit",color:T.text,width:160}} placeholder="Call Sheet"/></div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <BtnExport onClick={csExportExcel}>Export Excel</BtnExport>
            <BtnExport onClick={()=>{const el=document.getElementById("onna-cs-print");if(!el)return;const clone=el.cloneNode(true);clone.querySelectorAll("button").forEach(b=>b.remove());clone.querySelectorAll("input[type=file]").forEach(b=>b.remove());clone.querySelectorAll("[data-cs-placeholder]").forEach(b=>b.remove());clone.querySelectorAll("[data-noprint]").forEach(b=>b.remove());rebalancePrintTableWidths(clone);clone.querySelectorAll("[data-yellow]").forEach(b=>{b.style.background="transparent";b.style.padding="0";b.style.borderRadius="0";});const iframe=document.createElement("iframe");iframe.style.cssText="position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:-9999;opacity:0;";document.body.appendChild(iframe);const doc=iframe.contentDocument;doc.open();doc.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${csData.label||"Day 1"} Call Sheet | ${p.name}</title><style>*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}body{background:#fff;font-family:'Avenir','Avenir Next','Nunito Sans',sans-serif;}@media print{@page{margin:12mm;size:A4;}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}}${PRINT_CLEANUP_CSS}</style></head><body></body></html>`);doc.close();doc.body.appendChild(doc.adoptNode(clone));const prevTitle=document.title;document.title=`${csData.label||"Day 1"} Call Sheet | ${p.name}`;const restoreTitle=()=>{document.title=prevTitle;try{document.body.removeChild(iframe);}catch{}window.removeEventListener("afterprint",restoreTitle);};window.addEventListener("afterprint",restoreTitle);setTimeout(()=>{doc.querySelectorAll('[class*="lusha"],[id*="lusha"],[class*="Lusha"],[id*="Lusha"],[data-lusha],[class*="chrome-extension"],[id*="chrome-extension"],[class*="grammarly"],[id*="grammarly"],[class*="lastpass"],[id*="lastpass"],[class*="honey"],[id*="honey"]').forEach(el=>el.remove());iframe.contentWindow.focus();iframe.contentWindow.print();},300);}}>Export PDF</BtnExport>
          </div>
        </div>
        <div id="onna-cs-print" style={{background:"#fff",padding:"0",fontFamily:CS_FONT,borderRadius:0}}>
          <div style={{maxWidth:880,margin:"0 auto",background:"#FFFFFF"}}>

            {/* TOP BAR */}
            <div style={{padding:"40px 32px 0"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
                <div style={{display:"flex",gap:16,alignItems:"center",marginTop:-3,marginLeft:0}}>
                  <CSLogoSlot label="Agency Logo" image={csData.agencyLogo} onUpload={v=>csSetLogo("agencyLogo",v)} onRemove={()=>csU("agencyLogo",null)}/>
                  <CSLogoSlot label="Client Logo" image={csData.clientLogo} onUpload={v=>csSetLogo("clientLogo",v)} onRemove={()=>csU("clientLogo",null)}/>
                </div>
                <CSLogoSlot label="Production Logo" align="flex-end" image={csData.productionLogo} onUpload={v=>csSetLogo("productionLogo",v)} onRemove={()=>csU("productionLogo",null)}/>
              </div>
              <div style={{borderBottom:"2.5px solid #000",marginBottom:16}}/>
            </div>

            <div style={{padding:"20px 32px 4px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontSize:11,fontWeight:800,letterSpacing:CS_LS,color:"#000"}}>CALL SHEET</div>
              <div style={{fontWeight:800,letterSpacing:CS_LS,textAlign:"right"}}>
                <CSEditField value={csData.shootName} onChange={v=>csU("shootName",v)} bold isPlaceholder style={{fontSize:11,fontWeight:800,letterSpacing:CS_LS}} placeholder="SHOOT NAME"/>
              </div>
            </div>

            <div style={{padding:"4px 32px 10px",display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
              <div style={{fontWeight:800,letterSpacing:CS_LS}}>
                <CSEditField value={csData.date} onChange={v=>csU("date",v)} isPlaceholder style={{fontSize:11,color:"#000",fontWeight:800,letterSpacing:CS_LS}} placeholder="DAY & DATE"/>
              </div>
              <div style={{fontSize:11,fontWeight:800,letterSpacing:CS_LS,whiteSpace:"nowrap"}}>
                <CSEditField value={csData.dayLabel!==undefined?csData.dayLabel:"SHOOT DAY"} onChange={v=>csU("dayLabel",v)} bold isPlaceholder style={{fontSize:11,fontWeight:800,letterSpacing:CS_LS,textTransform:"uppercase"}} placeholder="SHOOT DAY"/> <CSEditField value={csData.dayNumber} onChange={v=>csU("dayNumber",v)} bold isPlaceholder autoFit style={{fontSize:11,fontWeight:800,letterSpacing:CS_LS}} placeholder="#"/>
              </div>
            </div>

            <div style={{padding:"0 32px 10px",textAlign:"center"}}>
              <CSEditField value={csData.passportNote} onChange={v=>csU("passportNote",v)} style={{color:"#C62828",fontSize:8,fontWeight:700,letterSpacing:CS_LS}}/>
            </div>
            <div style={{height:1,background:"#eee",margin:"0 32px"}}/>

{csSecOrder.map((key,ki) => (
              <div key={key} data-cs-section="1" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const d=e.dataTransfer.getData("text/plain");if(d.startsWith("csSec:")){const fromKey=d.slice(6);if(fromKey!==key&&key!=="productionContacts")moveSectionTo(fromKey,key);}}} style={{position:"relative"}}>
                {key!=="productionContacts" && <div data-noprint="1" style={{position:"absolute",right:34,top:10,display:"flex",gap:4,alignItems:"center",zIndex:3}}>
                  <span draggable onDragStart={e=>{e.stopPropagation();e.dataTransfer.setData("text/plain","csSec:"+key);e.currentTarget.closest("[data-cs-section]").style.opacity=0.4;}} onDragEnd={e=>{e.currentTarget.closest("[data-cs-section]").style.opacity=1;}} title="Drag to reorder section" style={{cursor:"grab",color:"#999",fontSize:13,userSelect:"none",background:"#fff",border:"1px solid #ddd",borderRadius:4,padding:"1px 6px",boxShadow:"0 1px 2px rgba(0,0,0,0.08)"}}>☰</span>
                  <button onClick={()=>moveSection(key,-1)} disabled={ki===0} title="Move section up" style={_secMoveBtnStyle(ki===0)}>↑ Move up</button>
                  <button onClick={()=>moveSection(key,1)} disabled={ki===csSecOrder.length-1} title="Move section down" style={_secMoveBtnStyle(ki===csSecOrder.length-1)}>↓ Move down</button>
                </div>}
                {CS_SEC_MAP[key]}
              </div>
            ))}

                        {/* FOOTER */}
            {csData.footer?.show !== false ? (
              <div style={{borderTop:"2px solid #000",margin:"16px 32px 0",padding:"14px 0 20px",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}>
                <div>
                  <div style={{fontSize:10,fontWeight:700,letterSpacing:CS_LS,color:"#000"}}>@ONNAPRODUCTION</div>
                  <div style={{fontSize:9,color:"#888",letterSpacing:CS_LS}}>DUBAI | NEW YORK</div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontSize:10,fontWeight:600,color:"#000",letterSpacing:CS_LS}}>WWW.ONNAPRODUCTION.COM</div>
                  <div style={{fontSize:9,color:"#888",letterSpacing:CS_LS}}>HELLO@ONNAPRODUCTION.COM</div>
                </div>
                <button onClick={()=>csSet(d=>({...d,footer:{...(d.footer||{}),show:false}}))} style={{background:"none",border:"1px solid #eee",borderRadius:4,fontSize:8,color:"#bbb",cursor:"pointer",padding:"2px 6px",whiteSpace:"nowrap",fontFamily:"inherit"}} onMouseEnter={e=>{e.currentTarget.style.color="#d32f2f";e.currentTarget.style.borderColor="#f5c6cb";}} onMouseLeave={e=>{e.currentTarget.style.color="#bbb";e.currentTarget.style.borderColor="#eee";}}>Remove Footer</button>
              </div>
            ) : (
              <div style={{margin:"16px 32px 0",padding:"6px 0",textAlign:"center"}}>
                <button onClick={()=>csSet(d=>({...d,footer:{...(d.footer||{}),show:true}}))} style={{background:"none",border:"1px dashed #ddd",borderRadius:4,fontSize:9,color:"#999",cursor:"pointer",padding:"4px 12px",fontFamily:"inherit"}}>+ Add Footer</button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (documentsSubSection==="risk") {
    const raVersions = riskAssessmentStore[p.id] || [];
    const addRAVersion = () => { pushUndo("add risk assessment"); const newId=Date.now(); setRiskAssessmentStore(prev => { const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; arr.push({id:newId,label:`${p.name} Risk Assessment V${arr.length+1}`,...JSON.parse(JSON.stringify(RISK_ASSESSMENT_INIT))}); const _rn=arr[arr.length-1];const _pi4=(projectInfoRef.current||{})[p.id];if(_pi4){if(_pi4.shootName)_rn.shootName=_pi4.shootName;if(_pi4.shootDate)_rn.shootDate=_pi4.shootDate;if(_pi4.shootLocation)_rn.locations=_pi4.shootLocation;if(_pi4.crewOnSet)_rn.crewOnSet=_pi4.crewOnSet;} fillSharedLogos(_rn); store[p.id] = arr; return store; }); const logoImg=new Image();logoImg.crossOrigin="anonymous";logoImg.onload=()=>{try{const cv=document.createElement("canvas");cv.width=logoImg.naturalWidth;cv.height=logoImg.naturalHeight;cv.getContext("2d").drawImage(logoImg,0,0);const dataUrl=cv.toDataURL("image/png");setRiskAssessmentStore(prev=>{const s=JSON.parse(JSON.stringify(prev));const arr=s[p.id]||[];const idx=arr.findIndex(e=>e.id===newId);if(idx>=0&&!arr[idx].productionLogo){arr[idx].productionLogo=dataUrl;}return s;});}catch{}};logoImg.src="/onna-default-logo.png"; };
    const deleteRA = (idx) => { if(!confirm("Delete this risk assessment? This will be moved to Deleted."))return; pushUndo("delete risk assessment"); const raData=JSON.parse(JSON.stringify((riskAssessmentStore[p.id]||[])[idx])); if(raData)archiveItem('riskAssessments',{projectId:p.id,riskAssessment:raData}); setRiskAssessmentStore(prev => { const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; arr.splice(idx, 1); store[p.id] = arr; return store; }); setActiveRAVersion(null); };

    // ── List view: no RA selected ──
    if (activeRAVersion === null || raVersions.length === 0) {
      return (
        <div>
          {docBack}
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
            <div style={{fontSize:16,fontWeight:700,color:T.text}}>Risk Assessments</div>
            <div style={{position:"relative"}}>
              <button onClick={()=>setCreateMenuOpen(prev=>({...prev,ra:!prev.ra}))} style={{padding:"7px 16px",borderRadius:9,background:T.accent,color:"#fff",border:"none",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>+ New Risk Assessment ▾</button>
              {createMenuOpen.ra&&<div onClick={()=>setCreateMenuOpen(prev=>({...prev,ra:false}))} style={{position:"fixed",inset:0,zIndex:9998}} />}
              {createMenuOpen.ra&&(
                <div style={{position:"absolute",top:36,right:0,zIndex:9999,background:"#fff",border:"1px solid #e0e0e0",borderRadius:10,boxShadow:"0 4px 16px rgba(0,0,0,0.12)",minWidth:180,overflow:"hidden"}}>
                  <div onClick={()=>{setCreateMenuOpen(prev=>({...prev,ra:false}));addRAVersion();}} style={{padding:"10px 16px",fontSize:12,fontWeight:600,cursor:"pointer",color:"#1d1d1f",fontFamily:"inherit",borderBottom:"1px solid #f0f0f0"}} onMouseEnter={e=>e.currentTarget.style.background="#f5f5f7"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>+ New Blank</div>
                  <div onClick={()=>{setCreateMenuOpen(prev=>({...prev,ra:false}));setRaDuplicateModal({origin:"docs"});setRaDuplicateSearch("");}} style={{padding:"10px 16px",fontSize:12,fontWeight:600,cursor:"pointer",color:"#1d1d1f",fontFamily:"inherit"}} onMouseEnter={e=>e.currentTarget.style.background="#f5f5f7"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>Duplicate Existing</div>
                </div>
              )}
            </div>
          </div>
          {raVersions.length===0 && <div style={{borderRadius:14,background:"#fafafa",border:`1.5px dashed ${T.border}`,padding:44,textAlign:"center"}}><div style={{fontSize:13,color:T.muted}}>No risk assessments yet. Click "+ New Risk Assessment" to get started, or ask Ronnie to build one for you.</div></div>}
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {raVersions.map((ra,i)=>{
              const sectionCount=(ra.sections||[]).length;
              const filledFields=[ra.shootName,ra.shootDate,ra.locations,ra.crewOnSet,ra.timing].filter(Boolean).length;
              return(
                <div key={ra.id} style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:12,padding:"16px 20px",display:"flex",alignItems:"center",gap:14,cursor:"pointer",transition:"border-color 0.15s"}} onClick={()=>setActiveRAVersion(i)} onMouseEnter={e=>e.currentTarget.style.borderColor=T.accent} onMouseLeave={e=>e.currentTarget.style.borderColor=T.border}>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <span style={{fontSize:8,fontWeight:700,letterSpacing:1,textTransform:"uppercase",background:"#eee",padding:"2px 8px",borderRadius:4,color:"#555"}}>RA</span>
                      <span style={{fontSize:8,fontWeight:600,letterSpacing:0.5,background:sectionCount>0?"#e8f5e9":"#f5f5f5",color:sectionCount>0?"#2e7d32":"#999",padding:"2px 8px",borderRadius:4}}>{sectionCount} section{sectionCount!==1?"s":""} · {filledFields}/5 fields</span>
                    </div>
                    <div style={{fontSize:13,fontWeight:600,color:T.text}}>{ra.label||"Untitled"}</div>
                    <div style={{fontSize:11,color:T.muted,marginTop:2}}>{ra.shootDate||"No date set"}</div>
                  </div>
                  <div style={{display:"flex",gap:6}} onClick={e=>e.stopPropagation()}>
                    <button onClick={()=>deleteRA(i)} style={{padding:"4px 10px",borderRadius:7,background:"#fff5f5",color:"#c0392b",border:"1px solid #f5c6cb",fontSize:10,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Delete</button>
                  </div>
                </div>
              ); })}
          </div>
        </div>
      );
    }

    // ── Detail view: editing a specific RA ──
    const raIdx = Math.min(activeRAVersion, raVersions.length - 1);
    const raData = raVersions[raIdx] || raVersions[0];
    if(!raData) { setActiveRAVersion(null); return null; }
    const raU = (path, val) => { if (pushUndo) pushUndo("edit risk assessment"); setRiskAssessmentStore(prev => { const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; if(!arr.length)return store; const idx = Math.min(raIdx, arr.length - 1); const d = arr[idx]; const k = path.split("."); let o = d; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = val; arr[idx] = d; store[p.id] = arr; return store; }); };
    const raSet = (fn) => { if (pushUndo) pushUndo("edit risk assessment"); setRiskAssessmentStore(prev => { const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; if(!arr.length)return store; const idx = Math.min(raIdx, arr.length - 1); arr[idx] = fn(JSON.parse(JSON.stringify(arr[idx]))); store[p.id] = arr; return store; }); };
    // RA_FONT, RA_LS, RA_LS_HDR, RA_GREY hoisted to top level
    const raSectionHdr = (title) => (<div style={{background:"#000",color:"#fff",fontFamily:RA_FONT,fontSize:10,fontWeight:700,letterSpacing:RA_LS_HDR,textAlign:"center",padding:"4px 0",textTransform:"uppercase",marginTop:24,marginBottom:0}}>{title}</div>);

    return (
      <div>
        {docBack}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <button onClick={()=>setActiveRAVersion(null)} style={{padding:"5px 12px",borderRadius:8,fontSize:11,fontWeight:500,cursor:"pointer",border:`1px solid ${T.border}`,fontFamily:"inherit",background:"transparent",color:T.sub}}>‹ Back to Risk Assessments</button>
            <div style={{fontSize:11,color:T.muted}}>Label: <input value={raData.label||""} onChange={e=>raU("label",e.target.value)} style={{padding:"4px 9px",borderRadius:7,border:`1px solid ${T.border}`,fontSize:12,fontFamily:"inherit",color:T.text,width:200}} placeholder="Risk Assessment"/></div>
          </div>
          <BtnExport onClick={()=>{const el=document.getElementById("onna-ra-print");if(!el)return;const clone=el.cloneNode(true);clone.querySelectorAll("button").forEach(b=>b.remove());clone.querySelectorAll("input[type=file]").forEach(b=>b.remove());const iframe=document.createElement("iframe");iframe.style.cssText="position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:-9999;opacity:0;";document.body.appendChild(iframe);const doc=iframe.contentDocument;doc.open();doc.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${raData.label||"V1"} Risk Assessment | ${p.name}</title><style>*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}body{background:#fff;font-family:Avenir,sans-serif;}@media print{@page{margin:12mm;size:A4;}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}}${PRINT_CLEANUP_CSS}</style></head><body></body></html>`);doc.close();doc.body.appendChild(doc.adoptNode(clone));const prevTitle=document.title;document.title=`${raData.label||"V1"} Risk Assessment | ${p.name}`;const restoreTitle=()=>{document.title=prevTitle;try{document.body.removeChild(iframe);}catch{}window.removeEventListener("afterprint",restoreTitle);};window.addEventListener("afterprint",restoreTitle);setTimeout(()=>{doc.querySelectorAll('[class*="lusha"],[id*="lusha"],[class*="Lusha"],[id*="Lusha"],[data-lusha],[class*="chrome-extension"],[id*="chrome-extension"],[class*="grammarly"],[id*="grammarly"],[class*="lastpass"],[id*="lastpass"],[class*="honey"],[id*="honey"]').forEach(el=>el.remove());iframe.contentWindow.focus();iframe.contentWindow.print();},300);}}>Export PDF</BtnExport>
        </div>

        <div id="onna-ra-print" style={{background:"#fff",padding:"40px 40px",fontFamily:RA_FONT,color:"#1a1a1a",lineHeight:1.5,maxWidth:880,margin:"0 auto"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
            <div style={{display:"flex",gap:16,alignItems:"center",marginTop:-3}}>
              <CSLogoSlot label="Agency Logo" image={raData.agencyLogo} onUpload={v=>raU("agencyLogo",v)} onRemove={()=>raU("agencyLogo",null)}/>
              <CSLogoSlot label="Client Logo" image={raData.clientLogo} onUpload={v=>raU("clientLogo",v)} onRemove={()=>raU("clientLogo",null)}/>
            </div>
            <CSLogoSlot label="Production Logo" align="flex-end" image={raData.productionLogo} onUpload={v=>raU("productionLogo",v)} onRemove={()=>raU("productionLogo",null)}/>
          </div>
          <div style={{borderBottom:"2.5px solid #000",marginBottom:16}}/>
          <div style={{textAlign:"center",fontFamily:RA_FONT,fontSize:12,fontWeight:700,letterSpacing:RA_LS_HDR,textTransform:"uppercase",marginBottom:16}}>RISK ASSESSMENT</div>

          <div style={{marginBottom:20}}>
            {[{l:"SHOOT NAME:",k:"shootName"},{l:"SHOOT DATE:",k:"shootDate"},{l:"LOCATIONS:",k:"locations"},{l:"CREW ON SET:",k:"crewOnSet"},{l:"TIMING:",k:"timing"}].map(({l,k})=>(
              <div key={k} style={{display:"flex",gap:6,marginBottom:2}}>
                <span style={{fontFamily:RA_FONT,fontSize:10,fontWeight:700,letterSpacing:RA_LS_HDR,minWidth:100}}>{l}</span>
                <CSEditField value={raData[k]||""} onChange={v=>raU(k,v)} isPlaceholder={!raData[k]} placeholder={`Enter ${l.toLowerCase().replace(":","")}` } style={{fontSize:10,letterSpacing:RA_LS}}/>
              </div>
            ))}
          </div>

          {(raData.sections||[]).map((sec,si) => (
            <div key={sec.id||si}>
              <div style={{background:"#000",color:"#fff",fontFamily:RA_FONT,fontSize:10,fontWeight:700,letterSpacing:RA_LS_HDR,textAlign:"center",padding:"4px 8px",textTransform:"uppercase",marginTop:24,marginBottom:0,display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
                <span style={{marginRight:4}}>{si+1}.</span>
                <CSEditField value={sec.title} onChange={v=>{raSet(d=>{d.sections[si].title=v;return d;});}} placeholder="Section Title" style={{fontSize:10,color:"#fff",letterSpacing:RA_LS_HDR}} bold/>
                <div onClick={()=>{raSet(d=>({...d,sections:d.sections.filter((_,j)=>j!==si)}));}} style={{position:"absolute",right:8,cursor:"pointer",fontSize:13,color:"#666",opacity:0.6}} onMouseEnter={e=>(e.target.style.opacity=1)} onMouseLeave={e=>(e.target.style.opacity=0.6)}>×</div>
              </div>
              <div style={{display:"flex",background:RA_GREY,borderBottom:"1px solid #ddd",padding:"5px 0"}}>
                {(sec.cols||["Hazard","Risk Level","Who is at Risk","Mitigation Strategy"]).map((c,ci)=>(<div key={ci} style={{flex:ci===0?3:ci===3?5:1.2,fontFamily:RA_FONT,fontSize:9,fontWeight:700,letterSpacing:RA_LS_HDR,padding:"0 6px",color:"#000"}}>{c}</div>))}
                <div style={{width:24}}/>
              </div>
              {(sec.rows||[]).map((row,ri) => (
                <div key={ri} style={{display:"flex",borderBottom:"1px solid #eee",padding:"4px 0",alignItems:"flex-start"}} onMouseEnter={e=>{const rm=e.currentTarget.querySelector(".ra-rm");if(rm)rm.style.opacity=1;}} onMouseLeave={e=>{const rm=e.currentTarget.querySelector(".ra-rm");if(rm)rm.style.opacity=0;}}>
                  {row.map((cell,ci) => (<div key={ci} style={{flex:ci===0?3:ci===3?5:1.2,padding:"0 6px"}}><CSEditField value={cell} onChange={v=>{raSet(d=>{d.sections[si].rows[ri][ci]=v;return d;});}} isPlaceholder={!cell} placeholder={(sec.cols||["Hazard","Risk Level","Who is at Risk","Mitigation"])[ci]} style={{fontSize:10,letterSpacing:RA_LS}} bold={ci===0}/></div>))}
                  <div className="ra-rm" onClick={()=>{raSet(d=>({...d,sections:d.sections.map((s,j)=>j===si?{...s,rows:s.rows.filter((_,k)=>k!==ri)}:s)}));}} style={{width:24,cursor:"pointer",textAlign:"center",fontSize:12,color:"#bbb",opacity:0,transition:"opacity .15s"}}>×</div>
                </div>
              ))}
              <div onClick={()=>raSet(d=>({...d,sections:d.sections.map((s,j)=>j===si?{...s,rows:[...s.rows,(s.cols||["","","",""]).map(()=>"")]}:s)}))} style={{fontFamily:RA_FONT,fontSize:9,color:"#999",cursor:"pointer",padding:"4px 6px",letterSpacing:RA_LS,marginTop:2}}>+ Add Row</div>
            </div>
          ))}
          <div onClick={()=>raSet(d=>({...d,sections:[...d.sections,{id:Date.now(),title:"NEW SECTION",cols:["Hazard","Risk Level","Who is at Risk","Mitigation Strategy"],rows:[["","","",""]]}]}))} style={{fontFamily:RA_FONT,fontSize:9,color:"#999",cursor:"pointer",letterSpacing:RA_LS,textAlign:"center",marginTop:12,padding:6}}>+ Add Risk Section</div>

          {raSectionHdr("PROFESSIONAL CODE OF CONDUCT")}
          <div style={{padding:"8px 12px"}}><CSEditTextarea value={raData.conductIntro||""} onChange={v=>raU("conductIntro",v)} style={{fontSize:10,letterSpacing:RA_LS,marginBottom:8}}/></div>
          <div style={{padding:"8px 12px"}}>
            {(raData.conductItems||[]).map((item,i)=>(<div key={i} style={{display:"flex",alignItems:"baseline",marginBottom:4,gap:4}} onMouseEnter={e=>{const rm=e.currentTarget.querySelector(".ra-rm");if(rm)rm.style.opacity=1;}} onMouseLeave={e=>{const rm=e.currentTarget.querySelector(".ra-rm");if(rm)rm.style.opacity=0;}}><span style={{fontFamily:RA_FONT,fontSize:10}}>•</span><div style={{flex:1}}><CSEditField value={item.label} onChange={v=>raSet(d=>{d.conductItems[i].label=v;return d;})} bold isPlaceholder={!item.label} placeholder="Label:" style={{fontSize:10,letterSpacing:RA_LS}}/>{" "}<CSEditField value={item.text} onChange={v=>raSet(d=>{d.conductItems[i].text=v;return d;})} isPlaceholder={!item.text} placeholder="Description" style={{fontSize:10,letterSpacing:RA_LS}}/></div><div className="ra-rm" onClick={()=>{raSet(d=>({...d,conductItems:d.conductItems.filter((_,j)=>j!==i)}));}} style={{cursor:"pointer",fontSize:12,color:"#bbb",opacity:0,transition:"opacity .15s"}}>×</div></div>))}
            <div onClick={()=>raSet(d=>({...d,conductItems:[...d.conductItems,{label:"",text:""}]}))} style={{fontFamily:RA_FONT,fontSize:9,color:"#999",cursor:"pointer",letterSpacing:RA_LS}}>+ Add Item</div>
          </div>

          {raSectionHdr("LIABILITY WAIVER & ACKNOWLEDGMENT")}
          <div style={{padding:"8px 12px"}}><CSEditTextarea value={raData.waiverIntro||""} onChange={v=>raU("waiverIntro",v)} style={{fontSize:10,letterSpacing:RA_LS,marginBottom:8}}/></div>
          <div style={{padding:"8px 12px"}}>
            {(raData.waiverItems||[]).map((item,i)=>(<div key={i} style={{display:"flex",alignItems:"baseline",marginBottom:4,gap:4}} onMouseEnter={e=>{const rm=e.currentTarget.querySelector(".ra-rm");if(rm)rm.style.opacity=1;}} onMouseLeave={e=>{const rm=e.currentTarget.querySelector(".ra-rm");if(rm)rm.style.opacity=0;}}><span style={{fontFamily:RA_FONT,fontSize:10,fontWeight:700,minWidth:14}}>{i+1}.</span><div style={{flex:1}}><CSEditField value={item.label} onChange={v=>raSet(d=>{d.waiverItems[i].label=v;return d;})} bold isPlaceholder={!item.label} placeholder="Label:" style={{fontSize:10,letterSpacing:RA_LS}}/>{" "}<CSEditField value={item.text} onChange={v=>raSet(d=>{d.waiverItems[i].text=v;return d;})} isPlaceholder={!item.text} placeholder="Description" style={{fontSize:10,letterSpacing:RA_LS}}/></div><div className="ra-rm" onClick={()=>{raSet(d=>({...d,waiverItems:d.waiverItems.filter((_,j)=>j!==i)}));}} style={{cursor:"pointer",fontSize:12,color:"#bbb",opacity:0,transition:"opacity .15s"}}>×</div></div>))}
            <div onClick={()=>raSet(d=>({...d,waiverItems:[...d.waiverItems,{label:"",text:""}]}))} style={{fontFamily:RA_FONT,fontSize:9,color:"#999",cursor:"pointer",letterSpacing:RA_LS}}>+ Add Item</div>
          </div>

          {raSectionHdr("EMERGENCY RESPONSE PLAN")}
          <div style={{padding:"8px 12px"}}>
            {(raData.emergencyItems||[]).map((item,i)=>(<div key={i} style={{display:"flex",alignItems:"baseline",marginBottom:4,gap:4}} onMouseEnter={e=>{const rm=e.currentTarget.querySelector(".ra-rm");if(rm)rm.style.opacity=1;}} onMouseLeave={e=>{const rm=e.currentTarget.querySelector(".ra-rm");if(rm)rm.style.opacity=0;}}><span style={{fontFamily:RA_FONT,fontSize:10}}>•</span><div style={{flex:1}}><CSEditField value={item.label} onChange={v=>raSet(d=>{d.emergencyItems[i].label=v;return d;})} bold isPlaceholder={!item.label} placeholder="Label:" style={{fontSize:10,letterSpacing:RA_LS}}/>{" "}<CSEditField value={item.text} onChange={v=>raSet(d=>{d.emergencyItems[i].text=v;return d;})} isPlaceholder={!item.text||/to be confirmed/i.test(item.text)} placeholder="Details" style={{fontSize:10,letterSpacing:RA_LS}}/></div><div className="ra-rm" onClick={()=>{raSet(d=>({...d,emergencyItems:d.emergencyItems.filter((_,j)=>j!==i)}));}} style={{cursor:"pointer",fontSize:12,color:"#bbb",opacity:0,transition:"opacity .15s"}}>×</div></div>))}
            <div onClick={()=>raSet(d=>({...d,emergencyItems:[...d.emergencyItems,{label:"",text:""}]}))} style={{fontFamily:RA_FONT,fontSize:9,color:"#999",cursor:"pointer",letterSpacing:RA_LS}}>+ Add Item</div>
          </div>

          <div style={{marginTop:60,display:"flex",justifyContent:"space-between",fontFamily:RA_FONT,fontSize:9,letterSpacing:RA_LS_HDR,color:"#000"}}>
            <div><div style={{fontWeight:700}}>@ONNAPRODUCTION</div><div>DUBAI | NEW YORK</div></div>
            <div style={{textAlign:"right"}}><div style={{fontWeight:700}}>WWW.ONNAPRODUCTION.COM</div><div>HELLO@ONNAPRODUCTION.COM</div></div>
          </div>
        </div>
      </div>
    );
  }

  if (documentsSubSection==="contracts") {
    const ctVersions = contractDocStore[p.id] || [];
    // If no contract selected yet, show contract list + type selector
    if (activeContractVersion === null || ctVersions.length === 0) {
      const createContract = (typeId) => {
        setContractDocStore(prev => {
          const store = JSON.parse(JSON.stringify(prev));
          const arr = store[p.id] || [];
          const _pi8=(projectInfoRef.current||{})[p.id];const _cfv2={};if(_pi8?.usage)_cfv2.usage=_pi8.usage;if((typeId==="talent"||typeId==="talent_psc")&&_pi8?.shootLocation)_cfv2.venue=_pi8.shootLocation;if((typeId==="talent"||typeId==="talent_psc")&&_pi8?.shootName)_cfv2.campaign=_pi8.shootName;arr.push({id:Date.now(),label:CONTRACT_TYPE_LABELS[typeId]||typeId,contractType:typeId,fieldValues:_cfv2,fieldConfirmed:{},generalTermsEdits:{},sigNames:{},signatures:{},prodLogo:null,signingStatus:"not_sent",signingToken:null});
          // Load default logo as data URL
          const newIdx = arr.length - 1;
          const logoImg = new Image(); logoImg.crossOrigin = "anonymous";
          logoImg.onload = () => { try { const cv = document.createElement("canvas"); cv.width = logoImg.naturalWidth; cv.height = logoImg.naturalHeight; cv.getContext("2d").drawImage(logoImg, 0, 0); const dataUrl = cv.toDataURL("image/png"); setContractDocStore(prev => { const s = JSON.parse(JSON.stringify(prev)); if (s[p.id] && s[p.id][newIdx] && !s[p.id][newIdx].prodLogo) s[p.id][newIdx].prodLogo = dataUrl; return s; }); } catch {} };
          logoImg.src = "/onna-default-logo.png";
          store[p.id] = arr; return store;
        });
        setActiveContractVersion(ctVersions.length);
        setCtTypeModalOpen(false);
      };
      const deleteContract = (idx) => {
        if (!confirm("Delete this contract? This will be moved to Deleted.")) return;
        pushUndo("delete contract");
        const ctData=JSON.parse(JSON.stringify((contractDocStore[p.id]||[])[idx])); if(ctData)archiveItem('contracts',{projectId:p.id,contract:ctData});
        setContractDocStore(prev => { const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; arr.splice(idx, 1); store[p.id] = arr; return store; });
      };
      const checkSigningStatus = async (idx) => {
        const ct = ctVersions[idx]; if (!ct?.signingToken) return;
        try {
          const resp = await fetch(`/api/sign?token=${encodeURIComponent(ct.signingToken)}`, {headers:{"Authorization":`Bearer ${getToken()}`}});
          const data = await resp.json();
          if (data.error) { showAlert("Could not check: " + data.error); return; }
          if (data.status === "signed" && data.vendorSig) {
            setContractDocStore(prev => {
              const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; const c = arr[idx]; if (!c) return store;
              c.sigNames = { ...(c.sigNames||{}), right_name: data.vendorSig.sigName||"", right_date: data.vendorSig.sigDate||"" };
              c.signatures = { ...(c.signatures||{}), right: data.vendorSig.signature||"" };
              c.signingStatus = "signed"; arr[idx] = c; store[p.id] = arr; return store;
            });
            setTimeout(()=>{ setActiveContractVersion(idx); setTimeout(()=>{
              const el=document.getElementById("onna-ct-print");if(!el)return;
              const clone=el.cloneNode(true);clone.querySelectorAll("button").forEach(b=>b.remove());clone.querySelectorAll("input[type=file]").forEach(b=>b.remove());
              const iframe=document.createElement("iframe");iframe.style.cssText="position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:-9999;opacity:0;";document.body.appendChild(iframe);
              const idoc=iframe.contentDocument;const _ctLbl=(ctVersions[idx]?.label||"Contract");idoc.open();idoc.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>'+_ctLbl+' Contract | '+p.name+'</title><style>*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}body{background:#fff;font-family:\'Avenir\',\'Avenir Next\',\'Nunito Sans\',sans-serif;}@media print{@page{margin:12mm;size:A4;}}'+PRINT_CLEANUP_CSS+'</style></head><body></body></html>');idoc.close();
              idoc.body.appendChild(idoc.adoptNode(clone));const prevTitle=document.title;document.title=_ctLbl+' Contract | '+p.name;const restoreTitle=()=>{document.title=prevTitle;try{document.body.removeChild(iframe);}catch{}window.removeEventListener("afterprint",restoreTitle);};window.addEventListener("afterprint",restoreTitle);setTimeout(()=>{idoc.querySelectorAll('[class*="lusha"],[id*="lusha"],[class*="Lusha"],[id*="Lusha"],[data-lusha],[class*="chrome-extension"],[id*="chrome-extension"],[class*="grammarly"],[id*="grammarly"],[class*="lastpass"],[id*="lastpass"],[class*="honey"],[id*="honey"]').forEach(el=>el.remove());iframe.contentWindow.focus();iframe.contentWindow.print();},300);
            },500); },100);
            showAlert("Vendor signature merged! PDF export opening...");
          } else {
            showAlert("Status: " + (data.status||"pending") + " \u2014 not yet signed.");
          }
        } catch (err) { showAlert("Error checking status: " + err.message); }
      };
      const STATUS_BADGE = {not_sent:{label:"Not sent",bg:"#f5f5f5",color:"#999"},pending:{label:"Pending signature",bg:"#FFF9C4",color:"#8d6e00"},signed:{label:"Signed",bg:"#e8f5e9",color:"#2e7d32"}};
      return (
        <div>
          {docBack}
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
            <div style={{fontSize:16,fontWeight:700,color:T.text}}>Contracts</div>
            <button onClick={()=>setCtTypeModalOpen(true)} style={{padding:"7px 16px",borderRadius:9,background:T.accent,color:"#fff",border:"none",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>+ New Contract</button>
          </div>
          {ctVersions.length===0 && <div style={{borderRadius:14,background:"#fafafa",border:`1.5px dashed ${T.border}`,padding:44,textAlign:"center"}}><div style={{fontSize:13,color:T.muted}}>No contracts yet. Click "+ New Contract" to get started.</div></div>}
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {ctVersions.map((ct,i)=>{const def=CONTRACT_DOC_TYPES.find(c=>c.id===ct.contractType)||CONTRACT_DOC_TYPES[0];const sb=STATUS_BADGE[ct.signingStatus||"not_sent"]||STATUS_BADGE.not_sent;return(
              <div key={ct.id} style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:12,padding:"16px 20px",display:"flex",alignItems:"center",gap:14,cursor:"pointer",transition:"border-color 0.15s"}} onClick={()=>setActiveContractVersion(i)} onMouseEnter={e=>e.currentTarget.style.borderColor=T.accent} onMouseLeave={e=>e.currentTarget.style.borderColor=T.border}>
                <div style={{flex:1}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                    <span style={{fontSize:8,fontWeight:700,letterSpacing:1,textTransform:"uppercase",background:"#eee",padding:"2px 8px",borderRadius:4,color:"#555"}}>{def.short}</span>
                    <span style={{fontSize:8,fontWeight:600,letterSpacing:0.5,background:sb.bg,color:sb.color,padding:"2px 8px",borderRadius:4}}>{sb.label}</span>
                  </div>
                  <div style={{fontSize:13,fontWeight:600,color:T.text}}>{ct.label||def.label}</div>
                  <div style={{fontSize:11,color:T.muted,marginTop:2}}>{(ct.fieldValues||{}).date||"No date set"}</div>
                </div>
                <div style={{display:"flex",gap:6}} onClick={e=>e.stopPropagation()}>
                  {ct.signingStatus==="pending"&&<button onClick={()=>checkSigningStatus(i)} style={{padding:"4px 10px",borderRadius:7,background:"#fff3e0",color:"#e65100",border:"1px solid #ffcc80",fontSize:10,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Check Status</button>}
                  <button onClick={()=>deleteContract(i)} style={{padding:"4px 10px",borderRadius:7,background:"#fff5f5",color:"#c0392b",border:"1px solid #f5c6cb",fontSize:10,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Delete</button>
                </div>
              </div>
            );})}
          </div>
          {ctTypeModalOpen && (
            <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(0,0,0,0.4)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={()=>setCtTypeModalOpen(false)}>
              <div style={{background:"#fff",borderRadius:16,padding:"28px 32px",maxWidth:440,width:"90%",boxShadow:"0 8px 32px rgba(0,0,0,0.15)"}} onClick={e=>e.stopPropagation()}>
                <div style={{fontSize:16,fontWeight:700,color:T.text,marginBottom:4}}>New Contract</div>
                <div style={{fontSize:12,color:T.muted,marginBottom:18}}>Select a contract type:</div>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {CONTRACT_DOC_TYPES.map(c=>(
                    <button key={c.id} onClick={()=>createContract(c.id)} style={{padding:"14px 18px",borderRadius:10,border:`1px solid ${T.border}`,background:T.surface,cursor:"pointer",textAlign:"left",fontFamily:"inherit",transition:"all 0.12s"}} onMouseEnter={e=>{e.currentTarget.style.borderColor=T.accent;e.currentTarget.style.background="#f8f8fa";}} onMouseLeave={e=>{e.currentTarget.style.borderColor=T.border;e.currentTarget.style.background=T.surface;}}>
                      <div style={{fontSize:13,fontWeight:600,color:T.text}}>{c.label}</div>
                      <div style={{fontSize:11,color:T.muted,marginTop:2}}>{c.short}</div>
                    </button>
                  ))}
                </div>
                <button onClick={()=>setCtTypeModalOpen(false)} style={{marginTop:14,padding:"8px 20px",borderRadius:8,background:"transparent",border:`1px solid ${T.border}`,color:T.sub,fontSize:12,cursor:"pointer",fontFamily:"inherit",width:"100%"}}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      );
    }

    const ctIdx = Math.min(activeContractVersion, ctVersions.length - 1);
    const ctData = ctVersions[ctIdx] || ctVersions[0];
    const ctU = (path, val) => { setContractDocStore(prev => { const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; const idx = Math.min(ctIdx, arr.length - 1); const d = arr[idx]; const k = path.split("."); let o = d; for (let i = 0; i < k.length - 1; i++) o = o[k[i]]; o[k[k.length - 1]] = val; arr[idx] = d; store[p.id] = arr; return store; }); };
    const ctSet = (fn) => { setContractDocStore(prev => { const store = JSON.parse(JSON.stringify(prev)); const arr = store[p.id] || []; const idx = Math.min(ctIdx, arr.length - 1); arr[idx] = fn(JSON.parse(JSON.stringify(arr[idx]))); store[p.id] = arr; return store; }); };
    const activeContractType = ctData.contractType || "commission_se";
    const ctContract = CONTRACT_DOC_TYPES.find(c=>c.id===activeContractType) || CONTRACT_DOC_TYPES[0];
    const ctGetVal = (key) => (ctData.fieldValues||{})[key] || ctContract.fields.find(f=>f.key===key)?.defaultValue || "";
    const ctSetVal = (key, val) => ctSet(d=>({...d,fieldValues:{...(d.fieldValues||{}), [key]:val}}));
    const ctConfirmField = (key, val) => ctSet(d=>({...d, fieldConfirmed:{...(d.fieldConfirmed||{}), [key]: val}}));
    const ctGeneralTerms = (ctData.generalTermsEdits||{}).custom || GENERAL_TERMS_DOC[activeContractType] || "";
    const ctSetGeneralTerms = (val) => ctSet(d=>({...d,generalTermsEdits:{custom:val}}));

    const sigShareUrl = ctSignShareUrl;
    const setSigShareUrl = setCtSignShareUrl;
    const sigShareLoading = ctSignShareLoading;
    const setSigShareLoading = setCtSignShareLoading;

    const sigShareTitle = `ONNA | ${ctData.label || ctContract.label}`;

    const sendForSignature = async () => {
      setSigShareLoading(true);
      try {
        const resolvedTerms = (ctData.generalTermsEdits||{}).custom || GENERAL_TERMS_DOC[activeContractType] || "";
        const fieldLabels = {};
        const resolvedFieldValues = {};
        ctContract.fields.forEach(f => { fieldLabels[f.key] = f.label; resolvedFieldValues[f.key] = ctGetVal(f.key); });
        const snapshot = { fieldValues: resolvedFieldValues, generalTermsEdits: { custom: resolvedTerms }, sigNames: ctData.sigNames || {}, signatures: ctData.signatures || {}, prodLogo: ctData.prodLogo || null, contractType: activeContractType, fieldLabels };
        const resp = await fetch("/api/sign", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${getToken()}` }, body: JSON.stringify({ contractSnapshot: snapshot, projectName: p.name, contractType: activeContractType, label: ctData.label || ctContract.label }) });
        const data = await resp.json();
        if (data.url) {
          setSigShareUrl(data.url);
          ctSet(d=>({...d, signingStatus:"pending", signingToken:data.token||null}));
        }
        else showAlert("Failed to create signing link: " + (data.error || "Unknown error"));
      } catch (err) { showAlert("Error: " + err.message); }
      setSigShareLoading(false);
    };

    const ctExportPDF = () => {
      const el=document.getElementById("onna-ct-print");if(!el)return;
      const clone=el.cloneNode(true);clone.querySelectorAll("button").forEach(b=>b.remove());clone.querySelectorAll("input[type=file]").forEach(b=>b.remove());clone.querySelectorAll("canvas").forEach(c=>{const img=document.createElement("img");img.src=c.toDataURL();img.style.cssText=c.style.cssText;c.parentNode.replaceChild(img,c);});
      const iframe=document.createElement("iframe");iframe.style.cssText="position:fixed;top:0;left:0;width:1000px;height:100%;border:none;z-index:-9999;opacity:0;";document.body.appendChild(iframe);
      const idoc=iframe.contentDocument;idoc.open();idoc.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${ctData.label||"Contract"} Contract | ${p.name}</title><style>*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}body{background:#fff;font-family:'Avenir','Avenir Next','Nunito Sans',sans-serif;}@media print{@page{margin:12mm;size:A4;}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}}${PRINT_CLEANUP_CSS}</style></head><body></body></html>`);idoc.close();
      idoc.body.appendChild(idoc.adoptNode(clone));const prevTitle=document.title;document.title=`${ctData.label||"Contract"} Contract | ${p.name}`;const restoreTitle=()=>{document.title=prevTitle;try{document.body.removeChild(iframe);}catch{}window.removeEventListener("afterprint",restoreTitle);};window.addEventListener("afterprint",restoreTitle);setTimeout(()=>{idoc.querySelectorAll('[class*="lusha"],[id*="lusha"],[class*="Lusha"],[id*="Lusha"],[data-lusha],[class*="chrome-extension"],[id*="chrome-extension"],[class*="grammarly"],[id*="grammarly"],[class*="lastpass"],[id*="lastpass"],[class*="honey"],[id*="honey"]').forEach(el=>el.remove());iframe.contentWindow.focus();iframe.contentWindow.print();},300);
    };

    return (
      <div>
        <button onClick={()=>setActiveContractVersion(null)} style={{background:"none",border:"none",color:T.link,fontSize:13,cursor:"pointer",fontFamily:"inherit",padding:0,marginBottom:16}}>Back to Contracts</button>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14,flexWrap:"wrap",gap:8}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:8,fontWeight:700,letterSpacing:1,textTransform:"uppercase",background:"#eee",padding:"2px 8px",borderRadius:4,color:"#555"}}>{ctContract.short}</span>
            <span style={{fontSize:14,fontWeight:600,color:T.text}}>{ctData.label||ctContract.label}</span>
          </div>
          <div style={{display:"flex",gap:6}}>
            <BtnExport onClick={ctExportPDF}>Export PDF</BtnExport>
            <button onClick={sendForSignature} disabled={sigShareLoading} style={{padding:"5px 13px",borderRadius:8,background:"#1a5a30",color:"#fff",border:"none",fontSize:11.5,fontWeight:600,cursor:"pointer",fontFamily:"inherit",display:"inline-flex",alignItems:"center",gap:5,opacity:sigShareLoading?0.6:1}}>{sigShareLoading?"Generating\u2026":"Send for Signature"}</button>
          </div>
        </div>
        {sigShareUrl && (
          <div style={{background:"#f0faf4",border:"1px solid #c8efd4",borderRadius:10,padding:"14px 18px",marginBottom:14}}>
            <div style={{fontSize:13,fontWeight:600,color:"#1a5a30",marginBottom:8}}>{sigShareTitle}</div>
            <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
              <input readOnly value={sigShareUrl} style={{flex:1,minWidth:200,padding:"6px 10px",borderRadius:7,border:"1px solid #c8efd4",fontSize:11.5,fontFamily:"inherit",color:"#333",background:"#fff"}}/>
              <button onClick={()=>{navigator.clipboard.writeText(`${sigShareTitle}\n${sigShareUrl}`);}} style={{padding:"5px 13px",borderRadius:8,background:"#1d1d1f",color:"#fff",border:"none",fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Copy</button>
              <button onClick={()=>setSigShareUrl(null)} style={{background:"none",border:"none",color:"#999",cursor:"pointer",fontSize:11,fontWeight:600,fontFamily:"inherit",padding:"0 4px"}}>Close</button>
            </div>
          </div>
        )}
        <div style={{marginBottom:10,fontSize:11,color:T.muted}}>Label: <input value={ctData.label||""} onChange={e=>ctU("label",e.target.value)} style={{padding:"4px 9px",borderRadius:7,border:`1px solid ${T.border}`,fontSize:12,fontFamily:"inherit",color:T.text,width:220}} placeholder={ctContract.label}/></div>

        <div style={{overflowX:"auto",margin:isMobile?"0 -16px":"0",padding:isMobile?"0 16px":"0"}}>
        <div id="onna-ct-print" style={{background:"#fff",padding:"40px 40px",fontFamily:CT_FONT,color:"#1a1a1a",lineHeight:1.5,maxWidth:880,margin:"0 auto",minWidth:600}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
            <div/><CSLogoSlot label="Production Logo" align="flex-end" image={ctData.prodLogo} onUpload={v=>ctU("prodLogo",v)} onRemove={()=>ctU("prodLogo",null)}/>
          </div>
          <div style={{borderBottom:"2.5px solid #000",marginBottom:16}}/>
          <div style={{textAlign:"center",fontFamily:CT_FONT,fontSize:12,fontWeight:700,letterSpacing:CT_LS_HDR,textTransform:"uppercase",marginBottom:12}}>{ctContract.title}</div>
          {(p.name || ctData.label) && <div style={{fontFamily:CT_FONT,fontSize:9,color:"#1a1a1a",letterSpacing:CT_LS,marginBottom:14}}>{p.name && <span>Project: {p.name}</span>}{p.name && ctData.label && <span style={{margin:"0 6px"}}>|</span>}{ctData.label && <span>{ctData.label}</span>}</div>}

          {ctContract.headTermsLabel && (<>
            <div style={{background:"#f4f4f4",padding:"6px 12px",borderBottom:"1px solid #ddd"}}>
              <span style={{fontFamily:CT_FONT,fontSize:10,fontWeight:700,letterSpacing:CT_LS_HDR}}>{ctContract.headTermsLabel}</span>
            </div>
            {ctContract.fields.map((field) => {const confirmed=(ctData.fieldConfirmed||{})[field.key];return(
              <div key={field.key} style={{display:"flex",borderBottom:"1px solid #eee",minHeight:32}}>
                <div style={{width:220,minWidth:220,padding:"8px 12px",background:"#fafafa",borderRight:"1px solid #eee"}}>
                  <span style={{fontFamily:CT_FONT,fontSize:10,fontWeight:500,letterSpacing:CT_LS}}>{field.label}</span>
                </div>
                <div style={{flex:1,padding:"8px 12px",display:"flex",alignItems:"center",gap:8}}>
                  <div style={{flex:1}}><CSEditField value={ctGetVal(field.key)} onChange={v=>ctSetVal(field.key,v)} isPlaceholder={!confirmed} placeholder={field.label} style={{fontSize:10,letterSpacing:CT_LS}}/></div>
                  <div onClick={()=>ctConfirmField(field.key,!confirmed)} style={{cursor:"pointer",width:16,height:16,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}>{confirmed?<svg width="14" height="14" viewBox="0 0 14 14"><rect x="0.5" y="0.5" width="13" height="13" rx="2" fill="#000" stroke="#000"/><path d="M3.5 7L6 9.5L10.5 4.5" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg>:<svg width="14" height="14" viewBox="0 0 14 14"><rect x="0.5" y="0.5" width="13" height="13" rx="2" fill="none" stroke="#ccc" strokeWidth="1"/></svg>}</div>
                </div>
              </div>
            )})}
          </>)}

          {ctContract.sigLeft && (<>
            <div style={{background:"#000",color:"#fff",fontFamily:CT_FONT,fontSize:10,fontWeight:700,letterSpacing:CT_LS_HDR,textAlign:"center",padding:"4px 0",textTransform:"uppercase",marginTop:32}}>SIGNATURE</div>
            <div style={{display:"flex",borderBottom:"1px solid #eee",marginTop:0}}>
              {[{side:"left",label:ctContract.sigLeft},{side:"right",label:ctContract.sigRight}].map(({side,label})=>(
                <div key={side} style={{flex:1,padding:"12px",borderRight:side==="left"?"1px solid #eee":"none"}}>
                  <div style={{fontFamily:CT_FONT,fontSize:9,fontWeight:700,letterSpacing:CT_LS,marginBottom:12}}>{label}</div>
                  <div style={{marginBottom:8}}>
                    <span style={{fontFamily:CT_FONT,fontSize:10,fontWeight:500,letterSpacing:CT_LS,display:"block",marginBottom:4}}>Signature:</span>
                    <SignaturePad value={(ctData.signatures||{})[side]||""} onChange={v=>ctSet(d=>({...d,signatures:{...(d.signatures||{}), [side]:v}}))} height={60}/>
                  </div>
                  {["name","date"].map(f=>(
                    <div key={f} style={{display:"flex",gap:8,marginBottom:8,alignItems:"baseline"}}>
                      <span style={{fontFamily:CT_FONT,fontSize:10,fontWeight:500,letterSpacing:CT_LS,minWidth:80}}>{f==="name"?"Print Name:":"Date:"}</span>
                      <div style={{flex:1,borderBottom:"1px solid #ccc",minHeight:20}}>
                        <CSEditField value={(ctData.sigNames||{})[`${side}_${f}`]||""} onChange={v=>ctSet(d=>({...d,sigNames:{...(d.sigNames||{}), [`${side}_${f}`]:v}}))} placeholder={f==="name"?"Print name...":"Date..."} style={{fontSize:10}}/>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>)}

          <div style={{marginTop:32}}>
            <div style={{background:"#000",color:"#fff",fontFamily:CT_FONT,fontSize:10,fontWeight:700,letterSpacing:CT_LS_HDR,textAlign:"center",padding:"4px 0",textTransform:"uppercase"}}>GENERAL TERMS</div>
            <textarea value={ctGeneralTerms} onChange={e=>ctSetGeneralTerms(e.target.value)}
              style={{width:"100%",boxSizing:"border-box",fontFamily:CT_FONT,fontSize:10,letterSpacing:CT_LS,lineHeight:1.6,color:"#1a1a1a",border:"1px solid #eee",borderTop:"none",padding:"12px",minHeight:600,resize:"vertical",outline:"none",background:"#fff",whiteSpace:"pre-wrap"}}
              onFocus={e=>{e.target.style.borderColor="#E0D9A8";e.target.style.background="#FFFDE7";}}
              onBlur={e=>{e.target.style.borderColor="#eee";e.target.style.background="#fff";}}/>
          </div>

          <div style={{marginTop:60,display:"flex",justifyContent:"space-between",fontFamily:CT_FONT,fontSize:9,letterSpacing:CT_LS_HDR,color:"#000",borderTop:"2px solid #000",paddingTop:12}}>
            <div><div style={{fontWeight:700}}>@ONNAPRODUCTION</div><div>DUBAI | NEW YORK</div></div>
            <div style={{textAlign:"right"}}><div style={{fontWeight:700}}>WWW.ONNAPRODUCTION.COM</div><div>HELLO@ONNAPRODUCTION.COM</div></div>
          </div>
        </div>
        </div>
      </div>
    );
  }

  // ── Dietaries section ──
  if (documentsSubSection==="dietaries") {
    const dietVersions = dietaryStore[p.id] || [];
    const csVersionsForDiet = callSheetStore[p.id] || [];
    // Builds a dietary list document tied to one specific call sheet (by id),
    // so its crew/headcount always reflects THAT call sheet — not just
    // "whichever call sheet happens to be last" — since with multiple call
    // sheets (e.g. Recce + Shoot Day) they can have very different crew.
    const makeDietFromCS = (cs) => {
      const newId = Date.now()+Math.random();
      const newDiet = {id:newId,label:cs?`${cs.label||"Call Sheet"} — Dietary`:`${p.name} Dietary V${dietVersions.length+1}`,callSheetId:cs?cs.id:null,...JSON.parse(JSON.stringify(DIETARY_INIT))};
      const _pi=(projectInfoRef.current||{})[p.id];
      if(_pi){if(_pi.shootName)newDiet.project.name=_pi.shootName;if(_pi.shootDate)newDiet.project.date=_pi.shootDate;}
      newDiet.project.name=newDiet.project.name==="[Project Name]"?`${p.client||""} | ${p.name}`.replace(/^TEMPLATE \| /,""):newDiet.project.name;
      if (cs) {
        if(cs.shootName)newDiet.project.name=cs.shootName;
        if(cs.date)newDiet.project.date=cs.date;
        const csParts=(cs.shootName||"").split(" | ");
        if(csParts.length>=2)newDiet.project.client=csParts[0].trim();
        // Pull every crew slot, not just ones with a name filled in yet —
        // shown by role as a placeholder until a real name exists, then kept
        // in step automatically (slotKey is how the auto-sync effect in
        // AgentContext.jsx recognizes "same slot" across a name being added).
        const pulled = [];
        (cs.departments||[]).forEach((dept,di)=>{(dept.crew||[]).forEach((cr,ci)=>{
          const hasName = !!(cr.name&&cr.name.trim());
          const role = cr.role||"";
          if(!hasName&&!role)return;
          pulled.push({id:Date.now()+Math.random(),name:hasName?cr.name.trim():role,role,department:dept.name||"",dietary:["TBC"],allergies:"",notes:"",slotKey:`${di}:${ci}`});
        });});
        if(pulled.length>0)newDiet.people=pulled;
        if(cs.clientLogo)newDiet.clientLogo=cs.clientLogo;
        if(cs.agencyLogo)newDiet.agencyLogo=cs.agencyLogo;
        if(cs.productionLogo)newDiet.productionLogo=cs.productionLogo;
      }
      fillSharedLogos(newDiet);
      return newDiet;
    };
    const addDietLogo = (newId) => {
      const logoImg=new Image();logoImg.crossOrigin="anonymous";logoImg.onload=()=>{try{const cv=document.createElement("canvas");cv.width=logoImg.naturalWidth;cv.height=logoImg.naturalHeight;cv.getContext("2d").drawImage(logoImg,0,0);const dataUrl=cv.toDataURL("image/png");setDietaryStore(prev=>{const s=JSON.parse(JSON.stringify(prev));const arr=s[p.id]||[];const idx=arr.findIndex(e=>e.id===newId);if(idx>=0&&!arr[idx].productionLogo){arr[idx].productionLogo=dataUrl;}return s;});}catch{}};logoImg.src="/onna-default-logo.png";
    };
    const addDietNew = (cs) => {
      pushUndo("add dietary");
      const newDiet = makeDietFromCS(cs||null);
      setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));if(!store[p.id])store[p.id]=[];store[p.id].push(newDiet);return store;});
      addDietLogo(newDiet.id);
      setActiveDietaryVersion(dietVersions.length);
    };
    // One dietary list per call sheet that doesn't already have one linked.
    const linkedCsIds = new Set(dietVersions.map(d=>d.callSheetId).filter(Boolean));
    const csMissingDiet = csVersionsForDiet.filter(cs=>!linkedCsIds.has(cs.id));
    const createMissingDietLists = () => {
      pushUndo("add dietary");
      const newDiets = csMissingDiet.map(cs=>makeDietFromCS(cs));
      setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));if(!store[p.id])store[p.id]=[];store[p.id]=[...store[p.id],...newDiets];return store;});
      newDiets.forEach(d=>addDietLogo(d.id));
    };
    const deleteDiet = (idx) => {
      if(!confirm("Delete this dietary list? This will be moved to Deleted."))return;
      pushUndo("delete dietary");
      const dietData=JSON.parse(JSON.stringify((dietaryStore[p.id]||[])[idx]));
      if(dietData)archiveItem('dietaries',{projectId:p.id,dietary:dietData});
      setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];arr.splice(idx,1);store[p.id]=arr;return store;});
      setActiveDietaryVersion(null);
    };

    // ── List view ──
    if (activeDietaryVersion === null || dietVersions.length === 0) {
      return (
        <div>
          {docBack}
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
            <div style={{fontSize:16,fontWeight:700,color:T.text}}>Dietary Lists</div>
            <div style={{position:"relative"}}>
              <button onClick={()=>setCreateMenuOpen(prev=>({...prev,diet:!prev.diet}))} style={{padding:"7px 16px",borderRadius:9,background:T.accent,color:"#fff",border:"none",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>+ New Dietary List ▾</button>
              {createMenuOpen.diet&&<div onClick={()=>setCreateMenuOpen(prev=>({...prev,diet:false}))} style={{position:"fixed",inset:0,zIndex:9998}} />}
              {createMenuOpen.diet&&(
                <div style={{position:"absolute",top:36,right:0,zIndex:9999,background:"#fff",border:"1px solid #e0e0e0",borderRadius:10,boxShadow:"0 4px 16px rgba(0,0,0,0.12)",minWidth:220,overflow:"hidden"}}>
                  {csVersionsForDiet.length>1 ? (<>
                    <div style={{padding:"8px 16px 4px",fontSize:9,fontWeight:700,letterSpacing:0.5,color:"#999",textTransform:"uppercase"}}>Link to a call sheet</div>
                    {csVersionsForDiet.map(cs=>(
                      <div key={cs.id} onClick={()=>{setCreateMenuOpen(prev=>({...prev,diet:false}));addDietNew(cs);}} style={{padding:"9px 16px",fontSize:12,fontWeight:600,cursor:"pointer",color:"#1d1d1f",fontFamily:"inherit"}} onMouseEnter={e=>e.currentTarget.style.background="#f5f5f7"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>+ {cs.label||"Call Sheet"}</div>
                    ))}
                    <div style={{borderTop:"1px solid #f0f0f0"}}/>
                    <div onClick={()=>{setCreateMenuOpen(prev=>({...prev,diet:false}));addDietNew();}} style={{padding:"10px 16px",fontSize:12,fontWeight:600,cursor:"pointer",color:"#666",fontFamily:"inherit"}} onMouseEnter={e=>e.currentTarget.style.background="#f5f5f7"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>+ Blank (no call sheet)</div>
                  </>) : (
                    <div onClick={()=>{setCreateMenuOpen(prev=>({...prev,diet:false}));addDietNew(csVersionsForDiet[0]);}} style={{padding:"10px 16px",fontSize:12,fontWeight:600,cursor:"pointer",color:"#1d1d1f",fontFamily:"inherit",borderBottom:"1px solid #f0f0f0"}} onMouseEnter={e=>e.currentTarget.style.background="#f5f5f7"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>+ New Blank</div>
                  )}
                  <div onClick={()=>{setCreateMenuOpen(prev=>({...prev,diet:false}));setDuplicateModal({type:"dietary"});setDuplicateSearch("");}} style={{padding:"10px 16px",fontSize:12,fontWeight:600,cursor:"pointer",color:"#1d1d1f",fontFamily:"inherit",borderTop:"1px solid #f0f0f0"}} onMouseEnter={e=>e.currentTarget.style.background="#f5f5f7"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>Duplicate Existing</div>
                </div>
              )}
            </div>
          </div>
          {csMissingDiet.length>0 && dietVersions.length>0 && <div onClick={createMissingDietLists} style={{cursor:"pointer",marginBottom:14,padding:"10px 14px",borderRadius:10,background:"#fff8e1",border:"1px solid #ffe082",fontSize:12,color:"#8a6d00",fontWeight:600}}>+ Create {csMissingDiet.length} missing dietary list{csMissingDiet.length===1?"":"s"} (one per call sheet without one)</div>}
          {dietVersions.length===0 && <div style={{borderRadius:14,background:"#fafafa",border:`1.5px dashed ${T.border}`,padding:44,textAlign:"center"}}><div style={{fontSize:13,color:T.muted}}>No dietary lists yet. Click "+ New Dietary List" to get started.</div></div>}
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {dietVersions.map((diet,i)=>{
              const crewCount=(diet.people||[]).length;
              const dietaryCount=(diet.people||[]).filter(pr=>{const t=Array.isArray(pr.dietary)?pr.dietary:(pr.dietary?[pr.dietary]:["None"]);return t.some(x=>x!=="None"&&x!=="TBC");}).length;
              const linkedCS=csVersionsForDiet.find(cs=>cs.id===diet.callSheetId);
              return(
                <div key={diet.id} style={{background:T.surface,border:`1px solid ${T.border}`,borderRadius:12,padding:"16px 20px",display:"flex",alignItems:"center",gap:14,cursor:"pointer",transition:"border-color 0.15s"}} onClick={()=>setActiveDietaryVersion(i)}>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                      <span style={{fontSize:8,fontWeight:700,letterSpacing:1,textTransform:"uppercase",background:"#eee",padding:"2px 8px",borderRadius:4,color:"#555"}}>DL</span>
                      <span style={{fontSize:8,fontWeight:600,letterSpacing:0.5,background:crewCount>0?"#e8f5e9":"#f5f5f5",color:crewCount>0?"#2e7d32":"#999",padding:"2px 8px",borderRadius:4}}>{crewCount} crew · {dietaryCount} dietary</span>
                    </div>
                    <div style={{fontSize:13,fontWeight:600,color:T.text}}>{diet.label||"Untitled"}</div>
                    <div style={{fontSize:11,color:T.muted,marginTop:2}}>{linkedCS?`Synced with: ${linkedCS.label||"Call Sheet"}`:diet.project?.date||"No date set"}</div>
                  </div>
                  <button onClick={e=>{e.stopPropagation();deleteDiet(i);}} style={{padding:"4px 10px",borderRadius:7,background:"#fff5f5",color:"#c0392b",border:"1px solid #f5c6cb",fontSize:10,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Delete</button>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // ── Detail view ──
    const dietIdx = Math.min(activeDietaryVersion, dietVersions.length-1);
    const dietData = dietVersions[dietIdx] || dietVersions[0];
    if(!dietData){setActiveDietaryVersion(null);return null;}

    const dietU = (path, val) => {
      if (pushUndo) pushUndo("edit dietary");
      setDietaryStore(prev=>{
        const store=JSON.parse(JSON.stringify(prev));
        const arr=store[p.id]||[];
        const idx=Math.min(dietIdx,arr.length-1);
        const d=arr[idx];
        const k=path.split(".");let o=d;
        for(let i=0;i<k.length-1;i++)o=o[k[i]];
        o[k[k.length-1]]=val;
        arr[idx]=d;store[p.id]=arr;return store;
      });
    };
    const dietUpdatePerson = (i,key,val) => {
      if (pushUndo) pushUndo("edit dietary");
      setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const d=arr[dietIdx];d.people=d.people.map((pr,j)=>j===i?{...pr,[key]:val}:pr);arr[dietIdx]=d;store[p.id]=arr;return store;});
    };
    const dietAddPerson = () => {
      if (pushUndo) pushUndo("add dietary person");
      setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const d=arr[dietIdx];d.people.push({id:Date.now(),name:"",role:"",department:"",dietary:["TBC"],allergies:"",notes:""});arr[dietIdx]=d;store[p.id]=arr;return store;});
    };
    const dietSet = (fn) => {
      if (pushUndo) pushUndo("edit dietary");
      setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];if(arr.length===0)return store;const idx=Math.min(dietIdx,arr.length-1);arr[idx]=fn(arr[idx]);store[p.id]=arr;return store;});
    };
    // Removing someone doesn't discard their dietary/allergy details — it just
    // moves them out of the active crew list into "Not On Set", where they can
    // be undone back in later (e.g. someone drops off the call sheet but might
    // return, or was added by mistake).
    const dietDeletePerson = (i) => {
      setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const d=arr[dietIdx];const removed=d.people[i];d.people=d.people.filter((_,j)=>j!==i);d.notOnSet=[...(d.notOnSet||[]),removed];arr[dietIdx]=d;store[p.id]=arr;return store;});
    };
    const dietRestorePerson = (i) => {
      setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const d=arr[dietIdx];const restored=(d.notOnSet||[])[i];d.notOnSet=(d.notOnSet||[]).filter((_,j)=>j!==i);d.people=[...d.people,restored];arr[dietIdx]=d;store[p.id]=arr;return store;});
    };
    // Sync from call sheet — pulls crew from latest call sheet. Matches existing
    // people (active or Not On Set) by name so their dietary/allergy/notes carry
    // over instead of being wiped; anyone no longer on the call sheet moves to
    // Not On Set rather than being deleted, and brand new crew are added fresh.
    // Crew is now kept in sync with the linked call sheet automatically and
    // in real time (see the effect in AgentContext.jsx) — every crew slot
    // shows up here as soon as it exists on the call sheet (by role, until a
    // real name is typed in, at which point it updates on its own), so no
    // manual "Sync from Call Sheet" action is needed any more.
    const dietLinkedCS = csVersionsForDiet.find(cs=>cs.id===dietData.callSheetId);

    // Summary counts
    const dietTagsOfPerson = (pr) => Array.isArray(pr.dietary) ? (pr.dietary.length?pr.dietary:["TBC"]) : (pr.dietary ? [pr.dietary] : ["TBC"]);
    const dietCounts={};
    (dietData.people||[]).forEach(pr=>{dietTagsOfPerson(pr).forEach(d=>{dietCounts[d]=(dietCounts[d]||0)+1;});});
    const dietTotalWithDietary=(dietData.people||[]).filter(pr=>dietTagsOfPerson(pr).some(d=>d!=="None"&&d!=="TBC")).length;
    const dietTotalWithAllergy=(dietData.people||[]).filter(pr=>pr.allergies&&pr.allergies.trim()).length;

    const dietExportExcel = () => {
      const fmtTags = (pr) => dietTagsOfPerson(pr).join(", ");
      const peopleCols = [{key:"name",label:"Name"},{key:"role",label:"Role"},{key:"department",label:"Department"},{key:"dietary",label:"Dietary"},{key:"allergies",label:"Allergies / Intolerances"},{key:"notes",label:"Notes"}];
      const peopleRows = (dietData.people||[]).map(pr=>({name:pr.name,role:pr.role,department:pr.department,dietary:fmtTags(pr),allergies:pr.allergies,notes:pr.notes}));
      // Project/client/date/catering header — was on screen but missing from the export entirely.
      const headerRows = [
        {label:"Project",value:dietData.project?.name||""},
        {label:"Client",value:dietData.project?.client||""},
        {label:"Date",value:dietData.project?.date||""},
        {label:"Catering",value:dietData.project?.cateringContact||""},
      ];
      const blocks = [
        { title:"DIETARY LIST", columns:[{key:"label",label:"Field"},{key:"value",label:"Value"}], rows:headerRows },
        { title:"CREW DIETARY NOTES", columns:peopleCols, rows:peopleRows },
      ];
      if ((dietData.notOnSet||[]).length) {
        blocks.push({ title:"NOT ON SET", headerColor:"#888888", columns:peopleCols, rows:(dietData.notOnSet||[]).map(pr=>({name:pr.name,role:pr.role,department:pr.department,dietary:fmtTags(pr),allergies:pr.allergies,notes:pr.notes})) });
      }
      if ((dietData.menu||[]).length) {
        (dietData.menu||[]).forEach(m=>{
          blocks.push({ title:(m.category||"MENU").toUpperCase(), columns:[{key:"items",label:"Items"}], rows:[{items:m.items||""}] });
        });
      }
      downloadStyledXlsx(blocks, `${dietData.label||"Dietary List"}.xlsx`, { title:`${dietData.label||"Dietary List"} — ${dietData.project?.name||p.name||""}`, sheetName:"Dietary" });
    };

    const dietExportPDF = (elId,orient) => {
      const _eid=elId||"onna-diet-print";const _ori=orient||"landscape";
      const el=document.getElementById(_eid);if(!el)return;
      const clone=el.cloneNode(true);clone.querySelectorAll("button").forEach(b=>b.remove());clone.querySelectorAll("input[type=file]").forEach(b=>b.remove());
      const iframe=document.createElement("iframe");iframe.style.cssText="position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:-9999;opacity:0;";document.body.appendChild(iframe);
      const doc=iframe.contentDocument;doc.open();doc.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>${dietData.label||"Dietary List"} | ${p.name}</title><style>*{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}body{background:#fff;font-family:'Avenir','Avenir Next','Nunito Sans',sans-serif;}@media print{@page{margin:12mm;size:A4 ${_ori};}*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;color-adjust:exact!important;}}${PRINT_CLEANUP_CSS}</style></head><body></body></html>`);doc.close();
      doc.body.appendChild(doc.adoptNode(clone));const prevTitle=document.title;document.title=`${dietData.label||"Dietary List"} | ${p.name}`;const restoreTitle=()=>{document.title=prevTitle;try{document.body.removeChild(iframe);}catch{}window.removeEventListener("afterprint",restoreTitle);};window.addEventListener("afterprint",restoreTitle);setTimeout(()=>{iframe.contentWindow.focus();iframe.contentWindow.print();},300);
    };

    return (
      <div>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:16}}>
          <button onClick={()=>setActiveDietaryVersion(null)} style={{background:"none",border:"none",color:T.link,fontSize:13,cursor:"pointer",fontFamily:"inherit",padding:0,display:"flex",alignItems:"center",gap:4}}>‹ Back to Dietary Lists</button>
          <div style={{flex:1}}/>
          {dietaryTab==="dietary"&&csVersionsForDiet.length>1&&(
            <select value={dietData.callSheetId||""} onChange={e=>{const csId=e.target.value?Number(e.target.value):null;dietU("callSheetId",csId);}} style={{padding:"5px 9px",borderRadius:8,background:"#fff",color:"#666",border:`1px solid ${T.border}`,fontSize:11.5,fontFamily:"inherit"}} title="Which call sheet this dietary list syncs with">
              <option value="">Not linked to a call sheet</option>
              {csVersionsForDiet.map(cs=><option key={cs.id} value={cs.id}>{cs.label||"Call Sheet"}</option>)}
            </select>
          )}
          {dietaryTab==="dietary"&&dietLinkedCS&&<span title={`Crew auto-syncs from "${dietLinkedCS.label||"Call Sheet"}" — no action needed`} style={{fontSize:11,color:T.muted,fontWeight:500,display:"inline-flex",alignItems:"center",gap:5,padding:"5px 10px"}}>↻ Synced with {dietLinkedCS.label||"Call Sheet"}</span>}
          <BtnExport onClick={dietExportExcel}>Export Excel</BtnExport>
          <BtnExport onClick={()=>dietExportPDF(dietaryTab==="menu"?"onna-menu-print":"onna-diet-print",dietaryTab==="menu"?"portrait":"landscape")}>Export PDF</BtnExport>
        </div>
        <div style={{marginBottom:12}}>
          <input value={dietData.label||""} onChange={e=>dietU("label",e.target.value)} style={{fontSize:16,fontWeight:700,color:T.text,background:"transparent",border:"none",outline:"none",fontFamily:"inherit",padding:0,width:"100%"}} placeholder="Dietary List Name"/>
        </div>
        <div style={{display:"flex",gap:0,marginBottom:18,borderBottom:`1px solid ${T.border}`}}>
          {[{id:"dietary",label:"Dietary"},{id:"menu",label:"Menu"}].map(tab=><button key={tab.id} onClick={()=>setDietaryTab(tab.id)} style={{padding:"8px 18px",fontSize:12,fontWeight:dietaryTab===tab.id?700:500,color:dietaryTab===tab.id?T.text:T.muted,background:"none",border:"none",borderBottom:dietaryTab===tab.id?`2px solid ${T.text}`:"2px solid transparent",cursor:"pointer",fontFamily:"inherit",marginBottom:-1}}>{tab.label}</button>)}
        </div>
        {dietaryTab==="dietary"&&<div id="onna-diet-print" style={{background:"#fff",padding:0,fontFamily:CS_FONT,borderRadius:0}}>
          <div style={{maxWidth:1123,margin:"0 auto",background:"#FFFFFF"}}>
            {/* Header */}
            <div style={{padding:"40px 40px 0"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
                <div style={{display:"flex",gap:16,alignItems:"center",marginTop:-3}}>
                  <CSLogoSlot label="Agency Logo" image={dietData.agencyLogo} onUpload={v=>dietU("agencyLogo",v)} onRemove={()=>dietU("agencyLogo",null)}/>
                  <CSLogoSlot label="Client Logo" image={dietData.clientLogo} onUpload={v=>dietU("clientLogo",v)} onRemove={()=>dietU("clientLogo",null)}/>
                </div>
                <CSLogoSlot label="Production Logo" align="flex-end" image={dietData.productionLogo} onUpload={v=>dietU("productionLogo",v)} onRemove={()=>dietU("productionLogo",null)}/>
              </div>
              <div style={{borderBottom:"2.5px solid #000",marginBottom:16}}/>
            </div>

            <div style={{textAlign:"center",padding:"20px 32px 4px"}}>
              <div style={{fontSize:12,fontWeight:800,letterSpacing:CS_LS,color:"#000"}}>DIETARY REQUIREMENTS</div>
            </div>

            {/* Project info */}
            <div style={{padding:"8px 32px 12px",display:"flex",gap:4,flexWrap:"wrap"}}>
              {[["PROJECT:",dietData.project?.name,"project.name"],["CLIENT:",dietData.project?.client,"project.client"],["DATE:",dietData.project?.date,"project.date"],["CATERING:",dietData.project?.cateringContact,"project.cateringContact"]].map(([lbl,val,key])=>(
                <div key={key} style={{display:"flex",gap:4,alignItems:"baseline",marginRight:16}}>
                  <span style={{fontFamily:CS_FONT,fontSize:9,fontWeight:700,letterSpacing:0.5}}>{lbl}</span>
                  <TICell value={val||""} onChange={v=>dietU(key,v)}/>
                </div>
              ))}
            </div>

            {/* Summary badges */}
            <div style={{padding:"0 32px 14px",display:"flex",gap:6,flexWrap:"wrap"}}>
              <div style={{fontFamily:CS_FONT,fontSize:8,fontWeight:700,letterSpacing:0.5,background:"#f4f4f4",padding:"4px 10px",borderRadius:2,color:"#666"}}>TOTAL CREW: {(dietData.people||[]).length}</div>
              <div style={{fontFamily:CS_FONT,fontSize:8,fontWeight:700,letterSpacing:0.5,background:"#E8F5E9",padding:"4px 10px",borderRadius:2,color:"#2E7D32"}}>DIETARY: {dietTotalWithDietary}</div>
              <div style={{fontFamily:CS_FONT,fontSize:8,fontWeight:700,letterSpacing:0.5,background:"#FCE4EC",padding:"4px 10px",borderRadius:2,color:"#C62828"}}>ALLERGIES: {dietTotalWithAllergy}</div>
              {Object.entries(dietCounts).filter(([k])=>k!=="None").map(([tag,count])=>(
                <div key={tag} style={{fontFamily:CS_FONT,fontSize:8,letterSpacing:0.5,background:"#f9f9f9",padding:"4px 8px",borderRadius:2,color:"#999"}}>{tag}: {count}</div>
              ))}
            </div>

            {/* Table */}
            <div style={{padding:"0 32px",marginBottom:16}}>
              <div style={{display:"flex",background:"#000",padding:"4px 8px",alignItems:"center",justifyContent:"space-between"}}>
                <span style={{fontFamily:CS_FONT,fontSize:10,fontWeight:700,letterSpacing:0.5,color:"#fff",textTransform:"uppercase"}}>CREW DIETARY NOTES</span>
                <span onClick={dietAddPerson} style={{fontFamily:CS_FONT,fontSize:8,color:"rgba(255,255,255,0.55)",cursor:"pointer",letterSpacing:0.5}} onMouseEnter={e=>e.target.style.color="#fff"} onMouseLeave={e=>e.target.style.color="rgba(255,255,255,0.55)"}>+ ADD ROW</span>
              </div>
              {/* Column headers */}
              <div style={{display:"flex",background:"#f4f4f4",borderBottom:"1px solid #ddd"}}>
                <div style={{width:24,fontFamily:CS_FONT,fontSize:7,fontWeight:700,letterSpacing:0.5,color:"#999",padding:"4px 4px",textAlign:"center"}}>#</div>
                <div style={{width:18}}/>
                <div style={{flex:1.2,fontFamily:CS_FONT,fontSize:7,fontWeight:700,letterSpacing:0.5,color:"#999",padding:"4px 6px"}}>NAME</div>
                <div style={{flex:0.8,fontFamily:CS_FONT,fontSize:7,fontWeight:700,letterSpacing:0.5,color:"#999",padding:"4px 6px"}}>ROLE</div>
                <div style={{flex:0.7,fontFamily:CS_FONT,fontSize:7,fontWeight:700,letterSpacing:0.5,color:"#999",padding:"4px 6px"}}>DEPARTMENT</div>
                <div style={{flex:0.7,fontFamily:CS_FONT,fontSize:7,fontWeight:700,letterSpacing:0.5,color:"#999",padding:"4px 6px"}}>DIETARY</div>
                <div style={{flex:1,fontFamily:CS_FONT,fontSize:7,fontWeight:700,letterSpacing:0.5,color:"#999",padding:"4px 6px"}}>ALLERGIES / INTOLERANCES</div>
                <div style={{flex:1.2,fontFamily:CS_FONT,fontSize:7,fontWeight:700,letterSpacing:0.5,color:"#999",padding:"4px 6px"}}>NOTES</div>
              </div>
              {/* Rows */}
              {(dietData.people||[]).map((person,i)=>(
                <div key={person.id} style={{display:"flex",borderBottom:"1px solid #f0f0f0",alignItems:"center",minHeight:28}}>
                  <div style={{width:24,fontFamily:CS_FONT,fontSize:8,fontWeight:700,letterSpacing:0.5,color:"#ccc",padding:"3px 4px",textAlign:"center"}}>{i+1}</div>
                  <div style={{width:18,display:"flex",alignItems:"center",justifyContent:"center"}}>
                    <span onClick={()=>dietDeletePerson(i)} style={{cursor:"pointer",fontSize:10,color:"#ddd"}} onMouseEnter={e=>e.target.style.color="#e53935"} onMouseLeave={e=>e.target.style.color="#ddd"}>×</span>
                  </div>
                  <div style={{flex:1.2}}><TICell value={person.name} onChange={v=>dietUpdatePerson(i,"name",v)} style={{fontWeight:600}}/></div>
                  <div style={{flex:0.8}}><TICell value={person.role} onChange={v=>dietUpdatePerson(i,"role",v)} style={{color:"#666"}}/></div>
                  <div style={{flex:0.7}}><TICell value={person.department} onChange={v=>dietUpdatePerson(i,"department",v)} style={{color:"#999"}}/></div>
                  <div style={{flex:0.7,padding:"2px 4px"}}><DietaryMultiTagSelect value={person.dietary} onChange={v=>dietUpdatePerson(i,"dietary",v)}/></div>
                  <div style={{flex:1}}><TICell value={person.allergies} onChange={v=>dietUpdatePerson(i,"allergies",v)} style={{color:person.allergies?"#C62828":"#ddd"}}/></div>
                  <div style={{flex:1.2}}><TICell value={person.notes} onChange={v=>dietUpdatePerson(i,"notes",v)} style={{color:"#999",fontStyle:person.notes?"italic":"normal"}}/></div>
                </div>
              ))}
              {(dietData.people||[]).length===0&&<div style={{fontFamily:CS_FONT,fontSize:9,color:"#ccc",letterSpacing:0.5,padding:"12px 26px",fontStyle:"italic"}}>No crew yet — link a call sheet above to sync automatically, or + ADD ROW</div>}
            </div>

            {/* Not On Set — removed crew, kept aside with their dietary info instead of deleted */}
            {(dietData.notOnSet||[]).length>0 && <div data-noprint="1" style={{padding:"0 32px",marginBottom:16}}>
              <div style={{display:"flex",background:"#f4f4f4",padding:"4px 8px",alignItems:"center",justifyContent:"space-between"}}>
                <span style={{fontFamily:CS_FONT,fontSize:10,fontWeight:700,letterSpacing:0.5,color:"#888",textTransform:"uppercase"}}>NOT ON SET ({dietData.notOnSet.length})</span>
              </div>
              {dietData.notOnSet.map((person,i)=>(
                <div key={person.id} style={{display:"flex",borderBottom:"1px solid #f0f0f0",alignItems:"center",minHeight:26,opacity:0.6}}>
                  <div style={{width:24,fontFamily:CS_FONT,fontSize:8,fontWeight:700,letterSpacing:0.5,color:"#ccc",padding:"3px 4px",textAlign:"center"}}>{i+1}</div>
                  <div style={{width:18,display:"flex",alignItems:"center",justifyContent:"center"}}>
                    <span onClick={()=>dietRestorePerson(i)} title="Move back to crew list" style={{cursor:"pointer",fontSize:11,color:"#999"}} onMouseEnter={e=>e.target.style.color="#2e7d32"} onMouseLeave={e=>e.target.style.color="#999"}>↺</span>
                  </div>
                  <div style={{flex:1.2,fontFamily:CS_FONT,fontSize:10,fontWeight:600,padding:"3px 4px"}}>{person.name}</div>
                  <div style={{flex:0.8,fontFamily:CS_FONT,fontSize:10,color:"#666",padding:"3px 4px"}}>{person.role}</div>
                  <div style={{flex:0.7,fontFamily:CS_FONT,fontSize:10,color:"#999",padding:"3px 4px"}}>{person.department}</div>
                  <div style={{flex:0.7,padding:"2px 4px",pointerEvents:"none"}}><DietaryMultiTagSelect value={person.dietary} onChange={()=>{}}/></div>
                  <div style={{flex:1,fontFamily:CS_FONT,fontSize:10,color:"#999",padding:"3px 4px"}}>{person.allergies}</div>
                  <div style={{flex:1.2,fontFamily:CS_FONT,fontSize:10,color:"#999",padding:"3px 4px",fontStyle:"italic"}}>{person.notes}</div>
                </div>
              ))}
            </div>}

            {/* Footer */}
            <div style={{padding:"0 32px 32px"}}>
              {dietData.footer?.show !== false ? (
                <div style={{marginTop:32,display:"flex",justifyContent:"space-between",alignItems:"center",fontFamily:CS_FONT,fontSize:9,letterSpacing:0.5,color:"#000",borderTop:"2px solid #000",paddingTop:12,gap:12}}>
                  <div><div style={{fontWeight:700}}>@ONNAPRODUCTION</div><div>DUBAI | NEW YORK</div></div>
                  <div style={{textAlign:"right"}}><div style={{fontWeight:700}}>WWW.ONNAPRODUCTION.COM</div><div>HELLO@ONNAPRODUCTION.COM</div></div>
                  <button data-noprint="1" onClick={()=>dietSet(d=>({...d,footer:{...(d.footer||{}),show:false}}))} style={{background:"none",border:"1px solid #eee",borderRadius:4,fontSize:8,color:"#bbb",cursor:"pointer",padding:"2px 6px",whiteSpace:"nowrap",fontFamily:"inherit"}} onMouseEnter={e=>{e.currentTarget.style.color="#d32f2f";e.currentTarget.style.borderColor="#f5c6cb";}} onMouseLeave={e=>{e.currentTarget.style.color="#bbb";e.currentTarget.style.borderColor="#eee";}}>Remove Footer</button>
                </div>
              ) : (
                <div style={{marginTop:16,padding:"6px 0",textAlign:"center"}}>
                  <button data-noprint="1" onClick={()=>dietSet(d=>({...d,footer:{...(d.footer||{}),show:true}}))} style={{background:"none",border:"1px dashed #ddd",borderRadius:4,fontSize:9,color:"#999",cursor:"pointer",padding:"4px 12px",fontFamily:"inherit"}}>+ Add Footer</button>
                </div>
              )}
            </div>
          </div>
        </div>}
        {dietaryTab==="menu"&&<div id="onna-menu-print" style={{background:"#fff",padding:0,fontFamily:CS_FONT,borderRadius:0}}>
          <div style={{maxWidth:800,margin:"0 auto",background:"#FFFFFF"}}>
            <div style={{padding:"40px 40px 0"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
                <div style={{display:"flex",gap:16,alignItems:"center",marginTop:-3}}>
                  <CSLogoSlot label="Agency Logo" image={dietData.agencyLogo} onUpload={v=>dietU("agencyLogo",v)} onRemove={()=>dietU("agencyLogo",null)}/>
                  <CSLogoSlot label="Client Logo" image={dietData.clientLogo} onUpload={v=>dietU("clientLogo",v)} onRemove={()=>dietU("clientLogo",null)}/>
                </div>
                <CSLogoSlot label="Production Logo" align="flex-end" image={dietData.productionLogo} onUpload={v=>dietU("productionLogo",v)} onRemove={()=>dietU("productionLogo",null)}/>
              </div>
            </div>
            <div style={{padding:"20px 40px 10px",textAlign:"center"}}>
              <div style={{fontFamily:CS_FONT,fontSize:22,fontWeight:700,letterSpacing:1,textTransform:"uppercase",color:"#000"}}>MENU</div>
              <div style={{fontFamily:CS_FONT,fontSize:10,color:"#666",marginTop:4,letterSpacing:0.5}}>{dietData.project?.name||""}{dietData.project?.date?" \u2014 "+dietData.project.date:""}</div>
            </div>
            <div style={{padding:"14px 40px",marginBottom:16}}>
              <div style={{display:"flex",justifyContent:"flex-end",marginBottom:12}}>
                <span onClick={()=>{setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const d=arr[dietIdx];if(!d.menu)d.menu=[];d.menu.push({id:Date.now(),category:"",items:""});arr[dietIdx]=d;store[p.id]=arr;return store;});}} style={{fontFamily:CS_FONT,fontSize:9,color:"#999",cursor:"pointer",letterSpacing:0.5,fontWeight:600}} onMouseEnter={e=>e.target.style.color="#000"} onMouseLeave={e=>e.target.style.color="#999"}>+ ADD SECTION</span>
              </div>
              {(dietData.menu||[]).map((m,mi)=>(
                <div key={m.id} style={{marginBottom:18}}>
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}>
                    <span onClick={()=>{setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const d=arr[dietIdx];d.menu=(d.menu||[]).filter((_,j)=>j!==mi);arr[dietIdx]=d;store[p.id]=arr;return store;});}} style={{cursor:"pointer",fontSize:10,color:"#ddd",flexShrink:0}} onMouseEnter={e=>e.target.style.color="#e53935"} onMouseLeave={e=>e.target.style.color="#ddd"}>×</span>
                    <input value={m.category} onChange={e=>{const v=e.target.value;setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const d=arr[dietIdx];d.menu[mi].category=v;arr[dietIdx]=d;store[p.id]=arr;return store;});}} placeholder="e.g. Starters, Mains, Desserts, Drinks" style={{fontFamily:CS_FONT,fontSize:11,fontWeight:700,letterSpacing:0.5,textTransform:"uppercase",background:"transparent",border:"none",outline:"none",color:"#000",padding:0,width:"100%",borderBottom:"1px solid #eee",paddingBottom:4}}/>
                  </div>
                  <textarea value={m.items} onChange={e=>{const v=e.target.value;setDietaryStore(prev=>{const store=JSON.parse(JSON.stringify(prev));const arr=store[p.id]||[];const d=arr[dietIdx];d.menu[mi].items=v;arr[dietIdx]=d;store[p.id]=arr;return store;});}} placeholder="List menu items here..." rows={4} style={{fontFamily:CS_FONT,fontSize:10,color:"#333",background:"#fafafa",border:"1px solid #eee",borderRadius:4,padding:"8px 10px",width:"100%",boxSizing:"border-box",resize:"vertical",outline:"none",lineHeight:1.7}}/>
                </div>
              ))}
              {(dietData.menu||[]).length===0&&<div style={{fontFamily:CS_FONT,fontSize:10,color:"#ccc",letterSpacing:0.5,padding:"24px 8px",fontStyle:"italic",textAlign:"center"}}>No menu added yet \u2014 click + ADD SECTION above</div>}
            </div>
            <div style={{padding:"0 40px 40px"}}>
              {dietData.footer?.show !== false ? (
                <div style={{marginTop:32,display:"flex",justifyContent:"space-between",alignItems:"center",fontFamily:CS_FONT,fontSize:9,letterSpacing:0.5,color:"#000",borderTop:"2px solid #000",paddingTop:12,gap:12}}>
                  <div><div style={{fontWeight:700}}>@ONNAPRODUCTION</div><div>DUBAI | NEW YORK</div></div>
                  <div style={{textAlign:"right"}}><div style={{fontWeight:700}}>WWW.ONNAPRODUCTION.COM</div><div>HELLO@ONNAPRODUCTION.COM</div></div>
                  <button data-noprint="1" onClick={()=>dietSet(d=>({...d,footer:{...(d.footer||{}),show:false}}))} style={{background:"none",border:"1px solid #eee",borderRadius:4,fontSize:8,color:"#bbb",cursor:"pointer",padding:"2px 6px",whiteSpace:"nowrap",fontFamily:"inherit"}} onMouseEnter={e=>{e.currentTarget.style.color="#d32f2f";e.currentTarget.style.borderColor="#f5c6cb";}} onMouseLeave={e=>{e.currentTarget.style.color="#bbb";e.currentTarget.style.borderColor="#eee";}}>Remove Footer</button>
                </div>
              ) : (
                <div style={{marginTop:16,padding:"6px 0",textAlign:"center"}}>
                  <button data-noprint="1" onClick={()=>dietSet(d=>({...d,footer:{...(d.footer||{}),show:true}}))} style={{background:"none",border:"1px dashed #ddd",borderRadius:4,fontSize:9,color:"#999",cursor:"pointer",padding:"4px 12px",fontFamily:"inherit"}}>+ Add Footer</button>
                </div>
              )}
            </div>
          </div>
        </div>}
      </div>
    );
  }

  if (documentsSubSection==="permits") {
    const PERMIT_CARDS = [
      {key:"customs",  emoji:"🛃", label:"Customs Permit"},
      {key:"carnet",   emoji:"📑", label:"Carnet"},
      {key:"shoot",    emoji:"🎬", label:"Shoot Permit"},
    ];
    if (!permitsSubSection) return (
      <div>
        {docBack}
        <div style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:14}}>
          {PERMIT_CARDS.map(c=>(
            <div key={c.key} onClick={()=>setPermitsSubSection(c.key)} className="proj-card" style={{borderRadius:16,padding:"22px 20px",background:T.surface,border:`1px solid ${T.border}`,cursor:"pointer",display:"flex",alignItems:"center",gap:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",transition:"border-color 0.15s"}}>
              <span style={{fontSize:28}}>{c.emoji}</span>
              <div>
                <div style={{fontSize:14,fontWeight:700,color:T.text}}>{c.label}</div>
                <div style={{fontSize:12,color:T.muted,marginTop:2}}>{(getProjectFiles(p.id,"permit_"+c.key)||[]).length} file{(getProjectFiles(p.id,"permit_"+c.key)||[]).length!==1?"s":""}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
    const permitBack = <button onClick={()=>setPermitsSubSection(null)} style={{background:"none",border:"none",color:T.link,fontSize:13,cursor:"pointer",fontFamily:"inherit",padding:0,marginBottom:16,display:"flex",alignItems:"center",gap:4}}>‹ Back to Permits</button>;
    const pc = PERMIT_CARDS.find(c=>c.key===permitsSubSection);
    return (
      <div>
        {permitBack}
        <div style={{fontSize:18,fontWeight:700,color:T.text,marginBottom:14}}>{pc?.emoji} {pc?.label}</div>
        <UploadZone label={`Upload ${pc?.label.toLowerCase()} documents (PDF, images)`} files={getProjectFiles(p.id,"permit_"+permitsSubSection)} onAdd={f=>addProjectFiles(p.id,"permit_"+permitsSubSection,f)}/>
      </div>
    );
  }

  return null;
}
