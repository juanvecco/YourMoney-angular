import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output } from '@angular/core';

export type SecaoOverview = 'perfil' | 'acessibilidade' | 'categorias' | 'contas';

@Component({
  selector: 'app-configuracao-overview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './configuracao-overview.html',
  styleUrl: './configuracao-overview.css',
})
export class ConfiguracaoOverviewComponent {
  @Output() readonly sectionSelect = new EventEmitter<SecaoOverview>();

  readonly mesAtual = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date());
  readonly atalhos: { secao: SecaoOverview; titulo: string; descricao: string; icone: string }[] = [
    { secao: 'perfil', titulo: 'Perfil', descricao: 'Consulte os dados associados à sua conta.', icone: 'bi-person' },
    { secao: 'acessibilidade', titulo: 'Acessibilidade', descricao: 'Ajuste a leitura e a apresentação.', icone: 'bi-universal-access' },
    { secao: 'categorias', titulo: 'Categorias', descricao: 'Organize como os lançamentos são agrupados.', icone: 'bi-tag' },
    { secao: 'contas', titulo: 'Contas', descricao: 'Gerencie as contas usadas nos lançamentos.', icone: 'bi-wallet2' },
  ];
}
