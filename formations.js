(function(g){'use strict';
 const F=g.CISFormation;let mesDemandes=[],demandesAdmin=[],docs=[],sessions=[],years=[],year=2027,month=0,jour='',vue='calendrier',specialVue='catalogue',specialNature='',categorie='',tri='date',lieu='',recherche='',detail='',detailAgenda=null,statut='',generation=0,owner='';
 const uid=()=>typeof utilisateurConnecte!=='undefined'?String(utilisateurConnecte?.id||''):'';
 const cacheKey=()=>`cis-formations-v1:${uid()}:${year}`;
 const bouton=(label,action,actif=false)=>`<button type="button" class="f-btn ${actif?'f-actif':''}" onclick="${action}">${F.esc(label)}</button>`;
 async function rpc(n,args){const c=obtenirClientSupabase();if(!c)throw Error('Connexion indisponible.');const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),18000);try{const r=await c.rpc(n,args).abortSignal(ac.signal);if(r.error)throw r.error;return r.data;}finally{clearTimeout(timer);}}
 let qualToken=0;
 async function ouvrirQualifications(mode){
  const host=document.getElementById('formations-principale'), account=uid(), token=++qualToken;
  if(!host||!account)return;
  const zone=host.querySelector('#f-qual-zone');if(!zone)return;
  const actif=()=>token===qualToken&&uid()===account&&vue===mode&&zone.isConnected;
  zone.textContent='Chargement…';
  try{
   if(mode==='besoins'){
    const [q,b]=await Promise.all([rpc('formation_mes_qualifications',{}),rpc('formation_mes_besoins',{})]);
    if(!actif())return;
    const list=F.fusionner([{nom:'Planning publié',sessions:b||[]}]);
    const families=[...new Set([...(q||[]).map(x=>x.famille),...list.map(s=>F.famille(s.type))])];
    zone.innerHTML='<h2>Mes besoins</h2><p>Sélectionne une spécialité pour consulter les FMPA à venir.</p><div class="f-categories" id="f-besoins-categories"></div><div id="f-besoins-detail"></div>';
    const categories=zone.querySelector('#f-besoins-categories'), panel=zone.querySelector('#f-besoins-detail');
    function accueil(){
     panel.innerHTML='';categories.hidden=false;
     categories.innerHTML=families.map(k=>{const ss=list.filter(s=>F.famille(s.type)===k);return '<button type="button" data-besoin-famille="'+F.esc(k)+'"><span class="f-barre" style="background:'+(F.PALETTE[k]||'#64748b')+'"></span><strong>'+F.esc(F.SPECIALITES[k]||k)+'</strong><small>'+F.esc((q||[]).filter(x=>x.famille===k).map(x=>x.libelle).join(' · '))+' — '+ss.length+' session(s)</small><b>›</b></button>';}).join('')||'<p>Aucune qualification attribuée.</p>';
     categories.querySelectorAll('button').forEach(btn=>btn.onclick=()=>ouvrirFamille(btn.dataset.besoinFamille));
    }
    function ouvrirFamille(k){
     categories.hidden=true;categories.innerHTML='';
     const ss=list.filter(s=>F.famille(s.type)===k);
     panel.innerHTML='<button type="button" class="f-btn" data-besoin-retour>← Toutes mes spécialités</button><h2>'+F.esc(F.SPECIALITES[k]||k)+'</h2><p>'+F.esc((q||[]).filter(x=>x.famille===k).map(x=>x.libelle).join(' · '))+'</p><div class="f-liste">'+(ss.map((s,i)=>'<button type="button" class="f-session" style="--formation:'+(F.COULEURS[s.type]||'#64748b')+'" data-besoin-index="'+i+'"><strong>'+F.esc(s.code||s.intitule)+'</strong><span>'+F.esc(s.lieu)+'</span><small>'+F.esc(F.texteDates(s.dates))+'</small></button>').join('')||'<p>Aucune FMPA à venir.</p>')+'</div>';
     panel.querySelector('[data-besoin-retour]').onclick=accueil;
     panel.querySelectorAll('[data-besoin-index]').forEach(btn=>btn.onclick=()=>ouvrirSession(k,ss[Number(btn.dataset.besoinIndex)]));
    }
    async function ouvrirSession(k,s){
     const an=Number(s.dates[0].slice(0,4));
     const account=uid();
     panel.textContent='Chargement de la fiche…';
     try{
      const ds=await rpc('formations_lister',{p_annee:an,p_admin:false});
      if(!actif()||uid()!==account)return;
      const match=F.fusionner(ds||[]).find(x=>x.id===s.id);
      if(!match)throw Error('Session introuvable dans le planning publié.');
      ++generation;docs=ds||[];sessions=F.fusionner(docs);year=an;month=Number(s.dates[0].slice(5,7))-1;jour='';vue='specialites';specialVue='catalogue';specialNature='fmpa';categorie=k;detail=match.id;detailAgenda=null;statut='';render();window.scrollTo({top:0,behavior:'auto'});void chargerDemandes();
     }catch(e){if(actif()){ouvrirFamille(k);alert(e.message||'Impossible d’ouvrir la fiche.');}}
    }
    accueil();

   }
  }catch(e){if(actif())zone.textContent='Chargement impossible : '+(e.message||'réessaie.');}
 }
 const enSpecialites=()=>vue==='specialites';
 function options(){const types=enSpecialites()?F.SPECIALITES:Object.fromEntries(Object.entries(F.TYPES).filter(([k])=>!F.estSpecialite(k)));return Object.entries(types).filter(([k])=>sessions.some(s=>(enSpecialites()?F.famille(s.type):s.type)===k)).map(([k,n])=>`<option value="${k}" ${categorie===k?'selected':''}>${F.esc(n)}</option>`).join('');}
 function visibles(){return sessions.filter(s=>F.estSpecialite(s.type)===enSpecialites()&&(!categorie||(enSpecialites()?F.famille(s.type):s.type)===categorie)&&(!enSpecialites()||!specialNature||F.nature(s.type)===specialNature)&&(!recherche||F.norm([s.intitule,s.code,s.lieu,F.TYPES[s.type]].join(' ')).includes(F.norm(recherche))));}
 function carte(s){return `<button type="button" class="f-session" style="--formation:${F.COULEURS[s.type]||'#64748b'}" data-session="${F.esc(s.id)}"><strong>${F.esc(F.TYPES[s.type]||s.intitule)}</strong><span>${F.esc(s.code)} · ${F.esc(s.lieu)}</span><small>${F.esc(F.texteDates(s.dates))}</small></button>`;}
 function calendrier(){const m=new Date(year,month,1,12),debut=(m.getDay()+6)%7,nb=new Date(year,month+1,0).getDate(),ss=visibles(),today=F.iso(new Date());let cases='';for(let i=0;i<debut;i++)cases+='<span></span>';for(let d=1;d<=nb;d++){const iso=`${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,items=ss.filter(s=>s.dates.includes(iso)),types=[...new Set(items.map(x=>x.type))];cases+=`<button type="button" data-jour="${iso}" class="f-jour ${items.length?'f-occupe':''} ${jour===iso?'f-selection':''} ${iso===today?'f-aujourdhui':''}" aria-label="${F.esc(F.court(iso))}, ${items.length} formation${items.length>1?'s':''}" aria-pressed="${jour===iso}"><strong>${d}</strong><span class="f-points">${types.slice(0,4).map(t=>`<i style="background:${F.COULEURS[t]}"></i>`).join('')}</span></button>`;}
  const prefix=`${year}-${String(month+1).padStart(2,'0')}-`,moisTexte=m.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});if(jour&&!jour.startsWith(prefix))jour='';
  const dumois=ss.map(s=>({s,date:s.dates.find(d=>d.startsWith(prefix))})).filter(x=>x.date).sort((a,b)=>a.date.localeCompare(b.date)||a.s.intitule.localeCompare(b.s.intitule,'fr')).map(x=>x.s);
  const liste=jour?dumois.filter(s=>s.dates.includes(jour)):dumois;
  const titre=jour?F.date(jour).toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Récapitulatif — '+moisTexte;
  return `<div class="f-mois">${bouton('‹',"CISFormations.mois(-1)")}<h2>${F.esc(m.toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))}</h2>${bouton('›',"CISFormations.mois(1)")}</div><div class="f-calendrier">${['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(j=>`<b>${j}</b>`).join('')}${cases}</div><div class="f-legende">${[...new Set(dumois.map(s=>s.type))].map(t=>`<span><i style="background:${F.COULEURS[t]}"></i>${F.esc(F.TYPES[t])}</span>`).join('')}</div><h2>${F.esc(titre)}</h2><div class="f-liste">${liste.map(carte).join('')||(jour?'<p>Aucune formation prévue ce jour.</p>':'<p>Aucune formation prévue ce mois-ci.</p>')}</div>`;
 }
 function catalogue(){const list=visibles();if(!categorie)return `<div class="f-categories">${Object.entries(F.TYPES).filter(([k])=>list.some(s=>s.type===k)).map(([k,n])=>`<button type="button" data-type="${k}"><span class="f-barre" style="background:${F.COULEURS[k]}"></span><strong>${F.esc(n)}</strong><small>${list.filter(s=>s.type===k).length} session(s)</small><b>›</b></button>`).join('')||'<p>Aucune formation ne correspond à la recherche.</p>'}</div>`;
  const lieux=[...new Set(list.map(s=>s.lieu))].sort((a,b)=>a.localeCompare(b,'fr'));if(!lieux.includes(lieu))lieu='';
  return `<h2>${F.esc(F.TYPES[categorie])}</h2><div class="f-onglets">${bouton('Par date',"CISFormations.tri('date')",tri==='date')}${bouton('Par lieu',"CISFormations.tri('lieu')",tri==='lieu')}</div>${tri==='date'?`<div class="f-liste">${list.map(carte).join('')}</div>`:lieux.map(l=>`<details class="f-lieu" ${lieu===l?'open':''}><summary>${F.esc(l)} <small>(${list.filter(s=>s.lieu===l).length})</small></summary><div class="f-liste">${list.filter(s=>s.lieu===l).map(carte).join('')}</div></details>`).join('')}`;
 }
 function catalogueSpecialites(){
  const list=visibles();
  if(!categorie)return `<div class="f-categories">${Object.entries(F.SPECIALITES).filter(([k])=>list.some(s=>F.famille(s.type)===k)).map(([k,n])=>`<button type="button" data-type="${k}"><span class="f-barre" style="background:${F.PALETTE[k]}"></span><strong>${F.esc(n)}</strong><small>${list.filter(s=>F.famille(s.type)===k).length} session(s)</small><b>›</b></button>`).join('')||'<p>Aucune spécialité ne correspond à la recherche.</p>'}</div>`;
  return `<h2>${F.esc(F.SPECIALITES[categorie]||'Spécialités')}</h2>${['specialite','fmpa'].filter(t=>!specialNature||specialNature===t).map(t=>{const ss=list.filter(s=>F.nature(s.type)===t);return `<section class="f-specialite-groupe"><h3>${t==='fmpa'?'FMPA spécialité':'Spécialité'}</h3><div class="f-liste">${ss.map(carte).join('')||'<p>Aucune session prévue.</p>'}</div></section>`;}).join('')}`;
 }
 function demandeBouton(s){const existing=mesDemandes.find(d=>d.session_id===s.id);return existing?`<p><strong>Ma demande :</strong> ${F.esc(existing.statut)}</p>`:`<p><button type="button" class="f-btn" data-demander="${F.esc(s.id)}">${F.estSpecialite(s.type)?(F.nature(s.type)==='fmpa'?'DEMANDE DE FMPA':'DEMANDE DE SPÉCIALITÉ'):'DEMANDE DE FORMATION'}</button></p>`;}
 const statutStyle=(statut)=>({
  'Demandée':['#fff1a6','#614500','#dfbb31'],
  'En vérification':['#bc5a13','#ffffff','#923b07'],
  'Validé':['#c8f2d1','#13552b','#4ea46b'],
  'Refusé':['#f8c8c8','#7e1717','#cb5555']
 }[statut]||['#f0f3f6','#223044','#aab4c0']);
 const styleCarteStatut=(statut)=>{const [fond,texte,bord]=statutStyle(statut);return `background:${fond};color:${texte};border:1px solid ${bord};border-left:6px solid ${bord};border-radius:12px;padding:16px;margin:12px 0;box-shadow:0 2px 5px #00000012;`;};
 function menuStatut(d){const id=F.esc(String(d.id));return `<div class="f-statut-select" data-statut-menu="${id}" style="position:relative;margin-top:14px"><span style="display:block;font-weight:700;margin-bottom:7px">Statut</span><button type="button" data-statut-ouvrir="${id}" aria-expanded="false" aria-haspopup="true" style="display:flex;justify-content:space-between;align-items:center;gap:15px;width:100%;min-height:52px;padding:12px 15px;background:#fff;color:#1c2d40;border:2px solid #8297ae;border-radius:10px;font:inherit;font-weight:700;text-align:left;cursor:pointer"><span>${F.esc(d.statut)}</span><span aria-hidden="true">▾</span></button><div data-statut-options="${id}" hidden role="group" aria-label="Choisir le statut" style="position:relative;z-index:5;background:#fff;border:2px solid #8297ae;border-radius:10px;margin-top:5px;overflow:hidden;box-shadow:0 6px 16px #0002">${['Demandée','En vérification','Validé','Refusé'].map(st=>`<button type="button" data-statut-choix="${id}" data-valeur="${F.esc(st)}" style="display:block;width:100%;min-height:50px;padding:13px 16px;text-align:left;font:inherit;font-weight:700;color:${statutStyle(st)[1]};background:${statutStyle(st)[0]};border:0;border-bottom:1px solid #aab4c0;cursor:pointer">${F.esc(st)}${st===d.statut?' ✓':''}</button>`).join('')}</div></div>`;}
 function grouperDemandes(ds,carte){if(!ds.length)return '<p>Aucune demande enregistrée.</p>';return [false,true].map(spe=>{const items=ds.filter(d=>F.estSpecialite(d.type_formation)===spe);return items.length?`<h3>${spe?'Spécialités et FMPA spécialité':'Formations générales'}</h3>${items.map(carte).join('')}`:'';}).join('');}
 function mesDemandesHtml(){return `<h2>Mes demandes</h2>${grouperDemandes(mesDemandes,d=>`<article data-compteur-demande="${F.esc(d.id)}" style="${styleCarteStatut(d.statut)}"><h3 style="color:inherit">${F.esc(d.formation)}</h3><p>${F.esc(d.code)} · ${F.esc(d.lieu)}</p><p>${F.esc(F.texteDates(d.dates||[]))}</p><strong>Statut : ${F.esc(d.statut)}</strong></article>`)}`;}
 function demandesAdminHtml(){return `<h2>Demandes de formation</h2>${grouperDemandes(demandesAdmin,d=>`<details style="${styleCarteStatut(d.statut)}"><summary style="cursor:pointer;font-weight:750;min-height:30px">${F.esc(d.prenom)} ${F.esc(d.nom)} — ${F.esc(d.statut)}</summary><p>${F.esc(d.formation)} · ${F.esc(d.code)} · ${F.esc(d.lieu)}</p><p>${F.esc(F.texteDates(d.dates||[]))}</p>${menuStatut(d)}</details>`)}`;}
 async function chargerDemandes(){try{const c=obtenirClientSupabase();if(!c)return;const r=await c.rpc('formation_demandes_mes');if(!r.error)mesDemandes=r.data||[];const a=await c.rpc('formation_demandes_admin');demandesAdmin=a.error?[]:a.data||[];if(owner===uid())render();}catch(e){console.warn('Demandes formation',e);}}
 async function demander(id){const s=sessions.find(x=>x.id===id);if(!s)return;const c=obtenirClientSupabase();if(!c)return;const r=await c.rpc('formation_demande_creer',{p_session_id:s.id,p_formation:s.intitule||F.TYPES[s.type],p_type:s.type,p_code:s.code,p_lieu:s.lieu,p_dates:s.dates});if(r.error){alert(r.error.message);return;}await chargerDemandes();alert('Demande de formation enregistrée.');}
 function fiche(){const s=sessions.find(s=>s.id===detail);if(!s){detail='';return'';}return `${bouton('← Retour aux formations','CISFormations.fermerDetail()')}<article class="f-fiche"><h2>${F.esc(F.TYPES[s.type])}</h2><p><strong>${F.esc(s.code)}</strong> · ${F.esc(s.lieu)}</p><p>${F.esc(s.intitule)}</p><h3>Dates de la session</h3><ul>${F.periodes(s.dates).map(p=>`<li>${p.debut===p.fin?F.esc(F.court(p.debut)):`Du ${F.esc(F.court(p.debut))} au ${F.esc(F.court(p.fin))}`}</li>`).join('')}</ul>${s.notes?`<p>${F.esc(s.notes)}</p>`:''}${F.estSpecialite(s.type)?'<p>Les horaires précis sont ceux de la convocation.</p>':`<details><summary>Horaires indiqués sur le planning</summary><p>En semaine : 8 h – 18 h.<br>Séquences vendredi / samedi / dimanche : 18 h – 22 h / 8 h – 18 h / 8 h – 12 h.<br>Week-end : samedi 8 h – 18 h, dimanche 8 h – 12 h.</p><p>Les horaires précis et les conditions de participation restent ceux de la convocation.</p></details>`}<details><summary>Document source</summary><ul>${s.sources.map(n=>`<li>${F.esc(n)}</li>`).join('')}</ul></details>${demandeBouton(s)}</article>`;}
 function ficheAgenda(){
  if(!detailAgenda)return '';
  const d=detailAgenda;
  const dates=Array.isArray(d.dates)?d.dates:(d.date_formation?[d.date_formation]:[]);
  return `${bouton('← Retour aux formations','CISFormations.fermerDetail()')}<article class="f-fiche"><h2>${F.esc(d.formation||'Formation')}</h2><p><strong>${F.esc(d.code||'')}</strong> · ${F.esc(d.lieu||'Lieu non précisé')}</p><h3>Dates de la session</h3><ul>${dates.map(date=>`<li>${F.esc(F.court(date))}</li>`).join('')}</ul><p><strong>Statut : Validé</strong></p></article>`;
 }
 function render(){if(uid()!==owner)return;const host=document.getElementById('formations-principale');if(!host)return;
  if(vue!=='demandes'||detail||detailAgenda)window.CISCompteurs?.formationsAffichees([]);
  if(vue==='besoins'){
   if(host.querySelector('#f-qual-zone'))return;
   host.innerHTML='<header class="f-entete"><h1>Formation</h1>'+bouton('← Retour',"CISFormations.vue('calendrier')")+bouton('Actualiser',"CISFormations.actualiserQualifications()")+'</header><section id="f-qual-zone"></section>';
   void ouvrirQualifications(vue);return;
  }
  if(vue==='admin'){
   host.innerHTML=`<header class="f-entete"><h1>Formation Admin</h1><button type="button" class="f-btn" onclick="CISFormations.actualiserDemandes()">Actualiser</button></header>${demandesAdminHtml()}`;
   return;
  }
  host.innerHTML=`<header class="f-entete"><h1>Formation</h1>${bouton('Actualiser','CISFormations.actualiser()')}</header><p class="f-statut" role="status">${F.esc(statut)}</p>${detail?fiche():detailAgenda?ficheAgenda():`<div class="f-onglets f-navigation">${bouton('Formations',"CISFormations.ouvrirFormations()",vue==='formations'||vue==='calendrier')}${bouton('Spécialités / FMPA',"CISFormations.vue('specialites')",vue==='specialites')}<button type="button" class="f-btn ${vue==='demandes'?'f-actif':''}" style="border:2px solid #16a34a" onclick="CISFormations.vue('demandes')">Mes demandes</button><button type="button" class="f-btn" style="border:2px solid #dc2626;grid-column:auto" onclick="CISFormations.vue('besoins')">Mes besoins</button></div>${vue==='formations'||vue==='calendrier'?`<div class="f-onglets">${bouton('Les formations',"CISFormations.vue('formations')",vue==='formations')}${bouton('Calendrier des formations',"CISFormations.vue('calendrier')",vue==='calendrier')}</div>`:''}${vue==='specialites'?`<div class="f-onglets">${bouton('Les spécialités',"CISFormations.specialVue('catalogue')",specialVue==='catalogue')}${bouton('Calendrier des spécialités',"CISFormations.specialVue('calendrier')",specialVue==='calendrier')}</div>` :''}${vue==='demandes'?'':`<div class="f-filtres"><label>Année<select id="f-annee">${[...new Set([2027,...years.map(Number).filter(y=>y>=2027)])].sort((a,b)=>a-b).map(y=>`<option ${year===y?'selected':''}>${y}</option>`).join('')}</select></label><label>${enSpecialites()?'Famille':'Formation'}<select id="f-type"><option value="">${enSpecialites()?'Toutes les spécialités':'Toutes les formations'}</option>${options()}</select></label>${enSpecialites()?`<label>Type<select id="f-nature"><option value="">Toutes</option><option value="specialite" ${specialNature==='specialite'?'selected':''}>Spécialité</option><option value="fmpa" ${specialNature==='fmpa'?'selected':''}>FMPA spécialité</option></select></label>`:''}<label>Rechercher<input id="f-recherche" type="search" value="${F.esc(recherche)}" placeholder="Formation ou lieu"></label></div>`}${vue==='demandes'?mesDemandesHtml():(vue==='calendrier'||(enSpecialites()&&specialVue==='calendrier'))?calendrier():sessions.length?(enSpecialites()?catalogueSpecialites():catalogue()):'<p>Aucun planning publié pour cette année.</p>'}`}`;
  if(vue==='demandes'&&!detail&&!detailAgenda)queueMicrotask(()=>window.CISCompteurs?.formationsAffichees(mesDemandes));
  host.querySelector('#f-annee')?.addEventListener('change',e=>{year=+e.target.value;jour='';detail='';void charger();});host.querySelector('#f-nature')?.addEventListener('change',e=>{specialNature=e.target.value;render();});host.querySelector('#f-type')?.addEventListener('change',e=>{categorie=e.target.value;render();});host.querySelector('#f-recherche')?.addEventListener('input',e=>{recherche=e.target.value;const start=e.target.selectionStart;render();const input=host.querySelector('#f-recherche');input?.focus();try{input?.setSelectionRange(start,start);}catch(_){}});
 }
 async function charger(){const token=++generation,account=owner;statut='Chargement des formations…';let cached;try{cached=JSON.parse(localStorage.getItem(cacheKey())||'null');}catch(_){}if(cached){docs=cached.docs;years=cached.years;sessions=F.fusionner(docs);statut='Planning enregistré sur cet appareil. Actualisation…';}else{docs=[];sessions=[];}render();
  try{if(!navigator.onLine)throw Error('Hors connexion');const [ds,ys]=await Promise.all([rpc('formations_lister',{p_annee:year,p_admin:false}),rpc('formations_annees',{})]);if(token!==generation||uid()!==account||owner!==account)return;docs=ds||[];years=ys||[];sessions=F.fusionner(docs);statut='';try{localStorage.setItem(cacheKey(),JSON.stringify({docs,years}));}catch(_){}render();}
  catch(e){if(token!==generation||uid()!==account)return;statut=cached?'Planning enregistré sur cet appareil. Actualisation indisponible pour le moment.':navigator.onLine?'Chargement impossible. Réessaie dans quelques instants.':'Hors connexion : ouvre d’abord les formations avec une connexion pour les consulter sur cet appareil.';render();}
 }
 function ouvrir(){owner=uid();if(!owner)return;initialiserStyleEspaceGardeUtilisateur();vue='calendrier';specialVue='catalogue';specialNature='';categorie='';recherche='';detail='';detailAgenda=null;lieu='';year=2027;month=0;jour='';document.getElementById('app').innerHTML=`<main class="garde-section f-page"><button type="button" class="retour-button" data-navigation-equipe onclick="afficherEspaceGarde()">← Retour</button><section id="formations-principale"></section></main>${navigationPrincipale('','accueil')}`;actualiserInterfaceBureau();window.scrollTo({top:0,behavior:'auto'});void charger();void chargerDemandes();}
 async function ouvrirFicheDepuisAgenda(donnees){
  if(!donnees||typeof donnees!=='object'){ouvrir();return;}
  ouvrir();
  const account=owner;
  const date=String(donnees.date_formation||(Array.isArray(donnees.dates)?donnees.dates[0]:'')||'');
  const an=Number(date.slice(0,4));
  if(Number.isInteger(an)&&an>=2027&&an<=2100&&an!==year){year=an;await charger();}
  else await charger();
  if(owner!==account||uid()!==account||!document.getElementById('formations-principale'))return;
  const match=sessions.find(s=>String(s.id)===String(donnees.session_id||''))
    ||sessions.find(s=>String(s.code||'')===String(donnees.code||'')&&
       (!donnees.type_formation||s.type===donnees.type_formation)&&
       (!date||s.dates.includes(date)))
    ||sessions.find(s=>F.norm(s.intitule||'')===F.norm(donnees.formation||'')&&
       (!date||s.dates.includes(date)));
  if(match){detail=match.id;detailAgenda=null;}
  else{detail='';detailAgenda=donnees;}
  vue=F.estSpecialite(match?.type||donnees.type_formation)?'specialites':'formations';specialVue='catalogue';categorie='';render();window.scrollTo({top:0,behavior:'auto'});
 }
 function ouvrirAdmin(){
  if(!(utilisateurEstSPVAdmin()||utilisateurAPermission('acces_admin_formation'))){alert('Accès non autorisé.');return;}
  ++generation;owner=uid();if(!owner)return;
  initialiserStyleEspaceGardeUtilisateur();vue='admin';detail='';detailAgenda=null;
  document.getElementById('app').innerHTML=`<main class="garde-section f-page"><button type="button" class="retour-button" onclick="afficherAdministratifCaserne()">← Administratif</button><section id="formations-principale"></section></main>${navigationPrincipale('','accueil')}`;
  actualiserInterfaceBureau();window.scrollTo({top:0,behavior:'auto'});render();void chargerDemandes();
 }
 document.addEventListener('click',async e=>{
  const root=e.target.closest('#formations-principale');if(!root)return;
  const opener=e.target.closest('[data-statut-ouvrir]');
  if(opener){const menu=root.querySelector(`[data-statut-options="${opener.dataset.statutOuvrir}"]`);if(!menu)return;const willOpen=menu.hidden;root.querySelectorAll('[data-statut-options]').forEach(x=>x.hidden=true);root.querySelectorAll('[data-statut-ouvrir]').forEach(x=>x.setAttribute('aria-expanded','false'));menu.hidden=!willOpen;opener.setAttribute('aria-expanded',String(willOpen));return;}
  const choice=e.target.closest('[data-statut-choix]');if(!choice)return;
  const id=choice.dataset.statutChoix,st=choice.dataset.valeur;
  if(!['Demandée','En vérification','Validé','Refusé'].includes(st))return;
  const c=obtenirClientSupabase();if(!c){alert('Connexion indisponible.');return;}
  const menu=choice.closest('[data-statut-menu]');menu.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{const r=await c.rpc('formation_demande_statut',{p_id:id,p_statut:st});if(r.error)throw r.error;await chargerDemandes();}
  catch(err){alert(err.message||'Enregistrement impossible.');menu.querySelectorAll('button').forEach(b=>b.disabled=false);}
 });
 document.addEventListener('click',e=>{const root=e.target.closest('#formations-principale');if(!root)return;const req=e.target.closest('[data-demander]');if(req){void demander(req.dataset.demander);return;}const s=e.target.closest('[data-session]'),d=e.target.closest('[data-jour]'),t=e.target.closest('[data-type]');if(s){detail=s.dataset.session;detailAgenda=null;render();window.scrollTo({top:0,behavior:'auto'});}else if(d){jour=jour===d.dataset.jour?'':d.dataset.jour;detail='';detailAgenda=null;render();}else if(t){categorie=t.dataset.type;tri='date';render();}});
 document.addEventListener('change',async e=>{const sel=e.target.closest('#formations-principale [data-demande-statut]');if(!sel)return;const c=obtenirClientSupabase();const r=await c.rpc('formation_demande_statut',{p_id:sel.dataset.demandeStatut,p_statut:sel.value});if(r.error)alert(r.error.message);await chargerDemandes();});
 function capturerNavigation(){return {cle:[vue,categorie,detail].join(':'),docs,sessions,years,year,month,jour,vue,specialVue,specialNature,categorie,tri,lieu,recherche,detail,detailAgenda,statut};}
 async function restaurerNavigation(n){++generation;owner=uid();({docs,sessions,years,year,month,jour,vue,specialVue='catalogue',specialNature='',categorie,tri,lieu,recherche,detail,statut}=n);detailAgenda=n.detailAgenda||null;if(year<2027){year=2027;month=0;jour='';detail='';detailAgenda=null;docs=[];sessions=[];}render();await charger();}
 g.CISFormations={capturerNavigation,restaurerNavigation,ouvrir,ouvrirAdmin,ouvrirFicheDepuisAgenda,actualiser:charger,actualiserDemandes:chargerDemandes,ouvrirFormations(){if(vue!=='formations'&&vue!=='calendrier')g.CISFormations.vue('formations');},actualiserQualifications(){void ouvrirQualifications(vue);},vue(v){if(v==='besoins'){vue=v;detail='';detailAgenda=null;const h=document.getElementById('formations-principale');if(h)h.innerHTML='';render();return;}if(v==='admin'){ouvrirAdmin();return;}if((vue==='specialites')!==(v==='specialites')){categorie='';lieu='';recherche='';specialNature='';}if(v!==vue)jour='';vue=v;detail='';detailAgenda=null;if(v==='specialites'&&!sessions.some(s=>F.estSpecialite(s.type))&&years.includes(year+1)){year++;month=0;jour='';void charger();return;}render();},specialVue(v){if(v!==specialVue)jour='';specialVue=v;detail='';detailAgenda=null;render();},tri(t){tri=t;render();},fermerDetail(){detail='';detailAgenda=null;render();},mois(delta){const next=new Date(year,month+delta,1,12);if(next.getFullYear()<2027)return;const old=year;year=next.getFullYear();month=next.getMonth();jour='';if(year!==old)void charger();else render();}};
})(globalThis);
