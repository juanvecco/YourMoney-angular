import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-month-picker', standalone: true, templateUrl: './month-picker.html', styleUrl: './month-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthPickerComponent {
  @Input({ required: true }) period = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  @Output() readonly periodChange = new EventEmitter<Date>();
  get label(): string { return this.period.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); }
  readonly months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
  ];

  open(dialog: HTMLDialogElement, month: HTMLSelectElement, year: HTMLInputElement): void {
    month.selectedIndex = this.period.getMonth();
    year.valueAsNumber = this.period.getFullYear();
    dialog.showModal();
  }

  shift(monthDelta: number): void {
    this.periodChange.emit(new Date(this.period.getFullYear(), this.period.getMonth() + monthDelta, 1));
  }

  apply(year: number, monthIndex: number): void {
    if (year === this.period.getFullYear() && monthIndex === this.period.getMonth()) return;
    this.periodChange.emit(new Date(year, monthIndex, 1));
  }
}
