// js/painel-lojista.js
import { db, GetRegrasLojista } from './config.js'; 
import { collection, addDoc, getDocs, getDoc, query, where, deleteDoc, doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const userId = localStorage.getItem('userId');
if (!userId) window.location.href = 'login.html';

let userData = null;
let categoriaFixaPlanoBasico = null;
let contextoAtual = 'Geral'; // Contexto padrão

window.switchTab = (tab) => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.secao-painel').forEach(s => s.classList.remove('active'));
    
    if(tab === 'config') {
        document.querySelector('.tab-btn:nth-child(1)').classList.add('active');
        document.getElementById('aba-config').classList.add('active');
    } else {
        document.querySelector('.tab-btn:nth-child(2)').classList.add('active');
        document.getElementById('aba-vitrine').classList.add('active');
        carregarProdutos();
    }
};

window.trocarContexto = (contexto) => {
    contextoAtual = contexto;
    
    // UI Visual
    document.querySelectorAll('.radio-contexto').forEach(el => el.classList.remove('active'));
    if(contexto === 'Geral') document.getElementById('labelCtxGeral').classList.add('active');
    else document.getElementById('labelCtxComida').classList.add('active');

    document.getElementById('txtContextoPerfil').innerText = contexto;

    // Atualiza o select de categoria no formulário de produtos automaticamente
    const selectCat = document.getElementById('pCategoria');
    selectCat.value = contexto;
    if (window.toggleFormFields) window.toggleFormFields();

    // Mostra/Esconde card de montar
    const cardMontar = document.getElementById('card-config-montar');
    if(cardMontar) cardMontar.style.display = contexto === 'Comida' ? 'block' : 'none';

    // Carrega dados específicos do contexto (Nome e Foto)
    atualizarUIPerfil();
    carregarProdutos();
};

function atualizarUIPerfil() {
    if (!userData) return;

    // Lógica de Identidade Visual por Contexto
    const nomeCtx = (contextoAtual === 'Comida' ? userData.nomeLojaComida : userData.nomeLojaGeral) || userData.nomeLoja || "Minha Loja";
    const fotoCtx = (contextoAtual === 'Comida' ? userData.fotoPerfilComida : userData.fotoPerfilGeral) || userData.fotoPerfil;

    // Header
    document.getElementById('nomeLojaHead').innerText = nomeCtx;
    const imgHeader = document.getElementById('fotoLoja');
    if(imgHeader) imgHeader.src = fotoCtx || "https://via.placeholder.com/50";

    // Inputs
    document.getElementById('inputNomeLoja').value = nomeCtx;
    const preview = document.getElementById('previewPerfil');
    if(preview && fotoCtx) {
        preview.style.backgroundImage = `url(${fotoCtx})`;
        preview.style.display = 'block';
    } else if(preview) {
        preview.style.display = 'none';
    }
}

async function verificarStatus() {
    try {
        const docRef = doc(db, "usuarios", userId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            userData = docSnap.data();
            userData.id = userId; 
            
            const regras = GetRegrasLojista(userData);
            const estaAutorizado = userData.status === 'ativo' || userData.status === 'aprovado';
            
            document.getElementById('labelPlano').innerText = "Plano: " + (userData.planoAtivo || "Básico").toUpperCase();
            document.getElementById('labelPlano').style.color = regras.corPlano;
            
            const btnPublicar = document.getElementById('btn-salvar');
            const msgBloqueio = document.getElementById('msgAvisoAdmin');

            if (!estaAutorizado) {
                if(btnPublicar) btnPublicar.disabled = true;
                if(msgBloqueio) {
                    msgBloqueio.style.display = 'block';
                    msgBloqueio.innerText = "⚠️ Aguardando aprovação do administrador para publicar.";
                }
            } else {
                if(msgBloqueio) msgBloqueio.style.display = 'none';
                aplicarRegrasDePlanoNaInterface();
            }

            // Ativa Bloco de Contexto para Premium/VIP
            const plano = userData.planoAtivo || 'basico';
            if(plano === 'premium' || plano === 'vip') {
                document.getElementById('seletorContexto').style.display = 'block';
            }

            // Inicializa Interface no contexto padrão
            window.trocarContexto('Geral');

            if(userData.montarAtivo) {
                document.getElementById('checkMontarGlobal').checked = true;
                document.getElementById('resumo-montar-global').style.display = 'flex';
                document.getElementById('form-montar-global').style.display = 'none';
                document.getElementById('mTitulo').value = userData.montarTitulo || "";
                
                if(userData.montarVariacoes) {
                    document.getElementById('lista-variacoes-global').innerHTML = "";
                    userData.montarVariacoes.forEach(v => window.addConfigRow('lista-variacoes-global', v.nome, v.preco));
                }
                if(userData.montarAdicionais) {
                    document.getElementById('lista-adicionais-global').innerHTML = "";
                    userData.montarAdicionais.forEach(a => window.addConfigRow('lista-adicionais-global', a.nome, a.preco));
                }
            }
        }
    } catch (e) { console.error("Erro ao verificar status:", e); }
}

