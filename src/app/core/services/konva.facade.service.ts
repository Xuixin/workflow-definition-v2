import { Injectable } from '@angular/core';
import Konva from 'konva';
import { KonvaService } from './konva.service';
import { KonvaDrawService } from './konva-draw.service';
import { KonvaConnectService, type ConnectOptions } from './konva-connect.service';
import { NodeItemService } from '../items/node/node-item.service';
import { GroupItemService } from '../items/group/group-item.service';
import { ConnectItemService } from '../items/connect/connect-item.service';

@Injectable({
  providedIn: 'root'
})
export class KonvaFacade {
  private mainGroup: Konva.Group | null = null;
  private selectedItems: Konva.Group[] = [];
  private stageSelectionWired = false;

  constructor(
    private konva: KonvaService,
    private nodeItem: NodeItemService,
    private groupItem: GroupItemService,
    private connectItem: ConnectItemService
  ) {}

  // =========================
  // 🚀 INIT
  // =========================
  init(container: HTMLDivElement) {
    this.konva.init(container);
    this.mainGroup = new Konva.Group({
      name: 'main-group',
      x: 80,
      y: 80,
      draggable: true,
    });
    this.konva.getLayer().add(this.mainGroup);
    this.konva.getLayer().draw();
    this.wireStageSelectionClear();
  }

  // =========================
  // 🧱 NODE
  // =========================
  createNodeInMainGroup(label: string): Konva.Group {
    const node = this.nodeItem.createNode(this.getMainGroupOrThrow(), 0, 0, label);
    this.bindItemSelectionAndMenu(node);
    return node;
  }

  createNode(x: number, y: number, label: string): Konva.Group {
    const node = this.nodeItem.createNode(this.getMainGroupOrThrow(), x, y, label);
    this.bindItemSelectionAndMenu(node);
    return node;
  }

  // =========================
  // 🧱 GROUP
  // =========================
  createGroupInMainGroup(label: string, color: string = '#007bff'): Konva.Group {
    const group = this.groupItem.createContainer(0, 0, label, color);
    this.groupItem.attachItemToMainGroup(this.getMainGroupOrThrow(), group);
    this.bindItemSelectionAndMenu(group);
    return group;
  }

  createContainer(x: number, y: number, label: string, color: string = '#007bff'): Konva.Group {
    const group = this.groupItem.createContainer(x, y, label, color);
    this.groupItem.attachItemToMainGroup(this.getMainGroupOrThrow(), group);
    this.bindItemSelectionAndMenu(group);
    return group;
  }

  addNodeToContainer(container: Konva.Group, node: Konva.Group) {
    this.groupItem.addNodeToContainer(container, node);
    this.groupItem.relayoutMainGroup(this.getMainGroupOrThrow());
  }

  setContainerLanes(container: Konva.Group, lanes: Konva.Group[][]) {
    this.groupItem.setContainerLanes(container, lanes);
    this.groupItem.relayoutMainGroup(this.getMainGroupOrThrow());
  }

  setMainGroupRows(rows: Konva.Group[][]) {
    this.groupItem.setMainGroupRows(this.getMainGroupOrThrow(), rows);
  }

  // =========================
  // 🔗 CONNECT
  // =========================
  connect(a: Konva.Group, b: Konva.Group, options?: ConnectOptions): Konva.Arrow | null {
    return this.connectItem.connect(a, b, options);
  }

  removeConnection(arrow: Konva.Arrow | null) {
    this.connectItem.removeConnection(arrow);
  }

  // =========================
  // 🔍 ZOOM
  // =========================
  zoomIn() {
    this.konva.getStage().scale({
      x: this.konva.getStage().scaleX() * 1.2,
      y: this.konva.getStage().scaleY() * 1.2,
    });
    this.konva.getStage().batchDraw();
  }

  zoomOut() {
    this.konva.getStage().scale({
      x: this.konva.getStage().scaleX() / 1.2,
      y: this.konva.getStage().scaleY() / 1.2,
    });
    this.konva.getStage().batchDraw();
  }

  // =========================
  // 🎯 OPTIONAL (future-proof)
  // =========================
  getStage() {
    return this.konva.getStage();
  }

  getLayer() {
    return this.konva.getLayer();
  }

