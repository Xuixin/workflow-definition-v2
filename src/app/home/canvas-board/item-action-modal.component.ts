import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';

export interface GroupTargetOption {
  index: number;
  label: string;
}

export interface ItemActionModalResult {
  confirmed: boolean;
  row?: number;
  col?: number;
  targetIndex?: number;
}

@Component({
  selector: 'app-item-action-modal',
  standalone: true,
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonSelect,
    IonSelectOption,
    CommonModule,
    ReactiveFormsModule

  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ mode === 'move' ? 'Move To' : 'Add To Group' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="dismiss(false)">Cancel</ion-button>
          <ion-button (click)="confirm()">Apply</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-list *ngIf="mode === 'move'">
        <ion-item>
          <ion-label position="stacked">Row (1-based)</ion-label>
          <ion-input type="number" [(ngModel)]="row"></ion-input>
        </ion-item>
        <ion-item>
          <ion-label position="stacked">Col (1-based)</ion-label>
          <ion-input type="number" [(ngModel)]="col"></ion-input>
        </ion-item>
      </ion-list>

      <ion-list *ngIf="mode === 'addto'">
        <ion-item>
          <ion-label position="stacked">Target Group</ion-label>
          <ion-select [(ngModel)]="targetIndex">
            <ion-select-option *ngFor="let g of groups" [value]="g.index">
              {{ g.index + 1 }} - {{ g.label }}
            </ion-select-option>
          </ion-select>
        </ion-item>
      </ion-list>
    </ion-content>
  `,
})
export class ItemActionModalComponent {
  @Input() mode: 'move' | 'addto' = 'move';
  @Input() groups: GroupTargetOption[] = [];
  @Input() row = 1;
  @Input() col = 1;
  @Input() targetIndex = 0;

  constructor(private modalCtrl: ModalController) {}

  dismiss(confirmed: boolean): void {
    this.modalCtrl.dismiss({ confirmed } satisfies ItemActionModalResult);
  }

  confirm(): void {
    this.modalCtrl.dismiss({
      confirmed: true,
      row: Number(this.row),
      col: Number(this.col),
      targetIndex: Number(this.targetIndex),
    } satisfies ItemActionModalResult);
  }
}
