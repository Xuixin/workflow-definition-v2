import { Injectable } from '@angular/core';
import Konva from 'konva';
import { KonvaService } from './konva.service';

@Injectable({
  providedIn: 'root'
})
export class KonvaDrawService {
  private readonly nodeWidth = 80;
  private readonly nodeHeight = 40;
  private readonly containerPadding = 16;
  private readonly containerHeaderHeight = 36;
  private readonly laneRowGap = 24;
  private readonly laneColGap = 12;

  constructor(private konva: KonvaService) { }

  private static readonly WORKFLOW_NODE_NAME = 'workflow-node';
  private static readonly CONTAINER_BOX_SELECTOR = '.container-box';
  private static readonly CONTAINER_TITLE_SELECTOR = '.container-title';

  hexToRgba(hex: string, alpha: number = 1): string {
    hex = hex.replace('#', '');

    // รองรับ #fff แบบสั้น
    if (hex.length === 3) {
      hex = hex.split('').map(c => c + c).join('');
    }

    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /**
   * Create a node
   * @param x x coordinate
   * @param y y coordinate
   * @param label node label
   * @param color node color
   * @returns Konva.Group
   */
  createNode(x: number, y: number, label: string, color: string = '#007bff'): Konva.Group {
    const group = new Konva.Group({
      name: KonvaDrawService.WORKFLOW_NODE_NAME,
      x,
      y,
      draggable: true,
    });

    const rect = new Konva.Rect({
      width: this.nodeWidth,
      height: this.nodeHeight,
      fill: this.hexToRgba(color, 0.1),
      stroke: color,
      strokeWidth: 1,
      cornerRadius: 6,
    });

    const text = new Konva.Text({
      text: label,
      width: this.nodeWidth,
      height: this.nodeHeight,
      align: 'center',
      verticalAlign: 'middle',
      fill: color,
    });

    group.add(rect);
    group.add(text);

    this.konva.getLayer().add(group);
    this.konva.getLayer().draw();

    group.on('dragmove', () => {
      this.konva.expandIfNeeded(group.x(), group.y());
    });

    return group;
  }

  createContainer(x: number, y: number, label: string, color: string = '#007bff'): Konva.Group {
    const container = new Konva.Group({
      x,
      y,
      draggable: true,
    });

    const rect = new Konva.Rect({
      name: 'container-box',
      width: this.minContainerWidth(),
      height: this.minContainerHeight(),
      fill: '#ECFDF5',
      stroke: '#34D399',
      strokeWidth: 2,
      dash: [8, 4],
      cornerRadius: 6,
    });

    const text = new Konva.Text({
      name: 'container-title',
      text: label,
      x: this.containerPadding,
      y: 8,
      width: this.nodeWidth + this.containerPadding * 2,
      height: this.containerHeaderHeight,
      align: 'left',
      verticalAlign: 'middle',
      fill: '#059669',
      fontStyle: 'bold',
    });

    container.add(rect);
    container.add(text);

    this.konva.getLayer().add(container);
    this.konva.getLayer().draw();

    container.on('dragmove', () => {
      this.konva.expandIfNeeded(container.x(), container.y());
    });

    return container;
  }

  setContainerLanes(container: Konva.Group, lanes: Konva.Group[][]): void {
    this.attachNodesFromLanes(container, lanes);
  }

  addNodeToContainer(container: Konva.Group, node: Konva.Group): void {
    const lanes = this.getLanes(container);
    lanes.push([node]);
    this.attachNodesFromLanes(container, lanes);
  }

  private minContainerWidth(): number {
    return this.nodeWidth + this.containerPadding * 2;
  }

  private minContainerHeight(): number {
    return this.containerHeaderHeight + this.containerPadding * 2;
  }

  private getWorkflowNodes(container: Konva.Group): Konva.Group[] {
    const out: Konva.Group[] = [];
    container.getChildren().forEach((child) => {
      if (child.name() === KonvaDrawService.WORKFLOW_NODE_NAME) {
        out.push(child as Konva.Group);
      }
    });
    return out;
  }

  private relayoutContainer(container: Konva.Group): void {
    const containerBox = container.findOne<Konva.Rect>(
      KonvaDrawService.CONTAINER_BOX_SELECTOR
    );
    const title = container.findOne<Konva.Text>(
      KonvaDrawService.CONTAINER_TITLE_SELECTOR
    );
    if (!containerBox) return;

    const nodes = this.getWorkflowNodes(container).sort((a, b) => {
      const aRow = a.getAttr('laneRow') ?? 0;
      const bRow = b.getAttr('laneRow') ?? 0;
      if (aRow !== bRow) return aRow - bRow;
      const aCol = a.getAttr('laneCol') ?? 0;
      const bCol = b.getAttr('laneCol') ?? 0;
      return aCol - bCol;
    });
    const rowMap = new Map<number, Konva.Group[]>();

    for (const node of nodes) {
      const row = node.getAttr('laneRow') ?? 0;
      if (!rowMap.has(row)) rowMap.set(row, []);
      rowMap.get(row)!.push(node);
    }

    const sortedRows = [...rowMap.keys()].sort((x, y) => x - y);
    const rowWidths = new Map<number, number>();
    let maxContentWidth = 0;

    for (const rowIndex of sortedRows) {
      const lane = rowMap.get(rowIndex)!;
      lane.sort(
        (p, q) => (p.getAttr('laneCol') ?? 0) - (q.getAttr('laneCol') ?? 0)
      );
      const rowWidth =
        lane.length * this.nodeWidth + (lane.length - 1) * this.laneColGap;
      rowWidths.set(rowIndex, rowWidth);
      maxContentWidth = Math.max(maxContentWidth, rowWidth);
    }

    const boxW = Math.max(
      this.minContainerWidth(),
      maxContentWidth + this.containerPadding * 2
    );

    let contentBottom = this.containerHeaderHeight + this.containerPadding;
    for (const rowIndex of sortedRows) {
      const lane = rowMap.get(rowIndex)!;
      const rowWidth = rowWidths.get(rowIndex) ?? 0;
      const rowStartX = (boxW - rowWidth) / 2;
      let x = rowStartX;
      const rowTop = contentBottom;
      for (const node of lane) {
        node.position({ x, y: rowTop });
        // trigger connectors to recompute after programmatic snap layout
        node.fire('dragmove');
        x += this.nodeWidth + this.laneColGap;
      }
      contentBottom = rowTop + this.nodeHeight + this.laneRowGap;
    }

    contentBottom -= this.laneRowGap;
    contentBottom += this.containerPadding;

    const boxH = Math.max(this.minContainerHeight(), contentBottom);

    containerBox.width(boxW);
    containerBox.height(boxH);
    if (title) {
      title.width(boxW - this.containerPadding * 2);
    }

    this.konva.getLayer().batchDraw();
  }

  private attachChildConstraintDrag(
    container: Konva.Group,
    node: Konva.Group
  ): void {
    node.draggable(true);
    node.off('.containerConstraint');

    node.on('dragstart.containerConstraint', () => {
      node.moveToTop();
    });

    node.on('dragmove.containerConstraint', () => {
      this.konva.getLayer().batchDraw();
    });

    node.on('dragend.containerConstraint', () => {
      this.reorderNodeByDrop(container, node);
    });
  }

  private attachNodesFromLanes(container: Konva.Group, lanes: Konva.Group[][]): void {
    lanes.forEach((lane, row) => {
      lane.forEach((node, col) => {
        if (node.getParent() && node.getParent() !== container) {
          node.remove();
        }
        container.add(node);
        node.setAttr('laneRow', row);
        node.setAttr('laneCol', col);
        this.attachChildConstraintDrag(container, node);
      });
    });
    this.relayoutContainer(container);
  }

  private getLanes(container: Konva.Group): Konva.Group[][] {
    const rowMap = new Map<number, Konva.Group[]>();
    this.getWorkflowNodes(container).forEach((node) => {
      const row = node.getAttr('laneRow') ?? 0;
      if (!rowMap.has(row)) rowMap.set(row, []);
      rowMap.get(row)!.push(node);
    });

    return [...rowMap.keys()]
      .sort((a, b) => a - b)
      .map((row) =>
        rowMap
          .get(row)!
          .sort((a, b) => (a.getAttr('laneCol') ?? 0) - (b.getAttr('laneCol') ?? 0))
      );
  }

  private reorderNodeByDrop(container: Konva.Group, draggedNode: Konva.Group): void {
    const lanes = this.getLanes(container);
    let fromRow = -1;
    let fromCol = -1;
    lanes.forEach((lane, row) => {
      const col = lane.indexOf(draggedNode);
      if (col >= 0) {
        fromRow = row;
        fromCol = col;
      }
    });
    if (fromRow < 0 || fromCol < 0) return;

    lanes[fromRow].splice(fromCol, 1);
    if (lanes[fromRow].length === 0) {
      lanes.splice(fromRow, 1);
    }

    const local = draggedNode.position();
    const contentTop = this.containerHeaderHeight + this.containerPadding;
    const rowPitch = this.nodeHeight + this.laneRowGap;
    const desiredRow = this.clamp(
      Math.round((local.y - contentTop) / rowPitch),
      0,
      lanes.length
    );

    if (desiredRow === lanes.length) {
      lanes.push([draggedNode]);
      this.attachNodesFromLanes(container, lanes);
      return;
    }

    const targetLane = lanes[desiredRow];
    const draggedCenterX = local.x + this.nodeWidth / 2;
    let insertCol = targetLane.length;
    for (let i = 0; i < targetLane.length; i += 1) {
      const nodeCenter = targetLane[i].x() + this.nodeWidth / 2;
      if (draggedCenterX < nodeCenter) {
        insertCol = i;
        break;
      }
    }

    targetLane.splice(insertCol, 0, draggedNode);
    this.attachNodesFromLanes(container, lanes);
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

}
