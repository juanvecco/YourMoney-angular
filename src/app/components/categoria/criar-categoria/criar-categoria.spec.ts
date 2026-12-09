import { TestBed } from '@angular/core/testing';
import { CriarCategoriaComponent } from './criar-categoria';
import { CategoriaPayload } from '../../../services/categoria';

describe('CriarCategoriaComponent', () => {
  it('exposes an accessible modal name and safe close action', async () => {
    await TestBed.configureTestingModule({ imports: [CriarCategoriaComponent] }).compileComponents();
    const fixture = TestBed.createComponent(CriarCategoriaComponent);
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog.getAttribute('aria-labelledby')).toBe('categoriaModalTitulo');
    expect(fixture.nativeElement.querySelector('button[aria-label="Fechar diálogo de categoria"]')).toBeTruthy();
  });

  it('creates an income category with its selected icon and no expense parent', async () => {
    await TestBed.configureTestingModule({ imports: [CriarCategoriaComponent] }).compileComponents();
    const fixture = TestBed.createComponent(CriarCategoriaComponent);
    fixture.componentInstance.categorias = [
      { id: 'root', descricao: 'Essencial', tipoTransacao: 1 },
      { id: 'nature', descricao: 'Moradia', tipoTransacao: 1, categoriaPaiId: 'root' },
    ];
    fixture.detectChanges();
    const emitted: { id?: string; payload: CategoriaPayload }[] = [];
    fixture.componentInstance.salvar.subscribe(value => emitted.push(value));
    fixture.componentInstance.descricao = 'Benefício';
    fixture.componentInstance.selecionarTipo('Receita');
    fixture.componentInstance.selecionarIcone('saude');
    fixture.componentInstance.salvarCategoria();

    expect(emitted.length).toBe(1);
    expect(emitted[0].payload['tipoMovimentacao']).toBe('Receita');
    expect(emitted[0].payload['icone']).toBe('saude');
    expect(emitted[0].payload['categoriaPaiId']).toBeNull();
  });

  it('keeps an expense category under the selected nature', async () => {
    await TestBed.configureTestingModule({ imports: [CriarCategoriaComponent] }).compileComponents();
    const fixture = TestBed.createComponent(CriarCategoriaComponent);
    fixture.componentInstance.categorias = [
      { id: 'root', descricao: 'Essencial', tipoTransacao: 1 },
      { id: 'nature', descricao: 'Moradia', tipoTransacao: 1, categoriaPaiId: 'root' },
    ];
    fixture.detectChanges();
    const emitted: { id?: string; payload: CategoriaPayload }[] = [];
    fixture.componentInstance.salvar.subscribe(value => emitted.push(value));
    fixture.componentInstance.descricao = 'Manutenção da casa';
    fixture.componentInstance.selecionarIcone('casa');
    fixture.componentInstance.salvarCategoria();

    expect(emitted[0].payload['tipoMovimentacao']).toBe('Despesa');
    expect(emitted[0].payload['icone']).toBe('casa');
    expect(emitted[0].payload['categoriaPaiId']).toBe('nature');
  });

  it('keeps the movement type fixed when editing an existing category', async () => {
    await TestBed.configureTestingModule({ imports: [CriarCategoriaComponent] }).compileComponents();
    const fixture = TestBed.createComponent(CriarCategoriaComponent);
    fixture.componentInstance.editando = true;
    fixture.componentInstance.categoria = {
      id: 'income-category',
      descricao: 'Benefício',
      tipoTransacao: 1,
      tipoMovimentacao: 'Receita',
      icone: 'saude',
    };
    fixture.detectChanges();

    const typeButtons = Array.from(fixture.nativeElement.querySelectorAll('.categoria-type-option')) as HTMLButtonElement[];
    expect(typeButtons.length).toBe(2);
    expect(typeButtons.every(button => button.disabled)).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('O tipo é mantido para preservar os lançamentos existentes.');
  });
});
