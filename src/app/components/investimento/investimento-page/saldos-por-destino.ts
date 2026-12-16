import { Component, Input } from '@angular/core';
import { GrupoObjetivoResumo } from '../../../models/investimento-grupo.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';

@Component({
  selector: 'app-saldos-por-destino',
  standalone: true,
  imports: [FinancialValuePipe],
  template: `
    @if (destinos; as saldos) {
      @if (saldos.length > 1 || (saldos.length === 1 && saldos[0].destino !== 'Destino não informado')) {
        <div class="ym-destination-summary">
          <h4>Por destino / titular</h4>
          <dl>
            @for (saldo of saldos; track saldo.destino) {
              <div>
                <dt><i class="bi bi-person" aria-hidden="true"></i>{{ saldo.destino }}</dt>
                <dd>{{ moeda.format(saldo.valor) | financialValue }}</dd>
              </div>
            }
          </dl>
        </div>
      }
    }
  `,
  styles: [`
    :host:empty { display: none; }
    .ym-destination-summary {
      padding: .8rem .9rem;
      border-radius: .75rem;
      background: var(--ym-surface-interactive);
      color: var(--ym-text);

      h4 { margin: 0 0 .3rem; font-size: .78rem; font-weight: 700; color: var(--ym-text-muted); }
      dl { margin: 0; font-size: .9rem; }
      dl > div { display: flex; flex-wrap: wrap; align-items: baseline; gap: .25rem .6rem; padding: .55rem 0; }
      dl > div + div { border-top: 1px solid var(--ym-border); }
      dl > div:last-child { padding-bottom: 0; }
      dt { display: flex; align-items: baseline; gap: .4rem; font-weight: 500; overflow-wrap: anywhere; }
      dd { margin: 0 0 0 auto; font-weight: 750; font-variant-numeric: tabular-nums; }
    }
  `]
})
export class SaldosPorDestinoComponent {
  @Input() destinos: GrupoObjetivoResumo['saldosPorDestino'];
  readonly moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
}
