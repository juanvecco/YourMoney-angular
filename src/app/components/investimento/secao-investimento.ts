import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MetaMensal } from '../../models/meta-mensal.model';
import { FinancialValuePipe } from '../../pipes/financial-value.pipe';
import { FinancialNavigationContextService } from '../../services/financial-navigation-context.service';
import { MetaMensalService } from '../../services/meta-mensal';
import { PageHeaderComponent } from '../shared/page-header/page-header';
import { SecaoInvestimento } from './secoes';

@Component({
  standalone: true,
  imports: [DatePipe, FinancialValuePipe, PageHeaderComponent, RouterLink],
  templateUrl: './secao-investimento.html'
})
export class SecaoInvestimentoComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly service = inject(MetaMensalService);
  readonly secao: SecaoInvestimento = inject(ActivatedRoute).snapshot.data['secao'];
  readonly periodo = inject(FinancialNavigationContextService).period().date;
  readonly plano = this.secao.caminho === 'aportes';
  metas: MetaMensal[] = [];
  estado: 'carregando' | 'erro' | 'pronto' = 'carregando';

  constructor() {
    if (!this.secao.indisponivel) this.carregar();
  }

  carregar() {
    this.estado = 'carregando';
    this.service.obterResumo(this.periodo.getMonth() + 1, this.periodo.getFullYear())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: resumo => {
          this.metas = resumo.metas.filter(meta => meta.grupoObjetivoInvestimentoId);
          this.estado = 'pronto';
        },
        error: () => this.estado = 'erro'
      });
  }
}
