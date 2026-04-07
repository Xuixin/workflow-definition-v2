import {
  Component,
  ElementRef,
  ViewChild,
  AfterViewInit
} from '@angular/core';
import { ModalController } from '@ionic/angular/standalone';
import { KonvaFacade, KONVA_PROVIDERS } from 'src/app/core/services/konva.facade.service';
import {
  ItemActionModalComponent,
  type ItemActionModalResult,
} from './item-action-modal.component';

@Component({
  selector: 'app-canvas-board',
  templateUrl: './canvas-board.component.html',
  styleUrls: ['./canvas-board.component.scss'],

})
export class CanvasBoardComponent implements AfterViewInit {
  @ViewChild('canvasContainer') container!: ElementRef;

  constructor(
    private konva: KonvaFacade,
    private modalCtrl: ModalController
  ) {}

  ngAfterViewInit(): void {
    requestAnimationFrame(() => {
      const el = this.container.nativeElement;

      this.konva.init(el);

      const nodeA = this.konva.createNodeInMainGroup('A');
      const nodeB = this.konva.createNodeInMainGroup('B');
      const nodeC = this.konva.createNodeInMainGroup('C');
      const nodeD = this.konva.createNodeInMainGroup('D');
      const nodeE = this.konva.createNodeInMainGroup('E');
      const nodeF = this.konva.createNodeInMainGroup('F');

      const group1 = this.konva.createGroupInMainGroup('Group 1', '#FADCDC');
      const group2 = this.konva.createGroupInMainGroup('Group 2', '#FADCDC');


      this.konva.addNodeToContainer(group1, this.konva.createNodeInMainGroup('g1-row3-1'));
      this.konva.addNodeToContainer(group1, this.konva.createNodeInMainGroup('g1-row3-2'));
      this.konva.addNodeToContainer(group2, this.konva.createNodeInMainGroup('g2-row3-1'));
      this.konva.addNodeToContainer(group2, this.konva.createNodeInMainGroup('g2-row3-2'));

      this.konva.setMainGroupRows([
        [nodeE],
        [nodeF],
        [group1, group2],
      ]);

      this.konva.connect(nodeA, nodeB);
      this.konva.connect(nodeB, nodeC);
      this.konva.connect(nodeB, nodeD);
      this.konva.connect(nodeD, nodeE);
      this.konva.connect(nodeD, nodeF);
      
    });
  }

  zoomIn() {
    this.konva.zoomIn();
  }

  zoomOut() {
    this.konva.zoomOut();
  }

  async openMoveToModal(): Promise<void> {
    const ctx = this.konva.getSelectedContext();
    if (!ctx.hasSelection) return;

    const modal = await this.modalCtrl.create({
      component: ItemActionModalComponent,
      componentProps: {
        mode: 'move',
        row: ctx.row,
        col: ctx.col,
      },
    });
    await modal.present();
    const result = (await modal.onDidDismiss<ItemActionModalResult>()).data;
    if (!result?.confirmed) return;
    this.konva.moveSelectedTo(result.row ?? ctx.row, result.col ?? ctx.col);
  }

  async openAddToModal(): Promise<void> {
    const ctx = this.konva.getSelectedContext();
    if (!ctx.hasSelection || !ctx.isNode || ctx.groupTargets.length === 0) return;

    const modal = await this.modalCtrl.create({
      component: ItemActionModalComponent,
      componentProps: {
        mode: 'addto',
        groups: ctx.groupTargets,
        targetIndex: ctx.groupTargets[0].index,
      },
    });
    await modal.present();
    const result = (await modal.onDidDismiss<ItemActionModalResult>()).data;
    if (!result?.confirmed) return;
    this.konva.addSelectedToGroup(result.targetIndex ?? 0);
  }
}