  getMainGroup() {
    return this.mainGroup;
  }

  getSelectedItems() {
    return this.selectedItems;
  }

  private getMainGroupOrThrow(): Konva.Group {
    if (!this.mainGroup) {
      throw new Error('MainGroup is not initialized. Call init() first.');
    }
    return this.mainGroup;
  }

  private bindItemSelectionAndMenu(item: Konva.Group): void {
    item.off('.itemSelect');

    item.on('click.itemSelect tap.itemSelect', (e) => {
      e.cancelBubble = true;
      this.setSelectedItem(item);
    });

    item.on('contextmenu.itemSelect', (e) => {
      e.evt.preventDefault();
      e.cancelBubble = true;
      this.setSelectedItem(item);
    });
  }

  private setSelectedItem(item: Konva.Group): void {
    if (this.selectedItems.length === 1 && this.selectedItems[0] === item) return;
    this.clearSelection();
    this.selectedItems = [item];
    this.applySelectedStyle(item);
    this.konva.getLayer().batchDraw();
  }

  private clearSelection(): void {
    this.selectedItems.forEach((item) => this.resetSelectedStyle(item));
    this.selectedItems = [];
    this.konva.getLayer().batchDraw();
  }

  private wireStageSelectionClear(): void {
    if (this.stageSelectionWired) return;
    this.stageSelectionWired = true;
    this.konva.getStage().on('click.selectionClear tap.selectionClear', (e) => {
      const target = e.target;
      const cls = target.getClassName();
      const isCanvasClick = cls === 'Stage' || cls === 'Layer' || target.name() === 'main-group-frame';
      if (isCanvasClick) {
        this.clearSelection();
      }
    });
  }

  moveSelectedTo(row1Based: number, col1Based: number): boolean {
    const item = this.selectedItems[0];
    if (!item) return false;

    const mainGroup = this.getMainGroupOrThrow();
    const rows = this.getMainGroupRowsSnapshot(mainGroup);
    const current = this.findItemInRows(rows, item);
    const rowHint = current ? current.row + 1 : 1;
    const colHint = current ? current.col + 1 : 1;
    const targetRow = Math.max(1, Number(row1Based || rowHint)) - 1;
    const targetCol = Math.max(1, Number(col1Based || colHint)) - 1;
    if (!Number.isFinite(targetRow) || !Number.isFinite(targetCol)) return false;

    const nextRows = this.moveItemInRows(rows, item, targetRow, targetCol);
    this.groupItem.setMainGroupRows(mainGroup, nextRows);
    console.log(`moveto applied for ${this.getItemLabel(item)} -> row ${targetRow + 1}, col ${targetCol + 1}`);
    return true;
  }

  addSelectedToGroup(targetIndex: number): boolean {
    const item = this.selectedItems[0];
    if (!item) return false;
    if (this.isContainerItem(item)) return false;

    const mainGroup = this.getMainGroupOrThrow();
    const containers = this.getMainGroupContainers(mainGroup);
    if (containers.length === 0) {
      console.log('addto cancelled: no target group in main group');
      return false;
    }
    const idx = Number(targetIndex);
    if (!Number.isFinite(idx) || idx < 0 || idx >= containers.length) {
      console.log('addto cancelled: invalid target index');
      return false;
    }

    const target = containers[idx];
    if (target === item) return false;
    this.groupItem.addNodeToContainer(target, item);
    this.groupItem.relayoutMainGroup(mainGroup);
    console.log(`addto applied for ${this.getItemLabel(item)} -> ${this.getItemLabel(target)}`);
    return true;
  }

  getSelectedContext(): {
    hasSelection: boolean;
    label: string;
    isNode: boolean;
    row: number;
    col: number;
    groupTargets: Array<{ index: number; label: string }>;
  } {
    const item = this.selectedItems[0];
    if (!item) {
      return {
        hasSelection: false,
        label: '',
        isNode: false,
        row: 1,
        col: 1,
        groupTargets: [],
      };
    }

    const mainGroup = this.getMainGroupOrThrow();
    const rows = this.getMainGroupRowsSnapshot(mainGroup);
    const pos = this.findItemInRows(rows, item);
    return {
      hasSelection: true,
      label: this.getItemLabel(item),
      isNode: !this.isContainerItem(item),
      row: (pos?.row ?? 0) + 1,
      col: (pos?.col ?? 0) + 1,
      groupTargets: this.getMainGroupContainers(mainGroup).map((g, index) => ({
        index,
        label: this.getItemLabel(g),
      })),
    };
  }

