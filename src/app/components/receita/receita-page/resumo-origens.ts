import { Component, computed, inject, input, model } from '@angular/core';
import { Receita } from '../../../models/receita.model';
import { FinancialValuePipe } from '../../../pipes/financial-value.pipe';
import { FinancialVisibilityService } from '../../../services/financial-visibility.service';
import { origemDaReceita } from './origem-receita';

export function agruparOrigens(receitas: Receita[]) {
    const grupos = new Map<string, ReturnType<typeof origemDaReceita> & { total: number }>();
    for (const receita of receitas) {
        const origem = origemDaReceita(receita);
        const grupo = grupos.get(origem.chave) ?? { ...origem, total: 0 };
        grupo.total += receita.valor;
        grupos.set(origem.chave, grupo);
    }
    return Array.from(grupos.values());
}

@Component({
    selector: 'app-resumo-origens',
    imports: [FinancialValuePipe],
    template: `
        @if (grupos().length) {
            <section aria-label="Receitas por origem">
                <div class="titulo">
                    <h3>Por origem</h3>
                    @if (filtro()) {
                        <button class="limpar" type="button" (click)="filtro.set('')">Ver todas</button>
                    } @else if (grupos().length > 1) {
                        <small>Selecione para filtrar</small>
                    }
                </div>
                @if (!oculto() && grupos().length > 1) {
                    <div class="barra" aria-hidden="true">
                        @for (grupo of grupos(); track grupo.chave) {
                            <span [style.flex-grow]="grupo.total" [style.background]="grupo.cor"></span>
                        }
                    </div>
                }
                <div class="grupos">
                    @for (grupo of grupos(); track grupo.chave) {
                        <button type="button" class="grupo" [style.--cor]="grupo.cor"
                            [attr.aria-label]="'Filtrar por ' + grupo.nome" [attr.aria-pressed]="grupo.chave === filtro()"
                            [attr.aria-describedby]="'total-origem-' + $index"
                            (click)="filtro.set(grupo.chave === filtro() ? '' : grupo.chave)">
                            <i class="bi {{ grupo.icone }}" aria-hidden="true"></i>
                            <span>{{ grupo.nome }}</span>
                            <strong [id]="'total-origem-' + $index">{{ grupo.total | financialValue }}</strong>
                            <i class="bi" [class.bi-check-circle-fill]="grupo.chave === filtro()"
                                [class.bi-chevron-right]="grupo.chave !== filtro()" aria-hidden="true"></i>
                        </button>
                    }
                </div>
                @if (grupos().length === 1 && grupos()[0].chave === 'sem-categoria') {
                    <small>Edite uma receita para indicar se veio de salário, rendimentos ou outra origem.</small>
                }
            </section>
        }
    `,
    styles: `
        :host { display: block; container-type: inline-size; }
        section { margin-top: .85rem; padding-top: .75rem; border-top: 1px solid var(--ym-border); }
        .titulo { display: flex; justify-content: space-between; align-items: center; min-height: 1.75rem; }
        h3 { margin: 0; font-size: .96rem; font-weight: 700; }
        small { color: var(--ym-muted); font-size: .8rem; }
        button { background: none; border: 0; }
        .limpar { color: var(--ym-primary); font-size: .85rem; font-weight: 650; }
        .barra { display: flex; gap: 3px; height: .55rem; margin: .5rem 0 .65rem; border-radius: 1rem; overflow: hidden; }
        .barra span { flex-basis: 0; }
        .grupos { display: grid; gap: .25rem 1.5rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr)); }
        .grupo {
            display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; gap: .6rem;
            align-items: center; text-align: left; min-height: 44px; border-radius: var(--ym-radius-sm);
            color: var(--ym-text); font-size: .875rem; padding: .3rem .45rem; overflow-wrap: anywhere;
        }
        i:first-child {
            display: grid; place-items: center; width: 1.9rem; height: 1.9rem; border-radius: .55rem; color: var(--cor);
            background: color-mix(in srgb, var(--cor) 12%, var(--ym-surface)); font-size: 1rem;
        }
        i:last-child { color: var(--ym-muted); font-size: .7rem; }
        strong { font-variant-numeric: tabular-nums; }
        button:focus-visible { outline: 2px solid var(--ym-focus); outline-offset: 1px; }
        .grupo:hover, .grupo[aria-pressed=true] { background: color-mix(in srgb, var(--cor) 9%, var(--ym-surface)); }
        .grupo[aria-pressed=true] { box-shadow: inset 0 0 0 1px var(--cor); }
        @container (max-width: 20rem) {
            .grupo { grid-template-columns: auto minmax(0, 1fr) auto; gap: 0 .55rem; }
            i { grid-row: 1 / 3; }
            i:last-child { grid-column: 3; }
            strong { grid-column: 2; }
        }
    `
})
export class ResumoOrigensComponent {
    receitas = input.required<Receita[]>();
    filtro = model('');
    readonly oculto = inject(FinancialVisibilityService).valuesHidden;
    readonly grupos = computed(() => agruparOrigens(this.receitas()));
}
