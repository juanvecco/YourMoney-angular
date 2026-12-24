import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MetasMensaisResumo } from '../../../models/meta-mensal.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { planejamentoMensal } from './planejamento-mensal';

@Component({
  selector: 'app-resumo-metas',
  imports: [FinancialValuePipe, DecimalPipe],
  templateUrl: './resumo-metas.html',
  styleUrl: './resumo-metas.scss'
})
export class ResumoMetasComponent {
  readonly resumo = input.required<MetasMensaisResumo>();
  readonly dados = computed(() => planejamentoMensal(this.resumo()));
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
}
