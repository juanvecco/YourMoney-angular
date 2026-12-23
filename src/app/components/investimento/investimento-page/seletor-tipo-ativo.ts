import { Component, input, model } from '@angular/core';
import { TipoAtivoCodigo } from '../../../models/investimento.model';
import { opcoesTipoAtivo } from './tipo-ativo';

@Component({
  selector: 'app-seletor-tipo-ativo',
  template: `
    <fieldset [disabled]="salvando()">
      <legend>Tipo de ativo <small>(opcional)</small></legend>
      <div class="opcoes">
        @for (tipo of tipos; track tipo.codigo) {
          @let ativo = tipoAtivo() === tipo.codigo;
          <button type="button" [style.--cor]="tipo.cor" [attr.aria-pressed]="ativo"
            [attr.aria-label]="tipo.rotulo" [attr.aria-describedby]="'exemplo-' + tipo.codigo"
            (click)="tipoAtivo.set(ativo ? null : tipo.codigo)">
            <i class="bi {{ tipo.icone }}" aria-hidden="true"></i>
            <span>{{ tipo.rotulo }}</span>
            @if (ativo) { <i class="bi bi-check-circle-fill" aria-hidden="true"></i> }
            <small [id]="'exemplo-' + tipo.codigo">{{ tipo.exemplo }}</small>
          </button>
        }
      </div>
      <small aria-live="polite">
        {{ tipoAtivo() ? 'Selecione o mesmo tipo para remover a classificação.' : 'Se deixar em branco, o ativo ficará como “Não classificado”.' }}
      </small>
    </fieldset>
  `,
  styles: `
    legend { float: none; margin: 0 0 .5rem; color: var(--ym-text); font-size: .95rem; font-weight: 650; }
    small { color: var(--ym-muted); font-size: .8rem; font-weight: 400; }
    .opcoes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
    button {
      display: grid; grid-template-columns: auto 1fr auto; align-content: center; align-items: center;
      gap: .25rem .5rem; border: 1px solid var(--ym-border-strong); border-radius: var(--ym-radius-sm);
      padding: .65rem .8rem; text-align: left; font-size: .9rem; font-weight: 650;
      color: var(--ym-text); background: var(--ym-input);
    }
    i { color: var(--cor); font-size: 1rem; }
    button small { grid-column: 1 / -1; line-height: 1.35; }
    button:hover, button[aria-pressed=true] {
      border-color: var(--cor); background: color-mix(in srgb, var(--cor) 10%, var(--ym-surface));
    }
    button:focus-visible { outline: 2px solid var(--ym-focus); outline-offset: 2px; }
    fieldset > small { display: block; margin-top: .5rem; }
    @media (max-width: 991px) {
      .opcoes { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      button { font-size: .85rem; padding: .55rem; }
    }
    @media (max-width: 420px) {
      button { grid-template-columns: 1fr auto; gap: .15rem; align-content: start; }
      span { grid-row: 2; grid-column: 1 / -1; }
      small { font-size: .75rem; }
    }
  `
})
export class SeletorTipoAtivoComponent {
  readonly tipos = opcoesTipoAtivo;
  readonly tipoAtivo = model.required<TipoAtivoCodigo | null>();
  readonly salvando = input(false);
}
