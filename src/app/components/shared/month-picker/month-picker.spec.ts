import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MonthPickerComponent } from './month-picker';

describe('MonthPickerComponent', () => {
  let fixture: ComponentFixture<MonthPickerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MonthPickerComponent] }).compileComponents();
    fixture = TestBed.createComponent(MonthPickerComponent);
    fixture.componentRef.setInput('period', new Date(2026, 6, 1));
    fixture.detectChanges();
  });

  it('formats the civil month in pt-BR and names controls', () => {
    expect(fixture.nativeElement.textContent).toContain('julho de 2026');
    expect(fixture.nativeElement.querySelector('[aria-label="Mês anterior"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('[aria-label="Próximo mês"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('button[aria-haspopup="dialog"]')).toBeTruthy();
  });

  it('emits previous and next months', () => {
    spyOn(fixture.componentInstance.periodChange, 'emit');
    fixture.nativeElement.querySelector('[aria-label="Mês anterior"]').click();
    expect(fixture.componentInstance.periodChange.emit).toHaveBeenCalledWith(new Date(2026, 5, 1));
    fixture.nativeElement.querySelector('[aria-label="Próximo mês"]').click();
    expect(fixture.componentInstance.periodChange.emit).toHaveBeenCalledWith(new Date(2026, 7, 1));
  });

  it('applies a different month and year together, discarding cancelled changes', () => {
    const root: HTMLElement = fixture.nativeElement;
    const trigger = root.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
    const dialog = root.querySelector('dialog')!;
    const month = dialog.querySelector('select')!;
    const year = dialog.querySelector('input')!;
    const emit = spyOn(fixture.componentInstance.periodChange, 'emit');
    trigger.click();
    expect(dialog.open).toBeTrue();
    month.selectedIndex = 11;
    year.value = '2024';
    dialog.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
    expect(emit).not.toHaveBeenCalled();
    trigger.click();
    expect(month.selectedIndex).toBe(6);
    expect(year.value).toBe('2026');
    month.selectedIndex = 0;
    year.value = '1899';
    dialog.querySelector('form')!.requestSubmit();
    expect(dialog.open).toBeTrue();
    expect(emit).not.toHaveBeenCalled();
    year.value = '2023';
    dialog.querySelector('form')!.requestSubmit();
    expect(emit).toHaveBeenCalledOnceWith(new Date(2023, 0, 1));
    expect(dialog.open).toBeFalse();
  });
});
