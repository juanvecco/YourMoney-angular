import { HttpClient } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, Input, OnChanges, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';

interface SaldoMensal {
  mes: string;
  total: number;
}

function graficoDeSaldos(saldos: SaldoMensal[], periodo: number) {
  // A API informa o mês atual de Brasília na última posição, em ordem cronológica.
  const [ano, mes] = saldos[saldos.length - 1].mes.split('-').map(Number);
  const porMes = new Map(saldos.map(s => [s.mes.slice(0, 7), s.total]));
  const meses = Array.from({ length: periodo }, (_, i) => {
    const data = new Date(Date.UTC(ano, mes - periodo + i, 1));
    const chave = data.toISOString().slice(0, 7);
    const nome = data.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' });
    return {
      chave,
      rotulo: nome[0].toUpperCase() + nome.slice(1, 3),
      ano: data.getUTCFullYear(),
      total: porMes.get(chave),
      mostrarRotulo: periodo === 6 || [0, 2, 4, 7, 9, 11].includes(i),
      x: 100 * i / (periodo - 1)
    };
  });
  const valores = meses.flatMap(m => m.total === undefined ? [] : [m.total]);
  const minimo = Math.min(...valores);
  const amplitude = Math.max(...valores) - minimo;
  const pontos = meses.map(m => ({
    ...m,
    y: m.total === undefined || !amplitude ? 50 : 90 - 78 * (m.total - minimo) / amplitude
  }));

  // Uma lacuna interrompe a curva. Um saldo zero, por outro lado, é um registro válido.
  let linha = '';
  let area = '';
  const deslocamento = 38 / (periodo - 1);
  for (let i = 0; i < pontos.length; i++) {
    const p = pontos[i];
    const anterior = pontos[i - 1];
    if (p.total === undefined || anterior?.total === undefined) continue;
    const trecho = `M${anterior.x} ${anterior.y} C${anterior.x + deslocamento} ${anterior.y} ${p.x - deslocamento} ${p.y} ${p.x} ${p.y}`;
    linha += trecho;
    area += `${trecho} L${p.x} 100 L${anterior.x} 100 Z`;
  }
  const anterior = meses[periodo - 2].total;
  const atual = meses[periodo - 1].total;
  const variacao = atual === undefined || anterior === undefined ? null
    : (Math.round(atual * 100) - Math.round(anterior * 100)) / 100;
  return { pontos, linha, area, variacao, quantidade: valores.length };
}

@Component({
  selector: 'app-evolucao-carteira',
  standalone: true,
  imports: [FinancialValuePipe],
  templateUrl: './evolucao-carteira.html',
  styleUrl: './evolucao-carteira.scss'
})
export class EvolucaoCarteiraComponent implements OnChanges {
  @Input({ required: true }) total!: number;

  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private pedido?: Subscription;
  private readonly saldos = signal<SaldoMensal[]>([]);
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
  readonly periodo = signal(6);
  readonly estado = signal<'carregando' | 'pronto' | 'erro'>('carregando');
  readonly grafico = computed(() => this.saldos().length ? graficoDeSaldos(this.saldos(), this.periodo()) : null);

  ngOnChanges(): void {
    this.carregar();
  }

  carregar(): void {
    this.pedido?.unsubscribe();
    this.estado.set('carregando');
    this.pedido = this.http.post<SaldoMensal[]>(environment.apiUrl + '/Investimento/painel/saldo-mensal', {})
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: dados => {
          this.saldos.set(dados);
          this.estado.set('pronto');
        },
        error: () => this.estado.set('erro')
      });
  }
}
