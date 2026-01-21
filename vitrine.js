import { db } from './config.js';
import { doc, getDoc, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let itemAtualConfig = null;
let lojistaInfoCache = null;

export async function carregarVitrineCompleta() {
    const params = new URLSearchParams(window.location.search);
    const sellerId = params.get('seller');
    const activeProductId = params.get('product'); 
    const modo = params.get('modo') || 'produto';
    const mainContainer = document.getElementById('productDetail');

    if (!mainContainer) return;

    try {
        const snap = await getDocs(collection(db, "produtos"));
        let lojistaInfo = { nomeLoja: "Loja", fotoPerfil: "" };
        let htmlDestaque = "";
        let htmlGridLojista = "";
        let categoriaAtiva = "";

        const docPrincipal = await getDoc(doc(db, "produtos", activeProductId));
        if (docPrincipal.exists()) {
            categoriaAtiva = docPrincipal.data().categoria;
        }

        if (sellerId) {
            const s = await getDoc(doc(db, "usuarios", sellerId));
            if (s.exists()) {
                lojistaInfo = s.data();
                lojistaInfoCache = lojistaInfo;
                lojistaInfoCache.id = sellerId;
                const header = document.getElementById('main-header');
                if (header) {
                    header.innerHTML = `
                        <div style="display: flex; align-items: center; width: 100%; justify-content: space-between; padding: 0 5px;">
                            <div style="display: flex; align-items: center;">
                                <a href="index.html" class="back-btn" style="text-decoration:none; color:#333;"><i class="fas fa-arrow-left"></i></a>
                                <div style="display: flex; flex-direction: column;">
                                    <span style="font-weight: 700; font-size: 14px; color:#111;">${lojistaInfo.nomeLoja || 'Vitrine'}</span>
                                    <span style="font-size: 11px; color:#888;">${modo === 'gourmet' ? 'Cardápio Digital' : 'Loja Oficial'}</span>
                                </div>
                            </div>
                            <img src="${lojistaInfo.fotoPerfil || 'https://via.placeholder.com/100'}" 
                                 style="width: 36px; height: 36px; border-radius: 50%; object-fit: cover; border: 2px solid #fff; box-shadow: 0 2px 5px rgba(0,0,0,0.1);">
                        </div>`;
                }

                // Exibição da BARRA FIXA inferior apenas em Gourmet se ativo
                if(modo === 'gourmet' && lojistaInfo.montarAtivo) {
                    const barM = document.getElementById('barMontar');
                    if(barM) {
                        barM.style.display = 'flex';
                        const txtBtn = document.getElementById('txtBarMontar');
                        if(txtBtn) txtBtn.innerText = lojistaInfo.montarTitulo || 'MONTAR MEU PEDIDO';
                    }
                }
            }
        }

        snap.forEach(d => {
            const p = d.data();
            const fotos = Array.isArray(p.foto) ? p.foto : [p.foto];
            const imgCapa = fotos[0] || "https://via.placeholder.com/300";
            const temConfig = p.categoria === 'Comida' && ((p.variacoes && p.variacoes.length > 0) || (p.adicionais && p.adicionais.length > 0));
            const funcAddDireto = `window.adicionarAoCarrinho('${d.id}', '${p.nome.replace(/'/g, "\\'")}', '${p.preco}', '${p.owner}', '${p.whatsapp}', '${imgCapa}')`;
            const funcAddConfig = `window.abrirConfigComida('${d.id}', false)`;

            if (p.categoria !== categoriaAtiva) return;

            if (d.id === activeProductId) {
                if (modo === 'gourmet') {
                    let btnHtml = `<button onclick="${temConfig ? funcAddConfig : funcAddDireto}" class="btn-gourmet-action"><i class="fas fa-shopping-basket"></i> ADICIONAR AO CARRINHO</button>`;
                    htmlDestaque = `
                        <div class="gourmet-card-container">
                            <div class="gourmet-image-wrapper">
                                <div id="slider-main" style="display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none;">
                                    ${fotos.map(url => `<img src="${url}" style="width: 100%; aspect-ratio: 1.2/1; object-fit: cover; flex-shrink: 0; scroll-snap-align: start;">`).join('')}
                                </div>
                            </div>
                            <div class="gourmet-info-header">
                                <h1 class="gourmet-title">${p.nome}</h1>
                                <span class="gourmet-price">R$ ${p.preco}</span>
                            </div>
                            <p class="gourmet-description">${p.descricao || 'Produto selecionado do nosso cardápio.'}</p>
                            <div class="gourmet-only" style="display: block;">
                                <label class="obs-label">Alguma observação?</label>
                                <textarea id="gourmet-obs" class="obs-box" placeholder="Ex: Sem cebola, bem passado..."></textarea>
                            </div>
                            ${btnHtml}
                        </div>
                        <div class="gourmet-section-title">Veja também</div>`;
                } else {
                    htmlDestaque = `
                        <div class="destaque-container" style="background: #fff;">
                            <div class="slider-wrapper" style="width: 100vw; aspect-ratio: 1/1; position: relative; overflow: hidden;">
                                <div class="image-slider" id="slider-main" style="display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none;">
                                    ${fotos.map(url => `<img src="${url}" style="width: 100vw; height: 100vw; object-fit: cover; flex-shrink: 0; scroll-snap-align: start;">`).join('')}
                                </div>
                                <div class="photo-counter" style="position: absolute; bottom: 15px; right: 15px; background: rgba(0,0,0,0.6); color: #fff; padding: 4px 12px; border-radius: 15px; font-size: 12px;">
                                    <span id="counter">1</span>/${fotos.length}
                                </div>
                            </div>
                            <div class="product-info-box" style="padding: 20px;">
                                <div class="p-price-main" style="color: #ee4d2d; font-size: 28px; font-weight: bold;">R$ ${p.preco}</div>
                                <div class="p-name-main" style="font-size: 18px; margin-top: 8px; color: #333; font-weight: 500;">${p.nome}</div>
                                <button onclick="${funcAddDireto}" class="btn-whatsapp" style="width: 100%; background: #25d366; color: white; padding: 16px; border: none; border-radius: 8px; font-weight: bold; margin-top: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 10px;">
                                    <i class="fas fa-cart-plus"></i> ADICIONAR AO CARRINHO
                                </button>
                            </div>
                        </div>`;
                }
            } else if (p.owner === sellerId) {
                htmlGridLojista += `
                    <div class="card-menor" onclick="window.location.href='vitrine-lojista.html?seller=${sellerId}&product=${d.id}&modo=${modo}'" style="background: #fff; border: 1px solid ${modo === 'gourmet' ? '#f0f0f0' : '#eee'}; border-radius: ${modo === 'gourmet' ? '12px' : '4px'}; overflow: hidden; box-shadow: ${modo === 'gourmet' ? '0 2px 8px rgba(0,0,0,0.04)' : 'none'};">
                        <img src="${imgCapa}" style="width: 100%; aspect-ratio: 1/1; object-fit: cover;">
                        <div style="padding: 10px;">
                            <div style="font-size: 12px; font-weight: ${modo === 'gourmet' ? '600' : '400'}; height: 32px; overflow: hidden; color: #333; line-height: 1.2;">${p.nome}</div>
                            <div style="color: ${modo === 'gourmet' ? '#ea1d2c' : '#ee4d2d'}; font-weight: 800; margin-top: 4px; font-size: 14px;">R$ ${p.preco}</div>
                            <button onclick="event.stopPropagation(); ${temConfig ? funcAddConfig : funcAddDireto}" style="width: 100%; margin-top: 8px; background: transparent; border: 1px solid ${modo === 'gourmet' ? '#ea1d2c' : '#ddd'}; color: ${modo === 'gourmet' ? '#ea1d2c' : '#333'}; padding: 6px; border-radius: ${modo === 'gourmet' ? '6px' : '4px'}; font-size: 10px; font-weight: bold; cursor: pointer;">${modo === 'gourmet' ? '+ ADICIONAR' : '+ CARRINHO'}</button>
                        </div>
                    </div>`;
            }
        });

        mainContainer.innerHTML = htmlDestaque + `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 12px;">${htmlGridLojista}</div>`;
        const slider = document.getElementById('slider-main');
        if(slider) {
            slider.addEventListener('scroll', () => {
                const idx = Math.round(slider.scrollLeft / slider.offsetWidth);
                const c = document.getElementById('counter');
                if(c) c.innerText = idx + 1;
            });
        }
    } catch (e) { console.error("Erro na vitrine:", e); }
}

window.abrirConfigComida = async (id, montarGlobal = false) => {
    let p;
    let titulo = "";
    if (montarGlobal) {
        if(!lojistaInfoCache) return;
        p = {
            nome: lojistaInfoCache.montarTitulo || "Personalizado",
            variacoes: lojistaInfoCache.montarVariacoes || [],
            adicionais: lojistaInfoCache.montarAdicionais || [],
            preco: "0,00",
            owner: lojistaInfoCache.id,
            whatsapp: lojistaInfoCache.whatsapp,
            foto: lojistaInfoCache.fotoPerfil,
            isMontarGlobal: true
        };
        titulo = p.nome;
    } else {
        const pSnap = await getDoc(doc(db, "produtos", id));
        if (!pSnap.exists()) return;
        p = { id, ...pSnap.data() };
        titulo = p.nome;
    }
    itemAtualConfig = p;
    document.getElementById('modalNome').innerText = titulo;
    let content = "";
    if(p.variacoes && p.variacoes.length > 0) {
        content += `<div class="config-section"><div class="config-title">Escolha uma opção:</div>`;
        p.variacoes.forEach((v, idx) => {
            content += `<label class="config-option"><span>${v.nome} (+ R$ ${v.preco})</span><input type="radio" name="variacao" value="${idx}" onchange="window.atualizarPrecoModal()"></label>`;
        });
        content += `</div>`;
    }
    if(p.adicionais && p.adicionais.length > 0) {
        content += `<div class="config-section"><div class="config-title">Adicionais:</div>`;
        p.adicionais.forEach((a, idx) => {
            content += `<label class="config-option"><span>${a.nome} (+ R$ ${a.preco})</span><input type="checkbox" name="adicional" value="${idx}" onchange="window.atualizarPrecoModal()"></label>`;
        });
        content += `</div>`;
    }
    document.getElementById('modalContent').innerHTML = content;
    document.getElementById('overlayComida').style.display = 'block';
    document.getElementById('modalComida').classList.add('active');
    window.atualizarPrecoModal();
};

window.atualizarPrecoModal = () => {
    if(!itemAtualConfig) return;
    let total = itemAtualConfig.isMontarGlobal ? 0 : parseFloat(itemAtualConfig.preco.replace(',', '.'));
    const varSelected = document.querySelector('input[name="variacao"]:checked');
    if(varSelected) total += parseFloat(itemAtualConfig.variacoes[varSelected.value].preco.replace(',', '.'));
    document.querySelectorAll('input[name="adicional"]:checked').forEach(cb => {
        total += parseFloat(itemAtualConfig.adicionais[cb.value].preco.replace(',', '.'));
    });
    document.getElementById('btnConfirmarConfig').innerText = `ADICIONAR R$ ${total.toFixed(2).replace('.', ',')}`;
    document.getElementById('btnConfirmarConfig').onclick = () => {
        let nomeFinal = itemAtualConfig.nome;
        if(varSelected) nomeFinal += ` (${itemAtualConfig.variacoes[varSelected.value].nome})`;
        let extras = [];
        document.querySelectorAll('input[name="adicional"]:checked').forEach(cb => { extras.push(itemAtualConfig.adicionais[cb.value].nome); });
        if(extras.length > 0) nomeFinal += itemAtualConfig.isMontarGlobal ? ` [Montagem: ${extras.join(', ')}]` : ` + ${extras.join(', ')}`;
        const obs = document.getElementById('gourmet-obs') ? document.getElementById('gourmet-obs').value : "";
        if(obs) nomeFinal += ` [Obs: ${obs}]`;
        const img = itemAtualConfig.foto || (itemAtualConfig.fotos && itemAtualConfig.fotos[0]) || "";
        window.adicionarAoCarrinho(itemAtualConfig.id || 'montar_global', nomeFinal, total.toFixed(2).replace('.', ','), itemAtualConfig.owner, itemAtualConfig.whatsapp, img);
        document.getElementById('modalComida').classList.remove('active');
        document.getElementById('overlayComida').style.display = 'none';
    };
};