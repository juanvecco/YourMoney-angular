import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, Injector, Input, OnChanges, ViewChild, afterNextRender, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../environments/environment';
import { GrupoObjetivoResumo } from '../../../models/investimento-grupo.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';

interface Base { objetivoId: string; destino: string; valor: number }

@Component({
  selector: 'app-painel-investimentos',
  standalone: true,
  imports: [CommonModule, FormsModule, FinancialValuePipe],
  templateUrl: './painel-investimentos.html',
  styleUrls: ['./painel-investimentos.scss']
})
export class PainelInvestimentosComponent implements OnChanges {
  @Input() objetivos: GrupoObjetivoResumo[] = [];

  readonly oculto = inject(FinancialVisibilityService).valuesHidden;
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly url = environment.apiUrl + '/Investimento/painel';
  private bases: Base[] = [];
  readonly segmentos = Array.from({length: 12}, (_, i) => i);
  reserva?: GrupoObjetivoResumo;
  estadoBases: 'inicial' | 'carregando' | 'erro' | 'pronto' = 'inicial';
  editando = '';
  mensal = '';
  salvando = false;
  mensagem = '';
  erro = '';

  @ViewChild('despesas') set campoDespesas(campo: ElementRef<HTMLInputElement> | undefined) {
    campo?.nativeElement.focus();
  }

  ngOnChanges(): void {
    const anterior = this.reserva?.id;
    this.reserva = this.objetivos.find(o => o.ativo !== false &&
      /^reserva (de )?emergencia$/.test(o.nome.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));
    if (anterior !== this.reserva?.id) this.editando = '';
    if (this.reserva && this.estadoBases === 'inicial') this.carregarBases();
  }

  carregarBases() {
    this.estadoBases = 'carregando';
    this.http.get<Base[]>(this.url + '/bases').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: bases => { this.bases = bases; this.estadoBases = 'pronto'; },
      error: () => this.estadoBases = 'erro'
    });
  }

  cobertura(destino: string, saldo: number) {
    const valor = this.bases.find(b => b.objetivoId === this.reserva?.id && b.destino === destino.toUpperCase())?.valor;
    if (!valor) return null;
    const mensal = Math.round(valor * 100);
    const centavos = Math.round(saldo * 100);
    return { valor, meses: Math.floor(centavos / mensal), falta: Math.max(0, mensal * 12 - centavos) / 100 };
  }

  ajustar(destino: string, saldo: number) {
    this.editando = destino;
    this.mensagem = this.erro = '';
    this.mensal = this.cobertura(destino, saldo)?.valor.toFixed(2).replace('.', ',') ?? '';
  }

  fecharEdicao(botao: HTMLButtonElement) {
    if (this.salvando) return;
    this.editando = '';
    afterNextRender(() => botao.focus(), { injector: this.injector });
  }

  salvar(botao: HTMLButtonElement) {
    if (!this.reserva || this.salvando || this.oculto()) return;
    const texto = this.mensal.trim();
    const valor = texto.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(texto)
      ? Number(texto.replace(/\./g, '').replace(',', '.')) : Number(texto);
    if (!/^(?:\d+(?:[.,]\d{1,2})?|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?)$/.test(texto) ||
        valor <= 0 || valor > 999999999.99) {
      this.erro = 'Informe um valor maior que zero e até R$ 999.999.999,99. Por exemplo, 2.500,00.';
      return;
    }
    const objetivoId = this.reserva.id;
    const destino = this.editando;
    this.salvando = true;
    this.erro = '';
    this.http.put(this.url + '/bases/' + objetivoId, [{ destino, valor }])
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: () => {
          const chave = destino.toUpperCase();
          this.bases = this.bases.filter(b => b.objetivoId !== objetivoId || b.destino !== chave);
          this.bases.push({ objetivoId, destino: chave, valor });
          this.salvando = false;
          this.fecharEdicao(botao);
          this.mensagem = 'Valor mensal de ' + destino + ' salvo.';
        },
        error: () => {
          this.salvando = false;
          this.erro = 'Não foi possível salvar. Confira o titular e tente novamente.';
        }
      });
  }
}
