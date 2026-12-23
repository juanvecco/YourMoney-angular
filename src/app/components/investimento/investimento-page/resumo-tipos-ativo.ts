import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SubtotalTipoAtivoInvestimento, TIPOS_ATIVO } from '../../../models/investimento.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { FiltroTipoAtivo, visualTipoAtivo } from './tipo-ativo';

@Component({
  selector: 'app-resumo-tipos-ativo',
  imports: [DecimalPipe, FinancialValuePipe, FormsModule],
  template: `
    <section class="ym-card" aria-label="Carteira por tipo">
      <header>
        <h2 class="ym-section-title">Por tipo de ativo</h2>
        <span class="visually-hidden">Total {{ total() | financialValue }}</span>
        @if (filtro() !== 'todos') {
          <button type="button" (click)="filtrar.emit('todos')">Ver todos</button>
        }
        <label class="seletor" [class.ativo]="filtro() !== 'todos'">
          @if (filtro() === 'todos') { <span>Selecione para filtrar</span> }
          <i aria-hidden="true" class="bi bi-chevron-down"></i>
          <select id="filtroTipoAtivo" aria-label="Tipo de ativo" [ngModel]="filtro()" (ngModelChange)="filtrar.emit($event)">
            <option value="todos">Todos os tipos</option>
            <option value="naoClassificado">Não classificado</option>
            @for (tipo of opcoes; track tipo.codigo) {
              <option [value]="tipo.codigo">{{ tipo.nome }}</option>
            }
          </select>
        </label>
      </header>
      @if (!oculto() && tipos().length && total() > 0) {
        <div class="barra" aria-hidden="true">
          @for (tipo of tipos(); track tipo.chave) {
            @if (tipo.valorAtual > 0) {
              <span [style.flex-grow]="tipo.valorAtual" [style.background]="tipo.cor"></span>
            }
          }
        </div>
      }
      <div class="tipos">
        @for (tipo of tipos(); track tipo.chave) {
          @let ativo = filtro() === tipo.chave;
          <button type="button" class="tipo" [style.--cor]="tipo.cor" [attr.aria-pressed]="ativo"
            [attr.aria-label]="'Filtrar por ' + tipo.rotulo" [attr.aria-describedby]="'saldo-' + tipo.chave"
            (click)="filtrar.emit(ativo ? 'todos' : tipo.chave)">
            <span class="rotulo"><i class="bi {{ ativo ? 'bi-check-lg' : tipo.icone }}" aria-hidden="true"></i>{{ tipo.rotulo }}</span>
            <strong [id]="'saldo-' + tipo.chave">{{ tipo.valorAtual | financialValue }}</strong>
            @if (!oculto() && total() > 0) {
              <small>{{ tipo.percentual | number:'1.0-1' }}%</small>
            }
          </button>
        }
      </div>
      @if (!tipos().length) {
        <p>A distribuição aparece após o primeiro cadastro.</p>
      } @else if (tipos().length === 1 && tipos()[0].tipoAtivo === null) {
        <p>Edite um investimento para indicar o tipo de ativo.</p>
      }
    </section>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    section { height: 100%; padding: 14px 18px; display: flex; flex-direction: column; gap: .65rem; }
    header, .rotulo, .seletor { display: flex; align-items: center; }
    header { flex-wrap: wrap; gap: 0 .45rem; }
    h2 { margin-right: auto; font-size: 1.05rem; }
    .seletor { position: relative; gap: .3rem; min-height: 32px; color: var(--ym-muted); font-size: .76rem; }
    .seletor.ativo { min-width: 24px; justify-content: center; color: var(--ym-primary); }
    select { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: pointer; }
    button { border: 0; background: none; color: var(--ym-primary); font-weight: 600; font-size: .8rem; padding: 0; }
    button:focus-visible, .seletor:focus-within { outline: 2px solid var(--ym-focus); outline-offset: 1px; }
    .barra { display: flex; height: .6rem; border-radius: 1rem; overflow: hidden; gap: 3px; }
    .barra span { flex-basis: 0; }
    .tipos { display: grid; flex: 1; margin: 0 -.4rem; }
    .tipo {
      display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 0 .5rem; align-items: center;
      text-align: left; color: var(--ym-text); border-radius: .6rem; min-height: 40px; padding: .25rem .4rem;
      font-size: .84rem; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; font-weight: 500;
    }
    .tipo:hover, .tipo[aria-pressed=true] { background: color-mix(in srgb, var(--cor) 9%, var(--ym-surface)); }
    .tipo[aria-pressed=true] { box-shadow: inset 0 0 0 1px var(--cor); }
    .rotulo { gap: .55rem; }
    .rotulo i {
      display: grid; place-items: center; flex: 0 0 1.9rem; height: 1.9rem; font-size: 1rem; color: var(--cor);
      border-radius: .6rem; background: color-mix(in srgb, var(--cor) 11%, var(--ym-surface));
    }
    small, p { color: var(--ym-muted); font-size: .77rem; }
    small { text-align: right; min-width: 3rem; }
    p { margin: 0; }
    @media (max-width: 767px) {
      section { padding: 10px 14px 14px; gap: .45rem; }
      .tipos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .tipo { grid-template-columns: minmax(0, 1fr) auto; font-size: .76rem; gap: 0 .25rem; min-height: 46px; }
      .tipo strong { grid-column: 1 / -1; grid-row: 2; font-size: .83rem; }
      .rotulo { gap: .3rem; }
      .rotulo i { flex-basis: .45rem; height: .45rem; background: var(--cor); font-size: 0; }
      [aria-pressed=true] i { font-size: .7rem; height: auto; background: none; }
      small { min-width: 0; }
    }
    @container (max-width: 325px) {
      .seletor span { display: none; }
      .seletor { min-width: 28px; justify-content: center; }
      .tipo { grid-template-columns: minmax(0, 1fr) auto; }
      .tipo strong { grid-column: 1 / -1; grid-row: 2; }
    }
  `
})
export class ResumoTiposAtivoComponent {
  readonly opcoes = TIPOS_ATIVO;
  readonly distribuicao = input.required<(SubtotalTipoAtivoInvestimento & { percentual: number })[]>();
  readonly total = input.required<number>();
  readonly filtro = input.required<FiltroTipoAtivo>();
  readonly filtrar = output<FiltroTipoAtivo>();
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
  readonly tipos = computed(() => this.distribuicao().map(item => ({
    ...item, ...visualTipoAtivo(item.tipoAtivo), chave: item.tipoAtivo ?? 'naoClassificado' as const
  })).sort((a, b) => b.valorAtual - a.valorAtual));
}
