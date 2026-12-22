import { PageHeaderComponent } from '../../shared/page-header/page-header';
import { Component, DestroyRef, ElementRef, EventEmitter, Output, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { GrupoObjetivoResumo } from '../../../models/investimento-grupo.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { InvestimentoGrupoService } from '../../../services/investimento-grupo';

const centavos = (valor: number) => Math.round(valor * 100);
const mesExtenso = (data: Date) => data.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

export function calcularPlano(saldo: number, alvo: number, data: string, hoje: Date) {
  const guardado = centavos(saldo);
  const objetivo = centavos(alvo);
  const falta = Math.max(0, objetivo - guardado);
  const [ano, mes] = data.split('-').map(Number);
  const meses = data ? (ano - hoje.getFullYear()) * 12 + mes - 1 - hoje.getMonth() : 0;
  return {
    falta: falta / 100,
    percentual: objetivo ? Math.min(100, Math.floor(100 * guardado / objetivo)) : 0,
    meses,
    prazo: data ? mesExtenso(new Date(ano, mes - 1, 1)) : '',
    mensal: meses > 0 ? Math.ceil(falta / meses) / 100 : 0
  };
}

export function montarPainel(grupos: GrupoObjetivoResumo[], hoje: Date) {
  const ativos = grupos.filter(g => g.ativo !== false);
  const comAlvo = ativos.filter(g => !!g.valorAlvo);
  const ids = new Set(comAlvo.map(g => g.id));
  const planos = comAlvo.map(g => ({
    grupo: g,
    ...calcularPlano(g.valorAtualCarteira, g.valorAlvo!, g.dataAlvo ?? '', hoje),
    pai: g.grupoPaiId && ids.has(g.grupoPaiId) ? ativos.find(p => p.id === g.grupoPaiId)?.nome : null,
    icone: /carro|veículo|automóvel/i.test(g.nome) ? 'bi-car-front' :
      /viagem|viajar|férias/i.test(g.nome) ? 'bi-suitcase-lg' :
      /reserva/i.test(g.nome) ? 'bi-shield-check' : 'bi-bullseye'
  }));
  // O resumo da API já inclui o saldo dos filhos no objetivo principal.
  const principais = planos.filter(p => !p.pai);
  return {
    planos, semAlvo: ativos.filter(g => !g.valorAlvo),
    total: principais.reduce((s,p) => s + centavos(p.grupo.valorAtualCarteira), 0) / 100,
    falta: principais.reduce((s,p) => s + centavos(p.falta), 0) / 100,
    quantidade: principais.length
  };
}

@Component({
  standalone: true,
  selector: 'app-painel-metas',
  imports: [PageHeaderComponent, FormsModule, RouterLink, FinancialValuePipe],
  templateUrl: './painel-metas.html',
  styleUrl: './painel-metas.scss'
})
export class PainelMetasComponent {
  private readonly api = inject(InvestimentoGrupoService);
  private readonly destroy = inject(DestroyRef);
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
  @Output() alterado = new EventEmitter<void>();
  @ViewChild('editor') editor!: ElementRef<HTMLDialogElement>;
  private revisao = 0;
  hoje = new Date();
  painel = montarPainel([], this.hoje);
  estado: 'carregando' | 'erro' | 'pronto' = 'carregando';
  atual?: GrupoObjetivoResumo;
  nome = '';
  valor = '';
  data = '';
  salvando = false;
  erro = '';
  aviso = '';

  ngOnInit() { this.carregar(); }

  carregar() {
    const pedido = ++this.revisao;
    this.hoje = new Date();
    this.estado = 'carregando';
    this.api.resumo(this.hoje.getMonth() + 1, this.hoje.getFullYear())
      .pipe(takeUntilDestroyed(this.destroy)).subscribe({
        next: grupos => {
          if (pedido !== this.revisao) return;
          this.painel = montarPainel(grupos, this.hoje);
          this.estado = 'pronto';
        },
        error: () => { if (pedido === this.revisao) this.estado = 'erro'; }
      });
  }

  get inicio() {
    return mesExtenso(new Date(this.hoje.getFullYear(), this.hoje.getMonth() + 1, 1));
  }

  abrir(grupo?: GrupoObjetivoResumo) {
    this.atual = grupo;
    this.nome = grupo?.nome ?? '';
    this.valor = grupo?.valorAlvo?.toFixed(2).replace('.', ',') ?? '';
    this.data = grupo?.dataAlvo?.slice(0, 10) ?? '';
    this.erro = this.aviso = '';
    this.editor.nativeElement.showModal();
  }

  get alvo() {
    const texto = this.valor.trim();
    if (!/^(?:\d+(?:[.,]\d{1,2})?|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?)$/.test(texto)) return 0;
    const valor = Number(texto.replace(/\.(?=\d{3}(?:[.,]|$))/g, '').replace(',', '.'));
    return Number.isSafeInteger(centavos(valor)) ? valor : 0;
  }

  get previsao() {
    return calcularPlano(this.atual?.valorAtualCarteira ?? 0, this.alvo, this.data, this.hoje);
  }

  salvar() {
    if (this.salvando || this.oculto()) return;
    if (!this.nome.trim()) { this.erro = 'Dê um nome à sua meta.'; return; }
    if (!this.alvo) { this.erro = 'Informe um valor positivo em reais, como 12.000,00.'; return; }
    const dados = { nome: this.nome.trim(), valorAlvo: this.alvo, dataAlvo: this.data || null };
    const g = this.atual;
    const pedido = g ? this.api.renomear(g.id, {
      ...dados, versao: g.versao, descricao: g.descricao, imagemUrl: g.imagemUrl, grupoPaiId: g.grupoPaiId
    }) : this.api.criar(dados);
    this.salvando = true;
    this.erro = '';
    pedido.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => {
        this.salvando = false;
        this.editor.nativeElement.close();
        this.aviso = g ? 'Plano atualizado.' : 'Meta criada. Em Investimentos, escolha essa meta ao distribuir o valor.';
        this.carregar();
        this.alterado.emit();
      },
      error: e => {
        this.salvando = false;
        this.erro = e.status === 409 ? 'Confira se esse nome já existe ou atualize a página antes de editar novamente.'
          : 'Não foi possível salvar. Confira o nome, o valor e a data e tente novamente.';
      }
    });
  }
}
