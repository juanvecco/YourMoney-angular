import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GrupoObjetivoResumo } from '../../../models/investimento-grupo.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';

@Component({
  selector: 'app-resumo-objetivos',
  standalone: true,
  imports: [DecimalPipe, FinancialValuePipe, NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ym-card" aria-labelledby="resumoObjetivosTitulo">
      <header>
        <h2 class="ym-section-title" id="resumoObjetivosTitulo">Objetivos financeiros</h2>
        <button type="button" (click)="gerenciar.emit()">
          <i class="bi bi-sliders" aria-hidden="true"></i>Gerenciar objetivos
        </button>
      </header>
      @if (principais().length) {
        <div class="ym-objective-summary__grid">
          @for (item of principais(); track item.objetivo.id) {
            @let objetivo = item.objetivo;
            @let selecionado = !item.agregado && grupo() === objetivo.id;
            <ng-template #conteudo>
              <i class="icone bi" aria-hidden="true" [class.bi-check-lg]="selecionado"
                [class.bi-shield-check]="!selecionado && item.reserva"
                [class.bi-bullseye]="!selecionado && !item.reserva"></i>
              <span class="titulo">
                <b>{{ objetivo.nome }}</b>
                @if (!oculto() && item.percentual != null) {
                  <strong>{{ item.percentual | number:'1.0-1' }}%</strong>
                }
              </span>
              <small>
                {{ objetivo.valorAtualCarteira | financialValue }}
                @if (item.percentual != null) {
                  de {{ objetivo.valorAlvo | financialValue }}
                } @else {
                  · Sem valor-alvo
                }
                @if (item.agregado) {
                  · Ver subobjetivos <i class="bi bi-arrow-right" aria-hidden="true"></i>
                }
              </small>
              @if (!oculto() && item.percentual != null) {
                <span class="progresso" aria-hidden="true">
                  <span [style.width.%]="item.largura"></span>
                </span>
              }
            </ng-template>
            @if (item.agregado) {
              <a class="ym-objective-card" [class.reserva]="item.reserva" routerLink="/investimento/objetivos">
                <ng-container [ngTemplateOutlet]="conteudo" />
              </a>
            } @else {
              <button type="button" class="ym-objective-card" [class.reserva]="item.reserva"
                [attr.aria-pressed]="selecionado" (click)="filtrar.emit(selecionado ? 'todos' : objetivo.id)">
                <span class="visually-hidden">Filtrar carteira por </span>
                <ng-container [ngTemplateOutlet]="conteudo" />
              </button>
            }
          }
        </div>
      } @else {
        <p>Crie um objetivo para acompanhar quanto já guardou.</p>
      }
    </section>
  `,
  styles: `
    :host { display: block; container-type: inline-size; }
    section { padding: 18px; }
    header, header button, .titulo { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
    header, .titulo { justify-content: space-between; }
    h2 { font-size: 17px; }
    button { border: none; background: none; cursor: pointer; padding: 0; }
    header button { min-height: 30px; font-size: 12px; font-weight: 600; color: var(--ym-primary); }
    header button:hover { text-decoration: underline; }
    .ym-objective-summary__grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 13px; margin: 10px -6px 0; }
    .ym-objective-card {
      --cor: var(--ym-investment);
      display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: start; align-content: start;
      gap: 0 10px; padding: 6px; border-radius: var(--ym-radius-sm);
      text-align: left; text-decoration: none; font-size: 13px; color: var(--ym-text);
      overflow-wrap: anywhere; font-variant-numeric: tabular-nums;
    }
    .reserva { --cor: var(--ym-success); }
    .ym-objective-card:hover, .ym-objective-card[aria-pressed=true] {
      background: color-mix(in srgb, var(--cor) 7%, var(--ym-surface));
    }
    .icone {
      display: grid; place-items: center; grid-row: 1 / 4; width: 35px; height: 35px; font-size: 17px;
      border-radius: 9px; color: var(--cor); background: color-mix(in srgb, var(--cor) 10%, var(--ym-surface));
    }
    b { font-weight: 600; }
    strong { font-size: 12px; color: var(--cor); }
    small, p { margin: 4px 0 0; font-size: 12px; color: var(--ym-muted); }
    .progresso { height: 6px; margin-top: 10px; border-radius: 10px; overflow: hidden; background: var(--ym-border); }
    .progresso span { display: block; height: 100%; background: var(--cor); border-radius: inherit; }
    @container (max-width: 645px) {
      section { padding: 14px; }
      .ym-objective-summary__grid { grid-template-columns: 1fr; gap: 10px; }
    }
    @media (pointer: coarse) { header button { min-height: 44px; } }
  `,
})
export class ResumoObjetivosComponent {
  readonly objetivos = input.required<GrupoObjetivoResumo[]>();
  readonly grupo = input('todos');
  readonly filtrar = output<string>();
  readonly gerenciar = output<void>();
  readonly oculto = inject(FinancialVisibilityService).valuesHidden;

  readonly principais = computed(() => {
    const objetivos = this.objetivos();
    // O saldo do pai inclui os filhos, mas o filtro de carteira usa apenas o ID exato.
    const pais = new Set(objetivos.map(objetivo => objetivo.grupoPaiId));
    return objetivos.filter(objetivo => objetivo.ativo !== false && !objetivo.grupoPaiId).map(objetivo => {
      const percentual = objetivo.valorAlvo && objetivo.valorAlvo > 0
        ? objetivo.percentualAlvoAtingido ?? objetivo.valorAtualCarteira * 100 / objetivo.valorAlvo
        : null;
      return {
        objetivo,
        percentual,
        largura: Math.max(0, Math.min(percentual ?? 0, 100)),
        agregado: pais.has(objetivo.id),
        reserva: /^reserva( (de )?emerg[êe]ncia)?$/i.test(objetivo.nome.trim()),
      };
    });
  });
}
