
(() => {
  const DATA = window.ADND25_DATA;
  const ITEMS = DATA.items;
  const RARITIES = ["Comum","Incomum","Raro","Super Raro","Lendário","Único"];
  const rarityRank = Object.fromEntries(RARITIES.map((r,i)=>[r,i]));
  const titles = {
    generator:"Gerador inteligente",
    letters:"Tesouros por letra",
    classic:"Tabela 88 expandida",
    "dmg-workshop":"Criar Itens AD&D 2e",
    "rc-workshop":"Itens Rules Cyclopedia",
    catalog:"Catálogo mestre",
    history:"Histórico da sessão",
    sources:"Fontes e conversão"
  };

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const rand = n => Math.floor(Math.random()*n);
  const d = sides => 1 + rand(sides);
  const escapeHTML = s => String(s ?? "").replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const formatRange = item => `${item.minLevel}–${item.maxLevel}`;
  const categories = [...new Set(ITEMS.map(i=>i.category))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
  const sources = [...new Set(ITEMS.map(i=>i.source))].sort((a,b)=>a.localeCompare(b,"pt-BR"));

  const REVIEWED_STATUSES = new Set(["Convertido para AD&D 2.5e"]);

  function isReviewed(item){
    return item.status === "Convertido para AD&D 2.5e";
  }

  function displayEffect(item){
    if(!isReviewed(item)){
      return "Este verbete ainda não possui conversão revisada para o AD&D 2.5e. Ele permanece no catálogo apenas como referência de fonte e não participa dos sorteios automáticos.";
    }
    return String(item.effect || "").trim();
  }


  function originalEffect(item){
    return String(item.originalEffect || item.rawSource || "").trim();
  }

  function hasEnglishOriginal(item){
    return item.originalLanguage === "en";
  }

  function translationCacheKey(item){
    return `adnd25-translation:${item.id}`;
  }

  function cachedTranslation(item){
    try{
      return String(localStorage.getItem(translationCacheKey(item)) || "").trim();
    }catch{
      return "";
    }
  }

  function originalTranslation(item){
    return String(item.originalTranslation || cachedTranslation(item) || "").trim();
  }

  function setTranslationState(item, text, state="ready"){
    const nodes = document.querySelectorAll(`[data-translation-for="${CSS.escape(item.id)}"]`);
    nodes.forEach(node=>{
      node.textContent = text;
      node.closest(".translation-effect-box")?.classList.toggle("translation-pending", state!=="ready");
    });
    document.querySelectorAll(`[data-translate-item="${CSS.escape(item.id)}"]`).forEach(button=>{
      button.hidden = state==="ready";
      button.disabled = state==="loading";
    });
  }

  async function translateOriginalOnDevice(itemId){
    const item = ITEMS.find(i=>i.id===itemId);
    if(!item || !hasEnglishOriginal(item)) return;

    const already = originalTranslation(item);
    if(already){
      setTranslationState(item, already, "ready");
      return;
    }

    if(!("Translator" in self)){
      setTranslationState(
        item,
        "A tradução automática local não está disponível neste navegador. O efeito original permanece preservado acima e a tradução poderá ser incorporada diretamente ao banco em uma revisão posterior.",
        "unsupported"
      );
      return;
    }

    const sourceText = originalEffect(item);
    if(!sourceText) return;

    try{
      setTranslationState(item, "Preparando tradução local…", "loading");

      const availability = await Translator.availability({
        sourceLanguage:"en",
        targetLanguage:"pt"
      });

      if(availability === "unavailable"){
        setTranslationState(item, "O navegador não disponibiliza o par de idiomas inglês → português.", "unsupported");
        return;
      }

      const translator = await Translator.create({
        sourceLanguage:"en",
        targetLanguage:"pt",
        monitor(m){
          m.addEventListener("downloadprogress", e=>{
            const pct = Math.max(0,Math.min(100,Math.round((e.loaded||0)*100)));
            setTranslationState(item, `Baixando o modelo de tradução local… ${pct}%`, "loading");
          });
        }
      });

      const translated = await translator.translate(sourceText);
      try{localStorage.setItem(translationCacheKey(item), translated)}catch{}
      setTranslationState(item, translated, "ready");
      translator.destroy?.();
    }catch(err){
      console.error("Falha na tradução local:",err);
      setTranslationState(
        item,
        "Não foi possível gerar a tradução local neste navegador. O texto original continua disponível acima.",
        "unsupported"
      );
    }
  }

  function effectSourceHTML(item){
    const original = originalEffect(item);
    if(!original) return "";
    const translated = originalTranslation(item);
    return `
      <div class="effect-source-stack">
        <div class="source-effect-box">
          <div class="effect-section-label">
            <span>Efeito original — fonte</span>
            <span class="language-chip">${hasEnglishOriginal(item) ? "INGLÊS" : "PORTUGUÊS"}</span>
          </div>
          <p ${hasEnglishOriginal(item)?'lang="en"': 'lang="pt-BR"'}>${escapeHTML(original)}</p>
          <div class="source-effect-ref">${escapeHTML(item.source)} • p. ${escapeHTML(item.page || "—")}</div>
        </div>
        ${hasEnglishOriginal(item) ? `
          <div class="translation-effect-box ${translated ? "" : "translation-pending"}">
            <div class="effect-section-label">
              <span>Tradução do efeito original</span>
              <span class="language-chip">PT-BR</span>
            </div>
            <p data-translation-for="${escapeHTML(item.id)}">${translated
              ? escapeHTML(translated)
              : "A tradução ainda não está gravada neste navegador. Use o botão abaixo para gerar a tradução local do texto original, sem substituir a conversão mecânica."}</p>
            <button class="translation-button" data-translate-item="${escapeHTML(item.id)}" ${translated?"hidden":""}>
              Traduzir efeito original
            </button>
          </div>` : ""}
      </div>`;
  }

  function sourceDataHTML(item){
    const data = item.sourceData;
    if(!data || !Object.keys(data).length) return "";
    return `
      <div class="dialog-section">
        <h4>Dados físicos / da fonte</h4>
        <div class="technical-grid">
          ${Object.entries(data).map(([k,v])=>`
            <div class="technical-cell"><span>${escapeHTML(k)}</span><strong>${escapeHTML(v)}</strong></div>
          `).join("")}
        </div>
      </div>`;
  }

  function tier(level){
    if(level<=6) return {roman:"I",name:"Iniciante",hint:"itens simples, consumíveis e utilidade inicial",rarity:"Comum / Incomum"};
    if(level<=12) return {roman:"II",name:"Aventureiro",hint:"itens consistentes e bônus moderados",rarity:"Incomum / Raro"};
    if(level<=18) return {roman:"III",name:"Veterano",hint:"efeitos marcantes e recursos de combate",rarity:"Raro / Super Raro"};
    if(level<=24) return {roman:"IV",name:"Heroico",hint:"poder elevado, respostas mágicas e efeitos únicos",rarity:"Super Raro / Lendário"};
    if(level<=30) return {roman:"V",name:"Mítico",hint:"itens de campanha e poderes de grande impacto",rarity:"Lendário"};
    return {roman:"VI",name:"Épico",hint:"relíquias, lendários máximos e artefatos",rarity:"Lendário / Único"};
  }

  function rarityWeights(level){
    if(level<=6) return {"Comum":55,"Incomum":35,"Raro":10,"Super Raro":1,"Lendário":0.1,"Único":0.01};
    if(level<=12) return {"Comum":20,"Incomum":50,"Raro":25,"Super Raro":5,"Lendário":0.5,"Único":0.05};
    if(level<=18) return {"Comum":4,"Incomum":25,"Raro":45,"Super Raro":24,"Lendário":2,"Único":0.2};
    if(level<=24) return {"Comum":1,"Incomum":5,"Raro":25,"Super Raro":45,"Lendário":22,"Único":2};
    if(level<=30) return {"Comum":0.2,"Incomum":2,"Raro":8,"Super Raro":32,"Lendário":50,"Único":8};
    return {"Comum":0.1,"Incomum":0.5,"Raro":3,"Super Raro":14,"Lendário":60,"Único":22};
  }

  function weightedPick(weighted){
    const total = weighted.reduce((s,x)=>s+x.weight,0);
    if(total<=0) return null;
    let r = Math.random()*total;
    for(const x of weighted){
      r -= x.weight;
      if(r<=0) return x.item;
    }
    return weighted.at(-1)?.item ?? null;
  }

  function history(){
    try{return JSON.parse(localStorage.getItem("adnd25-magic-history")||"[]")}catch{return []}
  }
  function saveHistory(entry){
    const list = history();
    list.unshift(entry);
    localStorage.setItem("adnd25-magic-history", JSON.stringify(list.slice(0,60)));
    renderHistory();
  }
  function recentIds(){ return new Set(history().slice(0,8).flatMap(h=>h.items.map(i=>i.id))); }

  function smartPick(opts={}){
    const level = Number(opts.level || 8);
    const recent = opts.avoidRecent ? recentIds() : new Set();

    let pool = ITEMS.filter(item => {
      if(!item.eligibleSmart || item.isProperty || !isReviewed(item)) return false;
      if(!opts.allowCursed && item.cursed) return false;
      if(!opts.allowUnique && item.unique) return false;
      if(opts.category && opts.category!=="all" && item.category!==opts.category) return false;
      if(opts.source && opts.source!=="all" && item.source!==opts.source) return false;
      if(opts.rarity && opts.rarity!=="auto" && item.rarity!==opts.rarity) return false;
      if(opts.purpose && opts.purpose!=="all" && !item.purpose.includes(opts.purpose)) return false;
      return true;
    });

    if(!pool.length) return null;

    const rw = rarityWeights(level);
    const weighted = pool.map(item => {
      let distance = 0;
      if(level < item.minLevel) distance = item.minLevel-level;
      else if(level > item.maxLevel) distance = level-item.maxLevel;

      let levelWeight = distance===0 ? 12 : Math.max(.15, 5/(distance+1));
      if(level < item.minLevel-6) levelWeight *= .15;
      if(level > item.maxLevel+10) levelWeight *= .35;

      let rarityWeight = opts.rarity && opts.rarity!=="auto" ? 10 : (rw[item.rarity] || .05);
      let recentWeight = recent.has(item.id) ? .08 : 1;
      let cursedWeight = item.cursed ? .35 : 1;
      return {item, weight: levelWeight * rarityWeight * recentWeight * cursedWeight};
    });

    return weightedPick(weighted);
  }

  function reasonFor(item, level){
    const inside = level>=item.minLevel && level<=item.maxLevel;
    const t = tier(level);
    const bits = [];
    bits.push(inside ? `o nível ${level} está dentro da faixa recomendada ${item.minLevel}–${item.maxLevel}` :
      level<item.minLevel ? `está um pouco acima do poder normal do nível ${level}, mas permaneceu elegível pelo filtro` :
      `continua útil acima da sua faixa principal ${item.minLevel}–${item.maxLevel}`);
    bits.push(`a raridade ${item.rarity} é compatível com a faixa ${t.roman} — ${t.name}`);
    if(item.purpose?.length) bits.push(`atua principalmente em ${item.purpose.map(p=>({combat:"combate",defense:"defesa",utility:"utilidade",magic:"magia",exploration:"exploração"}[p]||p)).join(", ")}`);
    return bits.join("; ") + ".";
  }

  function itemCardHTML(item, level){
    return `
      <div class="result-card">
        <div class="result-head">
          <div>
            <span class="eyebrow">${escapeHTML(item.category)}</span>
            <h3>${escapeHTML(item.name)}</h3>
            <div class="original-name">${escapeHTML(item.original)}</div>
          </div>
          <span class="badge badge-gold rarity-badge">${escapeHTML(item.rarity)}</span>
        </div>
        <div class="item-meta">
          <span class="meta-chip">Nível ${formatRange(item)}</span>
          <span class="meta-chip">${escapeHTML(item.source)}</span>
          <span class="meta-chip">${escapeHTML(item.status||"Catalogado")}</span>
          ${item.cursed?'<span class="meta-chip">Amaldiçoado</span>':''}
          ${item.unique?'<span class="meta-chip">Único</span>':''}
        </div>
        ${effectSourceHTML(item)}
        <div class="effect-box system-effect-box">
          <strong>Efeito AD&D 2.5e</strong>
          <p>${escapeHTML(displayEffect(item))}</p>
        </div>
        <div class="effect-box">
          <strong>Ativação / usos</strong>
          <p>${escapeHTML(item.activation)} ${escapeHTML(item.uses)}</p>
        </div>
        <div class="why-box"><strong>Por que saiu:</strong> ${escapeHTML(reasonFor(item,level))}</div>
        <div class="result-actions">
          <button class="secondary-button" data-open-item="${item.id}">Ver ficha completa</button>
        </div>
      </div>`;
  }

  function currentSmartOptions(){
    return {
      level:Number($("#levelRange").value),
      category:$("#categorySelect").value,
      rarity:$("#raritySelect").value,
      purpose:$("#purposeSelect").value,
      source:$("#sourceSelect").value,
      allowCursed:$("#allowCursed").checked,
      allowUnique:$("#allowUnique").checked,
      avoidRecent:$("#avoidRecent").checked
    };
  }

  function rollSmart(){
    const opts = currentSmartOptions();
    const item = smartPick(opts);
    if(!item){
      $("#smartResult").className="panel result-panel empty-state";
      $("#smartResult").innerHTML='<div class="empty-rune">∅</div><h3>Nenhum item encontrado</h3><p>Afrouxe algum filtro para ampliar o catálogo elegível.</p>';
      return;
    }
    $("#smartResult").className="panel result-panel";
    $("#smartResult").innerHTML=itemCardHTML(item,opts.level);
    saveHistory({type:"Nível",label:`Nível ${opts.level}`,at:Date.now(),items:[item]});
  }

  function openItem(id){
    const item = ITEMS.find(i=>i.id===id);
    if(!item) return;
    $("#dialogContent").innerHTML=`
      <div class="dialog-body">
        <span class="eyebrow">${escapeHTML(item.category)} • ${escapeHTML(item.rarity)}</span>
        <h2>${escapeHTML(item.name)}</h2>
        <div class="original-name">${escapeHTML(item.original)}</div>
        <div class="item-meta">
          <span class="meta-chip">Nível ${formatRange(item)}</span>
          <span class="meta-chip">${escapeHTML(item.source)} • p. ${escapeHTML(item.page)}</span>
          <span class="meta-chip">${escapeHTML(item.status||"Catalogado")}</span>
          ${item.cursed?'<span class="meta-chip">Amaldiçoado</span>':''}
          ${item.unique?'<span class="meta-chip">Único</span>':''}
        </div>
        ${effectSourceHTML(item)}
        <div class="dialog-section system-effect-section"><h4>Efeito AD&D 2.5e</h4><p>${escapeHTML(displayEffect(item))}</p></div>
        <div class="dialog-section"><h4>Ativação</h4><p>${escapeHTML(item.activation)}</p></div>
        <div class="dialog-section"><h4>Usos / cargas</h4><p>${escapeHTML(item.uses)}</p></div>
        <div class="dialog-section"><h4>Critério de conversão</h4><p>${escapeHTML(item.conversion)}</p></div>
        <div class="dialog-section"><h4>Valor da fonte</h4><p>${escapeHTML(item.valueText||"—")}</p></div>
        ${item.variantsCount>1?`<div class="dialog-section"><h4>Variantes relacionadas</h4><p>${item.variantsCount} entradas equivalentes/relacionadas no banco: ${escapeHTML((item.variantSources||[]).join(" • "))}</p></div>`:""}
        ${!isReviewed(item)?`<div class="dialog-section"><h4>Estado editorial</h4><p>Esta entrada ainda não foi convertida e revisada manualmente. Ela permanece pesquisável para preservar a cobertura da fonte, mas está bloqueada no sorteio automático para evitar efeitos misturados, incompletos ou pertencentes a outro verbete.</p></div>`:""}
      </div>`;
    $("#itemDialog").showModal();
  }

  function initSelects(){
    $("#categorySelect").innerHTML = '<option value="all">Qualquer categoria</option>' + categories.map(c=>`<option>${escapeHTML(c)}</option>`).join("");
    $("#raritySelect").innerHTML = '<option value="auto">Automática pelo nível</option>' + RARITIES.map(r=>`<option>${r}</option>`).join("");
    $("#sourceSelect").innerHTML = '<option value="all">Todas as fontes</option>' + sources.map(s=>`<option>${escapeHTML(s)}</option>`).join("");
    $("#catalogRarity").innerHTML += RARITIES.map(r=>`<option>${r}</option>`).join("");
    $("#catalogCategory").innerHTML += categories.map(c=>`<option>${escapeHTML(c)}</option>`).join("");
  }

  function updateTier(){
    const level=Number($("#levelRange").value), t=tier(level);
    $("#levelValue").textContent=level;
    $("#tierLabel").textContent=`${t.roman} — ${t.name}`;
    $("#tierHint").textContent=t.hint;
    $("#rarityHint").textContent=t.rarity;
  }

  function switchView(view){
    $$(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${view}`));
    $$("#desktopNav [data-view], #mobileNav [data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
    $("#pageTitle").textContent=titles[view]||"Itens Mágicos";
    window.scrollTo({top:0,behavior:"smooth"});
  }

  function initNavigation(){
    $$("[data-view]").forEach(btn=>btn.addEventListener("click",()=>switchView(btn.dataset.view)));
  }

  function renderLetters(){
    $("#letterGrid").innerHTML = Object.entries(DATA.letters).map(([letter,info])=>`
      <button class="letter-button ${info.chance===0?'no-magic':''}" data-letter="${letter}">
        ${letter}<small>${info.chance?info.chance+'%':'—'}</small>
      </button>`).join("");
  }

  function rollDice(expr){
    const m=/^(\d+)d(\d+)$/.exec(expr||"");
    if(!m) return 0;
    const [_,n,s]=m;
    let total=0; for(let i=0;i<Number(n);i++) total += d(Number(s));
    return total;
  }

  function pickByCategory(cat, level=12, used=new Set()){
    let pool = ITEMS.filter(i=>i.eligibleSmart && isReviewed(i) && !i.isProperty && !i.cursed && !i.unique && !used.has(i.id));
    if(cat==="weaponOrArmor") pool=pool.filter(i=>["Armas","Armaduras e Escudos"].includes(i.category));
    else if(cat==="nonWeapon") pool=pool.filter(i=>i.category!=="Armas");
    else if(cat!=="all") pool=pool.filter(i=>i.category===cat);
    if(!pool.length) return null;
    const weighted = pool.map(item => {
      const dist = level<item.minLevel?item.minLevel-level:level>item.maxLevel?level-item.maxLevel:0;
      return {item,weight:dist===0?8:Math.max(.25,3/(dist+1))};
    });
    return weightedPick(weighted);
  }

  function showLetter(letter){
    const info=DATA.letters[letter];
    if(!info) return;
    $$(".letter-button").forEach(b=>b.classList.toggle("active",b.dataset.letter===letter));
    $("#letterTitle").textContent=`Tesouro ${letter}`;
    $("#letterTypeBadge").textContent=info.kind;
    const rollButton = info.chance ? `<button class="primary-button" data-roll-letter="${letter}">🎲 Rolar tesouro ${letter}</button>` : "";
    $("#letterDetails").className="letter-details";
    $("#letterDetails").innerHTML=`
      <div class="item-meta">
        <span class="meta-chip">${info.kind}</span>
        <span class="meta-chip">${info.chance}% de chance de item mágico</span>
      </div>
      <strong style="font-family:Georgia,serif">${escapeHTML(info.text)}</strong>
      <div class="chance-meter"><span style="width:${info.chance}%"></span></div>
      <p class="section-copy">Ao rolar esta letra, primeiro o site faz 1d100 contra ${info.chance}%. Se houver magia, executa a receita acima usando o catálogo expandido.</p>
      <div id="letterRollOutput"></div>
      ${rollButton}
    `;
  }

  function rollLetter(letter){
    const info=DATA.letters[letter], roll=d(100);
    const out=$("#letterRollOutput");
    if(!info || !out) return;
    if(roll>info.chance){
      out.innerHTML=`<div class="roll-strip">1d100 = <strong>${roll}</strong>. Era necessário ${info.chance} ou menos: <strong>nenhum item mágico</strong>.</div>`;
      saveHistory({type:"Letra",label:`Tesouro ${letter} — sem item (${roll}/${info.chance})`,at:Date.now(),items:[]});
      return;
    }
    const used=new Set(), results=[];
    const level=Math.max(1,Math.min(36,Number($("#letterLevel")?.value||8)));
    if(info.dice){
      const count=rollDice(info.dice);
      for(let i=0;i<count;i++){
        const item=pickByCategory(info.diceCategory,level,used);
        if(item){used.add(item.id);results.push(item)}
      }
    }else{
      for(const part of info.parts){
        for(let i=0;i<part.count;i++){
          const item=pickByCategory(part.category,level,used);
          if(item){used.add(item.id);results.push(item)}
        }
      }
    }
    out.innerHTML=`
      <div class="roll-strip">1d100 = <strong>${roll}</strong>. Sucesso contra ${info.chance}%.</div>
      <div class="recipe-list">
        ${results.length?results.map(i=>`<button class="recipe-row" data-open-item="${i.id}"><strong>${escapeHTML(i.name)}</strong><span>${escapeHTML(i.rarity)}</span></button>`).join(""):'<div class="roll-strip">A receita pediu categorias que ainda não possuem itens convertidos suficientes nesta versão.</div>'}
      </div>`;
    saveHistory({type:"Letra",label:`Tesouro ${letter} (${roll}/${info.chance})`,at:Date.now(),items:results});
  }

  function renderTable88(){
    $("#table88Body").innerHTML=DATA.table88.map(r=>`
      <tr><td>${String(r.min).padStart(2,"0")}${r.max!==r.min?"–"+String(r.max).padStart(2,"0"):""}</td><td>${escapeHTML(r.label)}</td><td>Tabela ${escapeHTML(r.table)}</td></tr>
    `).join("");
  }

  function renderRCMain(){
    if(!$("#rcMainBody")) return;
    $("#rcMainBody").innerHTML=(DATA.rcMain||[]).map(r=>`<tr><td>${String(r.min).padStart(2,"0")}${r.max!==r.min?"–"+String(r.max).padStart(2,"0"):""}</td><td>${escapeHTML(r.label)}</td></tr>`).join("");
  }

  function rollRCMain(){
    const roll=d(100), row=(DATA.rcMain||[]).find(r=>roll>=r.min&&roll<=r.max);
    if(!row) return;
    const level=Math.max(1,Math.min(36,Number($("#levelRange")?.value||8)));
    const cats=row.categories||[row.category];
    const pool=ITEMS.filter(i=>i.eligibleSmart&&isReviewed(i)&&!i.isProperty&&!i.cursed&&!i.unique&&cats.includes(i.category));
    const item=pool.length?weightedPick(pool.map(i=>{const dist=level<i.minLevel?i.minLevel-level:level>i.maxLevel?level-i.maxLevel:0;return {item:i,weight:dist===0?8:Math.max(.2,3/(dist+1))}})):null;
    $("#rcMainResult").innerHTML=`1d100 = <strong>${roll}</strong> → <strong>${escapeHTML(row.label)}</strong>${item?` → <button class="secondary-button" data-open-item="${item.id}">${escapeHTML(item.name)}</button>`:" → sem registro elegível"}`;
    if(item) saveHistory({type:"Tabela RC",label:`1d100 ${roll} — ${row.label}`,at:Date.now(),items:[item]});
  }

  function rollTable88(){
    const roll=d(100), row=DATA.table88.find(r=>roll>=r.min&&roll<=r.max);
    const level=Math.max(1,Math.min(36,Number($("#levelRange")?.value||8)));
    const pool=ITEMS.filter(i=>i.eligibleSmart&&isReviewed(i)&&!i.isProperty&&i.category===row.category&&!i.cursed&&!i.unique);
    const item=pool.length?weightedPick(pool.map(i=>{const dist=level<i.minLevel?i.minLevel-level:level>i.maxLevel?level-i.maxLevel:0;return {item:i,weight:dist===0?8:Math.max(.2,3/(dist+1))}})):null;
    $("#table88Result").innerHTML=`1d100 = <strong>${roll}</strong> → <strong>${escapeHTML(row.label)}</strong> → Tabela ${escapeHTML(row.table)}${item?` → <button class="secondary-button" data-open-item="${item.id}">${escapeHTML(item.name)}</button>`:" → categoria ainda sem item convertido nesta versão"}`;
    if(item) saveHistory({type:"Tabela 88",label:`1d100 ${roll} — ${row.label}`,at:Date.now(),items:[item]});
  }


  // ============================================================
  // OFICINA DO LIVRO DO MESTRE — Tabelas 88–110
  // ============================================================
  const DMG = DATA.dmgWorkshop;
  let dmgPendingMaster = null;
  let dmgCurrentCraftKey = "";

  function dmgRangeText(e){
    return e.min===e.max ? String(e.min) : `${e.min}–${e.max}`;
  }

  function dmgFindEntry(entries,roll){
    return (entries||[]).find(e=>roll>=e.min&&roll<=e.max);
  }

  function dmgFindSub(table,roll){
    return (table.subtables||[]).find(s=>roll>=s.min&&roll<=s.max);
  }

  function dmgEntryOptions(entries,selected="auto"){
    return `<option value="auto">🎲 Aleatório</option>`+(entries||[]).map((e,idx)=>
      `<option value="${idx}" ${String(idx)===String(selected)?"selected":""}>${escapeHTML(dmgRangeText(e))} — ${escapeHTML(e.name)}</option>`
    ).join("");
  }

  function dmgSubOptions(table,selected="auto"){
    return `<option value="auto">🎲 Aleatório — 1d${table.die}</option>`+(table.subtables||[]).map(s=>
      `<option value="${escapeHTML(s.id)}" ${s.id===selected?"selected":""}>Subtabela ${escapeHTML(s.id)} (${s.min}${s.max!==s.min?`–${s.max}`:""})</option>`
    ).join("");
  }

  function dmgInitWorkshop(){
    if(!DMG || !$("#dmgCategoryChoice")) return;
    $("#dmgCategoryChoice").innerHTML =
      `<option value="random">🎲 Tabela 88 — sortear a família com 1d100</option>`+
      DMG.table88.map(r=>`<option value="${escapeHTML(r.table)}">Tabela ${escapeHTML(r.table)} — ${escapeHTML(r.label)} (${String(r.min).padStart(2,"0")}${r.max!==r.min?`–${String(r.max).padStart(2,"0")}`:""} na Tabela 88)</option>`).join("");

    const preview=$("#dmgPreviewSelect");
    if(preview){
      preview.innerHTML=`<option value="88">Tabela 88 — Itens Mágicos</option>`+
        Object.entries(DMG.tables).map(([key,t])=>`<option value="${escapeHTML(key)}">Tabela ${escapeHTML(key)} — ${escapeHTML(t.label)}</option>`).join("");
    }

    dmgRenderManualControls();
    dmgRenderPreview88();
    dmgUpdateCraftMethodInfo();
  }

  function dmgRenderManualControls(){
    const box=$("#dmgManualControls");
    if(!box) return;
    const tableKey=$("#dmgCategoryChoice").value;
    if(tableKey==="random"){
      box.innerHTML=`<div class="dmg-auto-note"><strong>Todo o caminho está aleatório.</strong><span>A Tabela 88 definirá a categoria e cada tabela seguinte será rolada como no Livro do Mestre.</span></div>`;
      dmgRenderPreview88();
      return;
    }

    if(tableKey==="105–107"){
      box.innerHTML=`
        <div class="dmg-control-caption">Armaduras e Escudos • Tabelas 105–107</div>
        <div class="field-grid">
          <div class="field"><label>Tipo — Tabela 105</label><select id="dmgArmorTypeChoice">${dmgEntryOptions(DMG.tables["105"].entries)}</select></div>
          <div class="field"><label>Ajuste — Tabela 106</label><select id="dmgArmorAdjustChoice">${dmgEntryOptions(DMG.tables["106"].entries)}</select></div>
          <div class="field"><label>Se sair “Especial” — Tabela 107</label><select id="dmgArmorSpecialChoice">${dmgEntryOptions(DMG.tables["107"].entries)}</select></div>
        </div>`;
      dmgRenderPreview("105");
      return;
    }

    if(tableKey==="108–110"){
      const t108=DMG.tables["108"];
      const t110=DMG.tables["110"];
      box.innerHTML=`
        <div class="dmg-control-caption">Armas • Tabelas 108–110</div>
        <div class="field-grid">
          <div class="field"><label>Subtabela de tipo — Tabela 108</label><select id="dmgWeaponSubtableChoice">${dmgSubOptions(t108)}</select></div>
          <div class="field"><label>Tipo de arma — Tabela 108</label><select id="dmgWeaponTypeChoice"><option value="auto">🎲 Aleatório</option></select></div>
          <div class="field"><label>Ajuste mágico — Tabela 109</label><select id="dmgWeaponBonusChoice"><option value="auto">🎲 Aleatório</option></select></div>
          <div class="field"><label>Se sair “Especial” — subtabela da 110</label><select id="dmgWeaponSpecialSubChoice">${dmgSubOptions(t110)}</select></div>
          <div class="field"><label>Arma especial — Tabela 110</label><select id="dmgWeaponSpecialItemChoice"><option value="auto">🎲 Aleatório</option></select></div>
        </div>`;
      dmgUpdateWeaponControls();
      dmgRenderPreview("108");
      return;
    }

    const table=DMG.tables[tableKey];
    if(!table){box.innerHTML="";return}
    if(table.subtables){
      box.innerHTML=`
        <div class="dmg-control-caption">Tabela ${escapeHTML(tableKey)} • ${escapeHTML(table.label)}</div>
        <div class="field-grid">
          <div class="field"><label>Subtabela</label><select id="dmgSubtableChoice">${dmgSubOptions(table)}</select></div>
          <div class="field"><label>Item</label><select id="dmgItemChoice"><option value="auto">🎲 Aleatório</option></select></div>
        </div>`;
      dmgUpdateSimpleItemChoices();
    }else{
      box.innerHTML=`
        <div class="dmg-control-caption">Tabela ${escapeHTML(tableKey)} • ${escapeHTML(table.label)}</div>
        <div class="field"><label>Item da tabela</label><select id="dmgItemChoice">${dmgEntryOptions(table.entries)}</select></div>`;
    }
    dmgRenderPreview(tableKey);
  }

  function dmgUpdateSimpleItemChoices(){
    const tableKey=$("#dmgCategoryChoice")?.value;
    const table=DMG.tables[tableKey];
    const sel=$("#dmgSubtableChoice");
    const itemSel=$("#dmgItemChoice");
    if(!table?.subtables||!sel||!itemSel) return;
    const sub=table.subtables.find(s=>s.id===sel.value);
    if(!sub){
      itemSel.innerHTML=`<option value="auto">🎲 Aleatório — depende da subtabela</option>`;
      itemSel.disabled=true;
      dmgRenderPreview(tableKey);
    }else{
      itemSel.disabled=false;
      itemSel.innerHTML=dmgEntryOptions(sub.entries);
      dmgRenderPreview(tableKey,sub.id);
    }
  }

  function dmgUpdateWeaponControls(){
    const t108=DMG.tables["108"], t110=DMG.tables["110"];
    const subSel=$("#dmgWeaponSubtableChoice"), typeSel=$("#dmgWeaponTypeChoice");
    if(subSel&&typeSel){
      const sub=t108.subtables.find(s=>s.id===subSel.value);
      if(sub){
        typeSel.disabled=false;
        typeSel.innerHTML=dmgEntryOptions(sub.entries);
      }else{
        typeSel.disabled=true;
        typeSel.innerHTML=`<option value="auto">🎲 Aleatório — depende da subtabela</option>`;
      }
    }

    const specialSubSel=$("#dmgWeaponSpecialSubChoice"), specialItemSel=$("#dmgWeaponSpecialItemChoice");
    if(specialSubSel&&specialItemSel){
      const sub=t110.subtables.find(s=>s.id===specialSubSel.value);
      if(sub){
        specialItemSel.disabled=false;
        specialItemSel.innerHTML=dmgEntryOptions(sub.entries);
      }else{
        specialItemSel.disabled=true;
        specialItemSel.innerHTML=`<option value="auto">🎲 Aleatório — depende da subtabela</option>`;
      }
    }

    const bonusSel=$("#dmgWeaponBonusChoice");
    if(bonusSel){
      const selectedSub=t108.subtables.find(s=>s.id===subSel?.value);
      const typeIndex=typeSel?.value!=="auto" ? Number(typeSel?.value) : NaN;
      const typeEntry=selectedSub && Number.isInteger(typeIndex) ? selectedSub.entries[typeIndex] : null;
      if(!typeEntry || typeEntry.name==="Especial"){
        bonusSel.disabled=true;
        bonusSel.innerHTML=`<option value="auto">🎲 Aleatório — depende do tipo de arma</option>`;
      }else{
        bonusSel.disabled=false;
        const col=/\bespada\b/i.test(typeEntry.name) ? "espada" : "outras";
        bonusSel.innerHTML=dmgEntryOptions(DMG.tables["109"].columns[col]);
      }
    }
  }

  function dmgRenderPreview88(){
    if(!$("#dmgTablePreview")) return;
    if($("#dmgPreviewSelect")) $("#dmgPreviewSelect").value="88";
    $("#dmgPreviewTitle").textContent="Tabela 88 — Itens Mágicos";
    $("#dmgPreviewPage").textContent="p. 183";
    $("#dmgTablePreview").innerHTML=`
      <div class="table-wrap"><table class="data-table dmg-mini-table">
        <thead><tr><th>1d100</th><th>Categoria</th><th>Próxima tabela</th></tr></thead>
        <tbody>${DMG.table88.map(r=>`<tr><td>${String(r.min).padStart(2,"0")}${r.max!==r.min?`–${String(r.max).padStart(2,"0")}`:""}</td><td>${escapeHTML(r.label)}</td><td>${escapeHTML(r.table)}</td></tr>`).join("")}</tbody>
      </table></div>`;
  }

  function dmgRenderPreview(tableKey,subId=null){
    const table=DMG.tables[tableKey];
    if($("#dmgPreviewSelect") && [...$("#dmgPreviewSelect").options].some(o=>o.value===String(tableKey))) $("#dmgPreviewSelect").value=String(tableKey);
    if(!table){dmgRenderPreview88();return}
    $("#dmgPreviewTitle").textContent=`Tabela ${tableKey} — ${table.label}`;
    $("#dmgPreviewPage").textContent=`p. ${table.page}`;

    if(table.columns){
      $("#dmgTablePreview").innerHTML=Object.entries(table.columns).map(([k,entries])=>`
        <div class="dmg-subtable-preview"><h3>${k==="espada"?"Espadas":"Outras armas"}</h3>${dmgEntriesTable(entries,"1d20")}</div>`).join("");
      return;
    }

    if(table.subtables){
      const subs=subId ? table.subtables.filter(s=>s.id===subId) : table.subtables;
      $("#dmgTablePreview").innerHTML=subs.map(s=>`
        <div class="dmg-subtable-preview">
          <h3>Subtabela ${escapeHTML(s.id)} <span>1d${table.die}: ${s.min}${s.max!==s.min?`–${s.max}`:""}</span></h3>
          ${dmgEntriesTable(s.entries,`1d${s.die}`)}
        </div>`).join("");
    }else{
      $("#dmgTablePreview").innerHTML=dmgEntriesTable(table.entries,`1d${table.die}`);
    }
  }

  function dmgEntriesTable(entries,dieLabel){
    const hasXP=(entries||[]).some(e=>e.xp!=null);
    return `<div class="table-wrap"><table class="data-table dmg-mini-table"><thead><tr><th>${escapeHTML(dieLabel)}</th><th>Resultado</th>${hasXP?`<th>Valor em XP</th>`:""}</tr></thead>
      <tbody>${entries.map(e=>`<tr><td>${escapeHTML(dmgRangeText(e))}</td><td>${escapeHTML(e.name)}</td>${hasXP?`<td>${escapeHTML(e.xp||"—")}</td>`:""}</tr>`).join("")}</tbody></table></div>`;
  }

  function dmgRollOrChooseEntry(entries,selectId,forceRandom,path,tableLabel,die=20){
    const sel=$(selectId);
    if(!forceRandom && sel && sel.value!=="auto" && !sel.disabled){
      const entry=entries[Number(sel.value)];
      path.push({table:tableLabel,roll:"Escolha",detail:entry.name,manual:true});
      return entry;
    }
    const roll=d(die), entry=dmgFindEntry(entries,roll);
    path.push({table:tableLabel,roll:`1d${die} = ${roll}`,detail:entry?.name||"—"});
    return entry;
  }

  function dmgChooseSub(table,selectId,forceRandom,path,tableLabel){
    const sel=$(selectId);
    if(!forceRandom && sel && sel.value!=="auto"){
      const sub=table.subtables.find(s=>s.id===sel.value);
      path.push({table:tableLabel,roll:"Escolha",detail:`Subtabela ${sub.id}`,manual:true});
      return sub;
    }
    const roll=d(table.die), sub=dmgFindSub(table,roll);
    path.push({table:tableLabel,roll:`1d${table.die} = ${roll}`,detail:`Subtabela ${sub.id}`});
    return sub;
  }

  function dmgGenerate(forceRandom=false){
    if(!DMG) return;
    dmgPendingMaster=null;
    $("#dmgFinalResult").innerHTML="";
    $("#dmgCraftingPanel")?.classList.add("hidden");

    const path=[];
    const stopAt=forceRandom?"item":$("#dmgStopAt").value;
    let row=null;
    const selected=$("#dmgCategoryChoice").value;

    if(forceRandom || selected==="random"){
      const roll=d(100);
      row=DMG.table88.find(r=>roll>=r.min&&roll<=r.max);
      path.push({table:"Tabela 88",roll:`1d100 = ${roll}`,detail:row.label});
    }else{
      row=DMG.table88.find(r=>r.table===selected);
      path.push({table:"Tabela 88",roll:"Escolha",detail:row.label,manual:true});
    }

    if(stopAt==="category"){
      dmgRenderRoute(path);
      dmgRenderPreview88();
      dmgShowPartial(`Categoria definida: ${row.label}`,`O processo parou na Tabela 88. A próxima etapa seria a Tabela ${row.table}.`);
      return;
    }

    if(row.table==="105–107"){
      dmgGenerateArmor(row,path,forceRandom,stopAt);
      return;
    }
    if(row.table==="108–110"){
      dmgGenerateWeapon(row,path,forceRandom,stopAt);
      return;
    }

    const table=DMG.tables[row.table];
    if(table.subtables){
      const sub=dmgChooseSub(table,"#dmgSubtableChoice",forceRandom||selected==="random",path,`Tabela ${row.table}`);
      dmgRenderPreview(row.table,sub.id);
      if(stopAt==="subtable"){
        dmgRenderRoute(path);
        dmgShowPartial(`Subtabela ${sub.id} definida`,`${table.label}: agora faltaria rolar ou escolher o item em 1d${sub.die}.`);
        return;
      }
      const entry=dmgRollOrChooseEntry(sub.entries,"#dmgItemChoice",forceRandom||selected==="random",path,`Tabela ${row.table}${sub.id}`,sub.die);
      dmgHandleFinalEntry(entry,sub.entries,row,path,`Tabela ${row.table}${sub.id}`);
    }else{
      dmgRenderPreview(row.table);
      if(stopAt==="subtable"){
        path.push({table:`Tabela ${row.table}`,roll:"—",detail:table.label});
        dmgRenderRoute(path);
        dmgShowPartial(`Tabela ${row.table} definida`,`${table.label}: agora faltaria rolar ou escolher o resultado em 1d${table.die}.`);
        return;
      }
      const entry=dmgRollOrChooseEntry(table.entries,"#dmgItemChoice",forceRandom||selected==="random",path,`Tabela ${row.table}`,table.die);
      dmgHandleFinalEntry(entry,table.entries,row,path,`Tabela ${row.table}`);
    }
  }

  function dmgGenerateArmor(row,path,forceRandom,stopAt){
    const type=dmgRollOrChooseEntry(DMG.tables["105"].entries,"#dmgArmorTypeChoice",forceRandom,path,"Tabela 105",20);
    dmgRenderPreview("105");
    if(stopAt==="subtable"){
      dmgRenderRoute(path);
      dmgShowPartial(`Tipo definido: ${type.name}`,type.name==="Especial"?"A próxima etapa é a Tabela 107 — Armaduras Especiais.":"A próxima etapa é a Tabela 106 — Ajuste na Categoria de Armadura.");
      return;
    }

    if(type.name==="Especial"){
      const special=dmgRollOrChooseEntry(DMG.tables["107"].entries,"#dmgArmorSpecialChoice",forceRandom,path,"Tabela 107",20);
      dmgRenderPreview("107");
      dmgFinalize(special.name,row,path);
    }else{
      const adj=dmgRollOrChooseEntry(DMG.tables["106"].entries,"#dmgArmorAdjustChoice",forceRandom,path,"Tabela 106",20);
      dmgRenderPreview("106");
      dmgFinalize(`${type.name} ${adj.name}`,row,path,false);
    }
  }

  function dmgGenerateWeapon(row,path,forceRandom,stopAt){
    const t108=DMG.tables["108"];
    const sub=dmgChooseSub(t108,"#dmgWeaponSubtableChoice",forceRandom,path,"Tabela 108");
    dmgRenderPreview("108",sub.id);

    if(stopAt==="subtable"){
      dmgRenderRoute(path);
      dmgShowPartial(`Subtabela ${sub.id} definida`,`A próxima etapa é o 1d20 de tipo de arma da Tabela 108.`);
      return;
    }

    const type=dmgRollOrChooseEntry(sub.entries,"#dmgWeaponTypeChoice",forceRandom,path,`Tabela 108${sub.id}`,20);

    if(type.name==="Especial"){
      const t110=DMG.tables["110"];
      const spSub=dmgChooseSub(t110,"#dmgWeaponSpecialSubChoice",forceRandom,path,"Tabela 110");
      const special=dmgRollOrChooseEntry(spSub.entries,"#dmgWeaponSpecialItemChoice",forceRandom,path,`Tabela 110${spSub.id}`,20);
      dmgRenderPreview("110",spSub.id);
      dmgHandleFinalEntry(special,spSub.entries,row,path,`Tabela 110${spSub.id}`);
      return;
    }

    const col=/\bespada\b/i.test(type.name) ? "espada" : "outras";
    const bonusEntries=DMG.tables["109"].columns[col];
    const bonus=dmgRollOrChooseEntry(bonusEntries,"#dmgWeaponBonusChoice",forceRandom,path,`Tabela 109 — ${col==="espada"?"Espadas":"Outras armas"}`,20);
    dmgRenderPreview("109");
    dmgFinalize(`${type.name} ${bonus.name}`,row,path,false);
  }

  function dmgHandleFinalEntry(entry,currentEntries,row,path,tableLabel){
    if(!entry) return;
    if(entry.name==="Escolha do Mestre"){
      dmgRenderRoute(path);
      dmgPendingMaster={entries:currentEntries,row,path:[...path],tableLabel};
      const choices=currentEntries.filter(e=>e.name!=="Escolha do Mestre");
      $("#dmgFinalResult").innerHTML=`
        <div class="dmg-final-card master-choice-card">
          <span class="eyebrow">Resultado especial</span>
          <h3>Escolha do Mestre</h3>
          <p>A tabela não define um item. Escolha diretamente um dos resultados desta mesma tabela.</p>
          <div class="field"><label for="dmgMasterChoice">Item escolhido pelo Mestre</label>
            <select id="dmgMasterChoice">${choices.map((e,i)=>`<option value="${i}">${escapeHTML(e.name)}</option>`).join("")}</select>
          </div>
          <button id="dmgUseMasterChoice" class="primary-button">Usar esta escolha</button>
        </div>`;
      return;
    }
    dmgFinalize(entry.name,row,path);
  }

  function dmgUseMasterChoice(){
    if(!dmgPendingMaster) return;
    const choices=dmgPendingMaster.entries.filter(e=>e.name!=="Escolha do Mestre");
    const entry=choices[Number($("#dmgMasterChoice")?.value||0)];
    const path=[...dmgPendingMaster.path,{table:dmgPendingMaster.tableLabel,roll:"Escolha do Mestre",detail:entry.name,manual:true}];
    const row=dmgPendingMaster.row;
    dmgPendingMaster=null;
    dmgFinalize(entry.name,row,path);
  }

  function dmgNormalize(s){
    return String(s||"").toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu,"")
      .replace(/[–—−]/g,"-").replace(/\([^)]*\)/g," ").replace(/[^a-z0-9+ -]/g," ").replace(/\s+/g," ").trim();
  }

  function dmgFindCatalogItem(name,category){
    const source=DMG.source;
    let candidates=ITEMS.filter(i=>i.source===source && (!category || i.category===category));
    if(!candidates.length) candidates=ITEMS.filter(i=>i.source===source);
    const target=dmgNormalize(name);
    const stop=new Set(["de","da","do","das","dos","e","a","o","um","uma","item","magico","magica","anel","pocao","oleo","bastao","cajado","varinha"]);
    const toks=s=>dmgNormalize(s).split(" ").filter(x=>x.length>2&&!stop.has(x));
    const tt=toks(target);
    let best=null,bestScore=0;
    for(const c of candidates){
      const names=[c.name,c.original].filter(Boolean).map(dmgNormalize);
      for(const n of names){
        let score=0;
        if(n===target) score=100;
        else if(n.includes(target)||target.includes(n)) score=85;
        else{
          const ct=toks(n);
          const overlap=tt.filter(t=>ct.includes(t)).length;
          score=tt.length?60*(overlap/tt.length):0;
          if(overlap>=2) score+=10;
        }
        if(score>bestScore){bestScore=score;best=c}
      }
    }
    return bestScore>=42?best:null;
  }

  function dmgRenderRoute(path){
    $("#dmgRoute").innerHTML=path.map((s,idx)=>`
      <div class="dmg-route-step ${s.manual?"manual":""}">
        <div class="dmg-step-number">${idx+1}</div>
        <div><span>${escapeHTML(s.table)}</span><strong>${escapeHTML(s.roll)}</strong><p>${escapeHTML(s.detail)}</p></div>
      </div>`).join("");
  }

  function dmgShowPartial(title,text){
    $("#dmgFinalResult").innerHTML=`
      <div class="dmg-partial-card"><span class="eyebrow">Processo interrompido aqui</span><h3>${escapeHTML(title)}</h3><p>${escapeHTML(text)}</p></div>`;
  }

  function dmgFinalize(finalName,row,path,matchCatalog=true){
    dmgRenderRoute(path);
    const item=matchCatalog?dmgFindCatalogItem(finalName,row.category):null;
    const sourceLine=`Livro do Mestre • ${row.table.includes("–")?`Tabelas ${row.table}`:`Tabela ${row.table}`}`;
    $("#dmgFinalResult").innerHTML=`
      <div class="dmg-final-card">
        <div class="dmg-final-head">
          <div><span class="eyebrow">Resultado • AD&D 2E — Livro do Mestre</span><h3>${escapeHTML(finalName)}</h3></div>
          <span class="badge badge-gold">${escapeHTML(row.label)}</span>
        </div>
        <div class="dmg-source-line">${escapeHTML(sourceLine)}</div>
        ${item?`
          <div class="dmg-linked-item">
            <span>Correspondência encontrada no catálogo do próprio Livro do Mestre.</span>
            <button class="secondary-button" data-open-item="${escapeHTML(item.id)}">Ver ficha completa</button>
          </div>
          <div class="effect-box system-effect-box"><strong>Efeito AD&D 2.5e</strong><p>${escapeHTML(displayEffect(item))}</p></div>
        `:`
          <div class="dmg-linked-item muted">
            <span>Resultado gerado diretamente pela tabela clássica. Não há um verbete individual equivalente identificado no catálogo para abrir.</span>
          </div>`}
      </div>`;

    saveHistory({type:"Criar Item Mágico AD&D",label:`${row.label} — ${finalName}`,at:Date.now(),items:[item||{name:finalName}]});
  }

  function dmgShowCrafting(row,finalName){
    const panel=$("#dmgCraftingPanel");
    panel.classList.remove("hidden");
    const track=DMG.crafting.tracks.find(t=>t.category===row.category) || DMG.crafting.tracks.find(t=>t.category==="*");
    $("#dmgCraftingTrack").textContent=track.label;
    $("#dmgCraftingPage").textContent=`Livro do Mestre • p. ${track.page}`;
    $("#dmgCraftingTrackText").textContent=row.category==="Poções e Óleos"
      ?"O resultado segue a seção de Poções do capítulo de criação."
      :row.category==="Pergaminhos"
        ?"O resultado segue a seção de Pergaminhos do capítulo de criação."
        :"O resultado segue a seção Criação de Outros Itens Mágicos.";
    dmgCurrentCraftKey=`adnd25-dmg-craft:${dmgNormalize(finalName)}`;
    try{$("#dmgCraftingNotes").value=localStorage.getItem(dmgCurrentCraftKey)||""}catch{$("#dmgCraftingNotes").value=""}
    dmgUpdateCraftMethodInfo();
  }

  function dmgUpdateCraftMethodInfo(){
    if(!DMG?.crafting||!$("#dmgCraftingMethodInfo")) return;
    const method=DMG.crafting.methods.find(m=>m.id===$("#dmgCraftingMethod")?.value)||DMG.crafting.methods[0];
    $("#dmgCraftingMethodInfo").innerHTML=`<strong>${escapeHTML(method.label)}:</strong> ${escapeHTML(method.description)}`;
  }

  function dmgReset(){
    $("#dmgCategoryChoice").value="random";
    $("#dmgStopAt").value="item";
    $("#dmgRoute").innerHTML=`<div class="dmg-empty-route">Escolha uma categoria ou use <strong>100% aleatório</strong> para começar.</div>`;
    $("#dmgFinalResult").innerHTML="";
    $("#dmgCraftingPanel").classList.add("hidden");
    dmgPendingMaster=null;
    dmgRenderManualControls();
    dmgRenderPreview88();
  }


  // ============================================================
  // ITENS RULES CYCLOPEDIA — Capítulo 16
  // ============================================================
  const RCW = DATA.rcWorkshop;

  function rcRangeText(e){
    const show=n=>n===100?"00":String(n).padStart(2,"0");
    return e.min===e.max?show(e.min):`${show(e.min)}–${show(e.max)}`;
  }

  function rcD100(){ return d(100); }

  function rcFind(entries,roll){
    return (entries||[]).find(e=>roll>=e.min&&roll<=e.max);
  }

  function rcDice(expr){
    const m=/^(\d+)d(\d+)(?:\+(\d+))?$/.exec(String(expr||""));
    if(!m) return null;
    let total=0;
    for(let i=0;i<Number(m[1]);i++) total+=d(Number(m[2]));
    return total+Number(m[3]||0);
  }

  function rcOptions(entries,selected="auto"){
    return `<option value="auto">🎲 Aleatório</option>`+(entries||[]).map((e,i)=>
      `<option value="${i}" ${String(i)===String(selected)?"selected":""}>${escapeHTML(rcRangeText(e))} — ${escapeHTML(e.pt||e.name)}</option>`
    ).join("");
  }

  function rcGenericBonusOptions(){
    return `<option value="auto">🎲 Aleatório conforme a classe</option>`+
      [1,2,3,4,5].map(n=>`<option value="${n}">+${n}</option>`).join("");
  }

  function rcPowerChoice(entries,id,label){
    return `<div class="field"><label for="${id}">${label}</label><select id="${id}">${rcOptions(entries)}</select></div>`;
  }

  function rcInitWorkshop(){
    if(!RCW || !$("#rcCategoryChoice")) return;
    $("#rcCategoryChoice").innerHTML=
      `<option value="random">🎲 Tabela Principal — sortear tudo com 1d100</option>`+
      RCW.main.map((r,idx)=>`<option value="${escapeHTML(r.key)}">Subtabela ${idx+1} — ${escapeHTML(r.pt)} (${escapeHTML(rcRangeText(r))} na Tabela Principal)</option>`).join("");

    const preview=$("#rcPreviewSelect");
    if(preview){
      const opts=[
        ["main","Tabela Principal"],
        ["potions","Subtabela 1 — Poções"],
        ["scrolls","Subtabela 2 — Pergaminhos"],
        ["spellScroll","Pergaminhos de Feitiço"],
        ["wands","Subtabela 3 — Varinhas, Cajados e Bastões"],
        ["rings","Subtabela 4 — Anéis"],
        ["misc","Subtabela 5 — Itens Diversos"],
        ["armor","Subtabela 6 — Armaduras e Escudos"],
        ["missiles","Subtabela 7 — Armas de Projétil e Projéteis"],
        ["quickWeapons","Tabela Rápida de Geração de Armas"],
        ["swords","Subtabela 8 — Espadas"],
        ["additionalModifiers","Modificadores Adicionais de Arma"],
        ["miscWeapons","Subtabela 9 — Armas Diversas"]
      ];
      preview.innerHTML=opts.map(([v,l])=>`<option value="${v}">${l}</option>`).join("");
    }
    rcRenderControls();
    rcRenderPreview("main");
  }

  function rcRenderControls(){
    const box=$("#rcDetailControls");
    if(!box||!RCW) return;
    const key=$("#rcCategoryChoice").value;
    const weaponMode=$("#rcWeaponMode").value;
    const isWeapon=["missiles","swords","miscWeapons"].includes(key);

    if(key==="random"){
      box.innerHTML=`
        <div class="rc-auto-note">
          <strong>Toda a criação está aleatória.</strong>
          <span>1d100 define o tipo de item. Se for arma, o botão “Sortear entre TUDO” usa as subtabelas detalhadas 7–9.</span>
        </div>`;
      return;
    }

    if(isWeapon && weaponMode==="quick"){
      const qkey=key==="missiles"?"missiles":key==="swords"?"swords":"misc";
      box.innerHTML=`
        <div class="rc-control-caption">Tabela Rápida de Geração de Armas</div>
        <div class="field">
          <label for="rcQuickWeaponChoice">Resultado rápido</label>
          <select id="rcQuickWeaponChoice">${rcOptions(RCW.quickWeapons[qkey])}</select>
        </div>`;
      return;
    }

    if(["potions","rings","misc","wands"].includes(key)){
      const label={potions:"Subtabela 1 — Poções",rings:"Subtabela 4 — Anéis",misc:"Subtabela 5 — Itens Diversos",wands:"Subtabela 3 — Varinhas, Cajados e Bastões"}[key];
      box.innerHTML=`
        <div class="rc-control-caption">${label}</div>
        <div class="field">
          <label for="rcSimpleChoice">Resultado de 1d100</label>
          <select id="rcSimpleChoice">${rcOptions(RCW[key])}</select>
        </div>
        ${key==="wands"?`<p class="helper-text">Varinhas recebem 3d10 cargas; Cajados, 2d20; Bastões não usam cargas.</p>`:""}`;
      return;
    }

    if(key==="scrolls"){
      box.innerHTML=`
        <div class="rc-control-caption">Subtabela 2 — Pergaminhos</div>
        <div class="field">
          <label for="rcScrollChoice">Resultado de 1d100</label>
          <select id="rcScrollChoice">${rcOptions(RCW.scrolls)}</select>
        </div>
        <div class="rc-subcontrol-box">
          <span class="mini-label">Se o resultado for “Feitiços”</span>
          <div class="field-grid">
            <div class="field"><label for="rcSpellTypeChoice">Tipo de pergaminho</label><select id="rcSpellTypeChoice">${rcOptions(RCW.spellScroll.type)}</select></div>
            <div class="field"><label for="rcSpellCountChoice">Quantidade de feitiços</label><select id="rcSpellCountChoice">${rcOptions(RCW.spellScroll.count)}</select></div>
          </div>
          <p class="helper-text">O círculo de cada feitiço é rolado separadamente conforme o tipo Arcano, Clerical ou Druídico.</p>
        </div>`;
      return;
    }

    if(key==="armor"){
      box.innerHTML=`
        <div class="rc-control-caption">Subtabela 6 — Armaduras e Escudos</div>
        <div class="field-grid">
          <div class="field"><label for="rcArmorSizeChoice">Tamanho</label><select id="rcArmorSizeChoice">${rcOptions(RCW.armor.sizes)}</select></div>
          <div class="field"><label for="rcArmorTypeChoice">Tipo</label><select id="rcArmorTypeChoice">${rcOptions(RCW.armor.types)}</select></div>
          <div class="field"><label for="rcArmorBonusChoice">Bônus de CA</label><select id="rcArmorBonusChoice">${rcGenericBonusOptions()}</select></div>
          <div class="field"><label for="rcShieldBonusChoice">Bônus do escudo (se houver)</label><select id="rcShieldBonusChoice">${rcGenericBonusOptions()}</select></div>
          <div class="field"><label for="rcArmorPowerMode">Poder especial</label>
            <select id="rcArmorPowerMode">
              <option value="chance">🎲 Usar a chance original (+1=10% até +5=30%)</option>
              <option value="none">Nenhum poder especial</option>
              <option value="specific">Escolher um poder especial</option>
            </select>
          </div>
          <div class="field"><label for="rcArmorPowerChoice">Poder escolhido</label><select id="rcArmorPowerChoice">${rcOptions(RCW.armor.powers)}</select></div>
        </div>`;
      return;
    }

    if(key==="missiles"){
      box.innerHTML=`
        <div class="rc-control-caption">Subtabela 7 — Armas de Projétil e Projéteis</div>
        <div class="field-grid">
          <div class="field"><label for="rcMissileTypeChoice">Tipo</label><select id="rcMissileTypeChoice">${rcOptions(RCW.missiles.types)}</select></div>
          <div class="field"><label for="rcMissileBonusChoice">Bônus mágico</label><select id="rcMissileBonusChoice">${rcGenericBonusOptions()}</select></div>
          <div class="field"><label for="rcMissileRangeChoice">Multiplicador de alcance (classe D)</label>
            <select id="rcMissileRangeChoice">
              <option value="auto">🎲 Aleatório — 1d4 + bônus</option>
              <option value="1">1× (normal)</option>
              <option value="1.5">1,5× (+50%)</option>
              <option value="2">2× (+100%)</option>
            </select>
          </div>
          <div class="field"><label for="rcMissileExtraMode">Talento / modificador adicional</label>
            <select id="rcMissileExtraMode">
              <option value="chance">🎲 Usar a chance original</option>
              <option value="none">Nenhum</option>
              <option value="talent">Escolher talento</option>
              <option value="opponent">Escolher bônus contra oponente (arma classe D)</option>
            </select>
          </div>
          <div class="field"><label for="rcMissileTalentChoice">Talento de projétil</label><select id="rcMissileTalentChoice">${rcOptions(RCW.missiles.talents)}</select></div>
          <div class="field"><label for="rcMissileExtraBonus">Bônus extra</label>
            <select id="rcMissileExtraBonus">${[1,2,3,4,5].map(n=>`<option value="${n}">+${n}</option>`).join("")}</select>
          </div>
          <div class="field"><label for="rcMissileOpponent">Oponente</label><select id="rcMissileOpponent">${rcOptions(RCW.additionalModifiers.opponents)}</select></div>
        </div>`;
      return;
    }

    if(key==="swords"){
      box.innerHTML=`
        <div class="rc-control-caption">Subtabela 8 — Espadas</div>
        <div class="field-grid">
          <div class="field"><label for="rcSwordTypeChoice">Tipo de espada</label><select id="rcSwordTypeChoice">${rcOptions(RCW.swords.types)}</select></div>
          <div class="field"><label for="rcSwordBonusChoice">Bônus mágico</label><select id="rcSwordBonusChoice">${rcGenericBonusOptions()}</select></div>
          <div class="field"><label for="rcSwordExtraMode">Modificador adicional</label>
            <select id="rcSwordExtraMode">
              <option value="chance">🎲 Usar a chance original</option>
              <option value="none">Nenhum</option>
              <option value="opponent">Escolher bônus contra oponente</option>
              <option value="talent">Escolher talento</option>
            </select>
          </div>
          <div class="field"><label for="rcSwordExtraBonus">Bônus extra contra oponente</label><select id="rcSwordExtraBonus">${[1,2,3,4,5].map(n=>`<option value="${n}">+${n}</option>`).join("")}</select></div>
          <div class="field"><label for="rcSwordOpponent">Oponente</label><select id="rcSwordOpponent">${rcOptions(RCW.additionalModifiers.opponents)}</select></div>
          <div class="field"><label for="rcSwordTalent">Talento</label><select id="rcSwordTalent">${rcOptions(RCW.additionalModifiers.talents)}</select></div>
          <div class="field"><label for="rcSwordIntelligence">Inteligência da espada</label><select id="rcSwordIntelligence">${rcOptions(RCW.swords.intelligence)}</select></div>
          <div class="field"><label for="rcSwordPrimary">Primeiro poder primário (se houver)</label><select id="rcSwordPrimary">${rcOptions(RCW.swords.primary)}</select></div>
          <div class="field"><label for="rcSwordExtraordinary">Primeiro poder extraordinário (se houver)</label><select id="rcSwordExtraordinary">${rcOptions(RCW.swords.extraordinary)}</select></div>
        </div>`;
      return;
    }

    if(key==="miscWeapons"){
      box.innerHTML=`
        <div class="rc-control-caption">Subtabela 9 — Armas Diversas</div>
        <div class="field-grid">
          <div class="field"><label for="rcMiscWeaponType">Tipo de arma</label><select id="rcMiscWeaponType">${rcOptions(RCW.miscWeapons.types)}</select></div>
          <div class="field"><label for="rcMiscWeaponBonus">Bônus mágico</label><select id="rcMiscWeaponBonus">${rcGenericBonusOptions()}</select></div>
          <div class="field"><label for="rcMiscExtraMode">Modificador adicional</label>
            <select id="rcMiscExtraMode">
              <option value="chance">🎲 Usar a chance original</option>
              <option value="none">Nenhum</option>
              <option value="opponent">Escolher bônus contra oponente</option>
              <option value="talent">Escolher talento</option>
            </select>
          </div>
          <div class="field"><label for="rcMiscExtraBonus">Bônus extra</label><select id="rcMiscExtraBonus">${[1,2,3,4,5].map(n=>`<option value="${n}">+${n}</option>`).join("")}</select></div>
          <div class="field"><label for="rcMiscOpponent">Oponente</label><select id="rcMiscOpponent">${rcOptions(RCW.additionalModifiers.opponents)}</select></div>
          <div class="field"><label for="rcMiscTalent">Talento</label><select id="rcMiscTalent">${rcOptions(RCW.additionalModifiers.talents)}</select></div>
        </div>`;
    }
  }

  function rcChoose(entries,selectId,forceRandom,path,label){
    const sel=$(selectId);
    if(!forceRandom && sel && sel.value!=="auto"){
      const e=entries[Number(sel.value)];
      path.push({table:label,roll:"Escolha",detail:e.pt||e.name,manual:true});
      return e;
    }
    const roll=rcD100(),e=rcFind(entries,roll);
    path.push({table:label,roll:`1d100 = ${roll===100?"00":String(roll).padStart(2,"0")}`,detail:e?.pt||e?.name||"—"});
    return e;
  }

  function rcManualBonus(value,baseTable){
    if(value==="auto") return null;
    const n=Number(value);
    const chance={1:40,2:30,3:20,4:15,5:10}[n]||10;
    const from=(baseTable||[]).find(e=>e.value===n);
    return from||{name:`+${n}`,pt:`+${n}`,value:n,addChance:chance,talentChance:chance,chance};
  }

  function rcChooseBonus(table,selectId,forceRandom,path,label){
    const sel=$(selectId);
    if(!forceRandom && sel && sel.value!=="auto"){
      const manual=rcManualBonus(sel.value,table);
      path.push({table:label,roll:"Escolha",detail:manual.pt,manual:true});
      return manual;
    }
    const roll=rcD100(),e=rcFind(table,roll);
    path.push({table:label,roll:`1d100 = ${roll===100?"00":String(roll).padStart(2,"0")}`,detail:e.pt});
    return e;
  }

  function rcFindCatalog(name,rcKey=null){
    if(!name) return null;
    const source=RCW.source;
    const norm=s=>String(s||"").toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu,"").replace(/[()]/g," ").replace(/[^a-z0-9+ ]/g," ").replace(/\s+/g," ").trim();
    let target=norm(name);
    if(/^protecao \+[1-4]$/.test(target)) target=norm("Proteção +1, +2, +3 ou +4");
    const allowed={
      potions:["Poções e Óleos"],
      scrolls:["Pergaminhos"],
      wands:["Varinhas","Cajados","Bastões"],
      rings:["Anéis"],
      armor:["Armaduras e Escudos"],
      missiles:["Armas"],
      swords:["Armas"],
      miscWeapons:["Armas"]
    }[rcKey]||null;
    let pool=ITEMS.filter(i=>i.source===source);
    if(allowed){
      const scoped=pool.filter(i=>allowed.includes(i.category));
      if(scoped.length) pool=scoped;
    }
    let best=null,bestScore=0;
    const stop=new Set(["de","da","do","das","dos","e","ou","um","uma","com","contra"]);
    const toks=s=>norm(s).split(" ").filter(x=>x.length>2&&!stop.has(x));
    const tt=toks(target);
    for(const item of pool){
      for(const cand of [item.name,item.original]){
        const n=norm(cand);
        let score=0;
        if(n===target) score=100;
        else if(n.includes(target)||target.includes(n)) score=82;
        else{
          const ct=toks(n);
          const overlap=tt.filter(t=>ct.includes(t)).length;
          score=tt.length?60*(overlap/tt.length):0;
          if(overlap>=2) score+=12;
        }
        if(score>bestScore){best=item;bestScore=score}
      }
    }
    return bestScore>=48?best:null;
  }

  function rcRouteHTML(path){
    $("#rcRoute").innerHTML=path.map((s,i)=>`
      <div class="rc-route-step ${s.manual?"manual":""}">
        <div class="rc-step-number">${i+1}</div>
        <div><span>${escapeHTML(s.table)}</span><strong>${escapeHTML(s.roll)}</strong><p>${escapeHTML(s.detail)}</p></div>
      </div>`).join("");
  }

  function rcEffectCards(names,rcKey=null){
    const seen=new Set(),cards=[];
    for(const n of names||[]){
      const item=rcFindCatalog(n,rcKey);
      if(!item||seen.has(item.id)) continue;
      seen.add(item.id);
      cards.push(`
        <div class="rc-effect-card">
          <div class="rc-effect-head"><div><span class="mini-label">Efeito AD&D 2.5e</span><strong>${escapeHTML(item.name)}</strong></div><button class="secondary-button" data-open-item="${escapeHTML(item.id)}">Ficha completa</button></div>
          <p>${escapeHTML(displayEffect(item))}</p>
        </div>`);
    }
    return cards.join("");
  }

  function rcBasicWeaponText(title,bonus,extraText=""){
    return `<div class="rc-rule-box"><strong>Regra AD&D 2.5e</strong><p>${escapeHTML(title)}${bonus?`: bônus mágico ${bonus.pt} nas jogadas de ataque e no dano (reduz o THAC0 efetivo pelo mesmo valor)`:``}.${extraText?` ${escapeHTML(extraText)}`:""}</p></div>`;
  }

  function rcFinalize(row,path,title,original,details=[],linkNames=[],ruleHTML=""){
    rcRouteHTML(path);
    const effects=rcEffectCards(linkNames,row.key);
    $("#rcFinalResult").innerHTML=`
      <div class="rc-final-card">
        <div class="rc-final-head">
          <div><span class="eyebrow">Resultado • Rules Cyclopedia — Capítulo 16</span><h3>${escapeHTML(title)}</h3>${original&&original!==title?`<em>${escapeHTML(original)}</em>`:""}<div class="rc-source-line">D&D — Enciclopédia de Regras • Capítulo 16</div></div>
          <span class="badge badge-gold">${escapeHTML(row.pt)}</span>
        </div>
        ${details.length?`<div class="rc-detail-list">${details.map(d=>`<div><span>${escapeHTML(d.label)}</span><strong>${escapeHTML(d.value)}</strong></div>`).join("")}</div>`:""}
        ${ruleHTML}
        ${effects||`<div class="rc-no-effect">O resultado foi montado pelas tabelas de geração. Não há um verbete individual adicional para abrir neste componente.</div>`}
      </div>`;
    const histItem=rcFindCatalog(linkNames?.[0],row.key)||{name:title};
    saveHistory({type:"Itens Rules Cyclopedia",label:`${row.pt} — ${title}`,at:Date.now(),items:[histItem]});
  }

  function rcGenerate(forceAll=false){
    if(!RCW) return;
    const path=[];
    let row;
    const chosen=$("#rcCategoryChoice").value;
    if(forceAll||chosen==="random"){
      const roll=rcD100();
      row=rcFind(RCW.main,roll);
      path.push({table:"Tabela Principal",roll:`1d100 = ${roll===100?"00":String(roll).padStart(2,"0")}`,detail:row.pt});
    }else{
      row=RCW.main.find(r=>r.key===chosen);
      path.push({table:"Tabela Principal",roll:"Escolha",detail:row.pt,manual:true});
    }

    const useQuick=!forceAll && ["missiles","swords","miscWeapons"].includes(row.key) && $("#rcWeaponMode").value==="quick";
    if(useQuick){
      const qkey=row.key==="missiles"?"missiles":row.key==="swords"?"swords":"misc";
      const e=rcChoose(RCW.quickWeapons[qkey],"#rcQuickWeaponChoice",false,path,"Tabela Rápida de Geração de Armas");
      const bonusMatch=/\+([1-5])/.exec(e.pt);
      const bonus=bonusMatch?{pt:`+${bonusMatch[1]}`,value:Number(bonusMatch[1])}:null;
      rcFinalize(row,path,e.pt,e.name,[
        {label:"Método",value:"Tabela rápida"},
        ...(bonus?[{label:"Bônus mágico",value:bonus.pt}]:[])
      ],[],rcBasicWeaponText(e.pt,bonus));
      return;
    }

    if(row.key==="potions"||row.key==="rings"||row.key==="misc"){
      const table=RCW[row.key];
      const e=rcChoose(table,"#rcSimpleChoice",forceAll||chosen==="random",path,`Subtabela ${row.key==="potions"?"1":row.key==="rings"?"4":"5"}`);
      rcFinalize(row,path,e.pt,e.name,[],[e.pt]);
      return;
    }

    if(row.key==="wands"){
      const e=rcChoose(RCW.wands,"#rcSimpleChoice",forceAll||chosen==="random",path,"Subtabela 3");
      const details=[];
      if(e.kind==="wand"){
        const charges=rcDice("3d10");
        path.push({table:"Cargas",roll:"3d10",detail:`${charges} cargas`});
        details.push({label:"Cargas",value:String(charges)});
      }else if(e.kind==="staff"){
        const charges=rcDice("2d20");
        path.push({table:"Cargas",roll:"2d20",detail:`${charges} cargas`});
        details.push({label:"Cargas",value:String(charges)});
      }else details.push({label:"Cargas",value:"Bastões não usam cargas"});
      rcFinalize(row,path,e.pt,e.name,details,[e.pt]);
      return;
    }

    if(row.key==="scrolls"){
      const e=rcChoose(RCW.scrolls,"#rcScrollChoice",forceAll||chosen==="random",path,"Subtabela 2");
      if(!e.spell){
        rcFinalize(row,path,e.pt,e.name,[],[e.pt]);
        return;
      }
      const type=rcChoose(RCW.spellScroll.type,"#rcSpellTypeChoice",forceAll||chosen==="random",path,"Pergaminho de Feitiço — Tipo");
      const count=rcChoose(RCW.spellScroll.count,"#rcSpellCountChoice",forceAll||chosen==="random",path,"Pergaminho de Feitiço — Quantidade");
      const levels=[];
      const levelTable=type.name==="Magical"?RCW.spellScroll.magicUserLevels:RCW.spellScroll.clericDruidLevels;
      for(let i=0;i<count.value;i++){
        const roll=rcD100(),le=rcFind(levelTable,roll);
        levels.push(le.value);
        path.push({table:`Círculo do Feitiço ${i+1}`,roll:`1d100 = ${roll===100?"00":String(roll).padStart(2,"0")}`,detail:`${le.value}º ciclo`});
      }
      rcFinalize(row,path,`Pergaminho de Feitiços — ${type.pt}`,e.name,[
        {label:"Tipo",value:type.pt},{label:"Quantidade",value:String(count.value)},{label:"Ciclos",value:levels.map(n=>`${n}º`).join(", ")}
      ],["Feitiços"]);
      return;
    }

    if(row.key==="armor"){
      rcGenerateArmor(row,path,forceAll||chosen==="random");
      return;
    }
    if(row.key==="missiles"){
      rcGenerateMissile(row,path,forceAll||chosen==="random");
      return;
    }
    if(row.key==="swords"){
      rcGenerateSword(row,path,forceAll||chosen==="random");
      return;
    }
    if(row.key==="miscWeapons"){
      rcGenerateMiscWeapon(row,path,forceAll||chosen==="random");
    }
  }

  function rcGenerateArmor(row,path,forceRandom){
    const size=rcChoose(RCW.armor.sizes,"#rcArmorSizeChoice",forceRandom,path,"Subtabela 6 — Tamanho");
    const type=rcChoose(RCW.armor.types,"#rcArmorTypeChoice",forceRandom,path,"Subtabela 6 — Tipo");
    const modTable=RCW.armor.modifiers[type.modClass];
    const bonus=rcChooseBonus(modTable,"#rcArmorBonusChoice",forceRandom,path,"Modificador de CA");
    let shieldBonus=null;
    if(type.withShield){
      shieldBonus=rcChooseBonus(RCW.armor.modifiers.shield,"#rcShieldBonusChoice",forceRandom,path,"Modificador do Escudo");
    }

    let power=null;
    const mode=forceRandom?"chance":($("#rcArmorPowerMode")?.value||"chance");
    if(mode==="specific"){
      power=rcChoose(RCW.armor.powers,"#rcArmorPowerChoice",false,path,"Poder Especial");
    }else if(mode==="chance"){
      const roll=rcD100();
      const success=roll<=bonus.chance;
      path.push({table:"Chance de Poder Especial",roll:`1d100 = ${roll===100?"00":String(roll).padStart(2,"0")} vs ${bonus.chance}%`,detail:success?"Poder especial":"Sem poder especial"});
      if(success){
        const pRoll=rcD100();power=rcFind(RCW.armor.powers,pRoll);
        path.push({table:"Poder Especial",roll:`1d100 = ${pRoll===100?"00":String(pRoll).padStart(2,"0")}`,detail:power.pt});
      }
    }else path.push({table:"Poder Especial",roll:"Escolha",detail:"Nenhum",manual:true});

    const title=`${type.pt} ${bonus.pt}${shieldBonus?` / Escudo ${shieldBonus.pt}`:""}${power?` — ${power.pt}`:""}`;
    const caText=`${type.pt}: o bônus mágico ${bonus.pt} melhora a CA descendente em ${bonus.value}.${shieldBonus?` O escudo melhora a CA em mais ${shieldBonus.value}.`:""}`;
    rcFinalize(row,path,title,type.name,[
      {label:"Tamanho",value:size.pt},{label:"Bônus principal",value:bonus.pt},
      ...(shieldBonus?[{label:"Bônus do escudo",value:shieldBonus.pt}]:[]),
      {label:"Poder especial",value:power?.pt||"Nenhum"}
    ],power?[power.pt]:[],`<div class="rc-rule-box"><strong>Regra AD&D 2.5e</strong><p>${escapeHTML(caText)}</p></div>`);
  }

  function rcResolveAdditional(kind,mode,baseBonus,path,ids,forceRandom=false){
    const modifierTable=kind==="sword"?RCW.additionalModifiers.swords:RCW.additionalModifiers.misc;
    const talentTable=kind==="missile"?RCW.missiles.talents:RCW.additionalModifiers.talents;
    const out={modifier:null,opponent:null,talent:null,text:""};

    if(forceRandom||mode==="chance"){
      const chance=baseBonus.talentChance??baseBonus.addChance??0;
      const roll=rcD100(),success=roll<=chance;
      path.push({table:"Chance de Modificador/Talento",roll:`1d100 = ${roll===100?"00":String(roll).padStart(2,"0")} vs ${chance}%`,detail:success?"Possui propriedade adicional":"Sem propriedade adicional"});
      if(!success) return out;

      if(kind==="missile"){
        const tr=rcD100();out.talent=rcFind(RCW.missiles.talents,tr);
        path.push({table:"Talento de Projétil",roll:`1d100 = ${tr===100?"00":String(tr).padStart(2,"0")}`,detail:out.talent.pt});
        out.text=`Talento: ${out.talent.pt}.`;
        return out;
      }

      if(kind==="misc" && baseBonus.directTalent){
        const tr=rcD100();out.talent=rcFind(RCW.additionalModifiers.talents,tr);
        path.push({table:"Talento",roll:`1d100 = ${tr===100?"00":String(tr).padStart(2,"0")}`,detail:out.talent.pt});
        out.text=`Talento: ${out.talent.pt}.`;
        return out;
      }

      const mr=rcD100();out.modifier=rcFind(modifierTable,mr);
      path.push({table:"Modificador Adicional",roll:`1d100 = ${mr===100?"00":String(mr).padStart(2,"0")}`,detail:out.modifier.pt});
      if(out.modifier.talent){
        const tr=rcD100();out.talent=rcFind(RCW.additionalModifiers.talents,tr);
        path.push({table:"Talento",roll:`1d100 = ${tr===100?"00":String(tr).padStart(2,"0")}`,detail:out.talent.pt});
        out.text=`Talento: ${out.talent.pt}.`;
      }else{
        const or=rcD100();out.opponent=rcFind(RCW.additionalModifiers.opponents,or);
        path.push({table:"Oponente",roll:`1d100 = ${or===100?"00":String(or).padStart(2,"0")}`,detail:out.opponent.pt});
        out.text=`Contra ${out.opponent.pt}, recebe +${out.modifier.extraBonus} adicional ao bônus mágico básico.`;
      }
      return out;
    }

    if(mode==="none"){
      path.push({table:"Modificador/Talento",roll:"Escolha",detail:"Nenhum",manual:true});
      return out;
    }
    if(mode==="talent"){
      const sel=$(ids.talent);
      const e=sel&&sel.value!=="auto"?talentTable[Number(sel.value)]:rcFind(talentTable,rcD100());
      out.talent=e;
      path.push({table:"Talento",roll:sel&&sel.value!=="auto"?"Escolha":"1d100",detail:e.pt,manual:!!(sel&&sel.value!=="auto")});
      out.text=`Talento: ${e.pt}.`;
      return out;
    }
    if(mode==="opponent"){
      const bonus=Number($(ids.extra)?.value||1);
      const sel=$(ids.opponent);
      const opp=sel&&sel.value!=="auto"?RCW.additionalModifiers.opponents[Number(sel.value)]:rcFind(RCW.additionalModifiers.opponents,rcD100());
      out.modifier={pt:`+${bonus} Extra contra Oponente`,extraBonus:bonus};
      out.opponent=opp;
      path.push({table:"Modificador Adicional",roll:"Escolha",detail:`+${bonus} contra ${opp.pt}`,manual:true});
      out.text=`Contra ${opp.pt}, recebe +${bonus} adicional ao bônus mágico básico.`;
    }
    return out;
  }

  function rcGenerateMissile(row,path,forceRandom){
    const type=rcChoose(RCW.missiles.types,"#rcMissileTypeChoice",forceRandom,path,"Subtabela 7 — Tipo");
    const table=type.weaponClass==="A"?RCW.missiles.classA:RCW.missiles.classD;
    const bonus=rcChooseBonus(table,"#rcMissileBonusChoice",forceRandom,path,`Classe ${type.weaponClass} — Bônus`);
    let details=[{label:"Classe",value:type.weaponClass},{label:"Bônus",value:bonus.pt}];
    if(type.weaponClass==="A"){
      const found=rcDice(bonus.count);
      path.push({table:"Quantidade encontrada",roll:bonus.count,detail:String(found)});
      details.push({label:"Quantidade",value:String(found)});
    }else{
      let range;
      const rangeSel=$("#rcMissileRangeChoice");
      if(!forceRandom && rangeSel && rangeSel.value!=="auto"){
        const val=Number(rangeSel.value);
        range=RCW.missiles.rangeMultipliers.find(x=>x.value===val);
        path.push({table:"Multiplicador de Alcance",roll:"Escolha",detail:range.pt,manual:true});
      }else{
        const rr=d(4)+bonus.value;
        range=RCW.missiles.rangeMultipliers.find(x=>rr>=x.min&&rr<=x.max);
        path.push({table:"Multiplicador de Alcance",roll:`1d4 + ${bonus.value} = ${rr}`,detail:range.pt});
      }
      details.push({label:"Multiplicador de alcance",value:range.pt});
    }

    const mode=forceRandom?"chance":($("#rcMissileExtraMode")?.value||"chance");
    let extra;
    if(type.weaponClass==="A"){
      extra=rcResolveAdditional("missile",mode==="opponent"?"chance":mode,bonus,path,{
        talent:"#rcMissileTalentChoice",extra:"#rcMissileExtraBonus",opponent:"#rcMissileOpponent"
      },forceRandom);
    }else{
      extra=rcResolveAdditional("misc",mode,bonus,path,{
        talent:"#rcMissileTalentChoice",extra:"#rcMissileExtraBonus",opponent:"#rcMissileOpponent"
      },forceRandom);
    }
    if(extra.text) details.push({label:"Propriedade adicional",value:extra.text});
    const title=`${type.pt} ${bonus.pt}${extra.talent?` — ${extra.talent.pt}`:extra.opponent?` — ${extra.text}`:""}`;
    rcFinalize(row,path,title,type.name,details,extra.talent?[extra.talent.pt]:[],rcBasicWeaponText(type.pt,bonus,extra.text));
  }

  function rcRollPower(table,path,label,preferred=null){
    if(preferred){
      path.push({table:label,roll:"Escolha",detail:preferred.pt,manual:true});
      return [preferred];
    }
    const results=[];
    const recurse=(allowExpansion=true)=>{
      const roll=rcD100(),e=rcFind(table,roll);
      path.push({table:label,roll:`1d100 = ${roll===100?"00":String(roll).padStart(2,"0")}`,detail:e.pt});
      if(e.reroll){
        if(allowExpansion){
          for(let i=0;i<e.reroll;i++) recurse(false);
        }
      }else results.push(e);
    };
    recurse(true);
    return results;
  }

  function rcGenerateSword(row,path,forceRandom){
    const type=rcChoose(RCW.swords.types,"#rcSwordTypeChoice",forceRandom,path,"Subtabela 8 — Tipo");
    const bonus=rcChooseBonus(RCW.swords.bonuses[type.weaponClass],"#rcSwordBonusChoice",forceRandom,path,`Classe ${type.weaponClass} — Bônus`);
    const mode=forceRandom?"chance":($("#rcSwordExtraMode")?.value||"chance");
    const extra=rcResolveAdditional("sword",mode,bonus,path,{
      talent:"#rcSwordTalent",extra:"#rcSwordExtraBonus",opponent:"#rcSwordOpponent"
    },forceRandom);

    const intEntry=rcChoose(RCW.swords.intelligence,"#rcSwordIntelligence",forceRandom,path,"Inteligência da Espada");
    const primary=[],extraordinary=[];
    if(intEntry.int){
      const pCount=/3 P/.test(intEntry.powers)?3:/2 P/.test(intEntry.powers)?2:/1 P/.test(intEntry.powers)?1:0;
      const eCount=/1 E/.test(intEntry.powers)?1:0;
      const pSel=!forceRandom&&$("#rcSwordPrimary")?.value!=="auto"?RCW.swords.primary[Number($("#rcSwordPrimary").value)]:null;
      const eSel=!forceRandom&&$("#rcSwordExtraordinary")?.value!=="auto"?RCW.swords.extraordinary[Number($("#rcSwordExtraordinary").value)]:null;
      for(let i=0;i<pCount;i++){
        const chosen=i===0?pSel:null;
        const rolled=rcRollPower(RCW.swords.primary,path,`Poder Primário ${i+1}`,chosen);
        for(const x of rolled){
          if(x.extra){
            for(let n=0;n<x.extra;n++) extraordinary.push(...rcRollPower(RCW.swords.extraordinary,path,"Poder Extraordinário"));
          }else primary.push(x);
        }
      }
      for(let i=0;i<eCount;i++) extraordinary.push(...rcRollPower(RCW.swords.extraordinary,path,`Poder Extraordinário ${i+1}`,i===0?eSel:null));
    }

    let languagesText=intEntry.languages;
    if(intEntry.languages!=="Nenhuma" && /^\d+d\d+/.test(intEntry.languages)){
      const count=rcDice(intEntry.languages);
      path.push({table:"Idiomas da Espada",roll:intEntry.languages,detail:`${count} idioma(s)`});
      languagesText=`${count} idioma(s)`;
    }
    const readsMagic=/RM/.test(intEntry.powers)?"Sim":"Não";

    const details=[
      {label:"Tipo",value:`Espada ${type.pt}`},{label:"Classe",value:type.weaponClass},{label:"Bônus",value:bonus.pt},
      {label:"Modificador adicional",value:extra.text||"Nenhum"},
      {label:"INT",value:intEntry.int?String(intEntry.int):"Nenhuma"},
      {label:"Comunicação",value:intEntry.communication},
      {label:"Idiomas",value:languagesText},
      {label:"Lê magia sob comando",value:readsMagic},
      {label:"Poderes primários",value:primary.length?primary.map(x=>x.pt).join("; "):"Nenhum"},
      {label:"Poderes extraordinários",value:extraordinary.length?extraordinary.map(x=>x.pt).join("; "):"Nenhum"}
    ];
    const title=`Espada ${type.pt} ${bonus.pt}${extra.talent?` — ${extra.talent.pt}`:extra.opponent?` — ${extra.text}`:""}${intEntry.int?` • Inteligente INT ${intEntry.int}`:""}`;
    const links=[extra.talent?.pt,...primary.map(x=>x.pt),...extraordinary.map(x=>x.pt)].filter(Boolean);
    rcFinalize(row,path,title,`Sword, ${type.name} ${bonus.name}`,details,links,rcBasicWeaponText(`Espada ${type.pt}`,bonus,extra.text));
  }

  function rcGenerateMiscWeapon(row,path,forceRandom){
    const type=rcChoose(RCW.miscWeapons.types,"#rcMiscWeaponType",forceRandom,path,"Subtabela 9 — Tipo");
    const bonus=rcChooseBonus(RCW.miscWeapons.bonuses[type.weaponClass],"#rcMiscWeaponBonus",forceRandom,path,`Classe ${type.weaponClass} — Bônus`);
    const mode=forceRandom?"chance":($("#rcMiscExtraMode")?.value||"chance");
    const extra=rcResolveAdditional("misc",mode,bonus,path,{
      talent:"#rcMiscTalent",extra:"#rcMiscExtraBonus",opponent:"#rcMiscOpponent"
    },forceRandom);
    const details=[{label:"Classe",value:type.weaponClass},{label:"Bônus",value:bonus.pt},{label:"Modificador adicional",value:extra.text||"Nenhum"}];
    const title=`${type.pt} ${bonus.pt}${extra.talent?` — ${extra.talent.pt}`:extra.opponent?` — ${extra.text}`:""}`;
    rcFinalize(row,path,title,type.name,details,extra.talent?[extra.talent.pt]:[],rcBasicWeaponText(type.pt,bonus,extra.text));
  }

  function rcRenderPreview(key){
    const box=$("#rcTablePreview");
    if(!box||!RCW) return;
    if($("#rcPreviewSelect")) $("#rcPreviewSelect").value=key;
    const titles={
      main:"Tabela Principal de Itens Mágicos",potions:"Subtabela 1 — Poções",scrolls:"Subtabela 2 — Pergaminhos",
      spellScroll:"Pergaminhos de Feitiço",wands:"Subtabela 3 — Varinhas, Cajados e Bastões",rings:"Subtabela 4 — Anéis",
      misc:"Subtabela 5 — Itens Diversos",armor:"Subtabela 6 — Armaduras e Escudos",missiles:"Subtabela 7 — Armas de Projétil e Projéteis",
      quickWeapons:"Tabela Rápida de Geração de Armas",swords:"Subtabela 8 — Espadas",
      additionalModifiers:"Modificadores Adicionais de Arma",miscWeapons:"Subtabela 9 — Armas Diversas"
    };
    $("#rcPreviewTitle").textContent=titles[key]||"Rules Cyclopedia";

    const table=(entries,cols=["Resultado","Item"])=>`
      <div class="table-wrap"><table class="data-table rc-mini-table"><thead><tr><th>1d100</th><th>${cols[1]}</th><th>Original</th></tr></thead>
      <tbody>${entries.map(e=>`<tr><td>${escapeHTML(rcRangeText(e))}</td><td>${escapeHTML(e.pt)}</td><td>${escapeHTML(e.name)}</td></tr>`).join("")}</tbody></table></div>`;

    if(key==="main"){box.innerHTML=table(RCW.main,["1d100","Tipo de item mágico"]);return}
    if(["potions","scrolls","wands","rings","misc"].includes(key)){box.innerHTML=table(RCW[key]);return}
    if(key==="spellScroll"){
      box.innerHTML=`
        <div class="rc-preview-grid">
          <div><h3>Tipo</h3>${table(RCW.spellScroll.type)}</div>
          <div><h3>Quantidade</h3>${table(RCW.spellScroll.count)}</div>
          <div><h3>Círculo — Clerical/Druídico</h3>${table(RCW.spellScroll.clericDruidLevels)}</div>
          <div><h3>Círculo — Arcano</h3>${table(RCW.spellScroll.magicUserLevels)}</div>
        </div>`;return;
    }
    if(key==="armor"){
      box.innerHTML=`
        <div class="rc-preview-grid">
          <div><h3>Tamanho</h3>${table(RCW.armor.sizes)}</div>
          <div><h3>Tipo</h3>${table(RCW.armor.types)}</div>
          <div><h3>Modificador — Couro/Segmentada/Brunea</h3>${table(RCW.armor.modifiers.bandedLeather)}</div>
          <div><h3>Modificador — Cota de Malha</h3>${table(RCW.armor.modifiers.chain)}</div>
          <div><h3>Modificador — Placas/Completa</h3>${table(RCW.armor.modifiers.plateSuit)}</div>
          <div><h3>Modificador — Escudo</h3>${table(RCW.armor.modifiers.shield)}</div>
          <div class="rc-preview-span"><h3>Poderes Especiais</h3>${table(RCW.armor.powers)}</div>
        </div>`;return;
    }
    if(key==="missiles"){
      box.innerHTML=`
        <div class="rc-preview-grid">
          <div class="rc-preview-span"><h3>Tipo e Classe</h3>${table(RCW.missiles.types)}</div>
          <div><h3>Projéteis — Classe A</h3>${table(RCW.missiles.classA)}</div>
          <div><h3>Armas — Classe D</h3>${table(RCW.missiles.classD)}</div>
          <div><h3>1d4 + Bônus → Alcance</h3>${table(RCW.missiles.rangeMultipliers)}</div>
          <div><h3>Talentos de Projétil</h3>${table(RCW.missiles.talents)}</div>
        </div>`;return;
    }
    if(key==="quickWeapons"){
      box.innerHTML=`
        <div class="rc-preview-grid">
          <div><h3>Projéteis</h3>${table(RCW.quickWeapons.missiles)}</div>
          <div><h3>Espadas</h3>${table(RCW.quickWeapons.swords)}</div>
          <div><h3>Armas Diversas</h3>${table(RCW.quickWeapons.misc)}</div>
        </div>`;return;
    }
    if(key==="swords"){
      box.innerHTML=`
        <div class="rc-preview-grid">
          <div><h3>Tipo</h3>${table(RCW.swords.types)}</div>
          <div><h3>Bônus — Classe C</h3>${table(RCW.swords.bonuses.C)}</div>
          <div><h3>Bônus — Classe D</h3>${table(RCW.swords.bonuses.D)}</div>
          <div><h3>Inteligência</h3>${table(RCW.swords.intelligence)}</div>
          <div><h3>Poderes Primários</h3>${table(RCW.swords.primary)}</div>
          <div><h3>Poderes Extraordinários</h3>${table(RCW.swords.extraordinary)}</div>
        </div>`;return;
    }
    if(key==="additionalModifiers"){
      box.innerHTML=`
        <div class="rc-preview-grid">
          <div><h3>Espadas</h3>${table(RCW.additionalModifiers.swords)}</div>
          <div><h3>Armas Diversas</h3>${table(RCW.additionalModifiers.misc)}</div>
          <div><h3>Oponentes</h3>${table(RCW.additionalModifiers.opponents)}</div>
          <div><h3>Talentos</h3>${table(RCW.additionalModifiers.talents)}</div>
        </div>`;return;
    }
    if(key==="miscWeapons"){
      box.innerHTML=`
        <div class="rc-preview-grid">
          <div class="rc-preview-span"><h3>Tipo e Classe</h3>${table(RCW.miscWeapons.types)}</div>
          <div><h3>Bônus — Classe B</h3>${table(RCW.miscWeapons.bonuses.B)}</div>
          <div><h3>Bônus — Classe C</h3>${table(RCW.miscWeapons.bonuses.C)}</div>
          <div><h3>Bônus — Classe D</h3>${table(RCW.miscWeapons.bonuses.D)}</div>
        </div>`;
    }
  }

  function rcReset(){
    $("#rcCategoryChoice").value="random";
    $("#rcWeaponMode").value="detailed";
    $("#rcRoute").innerHTML=`<div class="rc-empty-route">Escolha uma categoria ou use <strong>Sortear entre TUDO</strong>.</div>`;
    $("#rcFinalResult").innerHTML="";
    rcRenderControls();
    rcRenderPreview("main");
  }

  let catalogSort={key:"name",dir:1};
  let catalogPage=1;
  const catalogPageSize=120;
  function catalogFiltered(){
    const q=$("#catalogSearch").value.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu,"");
    const rar=$("#catalogRarity").value, cat=$("#catalogCategory").value, status=$("#catalogStatus")?.value||"all";
    const normalize=s=>String(s).toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu,"");
    let rows=ITEMS.filter(i=>{
      if(rar!=="all"&&i.rarity!==rar) return false;
      if(cat!=="all"&&i.category!==cat) return false;
      if(status==="smart"&&!i.eligibleSmart) return false;
      if(status==="reference"&&i.status!=="Referência indexada") return false;
      if(q){
        const hay=normalize([i.name,i.original,i.source,i.originalEffect,i.originalTranslation,i.effect,i.category,...i.tags].join(" "));
        if(!hay.includes(q)) return false;
      }
      return true;
    });
    rows.sort((a,b)=>{
      let av=a[catalogSort.key],bv=b[catalogSort.key];
      if(catalogSort.key==="rarity"){av=rarityRank[a.rarity];bv=rarityRank[b.rarity]}
      if(typeof av==="number"&&typeof bv==="number") return (av-bv)*catalogSort.dir;
      return String(av).localeCompare(String(bv),"pt-BR")*catalogSort.dir;
    });
    return rows;
  }

  function renderCatalog(){
    const rows=catalogFiltered();
    const pages=Math.max(1,Math.ceil(rows.length/catalogPageSize));
    catalogPage=Math.max(1,Math.min(catalogPage,pages));
    const shown=rows.slice((catalogPage-1)*catalogPageSize,catalogPage*catalogPageSize);
    $("#catalogBody").innerHTML=shown.map(i=>`
      <tr data-open-item="${i.id}">
        <td><strong>${escapeHTML(i.name)}</strong>${i.cursed?' <span title="amaldiçoado">☠</span>':''}${i.unique?' <span title="único">✦</span>':''}${i.isProperty?' <span title="propriedade">◇</span>':''}</td>
        <td>${escapeHTML(i.original)}</td>
        <td>${escapeHTML(i.rarity)}</td>
        <td>${escapeHTML(i.category)}</td>
        <td>${formatRange(i)}</td>
        <td>${escapeHTML(i.source)}<br><small style="color:#74695b">${escapeHTML(i.status||"")}</small></td>
        <td>${escapeHTML(i.valueText||"—")}</td>
      </tr>`).join("");
    $("#catalogEmpty").classList.toggle("hidden",rows.length>0);
    if($("#catalogPage")) $("#catalogPage").textContent=`${catalogPage} / ${pages} • ${rows.length.toLocaleString("pt-BR")} entradas`;
    if($("#catalogPrev")) $("#catalogPrev").disabled=catalogPage<=1;
    if($("#catalogNext")) $("#catalogNext").disabled=catalogPage>=pages;
  }

  function renderHistory(){
    const list=history();
    $("#historyList").innerHTML=list.length?list.map((h,idx)=>`
      <div class="history-entry" data-history-index="${idx}">
        <div>
          <strong>${escapeHTML(h.label)}</strong>
          <p>${h.items.length?h.items.map(i=>escapeHTML(i.name)).join(" • "):"Nenhum item mágico"}</p>
        </div>
        <time>${new Date(h.at).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</time>
      </div>`).join("") :
      '<div class="empty-state compact" style="min-height:220px"><p>Nenhum sorteio salvo neste navegador.</p></div>';
  }

  function renderSources(){
    $("#sourceCards").innerHTML=DATA.sources.map(s=>`
      <article class="source-card">
        <span class="eyebrow">${escapeHTML(s.status)}</span>
        <h3>${escapeHTML(s.name)}</h3>
        <p>${escapeHTML(s.role)}</p>
        <div class="progress-line" title="Progresso editorial desta versão"><span style="width:${s.progress}%"></span></div>
      </article>`).join("");
  }

  function clearHistory(){
    if(confirm("Limpar o histórico de sorteios salvo neste navegador?")){
      localStorage.removeItem("adnd25-magic-history");renderHistory();
    }
  }

  document.addEventListener("click",e=>{
    const translate=e.target.closest("[data-translate-item]");
    if(translate){translateOriginalOnDevice(translate.dataset.translateItem);return}
    const open=e.target.closest("[data-open-item]");
    if(open){openItem(open.dataset.openItem);return}
    const letter=e.target.closest("[data-letter]");
    if(letter){showLetter(letter.dataset.letter);return}
    const roll=e.target.closest("[data-roll-letter]");
    if(roll){rollLetter(roll.dataset.rollLetter);return}
  });

  initSelects();
  initNavigation();
  renderLetters();
  renderTable88();
  renderRCMain();
  dmgInitWorkshop();
  rcInitWorkshop();
  renderCatalog();
  renderHistory();
  renderSources();
  updateTier();
  $("#catalogCounter").textContent=`${ITEMS.length.toLocaleString("pt-BR")} entradas • ${DATA.smartCount.toLocaleString("pt-BR")} sorteáveis`;

  $("#levelRange").addEventListener("input",updateTier);
  $("#rollSmart").addEventListener("click",rollSmart);
  $("#rollTable88").addEventListener("click",rollTable88);
  $("#rollRCMain")?.addEventListener("click",rollRCMain);
  $("#clearHistory").addEventListener("click",clearHistory);
  $("#clearHistoryTop").addEventListener("click",clearHistory);
  $("#closeDialog").addEventListener("click",()=>$("#itemDialog").close());
  $("#itemDialog").addEventListener("click",e=>{ if(e.target===$("#itemDialog")) $("#itemDialog").close(); });
  ["catalogSearch","catalogRarity","catalogCategory","catalogStatus"].forEach(id=>$("#"+id)?.addEventListener(id==="catalogSearch"?"input":"change",()=>{catalogPage=1;renderCatalog()}));
  $("#catalogPrev")?.addEventListener("click",()=>{catalogPage--;renderCatalog()});
  $("#catalogNext")?.addEventListener("click",()=>{catalogPage++;renderCatalog()});
  $$(".catalog-table th[data-sort]").forEach(th=>th.addEventListener("click",()=>{
    const key=th.dataset.sort;
    if(catalogSort.key===key) catalogSort.dir*=-1; else catalogSort={key,dir:1};
    catalogPage=1; renderCatalog();
  }));


  $("#dmgCategoryChoice")?.addEventListener("change",dmgRenderManualControls);
  $("#dmgPreviewSelect")?.addEventListener("change",()=>{
    const key=$("#dmgPreviewSelect").value;
    if(key==="88") dmgRenderPreview88();
    else dmgRenderPreview(key);
  });

  $("#dmgSubtableChoice")?.addEventListener("change",dmgUpdateSimpleItemChoices);
  $("#dmgGenerate")?.addEventListener("click",()=>dmgGenerate(false));
  $("#dmgRandomAll")?.addEventListener("click",()=>dmgGenerate(true));
  $("#dmgReset")?.addEventListener("click",dmgReset);
  $("#dmgCraftingMethod")?.addEventListener("change",dmgUpdateCraftMethodInfo);
  $("#dmgCraftingNotes")?.addEventListener("input",()=>{
    if(!dmgCurrentCraftKey) return;
    try{localStorage.setItem(dmgCurrentCraftKey,$("#dmgCraftingNotes").value)}catch{}
  });
  $("#dmgManualControls")?.addEventListener("change",e=>{
    if(e.target?.id==="dmgSubtableChoice") dmgUpdateSimpleItemChoices();
    if(["dmgWeaponSubtableChoice","dmgWeaponTypeChoice","dmgWeaponSpecialSubChoice"].includes(e.target?.id)) dmgUpdateWeaponControls();
  });
  $("#dmgFinalResult")?.addEventListener("click",e=>{
    if(e.target.closest("#dmgUseMasterChoice")) dmgUseMasterChoice();
  });


  $("#rcCategoryChoice")?.addEventListener("change",rcRenderControls);
  $("#rcWeaponMode")?.addEventListener("change",rcRenderControls);
  $("#rcGenerate")?.addEventListener("click",()=>rcGenerate(false));
  $("#rcRandomAll")?.addEventListener("click",()=>rcGenerate(true));
  $("#rcReset")?.addEventListener("click",rcReset);
  $("#rcPreviewSelect")?.addEventListener("change",()=>rcRenderPreview($("#rcPreviewSelect").value));

  if("serviceWorker" in navigator && location.protocol!=="file:"){
    window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js?v=3.5",{updateViaCache:"none"}).catch(()=>{}));
  }
})();
