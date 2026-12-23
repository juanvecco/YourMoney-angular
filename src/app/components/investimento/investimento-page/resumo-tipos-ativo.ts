import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { SubtotalTipoAtivoInvestimento } from '../../../models/investimento.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { FiltroTipoAtivo, visualTipoAtivo } from './tipo-ativo';

@Component({
  selector: 'app-resumo-tipos-ativo',
  imports: [DecimalPipe, FinancialValuePipe],
  template: `
    <section class="ym-card ym-card-pad" aria-labelledby="tituloTiposAtivo">
      <h2 class="ym-section-title" id="tituloTiposAtivo">Carteira por tipo</h2>
      <strong class="total">{{ total() | financialValue }}</strong>
      @if (!oculto() && tipos().length > 1 && total() > 0) {
        <div class="barra" aria-hidden="true">
          @for (tipo of tipos(); track tipo.chave) {
            <span [style.flex-grow]="tipo.valorAtual" [style.background]="tipo.cor"></span>
          }
        </div>
      }
      <div class="atalhos">
        <small>Selecione para filtrar</small>
        @if (filtro() !== 'todos') {
          <button type="button" (click)="filtrar.emit('todos')">Ver todos</button>
        }
      </div>
      <div class="tipos">
        @for (tipo of tipos(); track tipo.chave) {
          @let ativo = filtro() === tipo.chave;
          <button type="button" class="tipo" [style.--cor]="tipo.cor" [attr.aria-pressed]="ativo"
            [attr.aria-label]="'Filtrar por ' + tipo.rotulo" [attr.aria-describedby]="'saldo-' + tipo.chave"
            (click)="filtrar.emit(ativo ? 'todos' : tipo.chave)">
            <i class="bi {{ tipo.icone }}" aria-hidden="true">
              @if (ativo) { <i class="bi bi-check-circle-fill"></i> }
            </i>
            <span [id]="'saldo-' + tipo.chave">
              <b>{{ tipo.rotulo }}</b>
              <small>{{ tipo.quantidadeInvestimentos }} {{ tipo.quantidadeInvestimentos === 1 ? 'ativo' : 'ativos' }}</small>
              <strong>{{ tipo.valorAtual | financialValue }}</strong>
              @if (!oculto() && total() > 0) {
                <small>{{ tipo.percentual | number:'1.0-1' }}%</small>
              }
            </span>
          </button>
        }
      </div>
      @if (tipos().length === 1 && tipos()[0].tipoAtivo === null) {
        <p>Edite um investimento para indicar o tipo de ativo.</p>
      }
    </section>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    .total { display: block; font-size: 1.45rem; margin-top: .3rem; overflow-wrap: anywhere; }
    .barra { display: flex; height: .55rem; border-radius: 1rem; overflow: hidden; gap: 3px; margin-top: .75rem; }
    .barra span { flex-basis: 0; }
    .atalhos { display: flex; align-items: center; justify-content: space-between; gap: .4rem; flex-wrap: wrap; margin: .65rem 0 .35rem; }
    small, p { color: var(--ym-muted); font-size: .8rem; }
    p { margin: .5rem 0 0; }
    button { border: 0; background: none; color: var(--ym-primary); font-weight: 600; font-size: .82rem; padding: 0; }
    button:focus-visible { outline: 2px solid var(--ym-focus); outline-offset: 1px; }
    .tipos { display: grid; gap: .2rem .9rem; grid-template-columns: repeat(auto-fit,minmax(min(100%,18rem),1fr)); }
    .tipo {
      display: flex; align-items: center; gap: .55rem; border-radius: var(--ym-radius-sm);
      text-align: left; padding: .6rem .4rem; color: var(--ym-text); font-size: .875rem; font-weight: 400;
    }
    .tipo:hover, .tipo[aria-pressed=true] { background: color-mix(in srgb, var(--cor) 9%, var(--ym-surface)); }
    .tipo[aria-pressed=true] { box-shadow: inset 0 0 0 1px var(--cor); }
    .tipo span { flex: 1; display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 0 .35rem; overflow-wrap: anywhere; }
    .tipo small:first-of-type { grid-row: 2; }
    .tipo strong, .tipo small:nth-child(4) { text-align: right; font-variant-numeric: tabular-nums; }
    .tipo i { color: var(--cor); }
    .tipo > i {
      display: grid; position: relative; place-items: center; flex: 0 0 2rem; height: 2rem; font-size: 1.05rem;
      border-radius: .6rem; background: color-mix(in srgb, var(--cor) 12%, var(--ym-surface));
    }
    .bi-check-circle-fill {
      position: absolute; bottom: -.25rem; right: -.25rem; border-radius: 50%;
      background: var(--ym-surface); font-size: .8rem; line-height: 1;
    }
    @container (max-width: 325px) {
      .tipo strong { text-align: left; }
      .tipo small:first-of-type { grid-row: auto; text-align: right; }
      .tipo { font-size: .82rem; }
    }
  `
})
export class ResumoTiposAtivoComponent {
  readonly distribuicao = input.required<(SubtotalTipoAtivoInvestimento & { percentual: number })[]>();
  readonly total = input.required<number>();
  readonly filtro = input.required<FiltroTipoAtivo>();
  readonly filtrar = output<FiltroTipoAtivo>();
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
  readonly tipos = computed(() => this.distribuicao().map(item => ({
    ...item, ...visualTipoAtivo(item.tipoAtivo), chave: item.tipoAtivo ?? 'naoClassificado' as const
  })));
}
