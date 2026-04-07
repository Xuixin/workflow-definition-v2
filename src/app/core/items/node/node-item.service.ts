import { Injectable } from '@angular/core';
import Konva from 'konva';
import { KonvaDrawService } from '../../services/konva-draw.service';
import { KonvaConnectService } from '../../services/konva-connect.service';
import { GroupItemService } from '../group/group-item.service';

@Injectable({
  providedIn: 'root',
})
export class NodeItemService {
  constructor(
    private draw: KonvaDrawService,
    private connect: KonvaConnectService,
    private groupItem: GroupItemService
  ) {}

  createNode(mainGroup: Konva.Group, x: number, y: number, label: string): Konva.Group {
    const node = this.draw.createNode(x, y, label);
    this.connect.registerConnectableNode(node);
    this.groupItem.attachItemToMainGroup(mainGroup, node);
    return node;
  }
}
