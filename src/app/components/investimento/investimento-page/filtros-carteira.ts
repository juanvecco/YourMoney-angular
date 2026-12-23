import { Component, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GrupoObjetivoInvestimento } from '../../../models/investimento-grupo.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FiltroTipoAtivo, visualTipoAtivo } from './tipo-ativo';

@Component({
  selector: 'app-filtros-carteira',
  imports: [FormsModule, FinancialValuePipe],
  templateUrl: './filtros-carteira.html',
  styleUrl: './filtros-carteira.scss'
})
export class FiltrosCarteiraComponent {
  readonly titulo = input.required<string>();
  readonly quantidade = input.required<number>();
  readonly busca = model.required<string>();
  readonly grupos = input.required<GrupoObjetivoInvestimento[] | null>();
  readonly grupo = input.required<string>();
  readonly tipo = input.required<FiltroTipoAtivo>();
  readonly totalFiltrado = input.required<number | null>();
  readonly quantidadeFiltrada = input.required<number>();
  readonly filtrar = output<string>();
  readonly limpar = output<void>();

  get nomeTipo(): string {
    const tipo = this.tipo();
    return visualTipoAtivo(tipo === 'todos' || tipo === 'naoClassificado' ? null : tipo).rotulo;
  }

  get nomeFiltroObjetivo(): string {
    const grupo = this.grupos()?.find(item => item.id === this.grupo());
    return grupo ? this.nomeGrupoObjetivo(grupo) : 'Sem objetivos';
  }

  nomeGrupoObjetivo(grupo: GrupoObjetivoInvestimento): string {
    const pai = this.grupos()?.find(item => item.id === grupo.grupoPaiId);
    return pai ? `${pai.nome} › ${grupo.nome}` : grupo.nome;
  }
}