async function aplicarRegrasDePlanoNaInterface() {
    const infoCategoria = document.getElementById('restricaoCategoria');
    const selectCat = document.getElementById('pCategoria');

    if (userData.planoAtivo === 'basico' || !userData.planoAtivo) {
        const q = query(collection(db, "produtos"), where("owner", "==", userId));
        const snap = await getDocs(q);
        
        if (!snap.empty) {
            categoriaFixaPlanoBasico = snap.docs[0].data().categoria;
            selectCat.value = categoriaFixaPlanoBasico;
            selectCat.disabled = true;
            infoCategoria.innerText = `📌 Plano Básico: Você está usando a categoria ${categoriaFixaPlanoBasico.toUpperCase()}.`;
            if(window.toggleFormFields) window.toggleFormFields();
        } else {
            infoCategoria.innerText = "💡 Plano Básico: O primeiro produto definirá sua categoria única (Comida ou Geral).";
        }
    } else {
        infoCategoria.innerText = `✨ Plano Profissional: Editando contexto ${contextoAtual.toUpperCase()}.`;
        infoCategoria.style.background = "#d4edda";
        infoCategoria.style.color = "#155724";
        selectCat.disabled = true; // Força usar o seletor de contexto do topo
    }
}

document.getElementById('btnSalvarNome').onclick = async () => {
    const novoNome = document.getElementById('inputNomeLoja').value;
    if(!novoNome) return alert("Digite um nome!");
    try {
        const updateData = {};
        if(userData.planoAtivo === 'premium' || userData.planoAtivo === 'vip') {
            const campo = contextoAtual === 'Comida' ? 'nomeLojaComida' : 'nomeLojaGeral';
            updateData[campo] = novoNome;
        } else {
            updateData.nomeLoja = novoNome;
        }

        await updateDoc(doc(db, "usuarios", userId), updateData);
        
        // Atualiza localmente para não precisar de reload pesado
        if(contextoAtual === 'Comida') userData.nomeLojaComida = novoNome;
        else userData.nomeLojaGeral = novoNome;
        
        atualizarUIPerfil();
        alert("Nome atualizado para este contexto!");
    } catch (e) { alert("Erro ao atualizar nome."); }
};

document.getElementById('btn-salvar-montar').onclick = async () => {
    const btn = document.getElementById('btn-salvar-montar');
    const titulo = document.getElementById('mTitulo').value;
    const ativo = document.getElementById('checkMontarGlobal').checked;

    const variacoes = [];
    document.querySelectorAll('#lista-variacoes-global .item-config').forEach(row => {
        const n = row.querySelector('.conf-nome').value;
        const p = row.querySelector('.conf-preco').value;
        if(n) variacoes.push({nome: n, preco: p});
    });

    const adicionais = [];
    document.querySelectorAll('#lista-adicionais-global .item-config').forEach(row => {
        const n = row.querySelector('.conf-nome').value;
        const p = row.querySelector('.conf-preco').value;
        if(n) adicionais.push({nome: n, preco: p});
    });

    btn.innerText = "Salvando...";
    try {
        await updateDoc(doc(db, "usuarios", userId), { 
            montarAtivo: ativo,
            montarTitulo: titulo,
            montarVariacoes: variacoes,
            montarAdicionais: adicionais
        });
        
        if(ativo) {
            document.getElementById('form-montar-global').style.display = 'none';
            document.getElementById('resumo-montar-global').style.display = 'flex';
        }
        
        alert("Configuração de montagem salva!");
        btn.innerText = "SALVAR CONFIGURAÇÃO MONTAR";
    } catch (e) { alert("Erro ao salvar."); btn.innerText = "SALVAR CONFIGURAÇÃO MONTAR"; }
};