  private isContainerItem(item: Konva.Group): boolean {
    return !!item.findOne('.container-box');
  }

  private getMainGroupRowsSnapshot(mainGroup: Konva.Group): Konva.Group[][] {
    const rows = new Map<number, Konva.Group[]>();
    mainGroup.getChildren().forEach((child) => {
      if (child.getClassName() !== 'Group') return;
      const group = child as Konva.Group;
      if (!group.getAttr('mainGroupItem')) return;
      const row = Number(group.getAttr('mainGroupRow') ?? 0);
      if (!rows.has(row)) rows.set(row, []);
      rows.get(row)!.push(group);
    });

    return [...rows.keys()]
      .sort((a, b) => a - b)
      .map((row) =>
        rows
          .get(row)!
          .sort(
            (a, b) =>
              Number(a.getAttr('mainGroupCol') ?? 0) - Number(b.getAttr('mainGroupCol') ?? 0)
          )
      );
  }

  private findItemInRows(rows: Konva.Group[][], item: Konva.Group): { row: number; col: number } | null {
    for (let r = 0; r < rows.length; r += 1) {
      const c = rows[r].indexOf(item);
      if (c >= 0) return { row: r, col: c };
    }
    return null;
  }

  private moveItemInRows(
    rows: Konva.Group[][],
    item: Konva.Group,
    targetRow: number,
    targetCol: number
  ): Konva.Group[][] {
    const nextRows = rows.map((row) => [...row]);
    nextRows.forEach((row) => {
      const idx = row.indexOf(item);
      if (idx >= 0) row.splice(idx, 1);
    });

    const compact = nextRows.filter((row) => row.length > 0);
    while (compact.length <= targetRow) {
      compact.push([]);
    }

    const row = compact[targetRow];
    const insertAt = Math.max(0, Math.min(targetCol, row.length));
    row.splice(insertAt, 0, item);
    return compact;
  }

  private getMainGroupContainers(mainGroup: Konva.Group): Konva.Group[] {
    return mainGroup
      .getChildren()
      .filter((child) => {
        if (child.getClassName() !== 'Group') return false;
        const group = child as Konva.Group;
        return !!group.findOne('.container-box');
      }) as Konva.Group[];
  }

  private getItemLabel(item: Konva.Group): string {
    const title = item.findOne<Konva.Text>('.container-title');
    if (title) return title.text();
    const t = item.findOne<Konva.Text>('Text');
    return t ? t.text() : '[item]';
  }

  private applySelectedStyle(item: Konva.Group): void {
    const rect = this.getSelectableRect(item);
    if (!rect) return;
    if (rect.getAttr('origStroke') === undefined) {
      rect.setAttr('origStroke', rect.stroke());
      rect.setAttr('origStrokeWidth', rect.strokeWidth());
    }
    rect.stroke('#2563EB');
    rect.strokeWidth(Math.max(2, rect.strokeWidth() + 1));
  }

  private resetSelectedStyle(item: Konva.Group): void {
    const rect = this.getSelectableRect(item);
    if (!rect) return;
    const origStroke = rect.getAttr('origStroke');
    const origStrokeWidth = rect.getAttr('origStrokeWidth');
    if (typeof origStroke === 'string') rect.stroke(origStroke);
    if (typeof origStrokeWidth === 'number') rect.strokeWidth(origStrokeWidth);
  }

  private getSelectableRect(item: Konva.Group): Konva.Rect | null {
    const containerRect = item.findOne<Konva.Rect>('.container-box');
    if (containerRect) return containerRect;
    const firstRect = item.findOne<Konva.Rect>('Rect');
    return firstRect ?? null;
  }
}

export const KONVA_PROVIDERS = [
  KonvaService,
  KonvaDrawService,
  KonvaConnectService,
  KonvaFacade,
];

export type { AnchorSide, ConnectOptions } from './konva-connect.service';
