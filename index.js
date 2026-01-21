import { db } from './config.js';
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let todosProdutos = [];
let modoAtual = 'products';
let filtroChip = '';
let filtroTexto = '';
let animationId = null;

const MAPAS_FILTROS = {
    'products': {
        'eletrônicos': ['ventilador', 'tv', 'televisao', 'eletronico', 'fone', 'liquidificador', 'eletro', 'aparelho', 'som', 'computador', 'notebook', 'pc', 'bivolt', 'voltagem', 'microondas', 'geladeira'],
        'celulares': ['celular', 'smartphone', 'iphone', 'samsung', 'xiaomi', 'motorola', 'redmi', 'android', 'ios', 'capinha', 'carregador'],
        'ferramentas': ['ferramenta', 'furadeira', 'makita', 'serra', 'pa', 'martelo', 'chave', 'parafusadeira', 'trena', 'alicate'],
        'promoção': ['promoção', 'promocao', 'oferta', 'queima', 'desconto', 'liquidando', 'barato', 'off']
    },
    'restaurants': {
        'lanches': ['lanche', 'hamburguer', 'hambúrguer', 'pastel', 'pizza', 'sanduiche', 'artesanal', 'hot dog'],
        'bebidas': ['bebida', 'refrigerante', 'suco', 'água', 'coca', 'guaraná', 'cerveja', 'vinho', 'refri'],
        'sorvetes': ['sorvete', 'picolé', 'açaí', 'gelato', 'casquinha'],
        'doces': ['doce', 'bolo', 'chocolate', 'brownie', 'pudim', 'torta', 'confeitaria'],
        'salgados': ['salgado', 'coxinha', 'empada', 'quibe', 'kibe', 'enroladinho', 'esfiha']
    },
    'classifieds': {
        'veículos': ['carro', 'moto', 'caminhão', 'veiculo', 'automóvel', 'pick-up', 'carreta'],
        'imóveis': ['casa', 'lote', 'terreno', 'imóvel', 'apartamento', 'sitio', 'fazenda', 'aluguel'],
        'animais': ['gado', 'boi', 'vaca', 'cavalo', 'porco', 'ovino', 'bezerro', 'nelore'],
        'máquinas': ['trator', 'máquina', 'equipamento', 'agricola', 'ferramenta usada', 'industrial'],
        'outros': []
    }
};

const CHIPS_POR_MODO = {
    'products': ['Todos', 'Eletrônicos', 'Celulares', 'Ferramentas', 'Promoção'],
    'restaurants': ['Todos', 'Lanches', 'Bebidas', 'Sorvetes', 'Doces', 'Salgados'],
    'classifieds': ['Todos', 'Veículos', 'Imóveis', 'Animais', 'Máquinas', 'Outros']
};

function normalizar(texto) {
    return texto ? texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "";
}

async function inicializar() {
    try {
        const snap = await getDocs(collection(db, "produtos"));
        todosProdutos = [];
        snap.forEach(d => todosProdutos.push({ id: d.id, ...d.data() }));
        todosProdutos.sort((a, b) => (a.turbo === 'sim' ? 0 : 1) - (b.turbo === 'sim' ? 0 : 1));
        renderizarCarrosselAutomatico();
        renderizarFiltros();
        renderizarProdutos();
    } catch (e) { console.error("Erro:", e); }
}

function renderizarCarrosselAutomatico() {
    const track = document.getElementById('carouselTrack');
    if (!track) return;
    const categoriaFirebase = modoAtual === 'restaurants' ? 'Comida' : (modoAtual === 'classifieds' ? 'Classificados' : 'Geral');
    const pool = todosProdutos.filter(p => p.turbo === 'sim' && p.categoria === categoriaFirebase);
    const normais = todosProdutos.filter(p => p.turbo !== 'sim' && p.categoria === categoriaFirebase);
    const data = [...pool, ...pool, ...normais].slice(0, 15);
    
    if (data.length === 0) {
        document.getElementById('featuredStrip').style.display = 'none';
        return;
    } else {
        document.getElementById('featuredStrip').style.display = 'block';
    }

    const paramModo = modoAtual === 'restaurants' ? 'gourmet' : 'produto';
    track.innerHTML = data.map(p => {
        const img = p.foto || (p.fotos && p.fotos[0]) || "https://via.placeholder.com/150";
        return `
            <div class="banner-box" onclick="window.location.href='vitrine-lojista.html?seller=${p.owner}&product=${p.id}&modo=${paramModo}'">
                <img src="${img}" loading="lazy">
                <div class="banner-overlay"><span class="banner-price">R$ ${p.preco}</span></div>
            </div>`;
    }).join('');
    
    if (animationId) cancelAnimationFrame(animationId);
    
    let scrollPos = 0;
    let isTouching = false;

    // Listeners passivos apenas para controle de estado, sem travar o loop
    track.addEventListener('touchstart', () => { isTouching = true; }, { passive: true });
    track.addEventListener('touchend', () => { 
        isTouching = false; 
        scrollPos = track.scrollLeft; // Sincroniza posição para retomar fluido
    }, { passive: true });

    function step() {
        // CORREÇÃO: Autoplay roda SEMPRE. 
        // Se o usuário estiver tocando, apenas sincronizamos a variável para não haver "pulo" ao soltar.
        if (!isTouching) {
            scrollPos += 0.6; // Velocidade original restaurada
            if (scrollPos >= track.scrollWidth / 2) scrollPos = 0;
            track.scrollLeft = scrollPos;
        } else {
            scrollPos = track.scrollLeft; 
        }
        animationId = requestAnimationFrame(step);
    }
    animationId = requestAnimationFrame(step);
}

