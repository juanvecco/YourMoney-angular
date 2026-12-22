import { Categoria } from '../../../models/despesa.model';
import { Receita } from '../../../models/receita.model';

export const origensReceita = [
    { nome: 'Salário', icone: 'bi-briefcase', cor: 'var(--ym-primary)', nomes: ['salario', 'salarios'],
        exemplo: 'Pagamento mensal, adiantamento ou 13º salário.' },
    { nome: 'Rendimentos', icone: 'bi-graph-up-arrow', cor: 'var(--ym-investment)', nomes: ['rendimento', 'rendimentos'],
        exemplo: 'Juros recebidos, dividendos ou rendimentos de fundos imobiliários.' },
    { nome: 'Freelance', icone: 'bi-laptop', cor: 'var(--ym-success)', nomes: ['freelance', 'freelancer', 'freela'],
        exemplo: 'Serviços pontuais, consultorias ou aulas particulares.' },
    { nome: 'Aluguel', icone: 'bi-house-door', cor: 'var(--ym-warning)', nomes: ['aluguel', 'alugueis'],
        exemplo: 'Aluguel recebido por imóvel, vaga ou equipamento.' },
    { nome: 'Vendas', icone: 'bi-bag', cor: 'light-dark(#aa456e, #f69cc3)', nomes: ['venda', 'vendas'],
        exemplo: 'Venda de produtos ou de itens usados.' },
    { nome: 'Benefícios', icone: 'bi-gift', cor: 'light-dark(#3659ae, #95b4ff)', nomes: ['beneficio', 'beneficios'],
        exemplo: 'Aposentadoria, pensão ou auxílio recebido.' },
];

const iconesCategoria: Record<string, string> = {
    casa: 'bi-house-door', saude: 'bi-heart-pulse', alimentacao: 'bi-basket2', transporte: 'bi-car-front'
};

function chave(nome: string): string {
    return nome.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function origemConhecida(nome: string) {
    const normalizado = chave(nome);
    return origensReceita.find(origem => origem.nomes.includes(normalizado));
}

export function categoriaDaOrigem(categorias: Categoria[], origem: typeof origensReceita[number]) {
    return categorias.find(c => chave(c.descricao) === chave(origem.nome))
        ?? categorias.find(c => origemConhecida(c.descricao) === origem);
}

// Apenas no formulário. O identificador persistido é sempre o que a API retorna.
export const escolhaNova = (nome: string) => 'nova:' + nome;

export function origemDaReceita(receita: Pick<Receita, 'idCategoria' | 'categoriaDescricao' | 'categoriaIcone'>) {
    const nome = receita.categoriaDescricao?.trim();
    const origem = nome && origemConhecida(nome);
    return {
        chave: receita.idCategoria || nome || 'sem-categoria',
        nome: nome || 'Sem categoria',
        icone: origem ? origem.icone : (iconesCategoria[receita.categoriaIcone ?? ''] ?? (nome ? 'bi-tag' : 'bi-dash-circle')),
        cor: origem ? origem.cor : (nome ? 'light-dark(#236861, #73d6ce)' : 'var(--ym-muted)'),
    };
}
