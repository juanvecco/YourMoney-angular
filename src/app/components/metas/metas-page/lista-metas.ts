import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { MetaMensal, MetasMensaisResumo } from '../../../models/meta-mensal.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { planejamentoMensal, preferenciaMeta, progressoMeta, visualMeta } from './planejamento-mensal';

@Component({
  selector: 'app-lista-metas',
  imports: [FinancialValuePipe, DecimalPipe],
  templateUrl: './lista-metas.html',
  styleUrl: './lista-metas.scss'
})
export class ListaMetasComponent {
  readonly resumo = input.required<MetasMensaisResumo>();
  readonly objetivos = input.required<boolean>();
  readonly editar = output<MetaMensal>();
  readonly excluir = output<MetaMensal>();
  readonly confirmar = output<MetaMensal>();
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
  readonly linhas = computed(() => this.resumo().metas.map(meta => ({
    meta, ...progressoMeta(meta), visual: visualMeta(meta.nome, preferenciaMeta(meta.id))
  })));
  readonly totalConfirmado = computed(() => planejamentoMensal(this.resumo()).confirmado);
  aberta = '';
}