document.getElementById('inputFotoPerfil').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    const statusText = document.getElementById('uploadStatus');
    if (!file) return;
    statusText.innerText = "Enviando...";
    try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", "pedeairapido");
        const response = await fetch("https://api.cloudinary.com/v1_1/de0cvvii9/image/upload", { method: "POST", body: formData });
        const data = await response.json();
        
        const updateData = {};
        if(userData.planoAtivo === 'premium' || userData.planoAtivo === 'vip') {
            const campo = contextoAtual === 'Comida' ? 'fotoPerfilComida' : 'fotoPerfilGeral';
            updateData[campo] = data.secure_url;
            if(contextoAtual === 'Comida') userData.fotoPerfilComida = data.secure_url;
            else userData.fotoPerfilGeral = data.secure_url;
        } else {
            updateData.fotoPerfil = data.secure_url;
            userData.fotoPerfil = data.secure_url;
        }

        await updateDoc(doc(db, "usuarios", userId), updateData);
        atualizarUIPerfil();
        statusText.innerText = "Foto atualizada!";
    } catch (error) { statusText.innerText = "Erro ao enviar."; }
});

async function carregarProdutos() {
    const container = document.getElementById('lista-produtos');
    if (!container) return;
    try {
        // Filtra produtos pelo dono E pela categoria do contexto atual
        const q = query(
            collection(db, "produtos"), 
            where("owner", "==", userId),
            where("categoria", "==", contextoAtual)
        );
        
        const snap = await getDocs(q);
        container.innerHTML = "";
        const contador = document.getElementById('contadorProd');
        if(contador) contador.innerText = `${snap.size} itens (${contextoAtual})`;
        
        snap.forEach(d => {
            const p = d.data();
            let img = p.foto || (p.fotos && p.fotos[0]) || "https://via.placeholder.com/150";
            container.innerHTML += `
                <div class="prod-card">
                    <button class="btn-del" onclick="excluirProd('${d.id}')">&times;</button>
                    <img src="${img}" class="prod-img">
                    <div class="prod-details">
                        <div class="prod-name">${p.nome}</div>
                        <div class="prod-price">R$ ${p.preco}</div>
                    </div>
                </div>`;
        });
    } catch (e) { console.error(e); }
}

document.getElementById('btn-salvar').onclick = async () => {
    const btn = document.getElementById('btn-salvar');
    const fInput = document.getElementById('pFoto');
    const nome = document.getElementById('pNome').value;
    const preco = document.getElementById('pPreco').value;
    const categoria = document.getElementById('pCategoria').value;
    const tipo = document.getElementById('pTipo').value;

    if (!nome || !preco) return alert("Preencha nome e preço.");
    if (!categoria) return alert("Selecione um setor!");
    if (document.getElementById('groupTipoProduto').style.display !== 'none' && !tipo) {
        return alert("Selecione o tipo de produto!");
    }
    if (fInput.files.length === 0) return alert("Selecione ao menos uma foto.");

    btn.innerText = "Publicando...";
    btn.disabled = true;

    try {
        const urls = [];
        for (let i = 0; i < fInput.files.length; i++) {
            const fd = new FormData();
            fd.append("file", fInput.files[i]);
            fd.append("upload_preset", "pedeairapido");
            const res = await fetch("https://api.cloudinary.com/v1_1/de0cvvii9/image/upload", { method: "POST", body: fd });
            const data = await res.json();
            if (data.secure_url) urls.push(data.secure_url);
        }

        let tamanhos = [];
        let numeracao = "";
        if(categoria === 'Geral' && tipo === 'roupa') {
            document.querySelectorAll('input[name="tam"]:checked').forEach(el => tamanhos.push(el.value));
            numeracao = document.getElementById('pNumeracao').value;
        }

        await addDoc(collection(db, "produtos"), {
            nome, 
            preco, 
            owner: userId, 
            turbo: "nao", 
            fotos: urls, 
            foto: urls[0],
            descricao: document.getElementById('pDesc').value,
            categoria: categoria,
            tipoProduto: tipo,
            tamanhosDisponiveis: tamanhos,
            numeracoes: numeracao,
            variacoes: [],
            adicionais: [],
            whatsapp: userData.whatsapp || "",
            createdAt: serverTimestamp()
        });

        alert("Produto cadastrado!");
        carregarProdutos(); // Atualiza sem recarregar tudo
        btn.disabled = false;
        btn.innerText = "PUBLICAR NA VITRINE";
    } catch (error) { 
        alert("Erro ao publicar."); 
        btn.disabled = false; 
        btn.innerText = "PUBLICAR NA VITRINE"; 
    } 
};

window.excluirProd = async (id) => { if(confirm("Excluir item?")) { await deleteDoc(doc(db, "produtos", id)); carregarProdutos(); } };
document.getElementById('btnSair').onclick = () => { localStorage.clear(); window.location.href = 'login.html'; };

verificarStatus();