import { Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges } from '@angular/core';
import { CommonModule, NgFor } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Categoria, CategoriaIcone, TipoMovimentacaoCategoria } from '../../../models/despesa.model';
import { CategoriaPayload } from '../../../services/categoria';

@Component({
  selector: 'app-criar-categoria',
  standalone: true,
  imports: [CommonModule, FormsModule, NgFor],
  templateUrl: './criar-categoria.html',
  styleUrl: './criar-categoria.css'
})
export class CriarCategoriaComponent implements OnInit, OnChanges, OnDestroy {
  @Input() categoria: Categoria | null = null;
  @Input() categorias: Categoria[] = [];
  @Input() editando = false;
  @Input() salvando = false;
  @Input() erroAoSalvar = '';

  @Output() salvar = new EventEmitter<{ id?: string; payload: CategoriaPayload }>();
  @Output() fechar = new EventEmitter<void>();

  descricao = '';
  tipoMovimentacao: TipoMovimentacaoCategoria = 'Despesa';
  naturezaId = '';
  naturezasPorTipo: { tipo: Categoria; naturezas: Categoria[] }[] = [];
  icone: CategoriaIcone = 'outros';
  erroDescricao = '';
  erroNatureza = '';
  private elementoQueAbriu: HTMLElement | null = null;

  readonly icones: { chave: CategoriaIcone; nome: string; classe: string }[] = [
    { chave: 'casa', nome: 'Casa', classe: 'bi-house-door' },
    { chave: 'saude', nome: 'Saúde', classe: 'bi-heart-pulse' },
    { chave: 'alimentacao', nome: 'Alimentação', classe: 'bi-basket2' },
    { chave: 'transporte', nome: 'Transporte', classe: 'bi-car-front' },
    { chave: 'outros', nome: 'Outros', classe: 'bi-stars' },
  ];

  constructor(private readonly elementRef: ElementRef<HTMLElement>) {}

  ngOnInit() {
    this.elementoQueAbriu = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.prepararFormulario();
    setTimeout(() => this.elementRef.nativeElement.querySelector<HTMLInputElement>('#categoriaDescricao')?.focus());
  }

  ngOnDestroy(): void {
    if (this.elementoQueAbriu?.isConnected) setTimeout(() => this.elementoQueAbriu?.focus());
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['categoria'] || changes['categorias']) {
      this.prepararFormulario();
    }
  }

  prepararFormulario() {
    const tiposDespesa = this.categorias.filter(c => !c.categoriaPaiId && this.eDespesa(c));
    this.naturezasPorTipo = tiposDespesa.map(tipo => ({
      tipo,
      naturezas: this.categorias.filter(c => c.categoriaPaiId === tipo.id && this.eDespesa(c)),
    })).filter(grupo => grupo.naturezas.length > 0);
    this.descricao = this.categoria?.descricao ?? '';
    this.tipoMovimentacao = this.categoria ? this.obterTipo(this.categoria) : 'Despesa';
    this.icone = this.categoria?.icone ?? 'outros';

    this.naturezaId = this.tipoMovimentacao === 'Despesa' ? this.categoria?.categoriaPaiId ?? this.naturezasPorTipo[0]?.naturezas[0]?.id ?? '' : '';
    this.erroDescricao = '';
    this.erroNatureza = '';
  }

  selecionarTipo(tipo: TipoMovimentacaoCategoria): void {
    this.tipoMovimentacao = tipo;
    this.naturezaId = tipo === 'Despesa' ? this.naturezasPorTipo[0]?.naturezas[0]?.id ?? '' : '';
    this.erroNatureza = '';
  }

  selecionarIcone(icone: CategoriaIcone): void {
    this.icone = icone;
  }

  classeIcone(chave: CategoriaIcone): string {
    return this.icones.find(item => item.chave === chave)?.classe ?? 'bi-stars';
  }

  nomeIcone(chave: CategoriaIcone): string {
    return this.icones.find(item => item.chave === chave)?.nome ?? 'Outros';
  }

  salvarCategoria() {
    const descricao = this.descricao.trim();
    this.erroDescricao = descricao ? '' : 'Informe um nome para a categoria.';
    this.erroNatureza = this.tipoMovimentacao === 'Despesa' && !this.naturezaId ? 'Escolha onde esta despesa será organizada.' : '';
    if (this.erroDescricao || this.erroNatureza || this.salvando) return;

    const natureza = this.categorias.find(c => c.id === this.naturezaId);

    this.salvar.emit({
      id: this.categoria?.id,
      payload: {
        descricao,
        tipoTransacao: natureza?.tipoTransacao ?? 1,
        tipoMovimentacao: this.tipoMovimentacao,
        icone: this.icone,
        categoriaPaiId: this.tipoMovimentacao === 'Despesa' ? this.naturezaId : null,
      }
    });
  }

  gerenciarTeclado(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.fecharModal();
      return;
    }
    if (event.key !== 'Tab') return;
    const controles = Array.from(this.elementRef.nativeElement.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )).filter(elemento => elemento.offsetParent !== null);
    if (!controles.length) return;
    const primeiro = controles[0];
    const ultimo = controles[controles.length - 1];
    if (event.shiftKey && document.activeElement === primeiro) {
      event.preventDefault();
      ultimo.focus();
    } else if (!event.shiftKey && document.activeElement === ultimo) {
      event.preventDefault();
      primeiro.focus();
    }
  }

  private eDespesa(categoria: Categoria): boolean {
    return !categoria.tipoMovimentacao || categoria.tipoMovimentacao === 'Despesa';
  }

  private obterTipo(categoria: Categoria): TipoMovimentacaoCategoria {
    return categoria.tipoMovimentacao ?? 'Despesa';
  }

  fecharModal() {
    this.fechar.emit();
  }
}
