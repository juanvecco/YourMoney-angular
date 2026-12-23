import { DecimalPipe } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { SubtotalGrupoInvestimento, SubtotalTipoAtivoInvestimento } from '../../../models/investimento.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';

@Component({
  selector: 'app-subtotais-investimentos',
  imports: [DecimalPipe, FinancialValuePipe],
  template: `
    <section class="ym-card ym-card-pad">
      <h2 class="ym-section-title">Por objetivo</h2>
      @if (filtrado()) { <small>Distribuição dos ativos selecionados</small> }
      <ul>
        @for (grupo of grupos(); track grupo.grupoObjetivoId) {
          <li>
            <span>{{ grupo.nome }} <small>({{ grupo.quantidadeInvestimentos }})</small></span>
            <span class="valor">
              <strong>{{ grupo.valorAtual | financialValue }}</strong>
              @if (!oculto()) {
                <small class="ym-objective-percentage">{{ grupo.percentual | number:'1.1-1' }}%</small>
              }
            </span>
          </li>
        }
      </ul>
      @if (tipos().length) {
        <h3>Por tipo de ativo</h3>
        <small>Valor integral dos ativos selecionados</small>
        <ul>
          @for (tipo of tipos(); track tipo.tipoAtivo) {
            <li>
              <span>{{ tipo.nome }} <small>({{ tipo.quantidadeInvestimentos }})</small></span>
              <strong>{{ tipo.valorAtual | financialValue }}</strong>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    h3 { font-size: 1rem; margin: 1rem 0 0; }
    ul { list-style: none; padding: 0; margin: .6rem 0 0; display: grid; gap: .65rem; font-size: .9rem; }
    li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .75rem; }
    li > :last-child { font-variant-numeric: tabular-nums; overflow-wrap: normal; }
    li + li { padding-top: .55rem; border-top: 1px solid var(--ym-border); }
    small { color: var(--ym-muted); }
    .valor { display: grid; justify-items: end; align-content: start; }
  `
})
export class SubtotaisInvestimentosComponent {
  readonly grupos = input.required<SubtotalGrupoInvestimento[]>();
  readonly tipos = input.required<SubtotalTipoAtivoInvestimento[]>();
  readonly filtrado = input.required<boolean>();
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
}
