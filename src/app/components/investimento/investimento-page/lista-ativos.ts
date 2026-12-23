import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { AlocacaoObjetivoInvestimento, Investimento } from '../../../models/investimento.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { visualTipoAtivo } from './tipo-ativo';

function alocacoesDoAtivo(ativo: Investimento): AlocacaoObjetivoInvestimento[] {
  if (ativo.alocacoesObjetivos?.length) return ativo.alocacoesObjetivos;
  if (!ativo.grupoObjetivoId) return [];
  return [{
    grupoObjetivoId: ativo.grupoObjetivoId,
    nomeObjetivo: ativo.grupoObjetivo?.nome,
    valorAlocado: ativo.valorAtual,
  }];
}

@Component({
  selector: 'app-lista-ativos',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FinancialValuePipe],
  templateUrl: './lista-ativos.html',
  styleUrl: './lista-ativos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.sem-objetivos]': '!objetivos()' },
})
export class ListaAtivosComponent {
  readonly itens = input.required<Investimento[]>();
  readonly total = input.required<number>();
  readonly objetivos = input.required<boolean>();
  readonly rendaSalarial = input.required<boolean>();
  readonly editar = output<Investimento>();
  readonly excluir = output<string>();

  readonly expandido = signal<string | null>(null);
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
  readonly linhas = computed(() => this.itens().map(ativo => {
    const alocacoes = this.objetivos() ? alocacoesDoAtivo(ativo) : [];
    const quantidade = new Set(alocacoes.map(item => item.grupoObjetivoId)).size;
    const objetivo = quantidade > 1 ? quantidade + ' objetivos' : alocacoes[0]?.nomeObjetivo || 'Objetivo';
    const destinos = alocacoes.map(item => item.destino).filter(nome => nome && nome !== 'Destino não informado');
    return {
      ativo,
      tipo: visualTipoAtivo(ativo.tipoAtivo),
      alocacoes,
      objetivo: quantidade ? objetivo : 'Sem objetivos',
      destinos: [...new Set(destinos)].join(' · '),
    };
  }));
}
