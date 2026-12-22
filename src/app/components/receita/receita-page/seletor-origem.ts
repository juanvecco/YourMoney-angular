import { Component, computed, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Categoria } from '../../../models/despesa.model';
import { categoriaDaOrigem, escolhaNova, origensReceita } from './origem-receita';

@Component({
    selector: 'app-seletor-origem',
    imports: [FormsModule],
    template: `
        <fieldset [disabled]="salvando()">
            <legend>De onde veio o dinheiro? <small>(opcional)</small></legend>
            <div class="origens">
                @for (opcao of opcoes(); track opcao.nome) {
                    <button type="button" [attr.aria-pressed]="opcao.ativa" [style.--cor]="opcao.cor"
                        (click)="idCategoria.set(opcao.ativa ? '' : opcao.valor)">
                        <i class="bi {{ opcao.icone }}" aria-hidden="true"></i>
                        <span>{{ opcao.rotulo }}</span>
                        @if (opcao.ativa) { <i class="bi bi-check-circle-fill" aria-hidden="true"></i> }
                    </button>
                }
            </div>
            @if (outras().length) {
                <select class="form-select" aria-label="Outras categorias de receita"
                    [ngModel]="outraSelecionada()" [ngModelOptions]="{standalone: true}"
                    (ngModelChange)="idCategoria.set($event)">
                    <option value="">{{ outraSelecionada() ? 'Sem categoria' : 'Outras categorias' }}</option>
                    @for (categoria of outras(); track categoria.id) {
                        <option [value]="categoria.id">{{ categoria.descricao }}</option>
                    }
                </select>
            }
            <small aria-live="polite">
                @if (selecionada(); as origem) {
                    {{ origem.exemplo }}
                    @if (origem.nova) { A categoria será criada ao salvar. }
                } @else if (!outraSelecionada()) {
                    Escolha uma origem para agrupar as entradas no resumo do mês.
                }
            </small>
        </fieldset>
    `,
    styles: `
        legend { float: none; margin: 0 0 .5rem; color: var(--ym-text); font-size: .95rem; font-weight: 650; }
        small { color: var(--ym-muted); font-size: .8rem; font-weight: 400; }
        .origens { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .5rem; }
        button {
            display: flex; align-items: center; gap: .55rem; padding: .55rem .7rem; min-height: 46px;
            border: 1px solid var(--ym-border-strong); border-radius: var(--ym-radius-sm);
            color: var(--ym-text); background: var(--ym-input); font-size: .875rem; font-weight: 600;
            overflow-wrap: anywhere; text-align: left;
        }
        i { color: var(--cor); font-size: 1rem; }
        .bi-check-circle-fill { margin-left: auto; font-size: .85rem; }
        button:hover, button[aria-pressed=true] {
            border-color: var(--cor); background: color-mix(in srgb, var(--cor) 10%, var(--ym-surface));
        }
        button:focus-visible { outline: 2px solid var(--ym-focus); outline-offset: 2px; }
        select, fieldset > small { display: block; margin-top: .5rem; }
        @media (max-width: 991px) {
            .origens { grid-template-columns: repeat(2, minmax(0, 1fr)); }
            button { gap: .4rem; font-size: .8rem; padding: .4rem; }
        }
        @media (max-width: 390px) {
            button { flex-direction: column; justify-content: center; position: relative; gap: .1rem; }
            .bi-check-circle-fill { position: absolute; top: .3rem; right: .45rem; }
        }
    `
})
export class SeletorOrigemComponent {
    categorias = input.required<Categoria[]>();
    idCategoria = model.required<string>();
    salvando = input(false);

    readonly opcoes = computed(() => origensReceita.map(origem => {
        const existente = categoriaDaOrigem(this.categorias(), origem);
        const nova = escolhaNova(origem.nome);
        return {
            ...origem, valor: existente?.id ?? nova, rotulo: existente?.descricao ?? origem.nome,
            nova: !existente, ativa: this.idCategoria() === nova || this.idCategoria() === existente?.id
        };
    }));
    readonly outras = computed(() => this.categorias().filter(c => !this.opcoes().some(o => o.valor === c.id)));
    readonly outraSelecionada = computed(() => this.outras().some(c => c.id === this.idCategoria()) ? this.idCategoria() : '');
    readonly selecionada = computed(() => this.opcoes().find(o => o.ativa));
}
