import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

export type SecaoOverview = 'perfil' | 'acessibilidade' | 'categorias' | 'contas' | 'conexoes' | 'correspondencias' | 'regras' | 'seguranca' | 'objetivos' | 'cobranca';
type AtalhoConfiguracao = { secao: SecaoOverview; titulo: string; descricao: string; icone: string; openFinance?: boolean };

@Component({
  selector: 'app-configuracao-overview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './configuracao-overview.html',
  styleUrl: './configuracao-overview.css',
})
export class ConfiguracaoOverviewComponent {
  @Input() mostrarOpenFinance = false;
  @Output() readonly sectionSelect = new EventEmitter<SecaoOverview>();

  readonly mesAtual = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date());
  readonly atalhos: { secao: SecaoOverview; titulo: string; descricao: string; icone: string }[] = [
    { secao: 'perfil', titulo: 'Perfil', descricao: 'Consulte os dados associados à sua conta.', icone: 'bi-person' },
    { secao: 'acessibilidade', titulo: 'Acessibilidade', descricao: 'Ajuste a leitura e a apresentação.', icone: 'bi-universal-access' },
    { secao: 'categorias', titulo: 'Categorias', descricao: 'Organize como os lançamentos são agrupados.', icone: 'bi-tag' },
    { secao: 'contas', titulo: 'Contas', descricao: 'Gerencie as contas usadas nos lançamentos.', icone: 'bi-wallet2' },
  ];
  readonly outrosAtalhos: AtalhoConfiguracao[] = [
    { secao: 'objetivos', titulo: 'Objetivos', descricao: 'Escolha o que deseja acompanhar.', icone: 'bi-bullseye' },
    { secao: 'seguranca', titulo: 'Segurança e acesso', descricao: 'Gerencie como você entra na sua conta.', icone: 'bi-shield-lock' },
    { secao: 'regras', titulo: 'Regras de negócio', descricao: 'Escolha quais recursos ficam disponíveis.', icone: 'bi-sliders' },
    { secao: 'cobranca', titulo: 'Plano e cobrança', descricao: 'Consulte sua assinatura e pagamentos.', icone: 'bi-credit-card' },
    { secao: 'conexoes', titulo: 'Conexões', descricao: 'Gerencie suas conexões financeiras.', icone: 'bi-bank', openFinance: true },
    { secao: 'correspondencias', titulo: 'Correspondências', descricao: 'Associe categorias importadas às suas.', icone: 'bi-arrow-left-right', openFinance: true },
  ];

  get atalhosAdicionais(): AtalhoConfiguracao[] {
    return this.outrosAtalhos.filter(atalho => !atalho.openFinance || this.mostrarOpenFinance);
  }
}