function renderizarFiltros() {
    const container = document.getElementById('chipContainer');
    if (!container) return;
    container.innerHTML = CHIPS_POR_MODO[modoAtual].map((nome, index) => `
        <div class="filter-chip ${normalizar(nome) === filtroChip || (filtroChip === '' && index === 0) ? 'active' : ''}" 
             onclick="filtrarPorPalavra('${nome === 'Todos' ? '' : nome}', this)">
            ${nome}
        </div>`).join('');
}

function renderizarProdutos() {
    const grid = document.getElementById('grid-produtos');
    if (!grid) return;
    grid.innerHTML = "";
    
    const filtrados = todosProdutos.filter(p => {
        if (modoAtual === 'restaurants' && p.categoria !== 'Comida') return false;
        if (modoAtual === 'products' && p.categoria !== 'Geral') return false;
        if (modoAtual === 'classifieds' && p.categoria !== 'Classificados') return false;
        const textoCard = normalizar(`${p.nome} ${p.descricao || ''}`);
        if (filtroTexto && !textoCard.includes(normalizar(filtroTexto))) return false;
        if (filtroChip && filtroChip !== '') {
            const keywords = MAPAS_FILTROS[modoAtual][filtroChip] || [];
            if (!keywords.some(k => textoCard.includes(normalizar(k))) && !textoCard.includes(normalizar(filtroChip))) return false;
        }
        return true;
    });

    const paramModo = modoAtual === 'restaurants' ? 'gourmet' : 'produto';

    filtrados.forEach(p => {
        const img = p.foto || (p.fotos && p.fotos[0]) || "https://via.placeholder.com/300";
        if (modoAtual === 'restaurants') {
            grid.innerHTML += `
                <div class="gourmet-card" onclick="window.location.href='vitrine-lojista.html?seller=${p.owner}&product=${p.id}&modo=${paramModo}'">
                    <div class="gourmet-img-box"><img src="${img}" loading="lazy"></div>
                    <div class="gourmet-body">
                        <div class="gourmet-name">${p.nome}</div>
                        <div class="gourmet-price">R$ ${p.preco}</div>
                    </div>
                </div>`;
        } else {
            grid.innerHTML += `
                <div class="product-card" onclick="window.location.href='vitrine-lojista.html?seller=${p.owner}&product=${p.id}&modo=${paramModo}'">
                    <div class="img-box"><img src="${img}" loading="lazy"></div>
                    <div class="card-body">
                        <div class="p-name">${p.nome}</div>
                        <div class="p-price">R$ ${p.preco}</div>
                        <button class="btn-add-main" onclick="event.stopPropagation(); window.adicionarAoCarrinho('${p.id}', '${p.nome}', '${p.preco}', '${p.owner}', '${p.whatsapp}', '${img}')">
                            Adicionar
                        </button>
                    </div>
                </div>`;
        }
    });
}

window.filtrarPorPalavra = (termo, elemento) => {
    filtroChip = normalizar(termo);
    document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
    elemento.classList.add('active');
    renderizarProdutos();
};

window.addEventListener('changeMode', (e) => {
    modoAtual = e.detail;
    filtroChip = ''; 
    const logo = document.getElementById('main-logo');
    if(logo) logo.innerText = modoAtual === 'restaurants' ? 'Pede Aí Gourmet' : (modoAtual === 'classifieds' ? 'Pede Aí Classificados' : 'Pede Aí');
    renderizarCarrosselAutomatico();
    renderizarFiltros();
    renderizarProdutos();
});

document.getElementById('inputBusca')?.addEventListener('input', (e) => {
    filtroTexto = e.target.value;
    renderizarProdutos();
});

inicializar();