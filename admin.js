import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js";
import {
  getFirestore, doc, setDoc, getDoc, getDocs, collection, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js";

/**
 * ✅ DICAS (login):
 * - Se der "auth/invalid-credential" ou "auth/user-not-found": usuário/senha incorretos
 * - Se der "auth/unauthorized-domain": adicionar seu domínio em Firebase Auth > Settings > Authorized domains
 */

const firebaseConfig = {
  apiKey: "AIzaSyAlfyKYN1Aq0_tja-ClmQ8NodOT0syCyLo",
  authDomain: "dudoce-admin.firebaseapp.com",
  projectId: "dudoce-admin",
  storageBucket: "dudoce-admin.firebasestorage.app",
  messagingSenderId: "418271617542",
  appId: "1:418271617542:web:c9114ea4ab543597619987",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// helpers
const $ = (id) => document.getElementById(id);

const loginCard = $("loginCard");
const appCard = $("appCard");
const sessionPill = $("sessionPill");
const sessionText = $("sessionText");

const emailEl = $("email");
const passEl  = $("password");
const btnLogin = $("btnLogin");
const btnLogout = $("btnLogout");
const loginMsg = $("loginMsg");

const idEl = $("id");
const categoryEl = $("category");
const nameEl = $("name");
const tagsEl = $("tags");
const descEl = $("description");
const priceEl = $("price");
const stockEl = $("stockQty");
const imagesEl = $("images");

const priceModeEl = $("priceMode");
const defaultSizeEl = $("defaultSize");
const pricingBox = $("pricingBox");
const sliceBox = $("sliceBox");
const priceSmallEl = $("priceSmall");
const priceMediumEl = $("priceMedium");
const priceLargeEl = $("priceLarge");
const slicePriceEl = $("slicePrice");

const presetEl = $("preset");
const presetHintEl = $("presetHint");
const btnApplyPreset = $("btnApplyPreset");
const optListEl = $("optList");
const btnAddOption = $("btnAddOption");

const descBoloEl = $("descBolo");
const descFatiaEl = $("descFatia");

const btnSave = $("btnSave");
const btnClear = $("btnClear");
const saveMsg = $("saveMsg");
const tbody = $("tbody");

const livePreviewEl = $("livePreview");
const btnOpenPreview = $("btnOpenPreview");
const previewModal = $("previewModal");
const btnClosePreview = $("btnClosePreview");
const modalPreview = $("modalPreview");

let optionsState = [];

// ------------------------------------------------------------
// Preview (debounce)
//
// IMPORTANTE:
// O renderOptions() chama schedulePreview() durante a inicialização do módulo.
// Em módulos ES, variáveis `let/const` ficam em "Temporal Dead Zone" até serem
// inicializadas. Se `schedulePreview()` rodar antes de `previewTimer` existir,
// dá o erro: "Cannot access 'previewTimer' before initialization".
//
let previewTimer = null;
// Por isso este timer PRECISA ser declarado aqui em cima.

// ---------- UI show/hide ----------
function showLogin() {
  loginCard.classList.remove("hidden");
  appCard.classList.add("hidden");
  sessionPill.classList.add("hidden");
}
function showApp(userEmail) {
  loginCard.classList.add("hidden");
  appCard.classList.remove("hidden");
  sessionPill.classList.remove("hidden");
  sessionText.textContent = userEmail ? `Logado: ${userEmail}` : "Logado";
}

// ---------- parsing ----------
function num(v) {
  const n = Number(String(v ?? "").trim().replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}
function splitComma(s) {
  return String(s || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}
function setMsg(t, ok = true) {
  saveMsg.textContent = t || "";
  saveMsg.style.color = t ? (ok ? "#1c7c3a" : "#c0392b") : "";
}

// ---------- Pricing mode ----------
function syncPricingVisibility() {
  const mode = priceModeEl.value || "fixed";
  const show = mode !== "fixed";
  pricingBox.style.display = show ? "" : "none";
  sliceBox.style.display = mode === "sizes_slice" ? "" : "none";
}
priceModeEl.addEventListener("change", () => {
  syncPricingVisibility();
  schedulePreview();
});
syncPricingVisibility();

// ---------- Presets ----------
function healthyOpt() {
  return {
    key: "restricoes",
    label: "Opções saudáveis (opcional) (+ R$ 18,00)",
    type: "multiselect",
    required: false,
    max: 3,
    choices: ["Sem glúten", "Sem lactose", "Sem açúcar"],
    helper: "Escolha até 3",
  };
}

function presetOptions(kind) {
  const presets = {
    aniversario: [
      { key: "tamanho", label: "Tamanho", type: "select", required: true, choices: ["Pequeno", "Médio", "Grande"] },
      { key: "massa", label: "Massa", type: "select", required: true, choices: ["Baunilha", "Chocolate", "Red Velvet", "Cenoura", "Laranja", "Milho", "Tapioca"] },
      { key: "recheio1", label: "Recheio (1)", type: "select", required: true, choices: ["Chocolate", "Chocolate branco", "Ninho", "Doce de leite", "Morango", "Limão", "Maracujá"] },
      { key: "recheio2", label: "Recheio (2)", type: "select", required: false, choices: ["(sem 2º recheio)", "Chocolate", "Chocolate branco", "Ninho", "Doce de leite", "Morango", "Limão", "Maracujá"], emptyValue: "(sem 2º recheio)" },
      { key: "cobertura", label: "Cobertura", type: "select", required: true, choices: ["Ganache de chocolate", "Ganache chocolate branco", "Chantininho", "Ninho", "Doce de leite", "Brigadeiro"] },
      { key: "tema", label: "Tema (texto)", type: "text", required: false, placeholder: "Ex.: Princesa, Futebol, Minimalista…", maxLen: 40 },
      healthyOpt(),
    ],
    caseiro: [
      { key: "tipo", label: "Formato", type: "select", required: true, choices: ["Bolo", "Fatia"] },
      { key: "tamanho", label: "Tamanho", type: "select", required: false, requiredIf: { key: "tipo", value: "Bolo" }, choices: ["Pequeno", "Médio", "Grande"] },
      { key: "sabor", label: "Sabor", type: "select", required: true, choices: ["Laranja", "Chocolate", "Tapioca", "Milho", "Cenoura"] },
      healthyOpt(),
    ],
    vulcao: [
      { key: "tamanho", label: "Tamanho", type: "select", required: true, choices: ["Pequeno", "Médio", "Grande"] },
      { key: "massa", label: "Massa", type: "select", required: true, choices: ["Baunilha", "Chocolate", "Cenoura", "Laranja"] },
      { key: "cobertura", label: "Cobertura", type: "select", required: true, choices: ["Brigadeiro", "Brigadeiro branco", "Doce de leite", "Ganache", "Ninho"] },
      { key: "toppings", label: "Toppings", type: "multiselect", required: false, max: 3, choices: ["Granulado", "Disquete", "Leite em pó", "Castanha", "Chocolate em pedaços", "Coco"], helper: "Escolha até 3" },
      healthyOpt(),
    ],
    pote: [
      { key: "recheio", label: "Recheio", type: "select", required: true, choices: ["Limão", "Chocolate", "Chocolate branco e maracujá"] },
      healthyOpt(),
    ],
    torta: [
      { key: "tipo", label: "Formato", type: "select", required: true, choices: ["Bolo", "Fatia"] },
      { key: "tamanho", label: "Tamanho", type: "select", required: false, requiredIf: { key: "tipo", value: "Bolo" }, choices: ["Pequena", "Média", "Grande"] },
      { key: "sabor", label: "Sabor", type: "select", required: true, choices: ["Limão", "Maracujá"] },
      healthyOpt(),
    ],
    doces: [
      { key: "tipo", label: "Tipo", type: "select", required: true, choices: ["Brigadeiro", "Casadinho", "Moranguinho", "Beijinho"] },
    ],
    trufas: [
      { key: "sabor", label: "Sabor", type: "select", required: true, choices: ["Maracujá", "Limão", "Chocolate", "Beijinho", "Castanha", "Doce de leite", "Morango", "Chocolate branco", "Ninho"] },
      healthyOpt(),
    ],
    copo: [
      { key: "recheioA", label: "Recheio (1)", type: "select", required: true, choices: ["Brigadeiro", "Brigadeiro branco"] },
      { key: "recheioB", label: "Recheio (2)", type: "select", required: true, choices: ["Brigadeiro", "Brigadeiro branco"], helper: "Pode repetir (ex.: Brigadeiro + Brigadeiro)." },
      healthyOpt(),
    ],
    pudim: [ healthyOpt() ],
    bolopudim: [
      { key: "tipo", label: "Formato", type: "select", required: true, choices: ["Bolo", "Fatia"] },
      { key: "tamanho", label: "Tamanho", type: "select", required: false, requiredIf: { key: "tipo", value: "Bolo" }, choices: ["Pequena", "Média", "Grande"] },
      healthyOpt(),
    ],
  };
  return presets[kind] ? JSON.parse(JSON.stringify(presets[kind])) : [];
}

function updatePresetHint() {
  const kind = String(presetEl?.value || "");
  if (!kind) {
    presetHintEl.textContent = "Escolha um modelo para preencher e depois ajuste do seu jeito.";
    return;
  }
  const opts = presetOptions(kind);
  const labels = opts.slice(0, 4).map(o => o.label).join(", ");
  presetHintEl.textContent = `Esse modelo cria ${opts.length} opção(ões). Ex.: ${labels}${opts.length > 4 ? "…" : ""}`;
}
presetEl.addEventListener("change", updatePresetHint);
updatePresetHint();

btnApplyPreset.addEventListener("click", () => {
  const kind = presetEl.value || "";
  if (!kind) return;
  optionsState = presetOptions(kind);
  renderOptions();
  setMsg("Modelo aplicado ✅ (você pode editar antes de salvar)", true);
  schedulePreview();
});

// ---------- Options UI ----------
function typeLabel(t) {
  if (t === "multiselect") return "várias escolhas";
  if (t === "text") return "texto";
  return "uma escolha";
}

function renderOptions() {
  optListEl.innerHTML = "";

  if (!optionsState.length) {
    const p = document.createElement("div");
    p.className = "muted";
    p.innerHTML = "Nenhuma opção criada ainda. Use um <b>modelo pronto</b> ou clique em <b>Adicionar opção</b>.";
    optListEl.appendChild(p);
    schedulePreview();
    return;
  }

  optionsState.forEach((opt, idx) => {
    const d = document.createElement("details");
    d.className = "opt";
    d.open = idx < 1; // abre a primeira por padrão

    const title = opt.label || opt.key || `Opção ${idx + 1}`;
    const reqTxt = opt.required ? "obrigatória" : "opcional";

    d.innerHTML = `
      <summary>
        <div>
          ${title}
          <div class="optMeta">
            <span class="chip">${typeLabel(opt.type || "select")}</span>
            <span class="chip">${reqTxt}</span>
            ${opt.requiredIf?.key && opt.requiredIf?.value ? `<span class="chip">mostra se ${opt.requiredIf.key} = ${opt.requiredIf.value}</span>` : ""}
          </div>
        </div>
        <button type="button" class="btn small secondary" data-del="${idx}">Remover</button>
      </summary>

      <div class="optBody">
        <div class="grid2">
          <div>
            <label>Chave (interno)</label>
            <input data-k="${idx}" value="${opt.key || ""}" placeholder="ex: tamanho, sabor, tipo" />
            <div class="hint">Isso <b>não aparece</b> para a cliente (é usado no código).</div>
          </div>
          <div>
            <label>Nome que a cliente vê</label>
            <input data-l="${idx}" value="${opt.label || ""}" placeholder="ex: Tamanho" />
          </div>
        </div>

        <div class="grid2">
          <div>
            <label>Tipo de campo</label>
            <select data-t="${idx}">
              <option value="select">Lista (uma escolha)</option>
              <option value="multiselect">Lista (várias escolhas)</option>
              <option value="text">Texto livre</option>
            </select>
          </div>
          <div>
            <label>Obrigatório?</label>
            <select data-r="${idx}">
              <option value="yes">Sim</option>
              <option value="no">Não</option>
            </select>
            <div class="hint">Se “Sim”, a cliente precisa preencher antes de adicionar ao carrinho.</div>
          </div>
        </div>

        <div class="grid2">
          <div>
            <label>Texto de ajuda (opcional)</label>
            <input data-h="${idx}" value="${opt.helper || ""}" placeholder="ex: escolha até 3" />
          </div>
          <div data-extra="${idx}"></div>
        </div>

        <div class="grid2" data-choiceswrap="${idx}">
          <div>
            <label>Opções (separe por vírgula)</label>
            <input data-c="${idx}" value="${Array.isArray(opt.choices) ? opt.choices.join(", ") : ""}" placeholder="A, B, C" />
          </div>
          <div data-choiceExtra="${idx}"></div>
        </div>

        <div class="grid2">
          <div>
            <label>Mostrar somente quando… (opcional)</label>
            <input data-rk="${idx}" value="${opt.requiredIf?.key || ""}" placeholder="Chave (ex.: tipo)" />
            <div class="hint">Ex.: mostrar “tamanho” só quando <b>tipo</b> for <b>Bolo</b>.</div>
          </div>
          <div>
            <label>Valor</label>
            <input data-rv="${idx}" value="${opt.requiredIf?.value || ""}" placeholder="Valor (ex.: Bolo)" />
          </div>
        </div>
      </div>
    `;

    // set current values
    d.querySelector(`select[data-t="${idx}"]`).value = opt.type || "select";
    d.querySelector(`select[data-r="${idx}"]`).value = opt.required ? "yes" : "no";

    // extra fields based on type
    const extra = d.querySelector(`[data-extra="${idx}"]`);
    const choiceExtra = d.querySelector(`[data-choiceExtra="${idx}"]`);
    const wrapChoices = d.querySelector(`[data-choiceswrap="${idx}"]`);

    const type = opt.type || "select";
    if (type === "multiselect") {
      extra.innerHTML = `<label>Máximo (opcional)</label><input data-max="${idx}" value="${opt.max ?? ""}" placeholder="3" inputmode="numeric" />`;
      choiceExtra.innerHTML = `<div class="hint">A cliente poderá marcar até esse número de opções.</div>`;
    } else if (type === "select") {
      extra.innerHTML = `<label>Opção “sem...” (opcional)</label><input data-ev="${idx}" value="${opt.emptyValue ?? ""}" placeholder="Ex.: (sem 2º recheio)" />`;
      choiceExtra.innerHTML = `<div class="hint">Use quando tiver uma opção “(sem...)”.</div>`;
    } else {
      // text
      wrapChoices.style.display = "none";
      extra.innerHTML = `<label>Máx. caracteres (opcional)</label><input data-ml="${idx}" value="${opt.maxLen ?? ""}" placeholder="40" inputmode="numeric" />`;
      choiceExtra.innerHTML = "";
      const g = document.createElement("div");
      g.className = "grid2";
      g.innerHTML = `
        <div>
          <label>Placeholder (opcional)</label>
          <input data-ph="${idx}" value="${opt.placeholder ?? ""}" placeholder="Ex.: Princesa, Futebol..." />
        </div>
        <div class="hint" style="align-self:end">O campo vira um texto livre para a cliente escrever.</div>
      `;
      d.querySelector(".optBody").appendChild(g);
    }

    // listeners
    d.addEventListener("input", (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;

      if (t.matches(`[data-k="${idx}"]`)) opt.key = t.value.trim();
      if (t.matches(`[data-l="${idx}"]`)) opt.label = t.value.trim();
      if (t.matches(`[data-h="${idx}"]`)) opt.helper = t.value.trim() || undefined;

      if (t.matches(`[data-c="${idx}"]`)) opt.choices = splitComma(t.value);
      if (t.matches(`[data-ev="${idx}"]`)) opt.emptyValue = t.value.trim() || undefined;

      if (t.matches(`[data-max="${idx}"]`)) {
        const n = Number(t.value);
        opt.max = Number.isFinite(n) && n > 0 ? n : undefined;
      }
      if (t.matches(`[data-ph="${idx}"]`)) opt.placeholder = t.value.trim() || undefined;
      if (t.matches(`[data-ml="${idx}"]`)) {
        const n = Number(t.value);
        opt.maxLen = Number.isFinite(n) && n > 0 ? n : undefined;
      }

      if (t.matches(`[data-rk="${idx}"]`) || t.matches(`[data-rv="${idx}"]`)) {
        const k = d.querySelector(`[data-rk="${idx}"]`).value.trim();
        const v = d.querySelector(`[data-rv="${idx}"]`).value.trim();
        if (k && v) opt.requiredIf = { key: k, value: v };
        else delete opt.requiredIf;
      }

      schedulePreview();
    });

    d.addEventListener("change", (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;

      if (t.matches(`[data-t="${idx}"]`)) {
        opt.type = t.value;
        // re-render to show correct fields
        renderOptions();
        schedulePreview();
      }
      if (t.matches(`[data-r="${idx}"]`)) {
        opt.required = t.value === "yes";
        schedulePreview();
      }
    });

    d.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;

      const delIdx = b.getAttribute("data-del");
      if (delIdx !== null) {
        optionsState.splice(Number(delIdx), 1);
        renderOptions();
        schedulePreview();
      }
    });

    optListEl.appendChild(d);
  });

  schedulePreview();
}

btnAddOption.addEventListener("click", () => {
  const n = optionsState.length + 1;
  optionsState.push({
    key: "opcao" + n,
    label: "Opção " + n,
    type: "select",
    required: false,
    choices: ["Opção 1", "Opção 2"],
  });
  renderOptions();
});

renderOptions();

// ---------- Build product object ----------
function buildPricing() {
  const mode = priceModeEl.value || "fixed";
  if (mode === "fixed") return null;

  const pricing = {
    defaultSize: defaultSizeEl.value || "Médio",
    bolo: {
      "Pequeno": num(priceSmallEl.value),
      "Médio": num(priceMediumEl.value),
      "Grande": num(priceLargeEl.value),
      "Pequena": num(priceSmallEl.value),
      "Média": num(priceMediumEl.value),
    },
  };

  if (mode === "sizes_slice") {
    const f = num(slicePriceEl.value);
    if (f > 0) pricing.fatia = f;
  }
  return pricing;
}

function readForm() {
  const id = idEl.value.trim();

  const boloTxt = descBoloEl.value.trim();
  const fatiaTxt = descFatiaEl.value.trim();
  const dynamicDescs =
  (boloTxt || fatiaTxt)
    ? { tipo: { Bolo: boloTxt, Fatia: fatiaTxt } }
    : null;


  return {
    id,
    name: nameEl.value.trim(),
    cat: categoryEl.value.trim(),
    tags: splitComma(tagsEl.value),
    desc: descEl.value.trim(),
    price: num(priceEl.value),
    stockQty: Number.isFinite(Number(stockEl.value)) ? Number(stockEl.value) : 0,
    imgs: splitComma(imagesEl.value),
    pricing: buildPricing(),
    options: optionsState.filter(o => o && o.key && o.label),
    dynamicDescs,
    active: true,
    updatedAt: Date.now(),
  };
}

function fillForm(p) {
  idEl.value = p.id || "";
  categoryEl.value = p.cat || "";
  nameEl.value = p.name || "";
  tagsEl.value = Array.isArray(p.tags) ? p.tags.join(", ") : "";
  descEl.value = p.desc || "";
  priceEl.value = (p.price ?? "") + "";
  stockEl.value = (p.stockQty ?? "") + "";
  imagesEl.value = Array.isArray(p.imgs) ? p.imgs.join(", ") : "";

  // pricing
  if (p.pricing) {
    priceModeEl.value = (typeof p.pricing.fatia === "number") ? "sizes_slice" : "sizes";
    defaultSizeEl.value = p.pricing.defaultSize || "Médio";
    const b = p.pricing.bolo || {};
    priceSmallEl.value = (b["Pequeno"] ?? b["Pequena"] ?? "") + "";
    priceMediumEl.value = (b["Médio"] ?? b["Média"] ?? "") + "";
    priceLargeEl.value = (b["Grande"] ?? "") + "";
    slicePriceEl.value = (p.pricing.fatia ?? "") + "";
  } else {
    priceModeEl.value = "fixed";
    defaultSizeEl.value = "Médio";
    priceSmallEl.value = ""; priceMediumEl.value = ""; priceLargeEl.value = ""; slicePriceEl.value = "";
  }
  syncPricingVisibility();

  optionsState = Array.isArray(p.options) ? JSON.parse(JSON.stringify(p.options)) : [];
  renderOptions();

  descBoloEl.value = p.dynamicDescs?.Bolo || "";
  descFatiaEl.value = p.dynamicDescs?.Fatia || "";

  schedulePreview();
}

function clearForm() {
  fillForm({ id:"", cat:"", name:"", tags:[], desc:"", price:"", stockQty:"", imgs:[], pricing:null, options:[], dynamicDescs:null });
  setMsg("");
}
btnClear.addEventListener("click", clearForm);

// ---------- Preview (igual ao site, visual) ----------
function moneyBRL(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function pickFirstImg(imgs) {
  const first = Array.isArray(imgs) && imgs.length ? imgs[0] : "";
  return first || "";
}

function makeImgTag(src, alt="") {
  const safe = (src || "").trim();
  if (!safe) return `<div class="muted" style="padding:14px">Sem imagem</div>`;
  return `<img src="${safe}" alt="${alt.replaceAll('"','')}" onerror="this.style.display='none'" />`;
}

function estimateDisplayPrice(p) {
  // regra simples: se tiver pricing, usa defaultSize; se tiver fatia e existir opção tipo, mantém base
  if (p?.pricing?.bolo) {
    const size = p.pricing.defaultSize || "Médio";
    const b = p.pricing.bolo || {};
    const v = b[size] ?? b["Médio"] ?? p.price ?? 0;
    return moneyBRL(v);
  }
  return moneyBRL(p?.price ?? 0);
}

function renderPreviewHTML(p) {
  const imgs = p.imgs || [];
  const main = pickFirstImg(imgs);

  const thumbs = imgs.slice(0, 4).map((src) =>
    `<div class="pvThumb">${makeImgTag(src, "thumb")}</div>`
  ).join("");

  const opts = Array.isArray(p.options) ? p.options : [];
  const fields = opts.map((o) => {
    const label = (o.label || o.key || "Opção").toUpperCase();
    const placeholder =
      o.type === "text" ? (o.placeholder || "Escrever") :
      o.type === "multiselect" ? "Selecionar" :
      (Array.isArray(o.choices) && o.choices.length ? o.choices[0] : "Selecionar");
    const star = o.required ? " •" : "";
    return `
      <div class="pvField">
        <strong>${label}${star}</strong>
        <span class="pvFakeSelect">${placeholder}</span>
      </div>
    `;
  }).join("");

  const cat = (p.cat || "Categoria").toUpperCase();
  const title = p.name || "Nome do produto";
  const desc = (p.desc || "").trim();

  const html = `
    <div class="pvCard">
      <div class="pvInner">
        <div class="pvMedia">
          <div class="pvMainImg">${makeImgTag(main, title)}</div>
          <div class="pvThumbs">${thumbs || ""}</div>
        </div>
        <div class="pvInfo">
          <div class="pvBadge">${cat}</div>
          <div class="pvTitle">${title}</div>
          <div class="pvDesc">${desc || "Preencha a descrição para aparecer aqui."}</div>

          <div class="pvSectionLabel">Personalize</div>
          ${fields || `<div class="muted">Nenhuma personalização configurada ainda.</div>`}

          <div class="pvPrice">${estimateDisplayPrice(p)}</div>

          <div class="pvActions">
            <button class="btn" type="button" onclick="return false;">Adicionar ao carrinho</button>
            <button class="btn secondary" type="button" onclick="return false;">Abrir carrinho</button>
          </div>
        </div>
      </div>
    </div>
  `;
  return html;
}

function schedulePreview() {
  if (previewTimer) window.clearTimeout(previewTimer);
  previewTimer = window.setTimeout(() => {
    const p = readForm();
    const hasAny = (p.name || p.cat || p.desc || (p.imgs && p.imgs.length) || (p.options && p.options.length));
    if (!hasAny) {
      livePreviewEl.innerHTML = `<div style="padding:14px" class="muted">Preencha os campos do produto para ver a prévia aqui.</div>`;
      modalPreview.innerHTML = "";
      return;
    }
    const html = renderPreviewHTML(p);
    livePreviewEl.innerHTML = html;
    modalPreview.innerHTML = html;
  }, 120);
}

// live preview: any input change
[
  idEl, categoryEl, nameEl, tagsEl, descEl, priceEl, stockEl, imagesEl,
  defaultSizeEl, priceSmallEl, priceMediumEl, priceLargeEl, slicePriceEl,
  descBoloEl, descFatiaEl
].forEach((el) => el && el.addEventListener("input", schedulePreview));
defaultSizeEl.addEventListener("change", schedulePreview);

btnOpenPreview?.addEventListener("click", () => {
  schedulePreview();
  previewModal.classList.add("open");
  previewModal.setAttribute("aria-hidden", "false");
});
btnClosePreview?.addEventListener("click", () => {
  previewModal.classList.remove("open");
  previewModal.setAttribute("aria-hidden", "true");
});
previewModal?.addEventListener("click", (e) => {
  if (e.target === previewModal) {
    previewModal.classList.remove("open");
    previewModal.setAttribute("aria-hidden", "true");
  }
});

schedulePreview();

// ---------- Firestore list ----------
async function reloadTable() {
  tbody.innerHTML = "";
  const snap = await getDocs(collection(db, "products"));
  snap.forEach((d) => {
    const p = d.data();
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><b>${p.id || d.id}</b></td>
      <td>${p.name || ""}</td>
      <td>${p.cat || ""}</td>
      <td>${(p.price ?? "")}</td>
      <td>${(p.stockQty ?? "")}</td>
      <td>
        <button class="btn small secondary" data-edit="${d.id}" type="button">Editar</button>
        <button class="btn small ghost" data-del="${d.id}" type="button">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

tbody.addEventListener("click", async (ev) => {
  const b = ev.target.closest("button");
  if (!b) return;

  const editId = b.getAttribute("data-edit");
  const delId = b.getAttribute("data-del");

  if (editId) {
    const snap = await getDoc(doc(db, "products", editId));
    if (snap.exists()) fillForm(snap.data());
  }
  if (delId) {
    if (!confirm("Excluir este produto?")) return;
    await deleteDoc(doc(db, "products", delId));
    await reloadTable();
  }
});

// save
btnSave.addEventListener("click", async () => {
  setMsg("Salvando...");
  try {
    const p = readForm();
    if (!p.id) return setMsg("Preencha o ID (ex: p01).", false);
    if (!p.name) return setMsg("Preencha o nome.", false);
    if (!p.cat) return setMsg("Preencha a categoria.", false);

    await setDoc(doc(db, "products", p.id), p, { merge: true });
    setMsg("Salvo ✅", true);
    await reloadTable();
  } catch (e) {
    setMsg("Erro: " + (e?.message || "erro"), false);
  }
});

// ---------- Auth ----------
function prettyAuthError(e) {
  const code = e?.code || "";
  const msg = e?.message || "erro";
  if (code === "auth/invalid-credential") return "E-mail ou senha incorretos.";
  if (code === "auth/user-not-found") return "Usuário não encontrado.";
  if (code === "auth/wrong-password") return "Senha incorreta.";
  if (code === "auth/too-many-requests") return "Muitas tentativas. Aguarde um pouco e tente novamente.";
  if (code === "auth/unauthorized-domain") return "Domínio não autorizado no Firebase (Authorized domains).";
  return `${code ? code + " — " : ""}${msg}`;
}

async function doLogin() {
  loginMsg.textContent = "Entrando...";
  loginMsg.style.color = "";
  try {
    const email = emailEl.value.trim();
    const pass  = passEl.value;
    if (!email || !pass) {
      loginMsg.textContent = "Preencha e-mail e senha.";
      loginMsg.style.color = "#c0392b";
      return;
    }
    await signInWithEmailAndPassword(auth, email, pass);
    loginMsg.textContent = "";
  } catch (e) {
    loginMsg.textContent = "Falha: " + prettyAuthError(e);
    loginMsg.style.color = "#c0392b";
  }
}

btnLogin.addEventListener("click", doLogin);

// enter key
[ emailEl, passEl ].forEach((el) => el.addEventListener("keydown", (e) => {
  if (e.key === "Enter") doLogin();
}));

btnLogout.addEventListener("click", async () => { await signOut(auth); });

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    showLogin();
    return;
  }
  showApp(user.email);
  clearForm();
  await reloadTable();
});
